
use std::io::Read;
use std::sync::Arc;
use std::{fs::File, time::Duration};
use std::time::Instant;
use std::collections::HashMap;

use common::errors::*;
use common::io::{Readable, Writeable};
use common::hash::FastHasherBuilder;
use executor::bundle::TaskResultBundle;
use file::LocalPathBuf;
use math::array::Array;
use image::Colorspace;
use file::{project_path, LocalPath};
use mocap_proto::mocap::*;
use sstable::record_log::RecordReader;
use protobuf::{StaticMessage, Message};
use protobuf_json::MessageJsonSerialize;
use math::matrix::axis_angle::*;
use math::matrix::{vec2d, vec3d, Vector2d, Matrix3d, Vector3d, Matrix4d};
use vision::{CameraIntrinsicsModel, CameraExtrinsics, BundleAdjustmentSolver, EightPointCameraExtrinsicsSolver};
use cluster_client::id::{entity_id_from_string, entity_id_to_string};
use math_proto_util::VectorProtoExt;

use crate::wand::*;
use crate::wand_geometry::*;
use crate::matching::CameraParameters;
use crate::proto_utils::*;
use crate::config::*;


/*
TODO: Eventually do full spatial dedupping instead of just looking at the previous matched frame.

*/


/// A camera's view of the wand is removed if its RMS error is larger than both of
/// these limits (in pixels / as a multiple of the median of all views).
const MIN_OUTLIER_ERROR: f64 = 0.3;
const OUTLIER_MEDIAN_RATIO: f64 = 5.0;

const MAX_OUTLIER_ROUNDS: usize = 8;

/// If the RMS error (in pixels) is still larger than this after removing outliers, the
/// recording isn't usable and removing even more views doesn't help.
const MAX_OUTLIER_SEARCH_ERROR: f64 = 5.0;

/// Outliers are only removed if every camera keeps at least this many views.
const MIN_VIEWS_PER_CAMERA: usize = 20;

pub struct WandingCalibrationSolver {
    config: MocapManagerConfig,
    camera_intrinsics: HashMap<u64, CameraIntrinsicsModel, FastHasherBuilder>,
    
    stats: WandingCalibrationStats,

    /// Data after deduplication.
    frames: Vec<FrameData>,

    // TODO: Only need to preserve the extrinsic parameters in this.
    last_match_per_camera: HashMap<u64, BlobPatternMatch, FastHasherBuilder>,

    initial_system_state: Option<MocapManagerStatus>,

    /// Set by solve() so that refine() can re-run the optimization.
    processed: Option<ProcessedData>,
}

struct ProcessedData {
    frames: Vec<FrameData>,
    anchor_camera_id: u64,

    /// Optimized (but not yet aligned) camera parameters.
    params: Vec<CameraParameters>,
}

#[derive(Clone)]
pub struct WandingCalibrationSolution {
    pub error: f64,
    pub params: Vec<CameraParameters>
}

/// Result of WandingCalibrationSolver::refine().
#[derive(Clone)]
pub struct WandRefinement {
    /// Cameras optimized together with the wand.
    pub solution: WandingCalibrationSolution,

    /// Wand marker positions used before refining (from the config).
    pub reference_points: Vec<Vector3d>,

    /// Measured wand marker positions (same frame as reference_points).
    pub refined_points: Vec<Vector3d>,

    /// Left-right marker distance which was kept fixed to define the scale.
    pub scale_distance: f64,

    /// RMS reprojection error with the reference points.
    pub error_before: f64,

    pub marker_residuals_before: Vec<WandMarkerResidualStats>,
    pub marker_residuals_after: Vec<WandMarkerResidualStats>,
}

impl WandRefinement {
    pub fn to_proto(&self) -> WandRefinementResult {
        let mut proto = WandRefinementResult::default();
        for p in &self.reference_points {
            proto.add_reference_points(p.to_proto());
        }
        for p in &self.refined_points {
            proto.add_refined_points(p.to_proto());
        }
        proto.set_scale_distance(self.scale_distance);
        proto.set_error_before(self.error_before);
        proto.set_error_after(self.solution.error);
        for m in &self.marker_residuals_before {
            proto.add_marker_residuals_before(m.to_proto());
        }
        for m in &self.marker_residuals_after {
            proto.add_marker_residuals_after(m.to_proto());
        }
        proto
    }
}

/// Output of WandingCalibrationSolver::optimize().
struct OptimizeResult {
    /// NOTE: The camera parameters are not aligned yet.
    solution: WandingCalibrationSolution,

    /// Empty unless requested.
    marker_residuals: Vec<WandMarkerResidualStats>,

    /// If the wand was refined, the optimized marker positions (in the same
    /// frame as wand_reference_points()).
    refined_wand_points: Option<Vec<Vector3d>>,

    /// Mean squared error (in pixels) of each view of the wand. The key is the index
    /// of the frame and the camera id.
    view_errors: HashMap<(usize, u64), f64, FastHasherBuilder>,
}


impl WandingCalibrationSolver {

    /// Initializes a calibrator with configs and initial intrinsics pulled from the given config.
    pub fn new(
        config: MocapManagerConfig,
        camera_intrinsics: HashMap<u64, CameraIntrinsicsModel, FastHasherBuilder>,
    ) -> Self {
        Self {
            config,
            camera_intrinsics,
            frames: vec![],
            last_match_per_camera: Default::default(),
            initial_system_state: None,
            stats: WandingCalibrationStats::default(),
            processed: None,
        }
    }

    pub fn set_initial_status(&mut self, status: MocapManagerStatus) {
        self.initial_system_state = Some(status);
    }

