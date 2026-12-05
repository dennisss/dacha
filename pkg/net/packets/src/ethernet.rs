use core::mem::size_of;

use crate::endian::*;
use crate::pod_functions;


pub const MAC_ADDRESS_LEN: usize = 6;

pub const BROADCAST_MAC_ADDRESS: [u8; MAC_ADDRESS_LEN] = [0xff; MAC_ADDRESS_LEN];

pub type MacAddress = [u8; MAC_ADDRESS_LEN];

pub const IPV4_ETHERTYPE: NetworkU16 = NetworkU16::new(0x0800);
pub const ARP_ETHERTYPE: NetworkU16 = NetworkU16::new(0x0806);
pub const IPV6_ETHERTYPE: NetworkU16 = NetworkU16::new(0x86DD);
pub const VLAN_ETHERTYPE: NetworkU16 = NetworkU16::new(0x8100);


#[derive(Debug)]
#[repr(packed)]
pub struct EthernetHeader {
    pub destination_mac: MacAddress,
    pub source_mac: MacAddress,
    pub ether_type: NetworkU16
}

impl EthernetHeader {
    pub fn parse<'a>(data: &'a mut [u8]) -> Option<(&'a mut Self, &mut [u8])> {
        Self::parse_raw(data)
    }

    pod_functions!(EthernetHeader);
}