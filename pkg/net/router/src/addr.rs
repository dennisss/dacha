use std::sync::Arc;

use base_util::atomic::AtomicArc;

use crate::handler::InterfaceAddresses;

pub struct InterfaceAddressContainer {
    data: AtomicArc<InterfaceAddresses>
}

impl InterfaceAddressContainer {

    pub fn new(value: InterfaceAddresses) -> Self {
        Self {
            data: Some(Arc::new(value)).into()
        }
    }

    pub fn get(&self) -> InterfaceAddresses {
        self.data.load().unwrap().as_ref().clone()
    }

    pub fn set(&self, value: InterfaceAddresses) {
        self.data.store(Some(Arc::new(value)))
    }
}