    pub fn stats(&self) -> WandingCalibrationStats {
        self.stats.clone()
    }

    /// TODO: If doing this offline, the wand finding is parallelizable across
    /// all the frames.
    pub fn add_frame(&mut self, entry: &MocapLogEntry) -> Result<()> {
        *self.stats.raw_num_frames_mut() += 1;

        // At least two cameras need to be involved for correlating relative
        // positions between cameras.
        if entry.blobs().cameras().len() < 2 {
            return Ok(());
        }

        let mut cameras_data = HashMap::default();

        let mut found_wand = false;

        for cam in entry.blobs().cameras() {
            // Cameras without intrinsics can't be calibrated (see uncalibrated_cameras()).
            let intrinsics = match self.camera_intrinsics.get(&cam.camera_id()) {
                Some(v) => v,
                None => continue
            };

            let m = match BlobPatternFinder::find_t_wand(self.config.wand(), self.config.sphere_projection_filter(), intrinsics, cam.results()) {
                Some(v) => v,
                None => continue
            };

            // TODO: Allow replacing old nearby entries (we mainly care about minimums in one area)
            if m.error > self.config.wanding().max_wand_frame_error() {
                continue;
            }

            if !found_wand {
                found_wand = true;
                *self.stats.num_valid_frames_mut() += 1;
            }

            // TODO: If there are multiple frames nearby, pick the one with the lowest reprojection error.
            if let Some(last_match) = self.last_match_per_camera.get(&cam.camera_id()) {
                if !pattern_positions_distinct(&m, last_match) {
                    return Ok(());
                }
            }

            let mut points_2d = vec![];
            let mut points_3d = vec![];
            for p in &m.points {
                points_3d.push(p.reference_point.clone());

                let blob = &cam.results().blobs()[p.blob_index];
                points_2d.push(vec2d(blob.x() as f64, blob.y() as f64));
            }

            cameras_data.insert(cam.camera_id(), FrameCameraData {
                points_2d,
                points_3d,
                pattern: m
            });
        }

        // TODO: Include all frames since 1 frame ones can also be used for camera intrinsics.
        if cameras_data.len() < 2 {
            return Ok(());
        }

        // Update last position per camera for future dedupping.
        for (cam_id, data) in &cameras_data {
            self.last_match_per_camera.insert(*cam_id, data.pattern.clone());
        }

        self.frames.push(FrameData {
            cameras: cameras_data
        });

        *self.stats.num_deduped_frames_mut() += 1;

        Ok(())
    }

    pub fn solve(&mut self) -> Result<WandingCalibrationSolution> {

        let mut data = vec![];
        core::mem::swap(&mut data, &mut self.frames);

        // println!("Subsetting wands...");
        // let mut data = self.select_frame_subset(&mut data)?;

        // println!("Num cams: {}", num_cameras);

        println!("Remaining entries: {}", data.len());

        if data.len() == 0 {
            return Err(err_msg("No data with good enough matches"));
        }


        // Initialize rough camera extrinsics guesses.
        println!("Extract initial extrinsics...");
        let (anchor_camera_id, camera_initial_extrinsics) = self.extract_initial_extrinsics_pnp(&mut data)?;

        // Cameras which never saw the wand together with the other ones can't be calibrated.
        data.retain(|frame| frame.cameras.keys().all(|id| camera_initial_extrinsics.contains_key(id)));

        println!("Optimizing...");
        let mut extrinsics = camera_initial_extrinsics;
        let mut intrinsics = self.camera_intrinsics.clone();
        let mut solution = None;

        // First only solve for the camera positions. Wrong wand detections stick out
        // clearly as they can't be explained by bending the intrinsics.
        for freeze_intrinsics in [true, false] {
            for round in 1..=MAX_OUTLIER_ROUNDS {
                let result = self.optimize(
                    &data, anchor_camera_id, &extrinsics, &intrinsics, freeze_intrinsics, false, false
                )?;

                // Continue from the current solution.
                for p in &result.solution.params {
                    extrinsics.insert(p.id, p.extrinsics.clone());
                    intrinsics.insert(p.id, p.intrinsics.clone());
                }
                let error = result.solution.error;
                solution = Some(result.solution);

                // The final solution must always match the remaining data.
                if round == MAX_OUTLIER_ROUNDS
                    || (!freeze_intrinsics && !(error < MAX_OUTLIER_SEARCH_ERROR))
                    || !remove_outlier_views(&mut data, &result.view_errors, extrinsics.len()) {
                    break;
                }
            }
        }

        let mut solution = solution.unwrap();

        self.processed = Some(ProcessedData {
            frames: data,
            anchor_camera_id,
            params: solution.params.clone(),
        });

        self.align_extrinsics(&mut solution.params)?;

        Ok(solution)
    }

    /// After solve(), re-runs the optimization while also measuring the wand
    /// marker positions and reports how they differ from the configured ones.
    pub fn refine(&self) -> Result<WandRefinement> {
        let mut refinement = self.refine_unaligned()?;
        self.align_extrinsics(&mut refinement.solution.params)?;
        Ok(refinement)
    }

