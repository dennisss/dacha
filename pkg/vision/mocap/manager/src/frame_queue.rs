//! Groups the results received from all the cameras by frame timestamp.

use std::collections::{HashMap, VecDeque};
use std::time::{Duration, Instant};

use common::hash::FastHasherBuilder;

/// Max amount of time by which a camera can be ahead of the median camera.
/// Must be less than one frame at the highest supported frame rate (119 fps).
const MAX_AHEAD_NANOS: i128 = 6_000_000;

/// Only cameras which sent a frame within this time are used to calculate the median.
const ALIVE_TIMEOUT: Duration = Duration::from_secs(1);

const CLOCK_INTERVAL: Duration = Duration::from_millis(500);

/// If every frame was rejected as late for this long, assume that the camera clocks were
/// changed and start over.
const RESTART_TIMEOUT: Duration = Duration::from_millis(300);

pub struct FrameEntry<T> {
    pub timestamp: u64,

    /// Local time at which the first result for this frame was received.
    pub first_received: Instant,

    pub results: HashMap<u64, T, FastHasherBuilder>,
}

#[derive(Debug, PartialEq, Clone, Copy)]
pub enum InsertResult {
    Added,
    /// The frame was already removed from the queue.
    Late,
    Duplicate,
    /// The clock of this camera is ahead of the other cameras.
    Ahead,
}

/// Tracks the max 'frame timestamp - receive time' of one camera over the last one to two
/// intervals. Delays can only decrease this value so individual late packets are ignored.
struct CameraClock {
    last_received: Instant,
    interval_start: Instant,
    current: i128,
    previous: i128,
}

impl CameraClock {
    fn update(&mut self, offset: i128, now: Instant) {
        self.last_received = now;
        if now.saturating_duration_since(self.interval_start) >= CLOCK_INTERVAL {
            self.interval_start = now;
            self.previous = self.current;
            self.current = offset;
        } else {
            self.current = self.current.max(offset);
        }
    }
}

pub struct FrameQueue<T> {
    /// Reference point for converting receive times to numbers.
    start: Instant,

    /// Sorted by 'timestamp'.
    frames: VecDeque<FrameEntry<T>>,

    /// Timestamp of the last frame removed from the queue.
    last_removed: u64,

    last_added_time: Option<Instant>,

    clocks: HashMap<u64, CameraClock, FastHasherBuilder>,
}

impl<T> Default for FrameQueue<T> {
    fn default() -> Self {
        Self {
            start: Instant::now(),
            frames: VecDeque::new(),
            last_removed: 0,
            last_added_time: None,
            clocks: HashMap::default(),
        }
    }
}

impl<T> FrameQueue<T> {
    /// Gets the oldest frame.
    pub fn front(&self) -> Option<&FrameEntry<T>> {
        self.frames.front()
    }

    /// Time since the first result was received for any of the frames.
    ///
    /// A camera with a clock that is behind keeps adding new frames to the front, so the age of
    /// only the front frame isn't enough for detecting that a later frame has timed out.
    pub fn time_waiting(&self, now: Instant) -> Duration {
        self.frames.iter()
            .map(|f| now.saturating_duration_since(f.first_received))
            .max()
            .unwrap_or_default()
    }

    pub fn pop_front(&mut self) -> Option<FrameEntry<T>> {
        let frame = self.frames.pop_front()?;
        self.last_removed = frame.timestamp;
        Some(frame)
    }

    /// Adds the result of one camera. 'make_result' is given the time at which the first
    /// result for the same frame was received.
    pub fn insert<F: FnOnce(Instant) -> T>(
        &mut self, camera_id: u64, timestamp: u64, now: Instant, make_result: F
    ) -> InsertResult {
        if self.is_ahead(camera_id, timestamp, now) {
            return InsertResult::Ahead;
        }

        if timestamp <= self.last_removed {
            let stuck = self.last_added_time
                .map(|t| now.saturating_duration_since(t) >= RESTART_TIMEOUT)
                .unwrap_or(true);
            if !stuck {
                return InsertResult::Late;
            }

            self.frames.clear();
            self.last_removed = 0;
        }

        // Usually this is one of the last frames.
        let mut i = self.frames.len();
        while i > 0 && self.frames[i - 1].timestamp > timestamp {
            i -= 1;
        }

        if i > 0 && self.frames[i - 1].timestamp == timestamp {
            let frame = &mut self.frames[i - 1];
            if frame.results.contains_key(&camera_id) {
                return InsertResult::Duplicate;
            }

            let result = make_result(frame.first_received);
            frame.results.insert(camera_id, result);
        } else {
            let mut results = HashMap::default();
            results.insert(camera_id, make_result(now));
            self.frames.insert(i, FrameEntry { timestamp, first_received: now, results });
        }

        self.last_added_time = Some(now);
        InsertResult::Added
    }

