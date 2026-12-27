//! Fast version of NonLinearSolver::solve() for large bundle adjustments.
//!
//! Takes the same Levenberg-Marquardt steps as the generic solver, but uses what
//! is known about bundle adjustments:
//! - The gradients are calculated exactly instead of by finite differences.
//! - Two objects never share a residual. So the (6x6) pose of every object can be
//!   eliminated on its own (Schur complement), and only a small dense system over
//!   the cameras (and shared points) is left.
//! - All of the work per object is split across threads.
//!
//! The result doesn't depend on the number of threads as the objects are always
//! split into the same chunks and those are summed up in the same order.

use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::mpsc;
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use math::matrix::axis_angle::*;
use math::matrix::{vec3d, Matrix3d, Vector3d};

use crate::solver::*;

/// Number of parameters of a camera (rotation, translation, intrinsics).
///
/// Shared points are also grouped into blocks of this size (4 points each).
const BLOCK_LEN: usize = 12;

/// Number of parameters of an object (rotation, translation).
const POSE_LEN: usize = 6;

const POINTS_PER_BLOCK: usize = BLOCK_LEN / 3;

/// Must not depend on the machine (see above).
const NUM_CHUNKS: usize = 24;

const MAX_THREADS: usize = 8;

/// How long idle threads actively wait for more work before going to sleep.
const SPIN_TIME: Duration = Duration::from_micros(50);

/// If the dampening is at least this large, steps are approximated as gradient
/// descent (same as in NonLinearSolver::calculate_step()).
const GRADIENT_DESCENT_DAMPENING: f64 = 1000.0;

type Vec3 = [f64; 3];
type Mat3 = [[f64; 3]; 3];
type Block = [f64; BLOCK_LEN];
type Pose = [f64; POSE_LEN];

pub(crate) struct FastPoint {
    /// Position in the object's frame. Ignored if there is a shared point.
    pub point_3d: Vec3,
    pub shared_point_idx: usize,
    pub point_2d: [f64; 2],
}

pub(crate) struct FastView {
    pub object_idx: usize,
    pub camera_idx: usize,
    pub points: Vec<FastPoint>,
}

pub(crate) struct FastProblem {
    /// Rotation, translation and intrinsics of all cameras followed by the
    /// shared points (padded to a multiple of BLOCK_LEN).
    pub blocks: Vec<Block>,
    /// Which of the values in 'blocks' may change.
    pub free: Vec<[bool; BLOCK_LEN]>,
    pub num_cameras: usize,

    /// Whether all points or none of the points are shared.
    pub has_shared_points: bool,

    pub objects: Vec<Pose>,
    /// Sorted by the object index. Has each camera at most once per object.
    pub views: Vec<FastView>,

    pub min_error: f64,
    pub max_iters: usize,
}

pub(crate) struct FastSolution {
    pub blocks: Vec<Block>,
    pub objects: Vec<Pose>,
    pub error_sum: f64,
    pub iterations: usize,
}

/// Everything which is needed about a camera to project points.
struct CameraState {
    rotation: Mat3,
    translation: Vec3,
    intrinsics: [f64; 6],
}

/// Coupling between an object and one block. All matrices are row-major.
struct Coupling {
    block_idx: usize,

    /// J_object^T J_block
    e: [Block; POSE_LEN],

    /// L^-1 e
    y: [Block; POSE_LEN],
}

struct ObjectState {
    params: Pose,
    next_params: Pose,

    views: std::ops::Range<usize>,

    /// J_object^T J_object
    v: [Pose; POSE_LEN],
    /// J_object^T error
    g: Pose,

    /// Cholesky decomposition of the dampened 'v'.
    l: [Pose; POSE_LEN],
    /// L^-1 g
    y_g: Pose,

    /// One per view in the same order (so increasing by block index). If there
    /// are shared points, then their blocks follow.
    couplings: Vec<Coupling>,
}

/// Dense symmetric matrix consisting of BLOCK_LEN sized blocks. Only the blocks
/// in the lower triangle are used.
struct BlockMatrix {
    num_blocks: usize,
    data: Vec<[Block; BLOCK_LEN]>,
}

impl BlockMatrix {
    fn new(num_blocks: usize) -> Self {
        Self { num_blocks, data: vec![[[0.0; BLOCK_LEN]; BLOCK_LEN]; num_blocks * num_blocks] }
    }

    fn clear(&mut self) {
        self.data.fill([[0.0; BLOCK_LEN]; BLOCK_LEN]);
    }

