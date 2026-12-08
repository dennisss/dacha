use crate::endian::NetworkU16;

pub trait PortHeader {
    fn source_port(&self) -> &NetworkU16;
    fn source_port_mut(&mut self) -> &mut NetworkU16;

    fn destination_port(&self) -> &NetworkU16;
    fn destination_port_mut(&mut self) -> &mut NetworkU16;
}

#[macro_export]
macro_rules! impl_port_header {
    ($name:ident) => {
        impl $crate::port::PortHeader for $name {
            fn source_port(&self) -> &NetworkU16 {
                &self.source_port
            }

            fn source_port_mut(&mut self) -> &mut NetworkU16 {
                &mut self.source_port
            }

            fn destination_port(&self) -> &NetworkU16 {
                &self.destination_port
            }

            fn destination_port_mut(&mut self) -> &mut NetworkU16 {
                &mut self.destination_port
            }
        }
    }
}