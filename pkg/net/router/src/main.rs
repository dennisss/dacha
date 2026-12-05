
#[macro_use]
extern crate macros;

#[macro_use]
extern crate common;

use std::time::Duration;
use std::sync::Arc;

use common::errors::*;

use net_router::router::*;
use net_router::dhcp::*;
use net_router::handler::InterfaceAddresses;
use net_router::arp::*;
use net_router::icmp::*;
use net_router::nat::*;

/*
# TODO: Do this in the program.
ip link set dev eth-dpmac-12 up
ip link set dev eth-dpmac-11 up

ip link set dev eth-dpmac-12 mtu 10000
ip link set dev eth-dpmac-11 mtu 10000

TODO: Need to also set disable TX checksumming and only do incremental checksumming in software NAT.




cargo run --bin builder -- build //pkg/net/router:net_router --config=//pkg/builder/config:lx2

scp built/pkg/net/router/net_router root@10.1.0.172:/root/


pkg/builder/config/lx2.textproto

cargo build --bin net_router

sudo ip link set enxc8a362d64cbf promisc on

sudo target/debug/net_router


*/



use net_iface::NetworkInterface;

async fn find_interface(name: &str) -> Result<NetworkInterface> {
    let ifaces = net_iface::NetworkInterface::list().await?;

    for iface in ifaces {
        if iface.name == name {
            return Ok(iface);
        }
    }

    Err(err_msg("Failed to find interface"))
}

fn get_iface_mac(iface: &NetworkInterface) -> Result<[u8; 6]> {
    for addrs in &iface.addrs {
        if let net_iface::NetworkInterfaceAddr::Link2(v) = &addrs.addr {
            if v.len() != 6 {
                return Err(err_msg("Bad format"));
            }

            return Ok(*array_ref![v, 0, 6]);
        }
    }

    Err(err_msg("Failed to find MAC address"))
}

use net_router::xdp::*;
use net_router::hugepage::*;

async fn setup_xdp() -> Result<()> {

    let iface_name = "router0";
    let iface = find_interface(iface_name).await?;

    let num_queues = 8;


    let page = Arc::new(HugePage::create()?);
    let mut page_offset = 0;

    let chunk_size =  16384;
    let chunk_count = 2048;
    let ring_size = 2048;


    let redirect = Arc::new(XdpRedirect::create(iface.index)?);

    // let mut sockets = vec![];

    for queue_i in 0..num_queues {
        
        let umem = XdpUmem::new(
            page.clone(),
            page_offset,
            chunk_size,
            chunk_count
        );
        page_offset += umem.len();
        // TODO: Check still have space.

        let mut socket = XdpSocket::create(iface.index, queue_i, umem, ring_size, redirect.clone())?;

        /*
        let thread = std::thread::spawn(move || {
            // TODO: CPu affinity.

            loop {
                socket.poll()?;

                // up to 64 packets.

            }


        });
        */
    }


    // Register sockets in redirect

    // Fill 




    Ok(())

}


#[executor_main]
async fn main() -> Result<()> {

    // setup_xdp().await?;

    /*
200 (LAN or Wi-Fi) or 201 (WAN).
    */

    /*

    sockaddr_ll


    Extra optimization:
    - https://docs.kernel.org/networking/packet_mmap.html

    - Should disable ICMP response in the kernel https://askubuntu.com/questions/1402550/to-disable-and-remove-the-ping-service


    */

    let router = Arc::new(Router::new());




    let wan_iface_name = "eth-dpmac-12";
    let lan_iface_name = "eth-dpmac-11";


    let wan_desc = find_interface(wan_iface_name).await?;
    let lan_desc = find_interface(lan_iface_name).await?;





    // TODO: Need to be checking checksums everywhere.


    let wan_iface = router.add_interface(wan_iface_name, InterfaceAddresses {
        mac_address: get_iface_mac(&wan_desc)?,
        ip_v4: None,
        gateway_v4: None,
    }).await?;

    let lan_iface = router.add_interface(lan_iface_name, InterfaceAddresses {
        mac_address: get_iface_mac(&lan_desc)?,
        ip_v4: Some([192, 168, 0, 1]),
        gateway_v4: None
    }).await?;

    let lan_arp = Arc::new(ARPProcessor::create(router.clone(), lan_iface));
    let wan_arp = Arc::new(ARPProcessor::create(router.clone(), wan_iface));

    let nat = Arc::new(NATProcessor::create(
        router.clone(),
        lan_iface,
        lan_arp.clone(),
        wan_iface,
        wan_arp.clone()
    ));

    let icmp = Arc::new(ICMPProcessor::create(router.clone()));

    /*
    NAT can run first:
    - 
    */

    // TODO: Need to configure ips and DHCP settings.
    let lan_dhcp_server = Arc::new(DhcpServer::create(
        router.clone(),
        lan_iface,
        DhcpServerConfig {
            server_ip: [192, 168, 0, 1],
            client_start_ip: [192, 168, 0, 100],
            client_end_ip: [192, 168, 0, 200],
        }
    ));

    let wan_dhcp_client = Arc::new(DhcpClient::create(
        router.clone(),
        wan_iface
    ));

    // WAN rules
    {
        router.add_processor(wan_iface, wan_arp.clone());
        router.add_processor(wan_iface, icmp.clone());
        router.add_processor(wan_iface, wan_dhcp_client.clone());
        router.add_processor(wan_iface, nat.clone());
    }

    // LAN rules
    {
        router.add_processor(lan_iface, lan_arp.clone());
        router.add_processor(lan_iface, icmp.clone());
        router.add_processor(lan_iface, lan_dhcp_server.clone());
        router.add_processor(lan_iface, nat.clone());
    }


    /*
    The VLAN assumption:
    -

    */


/*
Next step:

- WAN Rules:
    [ mac_address: 'local|broadcast' typ: ARP processor: ARPProcessor ]
    [ mac_address: 'local (no broadcast)', udp_port: X processor: DHCPClient ]
    [ mac_address: 'local (no broadcast)', processor: NAT ],
- Regular Rule  
    [ mac_address: 'local|broadcast' typ: ARP processor: ARPProcessor ]
    [ mac_address: 'local|broadcast', udp_port: X, processor: DHCPServer ]
    [ mac_address:  ]
    [ mac_address: 'local', processor: NAT  ]



- Listen on 2 NICs

    - WAN NIC:
        - Unique MAC
             - We can filter inbound stuff to just this MAX
        - DHCP client to get a unique IP

        - Listen for packets
        - Check against the


Packets coming into regular internal port:
    - Parse
    - Update MAC Table. Pass through.
    - Do internal switching (just needs ethernet data).
        - Might call 'SEND'
    - Update ARP Cache. Pass through.

    - 



10000 - 30000

TODO: Need to monitor for TCP FIN

*/


    loop {
        executor::sleep(Duration::from_secs(1)).await?;
    }



    Ok(())
}