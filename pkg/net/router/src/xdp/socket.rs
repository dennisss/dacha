use std::sync::Arc;

use common::errors::*;

use crate::xdp::ring::*;
use crate::xdp::umem::*;
use crate::xdp::redirect::*;

/*
See https://docs.ebpf.io/linux/concepts/af_xdp

Rings:
- Fill: Give buffers to the kernel to fill with RX data
- RX: Kernel gives us back read data.

- TX: Give buffers to the kernel to transmit
- Completion: Kernel gives us back buffers that are done being transmitted
*/

/*
In the bind call, set the XDP_SHARED_UMEM option and provide the initial socket’s file descriptor in the sxdp_shared_umem_fd field.

Though this isn't really needed if we don't need to do cross queue operations.
*/

pub struct XdpReceivedPacket {
    offset: usize,
    len: usize,
}

pub struct XdpSocket {
    fd: sys::OpenFileDescriptor,
    tx_ring: XdpRing<sys::bindings::xdp_desc>,
    rx_ring: XdpRing<sys::bindings::xdp_desc>,
    fill_ring: XdpRing<u64>,
    completion_ring: XdpRing<u64>,

    umem: XdpUmem,
    redirect: Arc<XdpRedirect>,

    chunk_size_mask: usize,

    queue_index: usize
}

impl XdpSocket {

    pub fn create(
        ifindex: u32,
        queue_index: usize,
        umem: XdpUmem,
        ring_size: usize,
        redirect: Arc<XdpRedirect>,
        
    ) -> Result<Self> {
        let fd = unsafe {
            sys::socket(
                sys::AddressFamily::AF_XDP,
                sys::SocketType::SOCK_RAW,
                sys::SocketFlags::SOCK_CLOEXEC,
                sys::SocketProtocol::NONE,
            )?
        };

        unsafe {
            sys::setsockopt(
                &fd,
                sys::SocketOptionLevel::SOL_SOCKET,
                sys::SocketOption::SO_PREFER_BUSY_POLL,
                serialize_cstruct::<sys::c_int>(&1)
            )?;

            // Poll for 20us before using interrupts.
            sys::setsockopt(
                &fd,
                sys::SocketOptionLevel::SOL_SOCKET,
                sys::SocketOption::SO_BUSY_POLL,
                serialize_cstruct::<sys::c_int>(&20)
            )?;

            sys::setsockopt(
                &fd,
                sys::SocketOptionLevel::SOL_SOCKET,
                sys::SocketOption::SO_BUSY_POLL_BUDGET,
                serialize_cstruct::<sys::c_int>(&64)
            )?;
        }

        let mut reg = Box::new(sys::bindings::xdp_umem_reg::default());
        reg.addr = umem.addr() as u64;
        reg.len = umem.len() as u64;
        reg.chunk_size = umem.chunk_size() as u32;
        reg.headroom = 0;
        reg.flags = 0;

        unsafe {
            sys::setsockopt(
                &fd,
                sys::SocketOptionLevel::SOL_XDP,
                sys::SocketOption::XDP_UMEM_REG,
                serialize_cstruct::<sys::bindings::xdp_umem_reg>(&reg)
            )?;
        }

        // Configure all ring sizes
        for option in [
            sys::SocketOption::XDP_RX_RING,
            sys::SocketOption::XDP_TX_RING,
            sys::SocketOption::XDP_UMEM_FILL_RING,
            sys::SocketOption::XDP_UMEM_COMPLETION_RING,
        ] {
            let size = Box::new(ring_size as sys::c_int);
            unsafe {
                sys::setsockopt(
                    &fd,
                    sys::SocketOptionLevel::SOL_XDP,
                    option,
                    serialize_cstruct::<sys::c_int>(&size)
                )?;
            }
        }

        let mut mmap_offsets = Box::new(sys::bindings::xdp_mmap_offsets::default());
        unsafe {
            sys::getsockopt(
                &fd,
                sys::SocketOptionLevel::SOL_XDP,
                sys::SocketOption::XDP_MMAP_OFFSETS,
                serialize_cstruct_mut::<sys::bindings::xdp_mmap_offsets>(&mut mmap_offsets)
            )?;
        }

        let tx_ring = XdpRing::<sys::bindings::xdp_desc>::create(
            &fd, sys::bindings::XDP_PGOFF_TX_RING as u64, mmap_offsets.tx, ring_size
        )?;

        let rx_ring = XdpRing::<sys::bindings::xdp_desc>::create(
            &fd, sys::bindings::XDP_PGOFF_RX_RING as u64, mmap_offsets.rx, ring_size
        )?;

        let mut fill_ring = XdpRing::<u64>::create(
            &fd, sys::bindings::XDP_UMEM_PGOFF_FILL_RING, mmap_offsets.fr, ring_size
        )?;

        let completion_ring = XdpRing::<u64>::create(
            &fd, sys::bindings::XDP_UMEM_PGOFF_COMPLETION_RING, mmap_offsets.cr, ring_size
        )?;

        // Prefill 

        // Do initial fill of the RX queue
        for i in 0..umem.chunk_count() {
            assert!(fill_ring.push((i * umem.chunk_size()) as u64));
        }

        // tODO: Use regular sys::bind.
        let mut addr = sys::bindings::sockaddr_xdp::default();
        addr.sxdp_family = sys::bindings::AF_XDP as u16;
        addr.sxdp_ifindex = ifindex;
        addr.sxdp_queue_id = queue_index as u32;
        addr.sxdp_flags = (sys::bindings::XDP_ZEROCOPY | sys::bindings::XDP_USE_NEED_WAKEUP) as u16;

        unsafe {        
            sys::bind(
                &fd,
                &sys::SocketAddr::xdp(addr)
            )?;
        }

        // TODO: Need to unregister on drop.
        // TODO: Check for matching interface index (and no queue index re-use)
        redirect.register_socket(queue_index as u32, *fd as u32)?;

        let chunk_size_mask = !(umem.chunk_size() - 1);

        Ok(Self {
            fd,
            tx_ring,
            rx_ring,
            fill_ring,
            completion_ring,
            umem,
            redirect,
            chunk_size_mask,
            queue_index
        })
    }