    fn block_mut(&mut self, row: usize, col: usize) -> &mut [Block; BLOCK_LEN] {
        debug_assert!(col <= row);
        &mut self.data[row * self.num_blocks + col]
    }

    fn add(&mut self, other: &Self, scale: f64) {
        for row in 0..self.num_blocks {
            for col in 0..=row {
                let i = row * self.num_blocks + col;
                for (a, b) in self.data[i].iter_mut().zip(&other.data[i]) {
                    axpy(scale, b, a);
                }
            }
        }
    }

    fn diagonal(&self, i: usize) -> f64 {
        let b = i / BLOCK_LEN;
        self.data[b * self.num_blocks + b][i % BLOCK_LEN][i % BLOCK_LEN]
    }

    fn set_diagonal(&mut self, i: usize, value: f64) {
        let b = i / BLOCK_LEN;
        self.data[b * self.num_blocks + b][i % BLOCK_LEN][i % BLOCK_LEN] = value;
    }
}

/// Gradients of a few residuals which all have the same camera and object.
///
/// Summing up multiple rows at a time is much faster as the sums can stay in registers.
struct JacobianRows {
    len: usize,
    camera: [Block; Self::MAX_LEN],
    object: [Pose; Self::MAX_LEN],
    error: [f64; Self::MAX_LEN],
}

impl JacobianRows {
    /// 2 rows for each of the 4 markers of a wand.
    const MAX_LEN: usize = 8;

    fn new() -> Self {
        Self {
            len: 0,
            camera: [[0.0; BLOCK_LEN]; Self::MAX_LEN],
            object: [[0.0; POSE_LEN]; Self::MAX_LEN],
            error: [0.0; Self::MAX_LEN],
        }
    }

    fn clear(&mut self) {
        self.len = 0;
    }

    fn is_full(&self) -> bool {
        self.len == Self::MAX_LEN
    }

    #[inline(always)]
    fn push(&mut self, camera: &Block, object: &Pose, error: f64) {
        self.camera[self.len] = *camera;
        self.object[self.len] = *object;
        self.error[self.len] = error;
        self.len += 1;
    }

    /// Adds the products of all rows to the outputs.
    fn accumulate(
        &self, h: &mut [Block; BLOCK_LEN], g: &mut Block, e: &mut [Block; POSE_LEN],
        v: &mut [Pose; POSE_LEN], object_g: &mut Pose
    ) {
        let camera = &self.camera[0..self.len];
        let object = &self.object[0..self.len];
        let error = &self.error[0..self.len];

        for (i, out) in h.iter_mut().enumerate() {
            let mut sum = *out;
            for row in camera {
                axpy(row[i], row, &mut sum);
            }
            *out = sum;
        }
        for (i, out) in e.iter_mut().enumerate() {
            let mut sum = *out;
            for (camera_row, object_row) in camera.iter().zip(object) {
                axpy(object_row[i], camera_row, &mut sum);
            }
            *out = sum;
        }
        for (i, out) in v.iter_mut().enumerate() {
            let mut sum = *out;
            for row in object {
                axpy(row[i], row, &mut sum);
            }
            *out = sum;
        }
        for ((camera_row, object_row), error) in camera.iter().zip(object).zip(error) {
            axpy(*error, camera_row, g);
            axpy(*error, object_row, object_g);
        }
    }
}

/// Work on a fixed subset of the objects.
struct Chunk {
    objects: Vec<ObjectState>,

    // Outputs of linearizing at the current parameters.
    h: BlockMatrix,
    g: Vec<Block>,

    // Outputs of eliminating the objects: Sum of (Y^T Y) and (Y^T y_g).
    s: BlockMatrix,
    s_g: Vec<Block>,
    /// Whether any of the objects couldn't be eliminated.
    singular: bool,

    error_sum: f64,
}

enum JobKind {
    /// Only calculates the errors at the current parameters.
    Start { cameras: Vec<CameraState>, blocks: Vec<Block> },

    /// Calculates J^T J. Starts with switching to the parameters of the last
    /// Step if there was one.
    Linearize { cameras: Vec<CameraState>, blocks: Vec<Block>, use_next: bool, dampening: f64 },

    /// Redoes the elimination of the objects with another dampening.
    Eliminate { dampening: f64 },

    /// Calculates the next object parameters and the errors with them. If the
    /// step for the blocks is missing, then the objects also don't move.
    Step { block_steps: Option<Vec<Block>>, cameras: Vec<CameraState>, blocks: Vec<Block>, dampening: f64 },
}

