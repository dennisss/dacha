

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
                let word = (leftover as u32) | ((data[0] as u32) << 8);
                self.value += word;
                data = &data[1..];
            }
        }

        while data.len() >= 2 {
            let word = u16::from_le_bytes(*array_ref![data, 0, 2]) as u32;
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
            sum += leftover as u32;
        }

        loop {
            let rem = sum >> 16;
            if rem == 0 {
                break;
            }

            sum = (sum & 0xffff) + rem; 
        }

        (!sum as u16).swap_bytes()
    }

}


fn ones_complement_sum(a: u16, b: u16) -> u16 {
    let c = (a as u32) + (b as u32);
    ((c & 0xffff) + (c >> 16)) as u16
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn works() {

        let test_cases: &'static [(&'static [u8], u16)] = &[
            (&[0], 0xFFFF),
            (&[0, 0], 0xFFFF),
            (&[0, 1], 0xfffe),
            (&[1, 0], 0xfeff),
            (&[1, 2, 3], 0xfbfd),
            (&[100, 200, 10], 0x9137),
            (&[255, 255, 255, 255], 0x0000),
            (&[10, 15, 7, 123, 90, 86, 200, 50], 0xcbec),
        ];

        for (input, expected) in test_cases.iter().cloned() {
            let mut sum = InternetChecksumBuilder::new();
            sum.update(input);

            let calculated = sum.finish();
            assert_eq!(
                calculated, expected,
                "input: {:?}; expected: {:02x}; actual: {:02x}", input, expected, calculated
            );

            {
                // Testing it works if given partial inputs (1 byte at a time).
                let mut partial_sum = InternetChecksumBuilder::new();
                for v in input.chunks(1) {
                    partial_sum.update(v);
                }
                assert_eq!(partial_sum.finish(), expected);
            }

            {
                // Testing it works if given partial inputs (2 bytes at a time after first byte).
                let mut partial_sum = InternetChecksumBuilder::new();
                partial_sum.update(&input[0..1]);
                for v in input[1..].chunks(2) {
                    partial_sum.update(v);
                }
                assert_eq!(partial_sum.finish(), expected);
            }

        }
    }

}