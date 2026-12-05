use common::errors::*;
use sys::MappedMemory;

// TODO: Derive from /proc/meminfo or something like that.
const HUGE_PAGE_SIZE: usize = 1 * 1024 * 1024 * 1024; // 1GB

pub struct HugePage {
    memory: MappedMemory,
}

impl HugePage {
    pub fn create() -> Result<Self> {
        let memory = unsafe {
            MappedMemory::create(
                core::ptr::null_mut(),
                HUGE_PAGE_SIZE,
                sys::bindings::PROT_READ | sys::bindings::PROT_WRITE,
                sys::bindings::MAP_PRIVATE | sys::bindings::MAP_ANONYMOUS | sys::bindings::MAP_HUGETLB,
                0,
                0
            )?
        };

        Ok(Self {
            memory
        })
    }

    pub fn addr(&self) -> *mut u8 {
        self.memory.addr()
    }

    pub fn len(&self) -> usize {
        self.memory.len()
    }
}
