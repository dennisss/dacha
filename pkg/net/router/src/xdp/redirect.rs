use common::errors::*;
use sys::OpenFileDescriptor;

include!(concat!(env!("OUT_DIR"), "/xdp_redirect.rs"));

const LICENSE: &'static [u8] = b"APACHE2\0";

/// This manages setting up redirecting of packets from the kernel to an
/// XSK via an XDP BPF program.
pub struct XdpRedirect {
    map_fd: OpenFileDescriptor,
    prog_fd: OpenFileDescriptor,
    link_fd: OpenFileDescriptor
}

impl XdpRedirect {

    pub fn create(ifindex: u32) -> Result<Self> {

        let map_fd = unsafe {

            let mut attr = sys::bindings::bpf_attr::default();
            attr.__bindgen_anon_1.map_type = sys::bindings::bpf_map_type::BPF_MAP_TYPE_XSKMAP as u32;
            attr.__bindgen_anon_1.key_size = 4; // u32
            attr.__bindgen_anon_1.value_size = 4;
            attr.__bindgen_anon_1.max_entries = 64;

            let fd = sys::bpf(
                sys::bindings::bpf_cmd::BPF_MAP_CREATE as i32,
                core::mem::transmute(&mut attr),
                core::mem::size_of::<sys::bindings::bpf_attr>() as u32
            )?;

            OpenFileDescriptor::new(fd)
        };

        let prog_fd = unsafe {
            // Assumes there is just one fd reference in the program.
            let fd_array: Vec<u32> = vec![
                *map_fd as u32,
            ];

            // let mut log = vec![0u8; 512*4];

            let mut attr = sys::bindings::bpf_attr::default();
            attr.__bindgen_anon_3.prog_type = sys::bindings::bpf_prog_type::BPF_PROG_TYPE_XDP as u32;
            attr.__bindgen_anon_3.insns = core::mem::transmute::<*const u8, _>(XDP_REDIRECT_PROG.instructions.as_ptr());
            attr.__bindgen_anon_3.insn_cnt = (
                XDP_REDIRECT_PROG.instructions.len() / core::mem::size_of::<sys::bindings::bpf_insn>()
            ) as u32;

            attr.__bindgen_anon_3.fd_array = core::mem::transmute(fd_array.as_ptr());
            attr.__bindgen_anon_3.license = core::mem::transmute(LICENSE.as_ptr());

            /*
            attr.__bindgen_anon_3.log_buf = core::mem::transmute(log.as_ptr());
            attr.__bindgen_anon_3.log_size = log.len() as u32;
            attr.__bindgen_anon_3.log_level = 2;
            */

            // TODO: License to a null terminated string.

            let fd = sys::bpf(
                sys::bindings::bpf_cmd::BPF_PROG_LOAD as i32,
                core::mem::transmute(&mut attr),
                core::mem::size_of::<sys::bindings::bpf_attr>() as u32
            );

            let fd = fd?;

            OpenFileDescriptor::new(fd)
        };

        // Bind the program to the network interface
        let link_fd = unsafe {
            let mut attr = sys::bindings::bpf_attr::default();

            sys::bindings::bpf_attr_link_create_prog_fd_setter(
                &mut attr, *prog_fd as u32
            );
            sys::bindings::bpf_attr_link_create_target_ifindex_setter(
                &mut attr, ifindex
            );
            attr.link_create.attach_type = sys::bindings::bpf_attach_type::BPF_XDP as u32;
            attr.link_create.flags = sys::bindings::XDP_FLAGS_DRV_MODE;

            let fd = sys::bpf(
                sys::bindings::bpf_cmd::BPF_LINK_CREATE as i32,
                core::mem::transmute(&mut attr),
                core::mem::size_of::<sys::bindings::bpf_attr>() as u32
            )?;

            OpenFileDescriptor::new(fd)
        };

        Ok(Self {
            map_fd,
            prog_fd,
            link_fd
        })
    }

    pub(super) fn register_socket(&self, queue_index: u32, fd: u32) -> Result<()> {
        let queue_index = Box::new(queue_index);
        let fd = Box::new(fd);
        
        unsafe {
            let mut attr = sys::bindings::bpf_attr::default();
            attr.__bindgen_anon_2.map_fd = *self.map_fd as u32;
            attr.__bindgen_anon_2.key = core::mem::transmute::<&u32, _>(&queue_index);
            attr.__bindgen_anon_2.__bindgen_anon_1.value = core::mem::transmute::<&u32, _>(&fd);
            attr.__bindgen_anon_2.flags = sys::bindings::BPF_ANY as u64;

            sys::bpf(
                sys::bindings::bpf_cmd::BPF_MAP_UPDATE_ELEM as i32,
                core::mem::transmute(&mut attr),
                core::mem::size_of::<sys::bindings::bpf_attr>() as u32
            )?;
        }

        Ok(())
    }

}