struct Job {
    kind: JobKind,
    next_chunk: AtomicUsize,
    num_done: AtomicUsize,
}

impl Job {
    fn work(&self, problem: &FastProblem, chunks: &[Mutex<Chunk>]) {
        loop {
            let i = self.next_chunk.fetch_add(1, Ordering::Relaxed);
            if i >= chunks.len() {
                return;
            }
            chunks[i].lock().unwrap().run(problem, &self.kind);
            self.num_done.fetch_add(1, Ordering::Release);
        }
    }
}

impl FastProblem {
    pub fn solve(&self) -> FastSolution {
        let num_threads = std::thread::available_parallelism()
            .map(|n| n.get() / 2).unwrap_or(1).clamp(1, MAX_THREADS);
        self.solve_with_threads(num_threads)
    }

    fn solve_with_threads(&self, num_threads: usize) -> FastSolution {
        let chunks = self.create_chunks();

        std::thread::scope(|scope| {
            // NOTE: The threads stop once the senders are dropped.
            let mut workers = vec![];
            for _ in 1..num_threads {
                let (sender, receiver) = mpsc::channel::<Arc<Job>>();
                let chunks = &chunks;
                scope.spawn(move || {
                    while let Some(job) = receive(&receiver) {
                        job.work(self, chunks);
                    }
                });
                workers.push(sender);
            }

            let run = |kind: JobKind| {
                let job = Arc::new(Job {
                    kind,
                    next_chunk: AtomicUsize::new(0),
                    num_done: AtomicUsize::new(0),
                });
                for worker in &workers {
                    let _ = worker.send(job.clone());
                }
                job.work(self, &chunks);

                let mut spins = 0;
                while job.num_done.load(Ordering::Acquire) < chunks.len() {
                    spins += 1;
                    if spins < 1000 {
                        std::hint::spin_loop();
                    } else {
                        std::thread::yield_now();
                    }
                }
            };

            self.solve_inner(&chunks, &run)
        })
    }

    /// This has the same control flow as NonLinearSolver::solve().
    fn solve_inner(&self, chunks: &[Mutex<Chunk>], run: &dyn Fn(JobKind)) -> FastSolution {
        let error_sum = || chunks.iter().map(|c| c.lock().unwrap().error_sum).sum::<f64>();

        let mut blocks = self.blocks.clone();
        run(JobKind::Start { cameras: self.camera_states(&blocks), blocks: blocks.clone() });
        let mut current_error = error_sum();

        let mut dampening: f64 = 0.01;
        let mut dampening_is_clamped = false;
        let mut last_made_progress = true;

        let mut system = ReducedSystem::new(self.blocks.len());
        let mut linearized = false;
        let mut has_next = false;

        let mut iterations = 0;
        while iterations < self.max_iters && (last_made_progress || !dampening_is_clamped) {
            iterations += 1;

            if current_error <= self.min_error {
                break;
            }

            // After a bad step the parameters are still the same, so J^T J can be reused.
            // Only the elimination has to be redone as it depends on the dampening.
            if !linearized {
                run(JobKind::Linearize {
                    cameras: self.camera_states(&blocks),
                    blocks: blocks.clone(),
                    use_next: has_next,
                    dampening
                });
                system.update(chunks);
                linearized = true;
            } else if dampening < GRADIENT_DESCENT_DAMPENING {
                run(JobKind::Eliminate { dampening });
            }

            // First solve for the steps of the cameras and shared points. The steps of
            // the objects are then calculated from those in JobKind::Step.
            let block_steps = system.calculate_step(self, chunks, dampening);
            let mut next_blocks = blocks.clone();
            if let Some(steps) = &block_steps {
                self.apply_block_steps(steps, &mut next_blocks);
            }

            run(JobKind::Step {
                block_steps,
                cameras: self.camera_states(&next_blocks),
                blocks: next_blocks.clone(),
                dampening
            });
            let next_error = error_sum();

            let good = next_error.is_finite() &&
                ((next_error - current_error) / current_error) <= -MIN_IMPROVEMENT_PERCENTAGE;

            // After a good step, trust the linearization more and take larger steps.
            // Otherwise the step is dropped and a smaller one is tried next.
            dampening = if good { dampening / 2.0 } else { dampening * 10.0 };
            let clamped_dampening = dampening.min(10_000_000.0).max(0.0000001);
            dampening_is_clamped = clamped_dampening != dampening;
            dampening = clamped_dampening;

            last_made_progress = good;
            if good {
                blocks = next_blocks;
                current_error = next_error;
                has_next = true;
                linearized = false;
            }
        }

        // 'has_next && !linearized' means that the last step was good but was not
        // switched to yet.
        let mut objects = vec![];
        for chunk in chunks {
            for object in &chunk.lock().unwrap().objects {
                objects.push(if has_next && !linearized { object.next_params } else { object.params });
            }
        }

        FastSolution { blocks, objects, error_sum: current_error, iterations }
    }