    fn refine_unaligned(&self) -> Result<WandRefinement> {
        let processed = self.processed.as_ref()
            .ok_or_else(|| err_msg("Wanding calibration not processed yet"))?;

        // Start from the already optimized cameras.
        let mut extrinsics = HashMap::<u64, CameraExtrinsics, FastHasherBuilder>::default();
        let mut intrinsics = HashMap::<u64, CameraIntrinsicsModel, FastHasherBuilder>::default();
        for p in &processed.params {
            extrinsics.insert(p.id, p.extrinsics.clone());
            intrinsics.insert(p.id, p.intrinsics.clone());
        }

        println!("Refining: residuals with the configured wand...");
        let before = self.optimize(
            &processed.frames, processed.anchor_camera_id, &extrinsics, &intrinsics, false, false, true)?;

        println!("Refining: optimizing the wand markers...");
        let mut after = self.optimize(
            &processed.frames, processed.anchor_camera_id, &extrinsics, &intrinsics, false, true, true)?;

        let reference_points = wand_reference_points(self.config.wand())?;
        let mut refined_points = after.refined_wand_points.take()
            .ok_or_else(|| err_msg("Missing refined wand points"))?;

        // The optimization kept the left-middle distance fixed but the scale
        // is equally consistent with any uniform scaling of the wand and
        // camera positions. Use the left-right distance as the reference
        // instead as it is the longest distance on the wand (so it has the
        // lowest relative error).
        let scale_distance = (&reference_points[0] - &reference_points[2]).norm();
        let scale = scale_distance / (&refined_points[0] - &refined_points[2]).norm();

        // Scale around the middle marker (the origin of the wand frame).
        let origin = reference_points[1].clone();
        for p in &mut refined_points {
            *p = origin.clone() + ((p.clone() - &origin) * scale);
        }
        // Scale the world around the anchor camera (so it stays fixed):
        // world' = c + scale * (world - c), so t' = scale * t + (scale - 1) * R * c.
        let anchor_position = after.solution.params.iter()
            .find(|p| p.id == processed.anchor_camera_id)
            .ok_or_else(|| err_msg("Missing anchor camera"))?
            .extrinsics.position();
        for p in &mut after.solution.params {
            let r = from_axis_angle(&p.extrinsics.rotation);
            p.extrinsics.translation = (p.extrinsics.translation.clone() * scale)
                + ((r * &anchor_position) * (scale - 1.0));
        }
        for m in &mut after.marker_residuals {
            m.offset_estimate = m.offset_estimate.take().map(|v| v * scale);
        }

        print_marker_residual_stats("Per wand marker residuals with the configured wand:", &before.marker_residuals);
        print_marker_residual_stats("Per wand marker residuals with the refined wand:", &after.marker_residuals);
        print_refined_wand_geometry(&reference_points, &refined_points);
        println!("RMS error: {} px -> {} px", before.solution.error, after.solution.error);

        Ok(WandRefinement {
            solution: after.solution,
            reference_points,
            refined_points,
            scale_distance,
            error_before: before.solution.error,
            marker_residuals_before: before.marker_residuals,
            marker_residuals_after: after.marker_residuals,
        })
    }

    fn select_frame_subset(&self, frames: &mut Vec<FrameData>) -> Result<Vec<FrameData>> {
        const CROSS_CAMERA_WEIGHT: f64 = 0.1;

        const SINGLE_CAMERA_WEIGHT: f64 = 10.0;

        const PAIR_WEIGHT: f64 = 20.0;

        // Target number of frames to select in total.
        const TARGET_SUBSET_SIZE: usize = 80;

        // Rough number of times that we want each camera to be observed.
        const SINGLE_CAMERA_TARGET_OBSERVATIONS: usize = 10;

        // Target number of observations of each pair of cameras.
        const PAIR_TARGET_COINCIDENCES: usize = 5;

        // Selected frames.
        let mut out = vec![];

        // How many times each camera has appeared so far in the selected data.
        let mut camera_counts = HashMap::<u64, usize, FastHasherBuilder>::default();

        let mut camera_coincidences = HashMap::<(u64, u64), usize, FastHasherBuilder>::default();

        // TODO: Need some randomization for similarly weighted pairs.

        while frames.len() > 0 && out.len() < TARGET_SUBSET_SIZE {

            let mut best_score = 0.0;
            let mut best_i = 0;

            for i in 0..frames.len() {

                let frame = &frames[i];

                let score = {
                    
                    let mut score = 0.0;
                
                    score += CROSS_CAMERA_WEIGHT * (frame.cameras.len() as f64);

                    for cam_id in frame.cameras.keys() {
                        let c = camera_counts.get(cam_id).cloned().unwrap_or(0);
                        score += SINGLE_CAMERA_WEIGHT * ((SINGLE_CAMERA_TARGET_OBSERVATIONS as f64) - (c as f64)).max(0.0);
                    }

                    for cam_id1 in frame.cameras.keys() {
                        for cam_id2 in frame.cameras.keys() {
                            if cam_id1 >= cam_id2 {
                                continue;
                            }

                            let c = camera_coincidences.get(&(*cam_id1, *cam_id2)).cloned().unwrap_or(0);
                            score += PAIR_WEIGHT * ((PAIR_TARGET_COINCIDENCES as f64) - (c as f64)).max(0.0);
                        }
                    }

                    score
                };

                if score >= best_score {
                    best_score = score;
                    best_i = i;
                }
            }

            let frame = frames.swap_remove(best_i);

            {
                for cam_id in frame.cameras.keys() {
                    *camera_counts.entry(*cam_id).or_default() += 1;
                }

                for cam_id1 in frame.cameras.keys() {
                    for cam_id2 in frame.cameras.keys() {
                        if cam_id1 >= cam_id2 {
                            continue;
                        }

                        *camera_coincidences.entry((*cam_id1, *cam_id2)).or_default() += 1;
                    }
                }
            }

            out.push(frame);
        }

        Ok(out)
    }

