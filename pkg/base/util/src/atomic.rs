use core::sync::atomic::{AtomicPtr, Ordering};
use std::sync::{Arc, Mutex};


/// Equivalent to a Mutex<Option<Arc<T>>> implemented using atomic operation.
pub struct AtomicArc<T> {
    ptr: Mutex<Option<Arc<T>>>,
}

impl<T> Default for AtomicArc<T> {
    fn default() -> Self {
        Self {
            ptr: Mutex::new(None)
        }
    }
}

impl<T> From<Option<Arc<T>>> for AtomicArc<T> {
    fn from(value: Option<Arc<T>>) -> Self {
        let mut v = Self::default();
        v.store(value);
        v
    }
}

impl<T> AtomicArc<T> {
    pub fn load(&self) -> Option<Arc<T>> {
        self.ptr.lock().unwrap().clone()
    }

    pub fn store(&self, value: Option<Arc<T>>) {
        *self.ptr.lock().unwrap() = value;
    }
}