    fn create_chunks(&self) -> Vec<Mutex<Chunk>> {
        let num_blocks = self.blocks.len();

        let mut objects = vec![];
        let mut start = 0;
        for (object_idx, params) in self.objects.iter().enumerate() {
            let mut end = start;
            while end < self.views.len() && self.views[end].object_idx == object_idx {
                end += 1;
            }

            let mut couplings = vec![];
            let mut add = |block_idx| {
                couplings.push(Coupling {
                    block_idx,
                    e: [[0.0; BLOCK_LEN]; POSE_LEN],
                    y: [[0.0; BLOCK_LEN]; POSE_LEN],
                });
            };
            for view in &self.views[start..end] {
                add(view.camera_idx);
            }
            for block_idx in self.num_cameras..num_blocks {
                add(block_idx);
            }
            assert!(couplings.windows(2).all(|w| w[0].block_idx < w[1].block_idx));

            objects.push(ObjectState {
                params: *params,
                next_params: *params,
                views: start..end,
                v: [[0.0; POSE_LEN]; POSE_LEN],
                g: [0.0; POSE_LEN],
                l: [[0.0; POSE_LEN]; POSE_LEN],
                y_g: [0.0; POSE_LEN],
                couplings,
            });
            start = end;
        }
        assert_eq!(start, self.views.len());

        let chunk_len = objects.len().div_ceil(NUM_CHUNKS).max(1);
        let mut chunks = vec![];
        let mut objects = objects.into_iter().peekable();
        while objects.peek().is_some() {
            chunks.push(Mutex::new(Chunk {
                objects: objects.by_ref().take(chunk_len).collect(),
                h: BlockMatrix::new(num_blocks),
                g: vec![[0.0; BLOCK_LEN]; num_blocks],
                s: BlockMatrix::new(num_blocks),
                s_g: vec![[0.0; BLOCK_LEN]; num_blocks],
                singular: false,
                error_sum: 0.0,
            }));
        }
        chunks
    }

    fn camera_states(&self, blocks: &[Block]) -> Vec<CameraState> {
        blocks[0..self.num_cameras].iter().map(|b| CameraState {
            rotation: rotation_matrix(&b[0..3]),
            translation: [b[3], b[4], b[5]],
            intrinsics: [b[6], b[7], b[8], b[9], b[10], b[11]],
        }).collect()
    }

    fn apply_block_steps(&self, steps: &[Block], blocks: &mut [Block]) {
        for (i, (block, step)) in blocks.iter_mut().zip(steps).enumerate() {
            let mut first_linear = 0;
            if i < self.num_cameras {
                // Also normalizes the rotation, so must not touch frozen ones.
                if self.free[i][0] {
                    rotate_params(&step[0..3], &mut block[0..3]);
                }
                first_linear = 3;
            }
            for j in first_linear..BLOCK_LEN {
                if self.free[i][j] {
                    block[j] += step[j];
                }
            }
        }
    }

    fn point_position<'a>(&self, point: &'a FastPoint, blocks: &'a [Block]) -> Vec3 {
        if self.has_shared_points {
            let block = &blocks[self.num_cameras + point.shared_point_idx / POINTS_PER_BLOCK];
            let i = 3 * (point.shared_point_idx % POINTS_PER_BLOCK);
            [block[i], block[i + 1], block[i + 2]]
        } else {
            point.point_3d
        }
    }
}

/// System over all blocks which is left after eliminating the objects.
struct ReducedSystem {
    /// J^T J (without dampening) and J^T error of only the blocks.
    h: BlockMatrix,
    g: Vec<Block>,
}

impl ReducedSystem {
    fn new(num_blocks: usize) -> Self {
        Self { h: BlockMatrix::new(num_blocks), g: vec![[0.0; BLOCK_LEN]; num_blocks] }
    }

