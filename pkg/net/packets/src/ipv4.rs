use core::mem::size_of;

use crate::endian::*;
use crate::checksum::*;
use crate::pod_functions;

pub const ICMP_PROTOCOL: u8 = 1;
pub const TCP_PROTOCOL: u8 = 6;
pub const UDP_PROTOCOL: u8 = 17;


pub type Ipv4Addr = [u8; 4];

/// IPv4 packet https://en.wikipedia.org/wiki/IPv4
/// - Basically always 20 bytes long
#[derive(Debug)]
#[repr(packed)]
pub struct IPv4Header {
    preamble: [u8; 2],
    
    /// total 
    total_length: NetworkU16,
    
    /// Id for grouping together fragmented packets.
    identification: NetworkU16,
    
    fragment_info: NetworkU16,
    
    /// Time to live.
    /// (reduced by 1 on every hop by routers)
    pub ttl: u8,

    pub protocol: u8,

    header_checksum: NetworkU16,

    pub source_address: Ipv4Addr,
    
    pub destination_address: Ipv4Addr,
}


impl IPv4Header {
    pod_functions!(IPv4Header);

    pub fn new(
        payload_length: usize,
        protocol: u8,
        source_address: Ipv4Addr,
        destination_address: Ipv4Addr
    ) -> Self {
        const SIZE: usize = size_of::<IPv4Header>();

        let mut preamble = [
            ((SIZE / 4) as u8) | (4 << 4),
            0
        ];
        
        Self {
            preamble,
            total_length: ((payload_length + SIZE) as u16).into(),
            identification: 0u16.into(),
            fragment_info: 0u16.into(),
            ttl: 64,
            protocol,
            header_checksum: 0u16.into(),
            source_address,
            destination_address
        }
    }

    pub fn parse<'a>(data: &'a mut [u8]) -> Option<(&'a mut Self, &mut [u8], &mut [u8])> {
        let input_len = data.len();
        let (val, rest) = Self::parse_raw(data)?;

        let version = val.preamble[0] >> 4 & 0b1111;
        if version != 4 {
            return None;
        }

        let internet_header_length = ((val.preamble[0] & 0b1111) as usize) * 4;
        if input_len < internet_header_length {
            return None;
        }


        // TODO
        let dscp = (val.preamble[1] >> 2) & 0b111111;
        let ecn = val.preamble[1] & 0b11;

        // Padding may be added to make it a minimum length ethernet frame.
        if val.total_length.get() as usize > input_len {
            return None;
        }

        // We ignore fragmented stuff.
        if val.fragment_info.get() & 0b1_1111_1111_1111 != 0 {
            return None;
        }

        let options_len = internet_header_length - Self::SIZE;
        let (options, rest) = rest.split_at_mut(options_len);


        Some((val, options, rest))
    }

    pub fn verify_checksum(&self, options: &[u8]) -> bool {
        self.checksum_impl(options) == 0
    }

    pub fn calculate_checksum(&mut self, options: &[u8]) {
        self.header_checksum = 0.into();
        let sum = self.checksum_impl(options);
        self.header_checksum = sum.into();
    }

    fn checksum_impl(&self, options: &[u8]) -> u16 {
        let mut sum = InternetChecksumBuilder::new();
        sum.update(self.as_bytes());
        sum.update(options);
        sum.finish()
    }
}