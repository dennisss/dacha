
#[macro_export]
macro_rules! pod_functions {
    ($name:ty) => {
        const SIZE: usize = size_of::<$name>();

        fn parse_raw<'a>(data: &'a mut [u8]) -> Option<(&'a mut Self, &mut [u8])> {
            const SIZE: usize = size_of::<$name>();
            
            if data.len() < SIZE {
                return None;
            }

            let (val, rest) = data.split_at_mut(SIZE);

            let val = unsafe { core::mem::transmute(val.as_mut_ptr()) };

            Some((val, rest))
        }

        pub fn as_bytes(&self) -> &[u8] {
            const SIZE: usize = size_of::<$name>();

            unsafe {
                core::slice::from_raw_parts(
                    core::mem::transmute(self),
                    SIZE
                )
            }
        }
    };
}