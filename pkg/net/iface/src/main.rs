#[macro_use]
extern crate macros;

use common::errors::*;

#[executor_main]
async fn main() -> Result<()> {
    let ifaces = net_iface::NetworkInterface::list().await?;
    println!("{:#?}", ifaces);

    Ok(())
}
