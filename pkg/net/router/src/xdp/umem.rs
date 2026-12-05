use std::sync::Arc;

use crate::hugepage::HugePage;

pub struct XdpUmem {
    page: Arc<HugePage>,
    offset: usize,
    chunk_size: usize,
    chunk_count: usize,
}

impl XdpUmem {
    pub fn new(
        page: Arc<HugePage>,
        offset: usize,
        chunk_size: usize,
        chunk_count: usize,
    ) -> Self {
        Self {
            page,
            offset,
            chunk_size,
            chunk_count
        }
    }

    pub fn addr(&self) -> *mut u8 {
        unsafe {
            self.page.addr().add(self.offset)
        }
    }

    pub fn chunk_size(&self) -> usize {
        self.chunk_size
    }

    pub fn chunk_count(&self) -> usize {
        self.chunk_count
    }

    pub fn len(&self) -> usize { 
        self.chunk_size * self.chunk_count
    }
}