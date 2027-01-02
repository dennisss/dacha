use std::ops::Deref;
use std::collections::HashMap;

use common::hash::FastHasherBuilder;
use common::errors::*;
use mocap_proto::mocap::*;
use cluster_client::id::{entity_id_to_string, entity_id_from_string};
use vision::{CameraIntrinsicsModel, CameraExtrinsics};
use protobuf::Message;


pub struct ManagerConfigContainer {
    merged: MocapManagerConfig,
    diff: MocapManagerConfig,

    /// Camera settings of the base config (without the diff).
    default_camera_config: MocapCameraConfigureRequest,

    revision: u64,

    // There are extracted from the merged config.
    camera_intrinsics: HashMap<u64, CameraIntrinsicsModel, FastHasherBuilder>,
    camera_extrinsics: HashMap<u64, CameraExtrinsics, FastHasherBuilder>,
}

impl ManagerConfigContainer {
    pub fn create(base: &MocapManagerConfig) -> Result<Self> {

        Self::validate_config(base)?;

        let mut merged = base.clone();

        for per_cam in merged.per_camera_mut() {
            if !per_cam.camera_id_str().is_empty() {
                let camera_id = entity_id_from_string(per_cam.camera_id_str()).unwrap();
                per_cam.clear_camera_id_str();
                per_cam.set_camera_id(camera_id);
            }
        }

        let mut inst = Self {
            default_camera_config: merged.initial_camera_config().clone(),
            merged,
            diff: MocapManagerConfig::default(),
            revision: 1,
            camera_intrinsics: Default::default(),
            camera_extrinsics: Default::default(),
        };

        inst.extract_camera_params();

        Ok(inst)
    }

    // Validate that the given configuration is ok.
    fn validate_config(config: &MocapManagerConfig) -> Result<()> {
        crate::wand::wand_reference_points(config.wand())
            .map_err(|e| format_err!("Invalid wand config: {}", e))?;

        Ok(())
    }


    // Re-computes the camera_intrinsics/camera_extrinsics maps.
    fn extract_camera_params(&mut self) {
        self.camera_intrinsics.clear();
        self.camera_extrinsics.clear();

        for per_cam in self.merged.per_camera() {
            let camera_id = per_cam.camera_id();
            
            if per_cam.has_intrinsics() {
                self.camera_intrinsics.insert(camera_id, CameraIntrinsicsModel::from_proto(per_cam.intrinsics()));
            }

            if per_cam.has_extrinsics() {
                self.camera_extrinsics.insert(camera_id, CameraExtrinsics::from_proto(per_cam.extrinsics()));
            }
        }
    }

    pub fn value(&self) -> &MocapManagerConfig {
        &self.merged
    }

    pub fn diff(&self) -> &MocapManagerConfig {
        &self.diff
    }

    /// Starts at 1 and increments for each update.
    pub fn revision(&self) -> u64 {
        self.revision
    }

    pub fn camera_enabled(&self, camera_id: u64) -> bool {
        let config = match self.merged.per_camera().iter().find(|c| c.camera_id() == camera_id) {
            Some(v) => v,
            None => return false
        };

        config.enabled()
    }

    pub fn num_enabled_cameras(&self) -> usize {
        let mut n = 0;

        for c in self.merged.per_camera() {
            if c.enabled() {
                n += 1;
            }
        }

        n
    }

    pub fn camera_intrinsics(&self) -> &HashMap<u64, CameraIntrinsicsModel, FastHasherBuilder> {
        &self.camera_intrinsics
    }

    pub fn camera_extrinsics(&self) -> &HashMap<u64, CameraExtrinsics, FastHasherBuilder> {
        &self.camera_extrinsics
    }

    // TODO: Ideal semantics are that all Matrix/Vector protos completely override old ones.
    pub fn merge_from(&mut self, other: &MocapManagerConfig) -> Result<()> {

        self.revision += 1;

        let (next_merged, next_diff) = self.merge_from_inner(other);

        Self::validate_config(&next_merged)?;

        self.merged = next_merged;
        self.diff = next_diff;

        self.extract_camera_params();

        Ok(())
    }

    /// Does not have 'self' so not allowed to mutate anything since it hasn't been validated yet.
    fn merge_from_inner(&self, other: &MocapManagerConfig) -> (MocapManagerConfig, MocapManagerConfig) {
        let mut other = other.clone();
        
        let mut merged = self.merged.clone();
        let mut diff = self.diff.clone();

        // Camera data merging.
        for new_cam in other.per_camera() {
            // TODO: Check non-zero camera id.

            let merged_cam = Self::existing_or_new_camera_entry(&mut merged, new_cam.camera_id());
            Self::merge_camera_entries(merged_cam, new_cam);

            let diff_cam = Self::existing_or_new_camera_entry(&mut diff, new_cam.camera_id());
            Self::merge_camera_entries(diff_cam, new_cam);
        }
        other.clear_per_camera();

        if other.has_rigid_body_tracker() {
            // Clear so that the new diff can introduce deletions.
            merged.rigid_body_tracker_mut().clear_bodies();
            diff.rigid_body_tracker_mut().clear_bodies();
            
            merged.rigid_body_tracker_mut().merge_from(other.rigid_body_tracker());
            diff.rigid_body_tracker_mut().merge_from(other.rigid_body_tracker());
        }
        other.clear_rigid_body_tracker();

        if other.has_wand() {
            // Measured wand points are replaced as a whole.
            //
            // NOTE: These are intentionally not added to the diff so they are only
            // used until the app restarts (so that users decide again whether to
            // refine the wand on each new calibration session).
            merged.wand_mut().clear_points();
            merged.wand_mut().merge_from(other.wand());
        }
        other.clear_wand();

        if other.has_skeleton_tracker() {
            merged.skeleton_tracker_mut().clear_skeletons();
            diff.skeleton_tracker_mut().clear_skeletons();

            merged.skeleton_tracker_mut().merge_from(other.skeleton_tracker());
            diff.skeleton_tracker_mut().merge_from(other.skeleton_tracker());
        }
        other.clear_skeleton_tracker();

        if other.has_initial_camera_config() {
            Self::merge_camera_settings(merged.initial_camera_config_mut(), other.initial_camera_config());
            Self::merge_camera_settings(diff.initial_camera_config_mut(), other.initial_camera_config());
        }
        other.clear_initial_camera_config();

        // Merging all other basic fields.
        merged.merge_from(&other);
        diff.merge_from(&other);

        (merged, diff)
    }

