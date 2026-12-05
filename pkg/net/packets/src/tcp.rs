use core::mem::size_of;

use crate::endian::*;
use crate::checksum::*;
use crate::ipv4::*;
use crate::pod_functions;
use crate::impl_port_header;


/// https://en.wikipedia.org/wiki/Transmission_Control_Protocol
#[derive(Debug)]
#[repr(packed)]
pub struct TCPHeader {
    pub source_port: NetworkU16,

    pub destination_port: NetworkU16,

    sequence_number: [u8; 4],

    ack_number: [u8; 4],

    flags: NetworkU16,

    window: NetworkU16,

    checksum: NetworkU16,

    urgent_pointer: NetworkU16,
}

impl_port_header!(TCPHeader);

impl TCPHeader {
    pod_functions!(TCPHeader);
    
    pub fn parse<'a>(data: &'a mut [u8]) -> Option<(&'a mut Self, &mut [u8], &mut [u8])> {
        let (val, rest) = Self::parse_raw(data)?;

        let data_offset = ((val.flags.get() >> 12) as usize) * 4;
        if data_offset < Self::SIZE {
            return None;
        }

        let (options, rest) = rest.split_at_mut(data_offset - Self::SIZE);

        Some((val, options, rest))
    }

    pub fn verify_checksum(&self, ipv4: &IPv4Header, options: &[u8], data: &[u8]) -> bool {
        self.checksum_impl(ipv4, options, data) == 0
    }

    pub fn calculate_checksum(&mut self, ipv4: &IPv4Header, options: &[u8], data: &[u8]) {
        self.checksum = 0.into();
        self.checksum = self.checksum_impl(ipv4, options, data).into();
    }
    
    fn checksum_impl(&self, ipv4: &IPv4Header, options: &[u8], data: &[u8]) -> u16 {
        const SIZE: usize = size_of::<TCPHeader>();

        let mut sum = InternetChecksumBuilder::new();
        sum.update(&ipv4.source_address);
        sum.update(&ipv4.destination_address);
        sum.update(&[0, ipv4.protocol]);
        sum.update(&((SIZE + options.len() + data.len()) as u32).to_be_bytes());
        sum.update(self.as_bytes());
        sum.update(options);
        sum.update(data);
        sum.finish()
    }
}

