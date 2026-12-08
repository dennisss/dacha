use std::mem;

use common::libc;

pub fn pin_to_core(core_id: usize) -> Result<(), std::io::Error> {
    unsafe {
        let mut cpuset: libc::cpu_set_t = mem::zeroed();
        libc::CPU_ZERO(&mut cpuset);
        libc::CPU_SET(core_id, &mut cpuset);

        let ret = libc::sched_setaffinity(
            0, // current thread
            mem::size_of::<libc::cpu_set_t>(),
            &cpuset,
        );

        if ret != 0 {
            return Err(std::io::Error::last_os_error());
        }
    }
    Ok(())
}