    fn merge_camera_settings(
        base: &mut MocapCameraConfigureRequest,
        settings: &MocapCameraConfigureRequest
    ) {
        let mut settings = settings.clone();
        settings.clear_frame_rate();

        if settings.has_camera_controls() {
            base.clear_camera_controls();
        }

        base.merge_from(&settings);
    }

    /// Changes the settings which all cameras use after the next restart of the app.
    /// Returns whether or not any of them changed.
    ///
    /// The frame rate is not included since the cameras should always start out stopped.
    ///
    /// NOTE: This doesn't change the revision as the settings don't affect the tracking config.
    pub fn set_camera_settings(&mut self, settings: &MocapCameraConfigureRequest) -> bool {
        let old = self.merged.initial_camera_config().clone();

        for config in [&mut self.merged, &mut self.diff] {
            Self::merge_camera_settings(config.initial_camera_config_mut(), settings);
        }

        &old != self.merged.initial_camera_config()
    }

    /// Undoes all calls to set_camera_settings(). Returns the default settings.
    pub fn reset_camera_settings(&mut self) -> &MocapCameraConfigureRequest {
        self.merged.set_initial_camera_config(self.default_camera_config.clone());
        self.diff.clear_initial_camera_config();
        &self.default_camera_config
    }

    /// Removes the extrinsics of all cameras except the given ones.
    ///
    /// Every calibration defines a new world frame, so older extrinsics can't be used with it.
    pub fn retain_camera_extrinsics(&mut self, camera_ids: &[u64]) {
        self.revision += 1;

        for config in [&mut self.merged, &mut self.diff] {
            for c in config.per_camera_mut() {
                if !camera_ids.contains(&c.camera_id()) {
                    c.clear_extrinsics();
                }
            }
        }

        self.extract_camera_params();
    }

    fn existing_or_new_camera_entry(
        config: &mut MocapManagerConfig, camera_id: u64
    ) -> &mut MocapPerCameraConfig {
        for i in 0..config.per_camera().len() {
            if config.per_camera()[i].camera_id() == camera_id {
                return &mut config.per_camera_mut()[i];
            }
        }

        let c = config.new_per_camera();
        c.set_camera_id(camera_id);
        c
    }

    fn merge_camera_entries(base: &mut MocapPerCameraConfig, diff: &MocapPerCameraConfig) {
        if diff.has_intrinsics() {
            base.set_intrinsics(diff.intrinsics().clone());
        }
        if diff.has_extrinsics() {
            base.set_extrinsics(diff.extrinsics().clone());
        }
        if diff.has_enabled() {
            base.set_enabled(diff.enabled());
        }
    }
}

impl Deref for ManagerConfigContainer {
    type Target = MocapManagerConfig;

    fn deref(&self) -> &Self::Target {
        &self.merged
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn camera_settings_can_be_reset() -> Result<()> {
        let mut base = MocapManagerConfig::default();
        base.initial_camera_config_mut().set_exposure_micros(250u32);
        base.initial_camera_config_mut().set_strobe_power(0.2);
        let mut config = ManagerConfigContainer::create(&base)?;

        let mut settings = MocapCameraConfigureRequest::default();
        settings.set_strobe_power(0.0);
        settings.set_exposure_micros(100u32);
        assert!(config.set_camera_settings(&settings));
        assert!(!config.set_camera_settings(&settings));
        assert_eq!(config.value().initial_camera_config().exposure_micros(), 100);
        assert_eq!(config.value().initial_camera_config().strobe_power(), 0.0);

        // Same as restarting the app.
        let mut restarted = ManagerConfigContainer::create(&base)?;
        restarted.merge_from(config.diff())?;
        assert_eq!(restarted.value().initial_camera_config(), config.value().initial_camera_config());

        assert_eq!(restarted.reset_camera_settings(), base.initial_camera_config());
        assert_eq!(restarted.value().initial_camera_config(), base.initial_camera_config());
        assert!(!restarted.diff().has_initial_camera_config());

        Ok(())
    }

    #[test]
    fn old_extrinsics_are_removed() {
        let mut config = ManagerConfigContainer::create(&MocapManagerConfig::default()).unwrap();

        let mut patch = MocapManagerConfig::default();
        for id in 1..=2 {
            let c = patch.new_per_camera();
            c.set_camera_id(id as u64);
            c.set_enabled(true);
            c.set_extrinsics(CameraExtrinsics::default().to_proto());
        }
        config.merge_from(&patch).unwrap();

        config.retain_camera_extrinsics(&[2]);

        assert_eq!(config.camera_extrinsics().keys().cloned().collect::<Vec<_>>(), vec![2]);
        for c in config.diff().per_camera() {
            assert_eq!(c.has_extrinsics(), c.camera_id() == 2);
            assert!(c.enabled());
        }
    }
}