    fn update(&mut self, chunks: &[Mutex<Chunk>]) {
        self.h.clear();
        self.g.fill([0.0; BLOCK_LEN]);
        for chunk in chunks {
            let chunk = chunk.lock().unwrap();
            self.h.add(&chunk.h, 1.0);
            for (a, b) in self.g.iter_mut().zip(&chunk.g) {
                axpy(1.0, b, a);
            }
        }
    }

    /// Returns none if there is no solution.
    fn calculate_step(
        &self, problem: &FastProblem, chunks: &[Mutex<Chunk>], dampening: f64
    ) -> Option<Vec<Block>> {
        let num_blocks = self.g.len();
        let is_free = |i: usize| problem.free[i / BLOCK_LEN][i % BLOCK_LEN];

        if dampening >= GRADIENT_DESCENT_DAMPENING {
            let mut out = vec![[0.0; BLOCK_LEN]; num_blocks];
            for i in (0..num_blocks * BLOCK_LEN).filter(|i| is_free(*i)) {
                out[i / BLOCK_LEN][i % BLOCK_LEN] =
                    self.g[i / BLOCK_LEN][i % BLOCK_LEN] / (self.h.diagonal(i) * dampening);
            }
            return Some(out);
        }

        // With H, V, E = J^T J of the blocks, of the objects and between both, the
        // step x of the blocks is the solution of
        //   (H - E^T V^-1 E) x = g - E^T V^-1 g_object
        // The chunks already calculated the parts which are subtracted.
        let mut s = BlockMatrix::new(num_blocks);
        s.add(&self.h, 1.0);
        for i in 0..num_blocks * BLOCK_LEN {
            // The gradients of frozen parameters are always zero, so this gives
            // them a step of zero.
            s.set_diagonal(i, if is_free(i) { s.diagonal(i) * (1.0 + dampening) } else { 1.0 });
        }

        let mut g = self.g.clone();
        for chunk in chunks {
            let chunk = chunk.lock().unwrap();
            if chunk.singular {
                return None;
            }
            s.add(&chunk.s, -1.0);
            for (a, b) in g.iter_mut().zip(&chunk.s_g) {
                axpy(-1.0, b, a);
            }
        }

        // Expand into a normal row-major matrix.
        let n = num_blocks * BLOCK_LEN;
        let mut a = vec![0.0; n * n];
        for row in 0..n {
            for col_block in 0..=(row / BLOCK_LEN) {
                let start = row * n + col_block * BLOCK_LEN;
                a[start..(start + BLOCK_LEN)].copy_from_slice(
                    &s.data[(row / BLOCK_LEN) * num_blocks + col_block][row % BLOCK_LEN]);
            }
        }

        let mut x = g.concat();
        if !solve_cholesky(&mut a, &mut x) {
            return None;
        }

        Some(x.chunks_exact(BLOCK_LEN).map(|v| v.try_into().unwrap()).collect())
    }
}

impl Chunk {
    fn run(&mut self, problem: &FastProblem, kind: &JobKind) {
        match kind {
            JobKind::Start { cameras, blocks } => {
                self.calculate_errors(problem, cameras, blocks);
            }
            JobKind::Linearize { cameras, blocks, use_next, dampening } => {
                if *use_next {
                    for object in &mut self.objects {
                        object.params = object.next_params;
                    }
                }
                self.linearize(problem, cameras, blocks);
                if *dampening < GRADIENT_DESCENT_DAMPENING {
                    self.eliminate(*dampening);
                }
            }
            JobKind::Eliminate { dampening } => self.eliminate(*dampening),
            JobKind::Step { block_steps, cameras, blocks, dampening } => {
                self.step(block_steps.as_deref(), *dampening);
                self.calculate_errors(problem, cameras, blocks);
            }
        }
    }

    /// Uses the 'next_params' of the objects.
    fn calculate_errors(&mut self, problem: &FastProblem, cameras: &[CameraState], blocks: &[Block]) {
        self.error_sum = 0.0;
        for object in &self.objects {
            let object_rotation = rotation_matrix(&object.next_params[0..3]);
            let object_translation = [object.next_params[3], object.next_params[4], object.next_params[5]];

            for view in &problem.views[object.views.clone()] {
                let camera = &cameras[view.camera_idx];
                let [fx, fy, cx, cy, k1, k2] = camera.intrinsics;

                for point in &view.points {
                    let p = add(&mul(&object_rotation, &problem.point_position(point, blocks)), &object_translation);
                    let p = add(&mul(&camera.rotation, &p), &camera.translation);

                    let z_inv = 1.0 / p[2];
                    let (u, v) = (p[0] * z_inv, p[1] * z_inv);
                    let r2 = u * u + v * v;
                    let d = 1.0 + k1 * r2 + k2 * (r2 * r2);
                    let error_x = point.point_2d[0] - (u * d * fx + cx);
                    let error_y = point.point_2d[1] - (v * d * fy + cy);
                    self.error_sum += error_x * error_x + error_y * error_y;
                }
            }
        }
    }

