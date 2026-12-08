use core::mem::size_of;

use crate::endian::*;
use crate::checksum::*;
use crate::ipv4::*;
use crate::pod_functions;
use crate::impl_port_header;


#[derive(Debug)]
#[repr(packed)]
pub struct UDPHeader {
    pub source_port: NetworkU16,

    pub destination_port: NetworkU16,

    /// Total length of the UDP header + data (so >= 8)
    pub length: NetworkU16,

    /// NOTE: This is typically computed by the NIC 
    pub checksum: NetworkU16,
}

impl_port_header!(UDPHeader);

impl UDPHeader {
    pod_functions!(UDPHeader);

    pub fn parse<'a>(data: &'a mut [u8]) -> Option<(&'a mut Self, &mut [u8])> {
        let (val, rest) = Self::parse_raw(data)?;

        let len = val.length.get() as usize;
        if Self::SIZE + rest.len() < len {
            return None;
        }

        let (rest, _) = rest.split_at_mut(len - Self::SIZE);

        Some((val, rest))
    }

    pub fn verify_checksum(&self, ipv4: &IPv4Header, data: &[u8]) -> bool {
        self.checksum_impl(ipv4, data) == 0
    }

    pub fn calculate_checksum(&mut self, ipv4: &IPv4Header, data: &[u8]) {
        self.checksum = 0.into();
        self.checksum = self.checksum_impl(ipv4, data).into();
    }

    fn checksum_impl(&self, ipv4: &IPv4Header, data: &[u8]) -> u16 {
        let mut sum = InternetChecksumBuilder::new();
        sum.update(&ipv4.source_address);
        sum.update(&ipv4.destination_address);
        sum.update(&[0, ipv4.protocol]);
        sum.update(&(self.length.get() as u32).to_be_bytes());
        sum.update(self.as_bytes());
        sum.update(data);
        sum.finish()
    }
}

