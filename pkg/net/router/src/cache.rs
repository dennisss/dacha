use std::collections::HashMap;
use std::hash::Hash;
use std::time::{Instant, Duration};

use common::hash::FastHasherBuilder;

/*
TODO: Use a fixed size ring with evictions

TODO: Can use low precision timestamps.

TODO: Don't need to evict unless we are actualyl near a size limit

TODO: Need protection against multiple threads expiring at the same time.
*/


pub struct CacheMap<K, V> {
    data: HashMap<K, Entry<V>, FastHasherBuilder>,
    ttl: Duration
}

struct Entry<V> {
    time: Instant,
    value: V
}

impl<K: Hash + PartialEq + Eq, V: Clone> CacheMap<K, V> {

    pub fn new(ttl: Duration) -> Self {
        Self {
            data: Default::default(),
            ttl
        }
    }

    // TODO: Have an 'entry' function for faster updates.

    pub fn insert(&mut self, key: K, value: V, now: Instant) {
        self.data.insert(key, Entry {
            time: now,
            value
        });
    }

    pub fn get(&mut self, key: &K, now: Instant) -> Option<V> {
        let entry = self.data.get(key)?;
        if now - entry.time >= self.ttl {
            return None;
        }

        Some(entry.value.clone())
    }


}