    /// Calculates the gradients of all projected points and adds them to J^T J and
    /// J^T error. J itself is never stored as it would be very large.
    fn linearize(&mut self, problem: &FastProblem, cameras: &[CameraState], blocks: &[Block]) {
        self.h.clear();
        self.g.fill([0.0; BLOCK_LEN]);

        let mut rows = JacobianRows::new();

        for object in &mut self.objects {
            let object_rotation = rotation_matrix(&object.params[0..3]);
            let object_translation = [object.params[3], object.params[4], object.params[5]];

            object.v = [[0.0; POSE_LEN]; POSE_LEN];
            object.g = [0.0; POSE_LEN];

            let views = &problem.views[object.views.clone()];
            let (view_couplings, shared_couplings) = object.couplings.split_at_mut(views.len());
            for coupling in shared_couplings.iter_mut() {
                coupling.e = [[0.0; BLOCK_LEN]; POSE_LEN];
            }

            for (view, coupling) in views.iter().zip(view_couplings) {
                let camera = &cameras[view.camera_idx];
                let [fx, fy, cx, cy, k1, k2] = camera.intrinsics;

                // 1 for free parameters, otherwise 0.
                let mut mask = [0.0; BLOCK_LEN];
                for (m, free) in mask.iter_mut().zip(&problem.free[view.camera_idx]) {
                    *m = if *free { 1.0 } else { 0.0 };
                }

                coupling.e = [[0.0; BLOCK_LEN]; POSE_LEN];
                rows.clear();
                for point in &view.points {
                    if rows.is_full() {
                        rows.accumulate(
                            self.h.block_mut(view.camera_idx, view.camera_idx), &mut self.g[view.camera_idx],
                            &mut coupling.e, &mut object.v, &mut object.g);
                        rows.clear();
                    }

                    // Object frame (rotated) -> world -> camera frame (rotated) -> camera.
                    let p1 = mul(&object_rotation, &problem.point_position(point, blocks));
                    let p2 = mul(&camera.rotation, &add(&p1, &object_translation));
                    let p3 = add(&p2, &camera.translation);

                    let z_inv = 1.0 / p3[2];
                    let (u, v) = (p3[0] * z_inv, p3[1] * z_inv);
                    let r2 = u * u + v * v;
                    let r4 = r2 * r2;
                    let d = 1.0 + k1 * r2 + k2 * r4;

                    // Gradients of 'u * d' and 'v * d' w.r.t. (u, v)
                    let k = 2.0 * (k1 + 2.0 * k2 * r2);
                    let d_u = [d + u * u * k, u * v * k];
                    let d_v = [u * v * k, d + v * v * k];

                    for (f, grad, error, intrinsics_grad) in [
                        (
                            fx, d_u, point.point_2d[0] - (u * d * fx + cx),
                            [u * d, 0.0, 1.0, 0.0, fx * u * r2, fx * u * r4]
                        ),
                        (
                            fy, d_v, point.point_2d[1] - (v * d * fy + cy),
                            [0.0, v * d, 0.0, 1.0, fy * v * r2, fy * v * r4]
                        ),
                    ] {
                        // Gradient w.r.t. the point in the camera / world frame.
                        let s = f * z_inv;
                        let a = [grad[0] * s, grad[1] * s, -(grad[0] * u + grad[1] * v) * s];
                        let b = mul_transposed(&camera.rotation, &a);

                        // Rotating by a small w moves a point p by (w x p).
                        let a_r = cross(&p2, &a);
                        let b_r = cross(&p1, &b);

                        let mut j_camera = [
                            a_r[0], a_r[1], a_r[2], a[0], a[1], a[2],
                            intrinsics_grad[0], intrinsics_grad[1], intrinsics_grad[2],
                            intrinsics_grad[3], intrinsics_grad[4], intrinsics_grad[5],
                        ];
                        for (j, m) in j_camera.iter_mut().zip(&mask) {
                            *j *= *m;
                        }
                        let j_object = [b_r[0], b_r[1], b_r[2], b[0], b[1], b[2]];

                        rows.push(&j_camera, &j_object, error);

                        if problem.has_shared_points {
                            let shared_idx = point.shared_point_idx / POINTS_PER_BLOCK;
                            let block_idx = problem.num_cameras + shared_idx;
                            let offset = 3 * (point.shared_point_idx % POINTS_PER_BLOCK);
                            let c = mul_transposed(&object_rotation, &b);

                            for i in 0..3 {
                                if !problem.free[block_idx][offset + i] {
                                    continue;
                                }
                                let row = offset + i;
                                axpy(c[i], &j_camera, &mut self.h.block_mut(block_idx, view.camera_idx)[row]);
                                for j in 0..3 {
                                    if problem.free[block_idx][offset + j] {
                                        self.h.block_mut(block_idx, block_idx)[row][offset + j] += c[i] * c[j];
                                    }
                                }
                                self.g[block_idx][row] += c[i] * error;
                                for j in 0..POSE_LEN {
                                    shared_couplings[shared_idx].e[j][row] += j_object[j] * c[i];
                                }
                            }
                        }
                    }
                }

                rows.accumulate(
                    self.h.block_mut(view.camera_idx, view.camera_idx), &mut self.g[view.camera_idx],
                    &mut coupling.e, &mut object.v, &mut object.g);
            }
        }
    }

