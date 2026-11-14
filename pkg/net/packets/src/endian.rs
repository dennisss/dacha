
#[derive(Clone, Copy, Default, PartialEq, Eq)]
#[repr(packed)]
pub struct NetworkU16 {
    inner: [u8; 2]
}

impl NetworkU16 {
    pub const fn new(value: u16) -> Self {
        Self {
            inner: value.to_be_bytes()
        }
    }

    pub fn get(&self) -> u16 {
        u16::from_be_bytes(self.inner)
    }
}

impl From<u16> for NetworkU16 {
    fn from(value: u16) -> Self {
        Self {
            inner: value.to_be_bytes()
        }
    }
}

impl ::core::fmt::Debug for NetworkU16 {
    fn fmt(
        &self,
        f: &mut ::core::fmt::Formatter<'_>,
    ) -> ::core::result::Result<(), ::core::fmt::Error> {
        write!(f, "{}", self.get())
    }
}
