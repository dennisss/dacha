
mod types;
pub use types::*;

#[cfg(any(target_os = "linux", target_os = "macos"))]
mod unix;

#[cfg(any(target_os = "macos"))]
mod macos;

#[cfg(any(target_os = "windows"))]
mod windows;

#[cfg(any(target_os = "linux"))]
mod queues;
#[cfg(any(target_os = "linux"))]
pub use queues::*;