    /// Calculates how much each object changes the system over the blocks.
    ///
    /// With V = L L^T and Y = L^-1 E, the matrix E^T V^-1 E is just Y^T Y, so V never
    /// has to be inverted.
    fn eliminate(&mut self, dampening: f64) {
        self.s.clear();
        self.s_g.fill([0.0; BLOCK_LEN]);
        self.singular = false;

        for object in &mut self.objects {
            // Cholesky decomposition of the dampened object block.
            let l = &mut object.l;
            for i in 0..POSE_LEN {
                for j in 0..=i {
                    let mut sum = object.v[i][j];
                    if i == j {
                        sum *= 1.0 + dampening;
                    }
                    for k in 0..j {
                        sum -= l[i][k] * l[j][k];
                    }
                    if i == j {
                        if !(sum > 0.0) {
                            self.singular = true;
                            return;
                        }
                        l[i][i] = sum.sqrt();
                    } else {
                        l[i][j] = sum / l[j][j];
                    }
                }
            }

            for i in 0..POSE_LEN {
                let mut sum = object.g[i];
                for k in 0..i {
                    sum -= l[i][k] * object.y_g[k];
                }
                object.y_g[i] = sum / l[i][i];
            }

            for coupling in &mut object.couplings {
                for i in 0..POSE_LEN {
                    let (done, rest) = coupling.y.split_at_mut(i);
                    let row = &mut rest[0];
                    *row = coupling.e[i];
                    for k in 0..i {
                        axpy(-l[i][k], &done[k], row);
                    }
                    let scale = 1.0 / l[i][i];
                    for v in row {
                        *v *= scale;
                    }
                }
            }

            for (i, a) in object.couplings.iter().enumerate() {
                let g = &mut self.s_g[a.block_idx];
                for k in 0..POSE_LEN {
                    axpy(object.y_g[k], &a.y[k], g);
                }

                for b in &object.couplings[0..=i] {
                    let out = &mut self.s.data[a.block_idx * self.s.num_blocks + b.block_idx];
                    for (row, out) in out.iter_mut().enumerate() {
                        let mut sum = *out;
                        for k in 0..POSE_LEN {
                            axpy(a.y[k][row], &b.y[k], &mut sum);
                        }
                        *out = sum;
                    }
                }
            }
        }
    }

    /// Calculates the 'next_params' of the objects.
    fn step(&mut self, block_steps: Option<&[Block]>, dampening: f64) {
        for object in &mut self.objects {
            object.next_params = object.params;

            // Even if there was no solution, the generic solver applies the
            // (zero) step to the rotation.
            let mut x = [0.0; POSE_LEN];
            if let Some(block_steps) = block_steps {
                if dampening >= GRADIENT_DESCENT_DAMPENING {
                    for i in 0..POSE_LEN {
                        x[i] = object.g[i] / (object.v[i][i] * dampening);
                    }
                } else {
                    // The steps of the blocks are known now, so what is left is a small
                    // system per object: L L^T x = g - E * block_steps
                    x = object.y_g;
                    for coupling in &object.couplings {
                        let step = &block_steps[coupling.block_idx];
                        for i in 0..POSE_LEN {
                            x[i] -= dot(&coupling.y[i], step);
                        }
                    }
                    for i in (0..POSE_LEN).rev() {
                        for k in (i + 1)..POSE_LEN {
                            x[i] -= object.l[k][i] * x[k];
                        }
                        x[i] /= object.l[i][i];
                    }
                }
            }

            rotate_params(&x[0..3], &mut object.next_params[0..3]);
            for i in 3..POSE_LEN {
                object.next_params[i] += x[i];
            }
        }
    }
}

