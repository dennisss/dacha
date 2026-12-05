use crate::{bindings, c_int, c_uint, Errno};


pub struct BpfStaticBinary {
    pub instructions: &'static [u8],
    pub fd_names: &'static [&'static str]
}

pub use raw::bpf;

mod raw {
    use super::*;

    syscall!(bpf, bindings::SYS_bpf, cmd: c_int, attr: *mut u8, size: c_uint => Result<c_int>);

}