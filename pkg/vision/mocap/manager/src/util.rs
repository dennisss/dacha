/// Stores data indexed by (i, j) where i < j in a flat vec.
#[derive(Default)]
pub struct TupleVec<T> {
    num: usize,
    data: Vec<T>
}

impl<T: Clone> TupleVec<T> {
    /// 'num' is the max value of the index + 1
    pub fn new(default_value: T, num: usize) -> Self {
        let size = (num * (num - 1)) / 2;
        Self {
            num,
            data: vec![default_value; size],
        }
    }

    pub fn set(&mut self, i: usize, j: usize, value: T) {
        let idx = self.get_index(i, j);
        self.data[idx] = value;
    }

    pub fn get(&self, i: usize, j: usize) -> &T {
        let idx = self.get_index(i, j);
        &self.data[idx]
    }

    #[inline]
    fn get_index(&self, mut i: usize, mut j: usize) -> usize {
        assert!(i < j);
        assert!(j < self.num);

        (i * self.num) - (i * (i + 1) / 2) + j - i - 1
    }    
}


// TODO: Move to a shared crate.
#[macro_export]
macro_rules! log_every_sec {
    ($($arg:tt)*) => {{
        use std::time::Instant;
        use std::sync::{Mutex, LazyLock};

        static LAST_LOG_TIME: LazyLock<Mutex<Option<Instant>>> = LazyLock::new(|| Mutex::default());

        let now = Instant::now();

        let mut state = LAST_LOG_TIME.lock().unwrap();

        let should_log = {
            if let Some(last_time) = *state {
                now > last_time && now - last_time >= Duration::from_secs(1)
            } else {
                true
            }
        };

        if should_log {
            *state = Some(now);
        }

        drop(state);

        if should_log {
            eprintln!($($arg)*);
        }

    }};
}