    fn extract_initial_extrinsics_eight_point(
        &self, data: &[FrameData]
    ) -> Result<(u64, HashMap<u64, CameraExtrinsics, FastHasherBuilder>)> {

        let mut correspondences = HashMap::
            <(u64, u64), EightPointCameraExtrinsicsSolver, FastHasherBuilder>::default();

        for frame in data {

            let mut camera_ids = frame.cameras.keys().cloned().collect::<Vec<u64>>();
            camera_ids.sort();

            for i in 0..camera_ids.len() {
                for j in (i + 1)..camera_ids.len() {
                    let cam_i = frame.cameras.get(&camera_ids[i]).unwrap();
                    let cam_j = frame.cameras.get(&camera_ids[j]).unwrap();

                    let key = (camera_ids[i], camera_ids[j]);
                    if !correspondences.contains_key(&key) {
                        let int_i = self.camera_intrinsics.get(&key.0).unwrap();
                        let int_j = self.camera_intrinsics.get(&key.1).unwrap();
                        correspondences.insert(key, EightPointCameraExtrinsicsSolver::new(int_i.clone(), int_j.clone()));
                    }

                    let out = correspondences.get_mut(&key).unwrap();

                    assert_eq!(&cam_i.points_3d[..], &cam_j.points_3d[..]);
                    out.add_object(&cam_i.points_3d[..], &cam_i.points_2d[..], &cam_j.points_2d[..]);
                }
            }
        }

        // For the solver on all pairs so that we throw out any bad data.
        let mut relative_poses = correspondences
            .into_iter().filter_map(|(key, solver)| {
                solver.solve().map(|e| (key, e))
            })
            .collect::<HashMap<(u64, u64), CameraExtrinsics, FastHasherBuilder>>();

        let mut out = HashMap::<u64, CameraExtrinsics, FastHasherBuilder>::default();

        // Pick the first camera based on which camera connected to the most other cameras.
        //
        // (we are basically doing a greedy MST construction)
        let first_camera_id = {
            let mut camera_scores = HashMap::<u64, usize, FastHasherBuilder>::default();

            for (cam1, cam2) in relative_poses.keys().cloned() {
                *camera_scores.entry(cam1).or_default() += 1;
                *camera_scores.entry(cam2).or_default() += 1;
            }

            let mut camera_scores = camera_scores.into_iter()
                .map(|(id, count)| (count, id)).collect::<Vec<(usize, u64)>>();

            camera_scores.sort();

            camera_scores.pop().ok_or_else(|| err_msg("Unable to get any camera transforms"))?.1
        };

        out.insert(first_camera_id, CameraExtrinsics::default());

        // TODO: Bound by number of cameras.
        for _ in 0..2000 {
            // Find a camera for which we correctly have extrinsics to expand next
            // based on how many connections it has to unsolved cameras.
            let next_cam_id = {
                let mut camera_scores = HashMap::<u64, usize, FastHasherBuilder>::default();

                for (cam1, cam2) in relative_poses.keys().cloned() {
                    if out.contains_key(&cam1) && out.contains_key(&cam2) {
                        continue;
                    }

                    if out.contains_key(&cam1) {
                        *camera_scores.entry(cam1).or_default() += 1;
                    } else if out.contains_key(&cam2) {
                        *camera_scores.entry(cam2).or_default() += 1;
                    }
                }

                let mut camera_scores = camera_scores.into_iter()
                    .map(|(id, count)| (count, id)).collect::<Vec<(usize, u64)>>();

                camera_scores.sort();

                match camera_scores.pop() {
                    Some((_, v)) => v,
                    None => break
                }
            };

            for ((cam_id1, cam_id2), extrinsics) in relative_poses.iter() {
                let mut cam_id1 = *cam_id1;
                let mut cam_id2 = *cam_id2;
                
                if cam_id1 != next_cam_id && cam_id2 != next_cam_id {
                    continue;
                }


                let mut inverted = false;
                if out.contains_key(&cam_id1) && !out.contains_key(&cam_id2) {
                    // Proceed
                } else if !out.contains_key(&cam_id1) && out.contains_key(&cam_id2) {
                    inverted = true;
                    core::mem::swap(&mut cam_id1, &mut cam_id2);
                } else {
                    // Both already present.
                    continue;
                }

                let mut rel_extrinsics = extrinsics.to_mat4x4();

                if inverted {
                    rel_extrinsics = rel_extrinsics.inverse().unwrap();
                }

                let known_extrinsics = out.get(&cam_id1).unwrap().to_mat4x4();

                let ext = CameraExtrinsics::from_mat4x4(&(
                    rel_extrinsics * known_extrinsics
                ));

                out.insert(cam_id2, ext);
            }
        }

        println!("Num initial extrinsics: {}", out.len());

        /*
        let initial_system_state = self.initial_system_state.as_ref()
            .ok_or_else(|| err_msg("Missing initial system status"))?;

        for cam in initial_system_state.cameras() {
            if !out.contains_key(&cam.id()) {
                eprintln!("Missing camera: {} ({:?})", cam.id(), entity_id_to_string(cam.id()));
            }
        }

        let num_cameras = initial_system_state.cameras().len();

        // TODO: Also verify no unknown cameras are present in the data but not in the initial set.
        if out.len() != num_cameras {
            return Err(err_msg("Not all cameras are linked by some frame chain."));
        }
        */

        Ok((first_camera_id, out))
    }

