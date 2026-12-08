use crate::bindings::{EPOLL_CLOEXEC, EPOLL_CTL_ADD, EPOLL_CTL_DEL, EPOLL_CTL_MOD};
use crate::file::OpenFileDescriptor;
use crate::utils::retry_interruptions;
use crate::{bindings, kernel};
use crate::{c_int, c_size_t, c_uint, close, Errno};

pub struct Epoll {
    fd: OpenFileDescriptor,
}

impl Epoll {
    pub fn new() -> Result<Self, Errno> {
        let fd = OpenFileDescriptor::new(unsafe { raw::epoll_create1(EPOLL_CLOEXEC as u32) }?);
        Ok(Self { fd })
    }

    /// NOTE: It is safe to call this while waiting.
    pub fn control(&self, op: EpollOp, fd: c_int, event: &EpollEvent) -> Result<(), Errno> {
        unsafe { raw::epoll_ctl(*self.fd, op.to_raw() as i32, fd, &event.data) }
    }

    pub fn wait(&self, events: &mut [EpollEvent]) -> Result<usize, Errno> {
        let n = retry_interruptions(|| unsafe {
            raw::epoll_pwait(
                *self.fd,
                events.as_mut_ptr() as *mut crate::bindings::epoll_event,
                events.len() as i32,
                -1,
                core::ptr::null(),
                0,
            )
        })?;
        Ok(n as usize)
    }
}

#[derive(Default, Clone, Copy)]
#[repr(transparent)]
pub struct EpollEvent {
    data: crate::bindings::epoll_event,
}

impl EpollEvent {
    pub fn fd(&self) -> c_int {
        self.data.data as c_int
    }

    pub fn set_fd(&mut self, fd: c_int) {
        self.data.data = fd as u64;
    }

    pub fn events(&self) -> EpollEvents {
        EpollEvents::from_raw(self.data.events)
    }

    pub fn set_events(&mut self, events: EpollEvents) {
        self.data.events = events.to_raw();
    }
}

define_bindings_enum!(EpollOp u32 =>
    EPOLL_CTL_ADD,
    EPOLL_CTL_DEL,
    EPOLL_CTL_MOD
);

define_bit_flags!(EpollEvents u32 {
    EPOLLIN = (bindings::EPOLLIN as u32),
    EPOLLPRI = (bindings::EPOLLPRI as u32),
    EPOLLOUT = (bindings::EPOLLOUT as u32),
    EPOLLRDNORM = (bindings::EPOLLRDNORM as u32),
    EPOLLRDBAND = (bindings::EPOLLRDBAND as u32),
    EPOLLWRNORM = (bindings::EPOLLWRNORM as u32),
    EPOLLWRBAND = (bindings::EPOLLWRBAND as u32),
    EPOLLMSG = (bindings::EPOLLMSG as u32),
    EPOLLERR = (bindings::EPOLLERR as u32),
    EPOLLHUP = (bindings::EPOLLHUP as u32),
    EPOLLRDHUP = (bindings::EPOLLRDHUP as u32),
    EPOLLEXCLUSIVE = (bindings::EPOLLEXCLUSIVE as u32),
    EPOLLWAKEUP = (bindings::EPOLLWAKEUP as u32),
    EPOLLONESHOT = (bindings::EPOLLONESHOT as u32),
    EPOLLET = (bindings::EPOLLET as u32)
});

/// Raw internal syscalls. These are wrapped by other functions in this file.  
mod raw {
    use super::*;

    syscall!(epoll_create1, crate::bindings::SYS_epoll_create1, flags: c_uint => Result<c_int>);

    syscall!(epoll_ctl, bindings::SYS_epoll_ctl,
        epfd: c_int, op: c_int, fd: c_int, event: *const bindings::epoll_event
        => Result<()>);

    syscall!(epoll_pwait, crate::bindings::SYS_epoll_pwait,
        epfd: c_int,
        events: *mut bindings::epoll_event,
        max_events: c_int,
        timeout: c_int,
        sigmask: *const kernel::sigset_t,
        sigsetsize: c_size_t
        => Result<c_int>);
}
