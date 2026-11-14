use core::mem::size_of;

use crate::checksum::*;
use crate::endian::NetworkU16;
use crate::pod_functions;

// https://en.wikipedia.org/wiki/Internet_Control_Message_Protocol

#[repr(packed)]
pub struct ICMPHeader {
    pub typ: u8,
    pub code: u8,
    pub checksum: NetworkU16,
    pub rest: [u8; 4]
}

impl ICMPHeader {
    pod_functions!(ICMPHeader);

    pub fn parse<'a>(data: &'a mut [u8]) -> Option<(&'a mut Self, &mut [u8])> {
        Self::parse_raw(data)
    }

    pub fn calculate_checksum(&mut self, data: &[u8]) {
        self.checksum = 0.into();

        let mut sum = InternetChecksumBuilder::new();
        sum.update(self.as_bytes());
        sum.update(data);
        self.checksum = sum.finish().into();
    }
}
