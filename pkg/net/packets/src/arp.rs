/*
Flow:

- ARP request sent to broadcast MAC address
    - All computers receive this.
- ARP response sent back by one computer back to the requester via unicast.

*/


use core::mem::size_of;

use crate::endian::*;
use crate::ethernet::*;
use crate::pod_functions;

pub const ARP_REQUEST: u16 = 1;

pub const ARP_RESPONSE: u16 = 2;


/// https://en.wikipedia.org/wiki/Address_Resolution_Protocol
/// - IPv4 (28 bytes total payload length)
///
/// NOTE: For simplicity, we assume that this is always being used
/// with IPv4 with 6 byte physical addresses.
#[derive(Debug)]
#[repr(packed)]
pub struct ARPPacket {
    hardware_type: NetworkU16,

    protocol_type: NetworkU16,

    /// Should always be 6 for ethernet
    hardware_length: u8,
    
    /// Should always be 4 (for IPv4)
    protocol_length: u8,

    /// 1 : request
    /// 2 : reply
    pub operation: NetworkU16,

    pub sender_hardware_address: MacAddress,

    pub sender_protocol_address: [u8; 4],

    pub target_hardware_address: MacAddress,

    pub target_protocol_address: [u8; 4],
}

impl ARPPacket {
    pod_functions!(ARPPacket);

    pub fn empty() -> Self {
        Self {
            hardware_type: 1.into(),
            protocol_type: IPV4_ETHERTYPE,
            hardware_length: MAC_ADDRESS_LEN as u8,
            protocol_length: 4,

            // These should be populated by the caller to form a valid request/response
            operation: Default::default(),
            sender_hardware_address: Default::default(),
            sender_protocol_address: Default::default(),
            target_hardware_address: Default::default(),
            target_protocol_address: Default::default(),
        }
    }

    pub fn parse<'a>(data: &'a mut [u8]) -> Option<&'a mut Self> {
        // NOTE: It is usually longer due to ethernet padding.
        let (val, _) = Self::parse_raw(data)?;

        if val.hardware_type.get() != 1 { // Ethernet
            return None;
        }

        if val.protocol_type != IPV4_ETHERTYPE {
            return None;
        }

        if val.hardware_length != (MAC_ADDRESS_LEN as u8) {
            return None;
        }

        if val.protocol_length != 4 {
            return None;
        }

        Some(val)
    }

}