    /// Old way using just wand pose data
    /// (this is very sensitive to noise)
    fn extract_initial_extrinsics_pnp(
        &self, data: &mut Vec<FrameData>
    ) -> Result<(u64, HashMap<u64, CameraExtrinsics, FastHasherBuilder>)> {
        let mut camera_initial_extrinsics = HashMap::<u64, CameraExtrinsics, FastHasherBuilder>::default();

        data.sort_by_key(|v| v.cameras.len());
        data.reverse();

        let mut anchor_camera_id = None;

        // Init with extrinsics from first entry (the one)
        println!("Best frame spans {} cameras", data[0].cameras.len());
        for (id, cam) in &data[0].cameras {
            let extrinsics = CameraExtrinsics {
                rotation: cam.pattern.rotation.clone(),
                translation: cam.pattern.translation.clone(),
            };

            anchor_camera_id = Some(*id);

            camera_initial_extrinsics.insert(*id, extrinsics);
        }

        // TODO: Validate that we have enough high quality linkages between camera subsets and we 
        // enforce at most 2 hops from any camera to another camera.


        // Greedily attempt to get extrinsics for all other cameras relative to existing cameras.
        // TODO: Implement a proper minimum spanning tree.
        let mut changed = true;

        while changed {
            changed = false;

            for entry in &data[1..] {
                //

                let mut known_cam_id = None;

                for (cam_id, _) in &entry.cameras {
                    if camera_initial_extrinsics.contains_key(cam_id) {
                        known_cam_id = Some(*cam_id);
                        break;
                    }
                }

                // TODO: Skip below stuff if there are no unknown cameras in the current entry.

                let known_cam_id = match known_cam_id {
                    Some(v) => v,
                    None => continue
                };

                let known_cam_extrinsics = camera_initial_extrinsics.get(&known_cam_id).unwrap();
                let known_cam_global_mat = known_cam_extrinsics.to_mat4x4();

                let known_cam_data = entry.cameras.get(&known_cam_id).unwrap();
                let known_cam_local_mat = CameraExtrinsics {
                    rotation: known_cam_data.pattern.rotation.clone(),
                    translation: known_cam_data.pattern.translation.clone(),
                }.to_mat4x4();

                for (cam_id, cam_data) in &entry.cameras {
                    if camera_initial_extrinsics.contains_key(cam_id) {
                        continue;
                    }

                    let cam_local_mat = CameraExtrinsics {
                        rotation: cam_data.pattern.rotation.clone(),
                        translation: cam_data.pattern.translation.clone(),
                    }.to_mat4x4();

                    // TODO: Cache the inverse.
                    let rel_mat = cam_local_mat * known_cam_local_mat.inverse().unwrap();

                    let global_mat = rel_mat * &known_cam_global_mat;

                    camera_initial_extrinsics.insert(
                        *cam_id,
                        CameraExtrinsics::from_mat4x4(&global_mat)
                    );
                    changed = true;
                }
            }
        }

        println!("Num initial extrinsics: {}", camera_initial_extrinsics.len());

        /*
        let initial_system_state = self.initial_system_state.as_ref()
            .ok_or_else(|| err_msg("Missing initial system status"))?;

        for cam in initial_system_state.cameras() {
            if !camera_initial_extrinsics.contains_key(&cam.id()) {
                eprintln!("Missing camera: {} ({:?})", cam.id(), entity_id_to_string(cam.id()));
            }
        }

        let num_cameras = initial_system_state.cameras().len();

        // TODO: Also verify no unknown cameras are present in the data but not in the initial set.
        if camera_initial_extrinsics.len() != num_cameras {
            return Err(err_msg("Not all cameras are linked by some frame chain."));
        }
        */

        Ok((anchor_camera_id.unwrap(), camera_initial_extrinsics))
    }


