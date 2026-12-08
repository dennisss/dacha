use std::sync::Arc;
use std::time::Instant;

use net_packets::{MacAddress, Ipv4Addr};


pub trait NetworkController: Send + Sync + 'static {

    /// Enqueues a network packet to be transmitted.
    fn send(&self, interface_index: usize, data: &[u8]);
}


#[derive(Clone, Debug)]
pub struct InterfaceAddresses {
    pub mac_address: MacAddress,
    
    pub ip_v4: Option<Ipv4Addr>,

    pub gateway_v4: Option<Ipv4Addr>
}


pub trait FrameProcessorFactory: Send + Sync + 'static {
    /// Creates a single FrameProcessor
    /// (each FrameProcessor instance will be pinned to one thread)
    fn create_processor(&self) -> Box<dyn FrameProcessor>;
}

pub trait FrameProcessor: Send + Sync + 'static {
    /// This will be called before a batch of frames is processed so that
    /// processors can cache any shared data.
    fn start_frame_batch(&mut self) {}

    fn process_frame(
        &mut self,
        interface_index: usize,
        data: &mut [u8],
        now: Instant,
    ) -> FrameProcessingResult;
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum FrameProcessingResult {
    /// The 
    Consumed,

    Retransmit,

    Passthrough,
}