    pub fn queue_index(&self) -> usize {
        self.queue_index
    }

    pub fn recv(&mut self) -> Option<XdpReceivedPacket> {
        let mut out = [Default::default()];  
        let n = self.rx_ring.pop(&mut out[..]);
        if n == 0 {
            return None;
        }

        Some(XdpReceivedPacket {
            offset: out[0].addr as usize,
            len: out[0].len as usize
        })
    }

    pub fn frame_data(&mut self, packet: &XdpReceivedPacket) -> &mut [u8] {
        let addr = unsafe { self.umem.addr().add(packet.offset) };

        unsafe {
            core::slice::from_raw_parts_mut(
                addr,
                packet.len
            )
        }
    }

    pub fn recycle_packet(&mut self, packet: XdpReceivedPacket) {
        assert!(self.fill_ring.push(
            (packet.offset & self.chunk_size_mask) as u64
        ));
    }
    
    pub fn transmit_packet(&mut self, packet: XdpReceivedPacket) {
        assert!(self.tx_ring.push(
            sys::bindings::xdp_desc {
                addr: packet.offset as u64,
                len: packet.len as u32,
                options: 0
            }
        ));
    }


    pub fn poll(&mut self) -> Result<()> {
        self.reap_completions();
        
        // At least on the LX2, this does both TX and RX wakeup.
        unsafe {
            sys::sendto(*self.fd, core::ptr::null(), 0, sys::bindings::MSG_DONTWAIT as u32, core::ptr::null(), 0)
        }?;

        self.reap_completions();

        Ok(())
    }


    /// Pops all available entries from the completion queue and moves them into the fill queue.
    fn reap_completions(&mut self) {
        self.completion_ring.pop_all(|offset| {
            self.fill_ring.push(
                offset & (self.chunk_size_mask as u64)
            );
        });
    }

    // NOTE: Offsets are relative to the UMEM start. 
    pub fn push_rx_offset(&mut self, offset: u64) {
        assert!(self.fill_ring.push(offset));
    }

    pub fn pop_tx_completion(&mut self) -> Option<u64> {
        let mut out = [0];  
        let n = self.completion_ring.pop(&mut out[..]);
        if n == 0 {
            return None;
        }

        Some(out[0])
    }

}





fn serialize_cstruct<'a, T>(input: &'a T) -> &'a [u8] {
    let size = core::mem::size_of::<T>();
    unsafe { core::slice::from_raw_parts(core::mem::transmute::<_, *const u8>(input), size) }
}

fn serialize_cstruct_mut<'a, T>(input: &'a mut T) -> &'a mut [u8] {
    let size = core::mem::size_of::<T>();
    unsafe { core::slice::from_raw_parts_mut(core::mem::transmute::<_, *mut u8>(input), size) }
}