    /// 'anchor_camera_id' is the camera that we will assume has 'zero' extrinsics and
    ///    is locked in space to reduce the number of parameters we need to optimize.
    ///    This means that this camera must be well connected to other cameras in the
    ///    data to avoid massive pivotting around this camera.
    fn optimize(
        &self,
        data: &[FrameData],
        anchor_camera_id: u64,
        camera_initial_extrinsics: &HashMap<u64, CameraExtrinsics, FastHasherBuilder>,
        camera_initial_intrinsics: &HashMap<u64, CameraIntrinsicsModel, FastHasherBuilder>,
        freeze_intrinsics: bool,
        refine_wand: bool,
        compute_marker_residuals: bool,
    ) -> Result<OptimizeResult> {
        let mut solver = BundleAdjustmentSolver::new();

        let wand_points = wand_reference_points(self.config.wand())?;

        // When refining the wand, the wand markers are optimized in a canonical
        // frame which fixes the 7 gauge degrees of freedom (position,
        // orientation, scale) of the wand's own frame:
        // - middle marker fixed at the origin
        // - left marker fixed on the -X axis (fixing the scale with the
        //   left-middle distance, see refine_unaligned() for the final scale)
        // - bottom marker constrained to the XY plane.
        let wand_gauge = {
            if refine_wand {
                Some(WandGauge::from_points(&wand_points)?)
            } else {
                None
            }
        };
        if let Some(gauge) = &wand_gauge {
            for (i, p) in wand_points.iter().enumerate() {
                let free_axes = match i {
                    0 | 1 => [false, false, false],
                    2 => [true, true, true],
                    3 => [true, true, false],
                    _ => unreachable!()
                };

                solver.add_shared_object_point(&gauge.to_canonical(p), free_axes);
            }
        }

        // Wand marker index of each point view added to the solver.
        let mut view_markers = vec![];

        let mut camera_id_to_index = HashMap::<u64, usize>::default();

        for (id, extrinsics) in camera_initial_extrinsics {
            // TODO: Chose whichever camera has the most coincidences with other cameras.
            let fixed = camera_id_to_index.is_empty();

            let idx = solver.add_camera(
                camera_initial_intrinsics.get(id).unwrap(),
                &extrinsics.rotation,
                &extrinsics.translation,
                *id == anchor_camera_id,
            );
            // TODO: If we know that initial intrinsics were calibrated from this camera
            // without modifications, contrain how much the intrinsics are allowed to change.
            if freeze_intrinsics {
                solver.freeze_camera_intrinsics(idx);
            }

            camera_id_to_index.insert(*id, idx);
        }

        for entry in data {

            let mut object_translation = Vector3d::zero();
            let mut object_rotation = Vector3d::zero();
            {
                let mut first = true;

                for (cam_id, cam_data) in entry.cameras.iter() {
                    let (cam_id, cam_data) = entry.cameras.iter().next().unwrap();

                    let cam_idx = camera_id_to_index.get(cam_id).unwrap();

                    // estimated_transform = initial_camera_transform * object_transform
                    // ^ Need to solve for object_transform;

                    let initial_camera_transform = camera_initial_extrinsics.get(cam_id).unwrap()
                        .to_mat4x4();

                    let estimated_transform = CameraExtrinsics {
                        rotation: cam_data.pattern.rotation.clone(),
                        translation: cam_data.pattern.translation.clone(),
                    }.to_mat4x4();

                    // println!("BBB: {:?}", estimated_transform);
                    
                    let object_transform = initial_camera_transform.inverse().unwrap() * estimated_transform;

                    // println!("OBJ TRANSFORM: {:?}", object_transform);

                    let extrinsics = CameraExtrinsics::from_mat4x4(&object_transform);


                    if first {
                        first = false;
                        object_translation = extrinsics.translation;
                        object_rotation = extrinsics.rotation;
                    }
                }

                // object_translation /= (entry.cameras.len() as f64);


                /*
                let mut solver = BundleAdjustmentSolver::new();

                let object_idx = solver.add_object(
                    &object_rotation,
                    &object_translation
                );

                for (cam_id, cam_data) in &entry.cameras {
                    let cam_idx = solver.add_camera(
                        self.camera_intrinsics.get(cam_id).unwrap(),
                        &camera_initial_extrinsics.get(cam_id).unwrap().rotation,
                        &camera_initial_extrinsics.get(cam_id).unwrap().translation,
                        true,
                    );
                    solver.freeze_camera_intrinsics(cam_idx);

                    for i in 0..cam_data.points_2d.len() {
                        let point_2d = &cam_data.points_2d[i];
                        let point_3d = &cam_data.points_3d[i];

                        solver.add_object_point_view(
                            object_idx,
                            cam_idx,
                            point_2d,
                            point_3d
                        );
                    }
                }

                let sol = solver.solve();

                let obj_ext = sol.object_extrinsics(object_idx);

                object_rotation = obj_ext.rotation;
                object_translation = obj_ext.translation;
                */

            }


            if let Some(gauge) = &wand_gauge {
                // Convert the initial wand pose to be relative to the canonical frame.
                let ext = CameraExtrinsics::from_mat4x4(&(
                    CameraExtrinsics {
                        rotation: object_rotation.clone(),
                        translation: object_translation.clone(),
                    }.to_mat4x4() * gauge.from_canonical_mat4x4()
                ));
                object_rotation = ext.rotation;
                object_translation = ext.translation;
            }

            let object_idx = {
                solver.add_object(
                    &object_rotation,
                    &object_translation
                )
            };

            for (cam_id, cam_data) in &entry.cameras {
                let cam_idx = *camera_id_to_index.get(cam_id).unwrap();

                // The points are always the wand markers in order.
                assert_eq!(cam_data.points_2d.len(), NUM_WAND_MARKERS);

                for i in 0..cam_data.points_2d.len() {
                    let point_2d = &cam_data.points_2d[i];
                    let point_3d = &cam_data.points_3d[i];

                    if wand_gauge.is_some() {
                        solver.add_shared_object_point_view(
                            object_idx,
                            cam_idx,
                            point_2d,
                            i
                        );
                    } else {
                        solver.add_object_point_view(
                            object_idx,
                            cam_idx,
                            point_2d,
                            point_3d
                        );
                    }

                    view_markers.push(i);
                }
            }

        }

        println!("Solving...");

        solver.enable_logging();

        let start = Instant::now();

        let solution = solver.solve();

        let end = Instant::now();

        println!("Solved in {:?}!", end - start);

        let mut marker_residuals = vec![];
        if compute_marker_residuals {
            marker_residuals = compute_marker_residual_stats(&solution, &view_markers);
            if let Some(gauge) = &wand_gauge {
                for m in &mut marker_residuals {
                    m.offset_estimate = m.offset_estimate.as_ref()
                        .map(|v| gauge.direction_from_canonical(v));
                }
            }
        }

        let refined_wand_points = wand_gauge.as_ref().map(|gauge| {
            (0..NUM_WAND_MARKERS)
                .map(|i| gauge.from_canonical(&solution.shared_object_point(i)))
                .collect::<Vec<_>>()
        });

        let mut out = WandingCalibrationSolution {
            error: solution.error(),
            params: vec![],
        };

        let mut view_errors = HashMap::<(usize, u64), f64, FastHasherBuilder>::default();
        {
            let index_to_camera_id = camera_id_to_index.iter()
                .map(|(id, idx)| (*idx, *id)).collect::<HashMap<usize, u64>>();
            for r in solution.object_point_view_residuals() {
                // Objects are added in the order of 'data'.
                let key = (r.object_idx, index_to_camera_id[&r.camera_idx]);
                *view_errors.entry(key).or_insert(0.0) +=
                    r.residual.norm_squared() / (NUM_WAND_MARKERS as f64);
            }
        }

        for (cam_id, cam_idx) in camera_id_to_index {
            out.params.push(CameraParameters {
                id: cam_id,
                intrinsics: solution.camera_intrinsics(cam_idx),
                extrinsics: solution.camera_extrinsics(cam_idx)
            });
        }

        // TODO: Ideally compute RMS over all data and not just the selected subset.
        println!("RMS Error: {}", out.error);

        Ok(OptimizeResult {
            solution: out,
            marker_residuals,
            refined_wand_points,
            view_errors,
        })
    }

