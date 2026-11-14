

// TODO: Switch this to use little endian
// https://www.rfc-editor.org/info/rfc1071/


#[derive(Default)]
pub struct InternetChecksumBuilder {
    value: u32,
    leftover: Option<u8>,
}

impl InternetChecksumBuilder {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn update(&mut self, mut data: &[u8]) {

        if data.len() > 0 {
            if let Some(leftover) = self.leftover.take() {
                let word = ((leftover as u32) << 8) | (data[0] as u32);
                self.value += word;
                data = &data[1..];
            }
        }

        while data.len() >= 2 {
            let word = u16::from_be_bytes(*array_ref![data, 0, 2]) as u32;
            self.value += word;
            data = &data[2..];
        }

        if data.len() > 0 {
            self.leftover = Some(data[0]);
        }
    }

    pub fn finish(&self) -> u16 {
        let mut sum = self.value;

        if let Some(leftover) = self.leftover.clone() {
            sum += (leftover as u32) << 8;
        }

        loop {
            let rem = sum >> 16;
            if rem == 0 {
                break;
            }

            sum = (sum & 0xffff) + rem; 
        }

        !sum as u16
    }

}


fn ones_complement_sum(a: u16, b: u16) -> u16 {
    let c = (a as u32) + (b as u32);
    ((c & 0xffff) + (c >> 16)) as u16
}