fn receive<T>(receiver: &mpsc::Receiver<T>) -> Option<T> {
    let start = Instant::now();
    loop {
        match receiver.try_recv() {
            Ok(v) => return Some(v),
            Err(mpsc::TryRecvError::Disconnected) => return None,
            Err(mpsc::TryRecvError::Empty) => {}
        }
        if start.elapsed() > SPIN_TIME {
            return receiver.recv().ok();
        }
        std::hint::spin_loop();
    }
}

/// Solves 'a x = b' in place where 'a' is a positive definite row-major matrix (only the
/// lower triangle is used). Returns false if there is no solution.
fn solve_cholesky(a: &mut [f64], b: &mut [f64]) -> bool {
    let n = b.len();

    for i in 0..n {
        let (done, rest) = a.split_at_mut(i * n);
        let row_i = &mut rest[0..n];
        for j in 0..i {
            let row_j = &done[(j * n)..(j * n + n)];
            row_i[j] = (row_i[j] - dot(&row_i[0..j], &row_j[0..j])) / row_j[j];
        }
        let d = row_i[i] - dot(&row_i[0..i], &row_i[0..i]);
        if !(d > 0.0) {
            return false;
        }
        row_i[i] = d.sqrt();
        b[i] = (b[i] - dot(&row_i[0..i], &b[0..i])) / row_i[i];
    }

    for i in (0..n).rev() {
        b[i] /= a[i * n + i];
        let v = b[i];
        for k in 0..i {
            b[k] -= a[i * n + k] * v;
        }
    }

    true
}

/// out += scale * x
#[inline(always)]
fn axpy<const N: usize>(scale: f64, x: &[f64; N], out: &mut [f64; N]) {
    for i in 0..N {
        out[i] = mul_add(scale, x[i], out[i]);
    }
}

/// a * b + c
#[inline(always)]
fn mul_add(a: f64, b: f64, c: f64) -> f64 {
    // Without support by the CPU, f64::mul_add() is a very slow function call.
    if cfg!(target_feature = "fma") {
        a.mul_add(b, c)
    } else {
        a * b + c
    }
}

/// Sums up 4 independent lanes as the compiler isn't allowed to reorder additions.
#[inline(always)]
fn dot(a: &[f64], b: &[f64]) -> f64 {
    let mut lanes = [0.0; 4];
    let (a_chunks, b_chunks) = (a.chunks_exact(4), b.chunks_exact(4));
    let mut sum = 0.0;
    for (x, y) in a_chunks.remainder().iter().zip(b_chunks.remainder()) {
        sum += x * y;
    }
    for (x, y) in a_chunks.zip(b_chunks) {
        for i in 0..4 {
            lanes[i] = mul_add(x[i], y[i], lanes[i]);
        }
    }
    sum + (lanes[0] + lanes[1]) + (lanes[2] + lanes[3])
}

#[inline(always)]
fn add(a: &Vec3, b: &Vec3) -> Vec3 {
    [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
}

#[inline(always)]
fn cross(a: &Vec3, b: &Vec3) -> Vec3 {
    [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
}

#[inline(always)]
fn mul(m: &Mat3, v: &Vec3) -> Vec3 {
    let row = |i: usize| m[i][0] * v[0] + m[i][1] * v[1] + m[i][2] * v[2];
    [row(0), row(1), row(2)]
}

#[inline(always)]
fn mul_transposed(m: &Mat3, v: &Vec3) -> Vec3 {
    let col = |i: usize| m[0][i] * v[0] + m[1][i] * v[1] + m[2][i] * v[2];
    [col(0), col(1), col(2)]
}

fn rotation_matrix(axis_angle: &[f64]) -> Mat3 {
    let m: Matrix3d = from_axis_angle(&vec3d(axis_angle[0], axis_angle[1], axis_angle[2]));
    let mut out = [[0.0; 3]; 3];
    for i in 0..3 {
        for j in 0..3 {
            out[i][j] = m[(i, j)];
        }
    }
    out
}

fn rotate_params(step: &[f64], params: &mut [f64]) {
    AxisAngleParameterBlock::default().update(step, params);
}