    /// Cameras which are enabled or have old extrinsics but are not part of the given solution
    /// (e.g. because they were disabled, not connected or never saw the wand).
    pub fn uncalibrated_cameras(&self, params: &[CameraParameters]) -> Vec<u64> {
        self.config.per_camera().iter()
            .filter(|c| c.enabled() || c.has_extrinsics())
            .map(|c| c.camera_id())
            .filter(|id| !params.iter().any(|p| p.id == *id))
            .collect()
    }

    // MAkes 
    fn align_extrinsics(
        &self,
        camera_params: &mut [CameraParameters]
    ) -> Result<()> {
        let mut up_vector = Vector3d::zero();
        let mut num_cams = 0;

        let initial_system_state = self.initial_system_state.as_ref()
            .ok_or_else(|| err_msg("Missing initial system status"))?;

        for cam in initial_system_state.cameras() {
            let cam_id = cam.id();

            let cam_enabled = initial_system_state.config().per_camera()
                .iter().find(|c| c.camera_id() == cam_id).map(|c| c.enabled())
                .unwrap_or(false);

            if !cam_enabled {
                continue;
            }

            // Enabled cameras without any usable images are not calibrated.
            let extrinsics = match camera_params.iter().find(|p| p.id == cam_id) {
                Some(p) => &p.extrinsics,
                None => continue
            };

            let r = from_axis_angle(&extrinsics.rotation);

            if !cam.camera_status().accelerometer().has_value() {
                continue;
            }

            let proto = cam.camera_status().accelerometer().value();
            let accel_vec = Vector3d::from_proto(proto)?;

            let v: Vector3d = r.transpose() * accel_vec.normalized();
            up_vector += v;
            num_cams += 1;
        }

        if num_cams == 0 {
            return Err(err_msg("No calibrated camera has an accelerometer vector"));
        }

        up_vector /= (num_cams as f64);
        up_vector.normalize();

        
        let r_align = {
            let z = vec3d(0., 0., 1.);
            let mut axis = up_vector.cross(&z).normalized();
            let angle = up_vector.dot(&z).acos();
            axis *= angle;
            from_axis_angle(&axis)
        };

        let t_align = {

            let mut cam_center_pos = vec3d(0., 0., 0.);
            let mut num_cams = 0;
            let mut z_max = -1000000.0f64;
            let mut z_min = 1000000.0f64;

            for p in camera_params.iter() {
                let pos = &r_align * p.extrinsics.position();
                z_max = z_max.max(pos.z());
                z_min = z_min.min(pos.z());
                cam_center_pos += pos;
                num_cams += 1;
            }

            cam_center_pos /= (num_cams as f64);

            let t_z = self.config.wanding().camera_height_guess() - z_max;

            vec3d(
                -cam_center_pos.x(),
                -cam_center_pos.y(),
                t_z
            )
        };

        let align_mat = {
            let mut out = Matrix4d::zero();
            out.block_mut(0, 0).copy_from(&r_align.transpose());
            out.block_mut(0, 3).copy_from(&(
                r_align.transpose() * t_align * -1.0   
            ));
            out[(3, 3)] = 1.0;
            out
        };

        for p in camera_params.iter_mut() {
            p.extrinsics = CameraExtrinsics::from_mat4x4(&(
                p.extrinsics.to_mat4x4() * &align_mat
            ));
        }

        // TODO: Only do this if we have an accelerometer lock.

        // Correcting the yaw (rotation around Z) such that the cameras align
        // with orthogonal directions.
        if camera_params.len() > 1 {
            // Order the cameras based on their angle from the center.
            let mut camera_order = vec![];
            for p in camera_params.iter() {
                let pos = p.extrinsics.position();
                camera_order.push((pos.y().atan2(pos.x()), p.id));
            }

            // TODO: Make more resilient to cameras that are stacked vertically.
            camera_order.sort_by(|a, b| a.partial_cmp(b).unwrap());

            let mut dir_sum = vec2d(0., 0.);

            for i in 0..camera_order.len() {
                let j = (i + 1) % camera_order.len();
                
                let i_id = camera_order[i].1;
                let j_id = camera_order[j].1;

                let p_i = camera_params.iter().find(|p| p.id == i_id).unwrap();
                let p_j = camera_params.iter().find(|p| p.id == j_id).unwrap();

                let dir = p_i.extrinsics.position() - p_j.extrinsics.position();
                let angle = dir.y().atan2(dir.x());

                dir_sum[0] += (4. * angle).cos();
                dir_sum[1] += (4. * angle).sin();
            }

            let yaw = dir_sum[1].atan2(dir_sum[0]) / 4.0;

            {
                let align_mat = {
                    let mut out = Matrix4d::identity();
                    // TODO: Use a helper for this.
                    out[(0, 0)] = (-yaw).cos();
                    out[(0, 1)] = -(-yaw).sin();
                    out[(1, 0)] = (-yaw).sin();
                    out[(1, 1)] = (-yaw).cos();
                    out
                };

                for p in camera_params.iter_mut() {
                    p.extrinsics = CameraExtrinsics::from_mat4x4(&(
                        p.extrinsics.to_mat4x4() * &align_mat
                    ));
                }
            }
        }

        Ok(())
    }

}

