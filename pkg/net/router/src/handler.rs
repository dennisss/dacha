use std::sync::Arc;

use net_packets::{MacAddress, Ipv4Addr};


pub trait NetworkController: Send + Sync + 'static {
    fn interface_addresses(&self, interface_index: usize) -> InterfaceAddresses;

    fn set_interface_addresses(&self, interface_index: usize, addrs: InterfaceAddresses);

    /// Enqueues a network packet to be transmitted.
    fn send(&self, interface_index: usize, data: &[u8]);
}


#[derive(Clone, Debug)]
pub struct InterfaceAddresses {
    pub mac_address: MacAddress,
    
    pub ip_v4: Option<Ipv4Addr>,

    pub gateway_v4: Option<Ipv4Addr>
}


// TODO: PRobably rename to a frame processor.
pub trait FrameProcessor: Send + Sync + 'static {
    fn process_frame(&self, interface_index: usize, data: &mut [u8]) -> FrameProcessingResult;
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum FrameProcessingResult {
    /// The 
    Consumed,

    Retransmit,

    Passthrough,
}

