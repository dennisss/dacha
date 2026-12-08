use core::mem::transmute;
use core::marker::PhantomData;

use common::errors::*;
use common::register::RawRegister;


type RingIndex = u32;

/*
offsets.desc : Byte offset of data entries in the ring.
offset.producer : Byte offset to a u32 in mapped memory
offset.consumer : Byte offset to a u32 in mapped memory
offset.flags : Byte offset of flags field in mapped memory
*/
pub struct XdpRing<T> {
    offsets: sys::bindings::xdp_ring_offset,

    num_entries: u32,

    num_entries_mask: u32,

    memory: sys::MappedMemory,

    data_type: PhantomData<T>
}

impl<T> XdpRing<T> {

    pub fn create(
        fd: &sys::OpenFileDescriptor,
        fd_offset: u64,
        offsets: sys::bindings::xdp_ring_offset,
        num_entries: usize,
    ) -> Result<Self> {

        let entry_size = core::mem::size_of::<T>();
        let memory = unsafe {
            sys::MappedMemory::create(
                core::ptr::null_mut(),
                (offsets.desc as usize) + num_entries * entry_size,
                sys::bindings::PROT_READ | sys::bindings::PROT_WRITE,
                sys::bindings::MAP_SHARED | sys::bindings::MAP_POPULATE,
                **fd,
                fd_offset as usize
            )?
        };

        let num_entries = num_entries as u32;
        
        // Must have a power of 2 size for the masking trick to work.
        assert!(num_entries.count_ones() == 1);
        let num_entries_mask = (num_entries as u32) - 1;

        Ok(Self {
            offsets,
            num_entries,
            num_entries_mask,
            memory,
            data_type: PhantomData
        })
    }

    /// NOTE: This is almost the same as the io_uring code.
    pub fn push(&mut self, entry: T) -> bool {
        let mut producer = self.producer().read();
        let consumer = self.consumer().read();

        // Check if the ring is full.
        if consumer.wrapping_add(self.num_entries) == producer {
            return false;
        }

        let index = producer & self.num_entries_mask;

        unsafe {
            core::ptr::write_volatile(self.entries().add(index as usize), entry);
        }

        producer = producer.wrapping_add(1);

        self.producer().write(producer);

        true
    }

    pub fn pop(&mut self, out: &mut [T]) -> usize {
        let producer = self.producer().read();
        let mut consumer = self.consumer().read();

        let mut n = 0;

        while producer != consumer && n < out.len() {
            let index = consumer & self.num_entries_mask;

            out[n] = unsafe { core::ptr::read_volatile(self.entries().add(index as usize)) };

            consumer = consumer.wrapping_add(1);
            n += 1;
        }

        self.consumer().write(consumer);

        n
    }

    pub fn pop_all<F: FnMut(T) -> ()>(&mut self, mut f: F) {
        let producer = self.producer().read();
        let mut consumer = self.consumer().read();

        while producer != consumer {
            let index = consumer & self.num_entries_mask;

            let v = unsafe { core::ptr::read_volatile(self.entries().add(index as usize)) };
            f(v);

            consumer = consumer.wrapping_add(1);
        }

        self.consumer().write(consumer);
    }

    fn entries(&mut self) -> *mut T {
        unsafe { self.memory.addr().add(self.offsets.desc as usize) as *mut T }
    }

    /// producer/head field. 
    fn producer(&mut self) -> &mut RawRegister<RingIndex> {
        unsafe { transmute(self.memory.addr().add(self.offsets.producer as usize)) }
    }

    /// consumer/tail field/
    fn consumer(&mut self) -> &mut RawRegister<RingIndex> {
        unsafe { transmute(self.memory.addr().add(self.offsets.consumer as usize)) }
    }

}
