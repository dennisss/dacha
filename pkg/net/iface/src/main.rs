#[macro_use]
extern crate macros;

use common::errors::*;

#[executor_main]
async fn main() -> Result<()> {
    let ifaces = net_iface::NetworkInterface::list().await?;
    println!("{:#?}", ifaces);

    #[cfg(target_os = "linux")]
    for iface in ifaces {
        println!("{}: {:#?}", iface.name, net_iface::InterfaceQueueStats::lookup(&iface.name));
    }

    Ok(())
}
