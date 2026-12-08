use core::mem::size_of;

use crate::endian::*;
use crate::checksum::*;
use crate::ipv4::*;
use crate::pod_functions;
use crate::impl_port_header;


#[derive(Debug, Default)]
#[repr(packed)]
pub struct VLANHeader {
    info: NetworkU16,
    pub ether_type: NetworkU16,
}

impl VLANHeader {
    pod_functions!(VLANHeader);

    pub fn parse<'a>(data: &'a mut [u8]) -> Option<(&'a mut Self, &mut [u8])> {
        let (val, rest) = Self::parse_raw(data)?;
        Some((val, rest))
    }

    pub fn id(&self) -> u16 {
        self.info.get() & 0b1111_1111_1111
    }

    pub fn set_id(&mut self, id: u16) {
        self.info = ((self.info.get() & !0b1111_1111_1111) | id).into();
    }
}