    fn is_ahead(&mut self, camera_id: u64, timestamp: u64, now: Instant) -> bool {
        let offset = (timestamp as i128)
            - (now.saturating_duration_since(self.start).as_nanos() as i128);

        self.clocks.entry(camera_id).or_insert_with(|| CameraClock {
            last_received: now,
            interval_start: now,
            current: offset,
            previous: offset
        }).update(offset, now);

        let mut offsets = self.clocks.values()
            .filter(|c| now.saturating_duration_since(c.last_received) < ALIVE_TIMEOUT)
            .map(|c| c.current.max(c.previous))
            .collect::<Vec<_>>();

        // With fewer cameras, we can't tell which one is wrong.
        if offsets.len() < 3 {
            return false;
        }

        offsets.sort();
        offset - offsets[(offsets.len() - 1) / 2] > MAX_AHEAD_NANOS
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const NUM_CAMERAS: u64 = 5;
    const NUM_FRAMES: u64 = 600;
    const FRAME_NANOS: i64 = 16_666_666;
    const START_TIMESTAMP: i64 = 1_800_000_000_000_000_000;

    /// Simulates cameras running at 60 fps with a 20ms aggregation timeout.
    ///
    /// 'clock_error' is given the camera and frame index and returns the error of the reported
    /// timestamp in nanoseconds.
    ///
    /// Returns how many frames contained the results of all cameras except camera 0.
    fn run<F: Fn(u64, u64) -> i64>(clock_error: F) -> usize {
        let mut queue = FrameQueue::<()>::default();
        let start = Instant::now();
        let mut num_good = 0;

        for n in 0..NUM_FRAMES {
            for step in 0..166 {
                let now = start
                    + Duration::from_nanos(n * (FRAME_NANOS as u64) + step * 100_000);

                // One camera every 0.2ms in a different order for each frame.
                if step % 2 == 0 && step / 2 < NUM_CAMERAS {
                    let camera = (step / 2 + n * 3) % NUM_CAMERAS;
                    let timestamp =
                        START_TIMESTAMP + (n as i64) * FRAME_NANOS + clock_error(camera, n);
                    queue.insert(camera, timestamp as u64, now, |_| ());
                }

                while let Some(frame) = queue.front() {
                    if frame.results.len() < (NUM_CAMERAS as usize)
                        && queue.time_waiting(now) < Duration::from_millis(20) {
                        break;
                    }

                    let frame = queue.pop_front().unwrap();
                    if (1..NUM_CAMERAS).all(|id| frame.results.contains_key(&id)) {
                        num_good += 1;
                    }
                }
            }
        }

        num_good
    }

    #[test]
    fn synchronized_cameras() {
        assert_eq!(run(|_, _| 0), NUM_FRAMES as usize);
    }

    #[test]
    fn one_camera_with_wrong_clock() {
        const SECOND: i64 = 1_000_000_000;

        for error in [
            -3600 * SECOND, -2 * FRAME_NANOS, -FRAME_NANOS,
            FRAME_NANOS, 2 * FRAME_NANOS, 3600 * SECOND
        ] {
            // Wrong from the start, starting later and only for a single frame.
            let always = run(|camera, _| if camera == 0 { error } else { 0 });
            let later = run(|camera, n| if camera == 0 && n >= 60 { error } else { 0 });
            let once = run(|camera, n| if camera == 0 && n == 60 { error } else { 0 });

            // Up to 0.35 seconds can be lost if the wrong camera is the first one to connect.
            assert!(always >= 579, "{} {}", error, always);
            assert!(later >= 595, "{} {}", error, later);
            assert!(once >= 595, "{} {}", error, once);
        }
    }

    #[test]
    fn all_clocks_jump() {
        const SECOND: i64 = 1_000_000_000;

        for error in [-3600 * SECOND, -2 * SECOND, 2 * SECOND, 3600 * SECOND] {
            let num_good = run(|_, n| if n >= 300 { error } else { 0 });
            assert!(num_good >= 579, "{} {}", error, num_good);
        }
    }

    #[test]
    fn late_packets() {
        let mut queue = FrameQueue::<()>::default();
        let start = Instant::now();

        for n in 0..NUM_FRAMES {
            let time = start + Duration::from_nanos(n * (FRAME_NANOS as u64));
            let timestamp = (START_TIMESTAMP + (n as i64) * FRAME_NANOS) as u64;

            // Most of the cameras are delayed by 12ms every few frames.
            let delay = Duration::from_millis(if n % 7 == 3 { 12 } else { 0 });
            for (camera, now) in [
                (3, time), (4, time), (0, time + delay), (1, time + delay), (2, time + delay)
            ] {
                assert_eq!(queue.insert(camera, timestamp, now, |_| ()), InsertResult::Added);
            }

            assert_eq!(queue.pop_front().unwrap().results.len(), 5);
        }
    }
}