/// Removes all camera views with an unusually large error and all frames which are not
/// seen by at least 2 cameras afterwards. Returns whether anything was removed.
fn remove_outlier_views(
    data: &mut Vec<FrameData>,
    view_errors: &HashMap<(usize, u64), f64, FastHasherBuilder>,
    num_cameras: usize,
) -> bool {
    let mut sorted = view_errors.values().cloned().collect::<Vec<_>>();
    if sorted.is_empty() {
        return false;
    }
    sorted.sort_by(|a, b| a.total_cmp(b));

    let median = sorted[sorted.len() / 2].sqrt();
    let limit = MIN_OUTLIER_ERROR.max(OUTLIER_MEDIAN_RATIO * median);

    let is_outlier = |frame_i: usize, camera_id: u64| {
        view_errors.get(&(frame_i, camera_id)).map(|e| e.sqrt() > limit).unwrap_or(false)
    };

    let num_outliers = view_errors.keys().filter(|(i, id)| is_outlier(*i, *id)).count();
    println!("Outliers: median {:.3} px, limit {:.3} px, {} of {} views",
        median, limit, num_outliers, view_errors.len());
    if num_outliers == 0 {
        return false;
    }

    // Don't lose a camera because of this.
    let mut views_per_camera = HashMap::<u64, usize>::default();
    for (i, frame) in data.iter().enumerate() {
        let good = frame.cameras.keys().cloned().filter(|id| !is_outlier(i, *id)).collect::<Vec<_>>();
        if good.len() >= 2 {
            for id in good {
                *views_per_camera.entry(id).or_insert(0) += 1;
            }
        }
    }
    if views_per_camera.len() < num_cameras
        || views_per_camera.values().any(|n| *n < MIN_VIEWS_PER_CAMERA) {
        println!("=> Not enough views left for some cameras, keeping all views");
        return false;
    }

    for (i, frame) in data.iter_mut().enumerate() {
        frame.cameras.retain(|id, _| !is_outlier(i, *id));
    }
    data.retain(|frame| frame.cameras.len() >= 2);

    true
}

fn pattern_positions_distinct(a: &BlobPatternMatch, b: &BlobPatternMatch) -> bool {
    let dt = (&a.translation - &b.translation).norm();
    if dt > 0.05 { // 50mm
        return true;
    }

    let a_r = from_axis_angle(&a.rotation);
    let b_r = from_axis_angle(&b.rotation);

    let dr = to_axis_angle(
        &(a_r.inverse().unwrap() * b_r)
    );

    let angle = dr.norm().abs() * 180.0 / std::f64::consts::PI;

    if angle > 20.0 {
        return true;
    }


    false
}

struct FrameData {
    cameras: HashMap<u64, FrameCameraData, FastHasherBuilder>

}

#[derive(Debug)]
struct FrameCameraData {
    pattern: BlobPatternMatch,
    points_2d: Vec<Vector2d>,
    points_3d: Vec<Vector3d>,
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Camera 1 and 2 are calibrated, 3 is enabled but not connected, 4 is connected but disabled.
    fn example() -> (WandingCalibrationSolver, Vec<CameraParameters>) {
        let mut status = MocapManagerStatus::default();
        for id in 1..=4 {
            let c = status.config_mut().new_per_camera();
            c.set_camera_id(id as u64);
            c.set_enabled(id != 4);
            c.set_extrinsics(CameraExtrinsics::default().to_proto());

            let c = status.new_cameras();
            c.set_id(id as u64);
            if id != 3 {
                c.camera_status_mut().accelerometer_mut().set_value(vec3d(0., -1., 0.).to_proto());
            }
        }

        let params = (1..=2).map(|id| CameraParameters {
            id,
            intrinsics: CameraIntrinsicsModel {
                focal_length: vec2d(1000., 1000.), center: vec2d(960., 600.), k1: 0., k2: 0.
            },
            extrinsics: CameraExtrinsics {
                rotation: Vector3d::zero(),
                translation: vec3d(id as f64, 0., 0.)
            }
        }).collect();

        let mut solver = WandingCalibrationSolver::new(status.config().clone(), Default::default());
        solver.set_initial_status(status);
        (solver, params)
    }

    #[test]
    fn cameras_without_images_do_not_stop_the_calibration() {
        let (solver, mut params) = example();
        solver.align_extrinsics(&mut params).unwrap();

        // The accelerometers of the two calibrated cameras define the up direction.
        for p in &params {
            let up = from_axis_angle(&p.extrinsics.rotation) * vec3d(0., 0., 1.);
            assert!((up - vec3d(0., -1., 0.)).norm() < 1e-6);
        }

        assert_eq!(solver.uncalibrated_cameras(&params), vec![3, 4]);
    }

    #[test]
    fn alignment_needs_at_least_one_accelerometer() {
        let (mut solver, mut params) = example();
        let mut status = solver.initial_system_state.clone().unwrap();
        for c in status.cameras_mut() {
            c.camera_status_mut().clear_accelerometer();
        }
        solver.set_initial_status(status);
        assert!(solver.align_extrinsics(&mut params).is_err());
    }
}
