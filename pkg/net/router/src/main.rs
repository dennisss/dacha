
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
TODO: Review this (especially pause frames)
https://docs.nxp.com/bundle/Layerscape_Linux_Distribution_POC_User_Guide/page/topics/dpaa2_ethernet_features.html


./run_benchmark.py --config configs/lx2_vanilla/bench_main.yaml \
    --hold-load \
    --load-direction bidir \
    --load-frame-size 64 \
    --load-flows 16 \
    --load-rate-mbps 0

TODO: need this for now since it seems to thrash across ports.
    bridge link set dev sw-dpmac-3 learning on


# TODO: Do this in the program.
ip link set dev eth-dpmac-12 up
ip link set dev eth-dpmac-11 up

ip link set dev eth-dpmac-12 mtu 10000
ip link set dev eth-dpmac-11 mtu 10000

TODO: Need to also set disable TX checksumming and only do incremental checksumming in software NAT.



ip link set router0 promisc on

cargo run --bin builder -- build //pkg/net/router:net_router --config=//pkg/builder/config:lx2

scp built/pkg/net/router/net_router root@10.1.0.172:/root/

./setup_dpsw.py --vlan-mode=simple
sysctl -w net.ipv6.conf.router0.disable_ipv6=1



pkg/builder/config/lx2.textproto

cargo build --bin net_router

sudo ip link set enxc8a362d64cbf promisc on

sudo target/debug/net_router


*/

/*
TODO: Potential improvements:

echo 2 | sudo tee /sys/class/net/router0/napi_defer_hard_irqs
echo 200000 | sudo tee /sys/class/net/router0/gro_flush_timeout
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

async fn setup_xdp() -> Result<Vec<XdpSocket>> {

    let iface_name = "router0";
    let iface = find_interface(iface_name).await?;

    let num_queues = 8;


    let page = Arc::new(HugePage::create()?);
    let mut page_offset = 0;

    let chunk_size =  16384;
    let chunk_count = 2048*2;
    let ring_size = 2048*2;


    let redirect = Arc::new(XdpRedirect::create(iface.index)?);

    let mut sockets = vec![];

    for queue_i in 0..num_queues {
        
        let umem = XdpUmem::new(
            page.clone(),
            page_offset,
            chunk_size,
            chunk_count
        );
        page_offset += umem.len();
        // TODO: Check still have space.

        sockets.push(XdpSocket::create(iface.index, queue_i, umem, ring_size, redirect.clone())?);
    }


    // Register sockets in redirect

    // Fill 




    Ok(sockets)

}

use std::time::Instant;

use net_router::affinity::*;

fn xdp_socket_thread(mut socket: XdpSocket, processors: &mut [Box<dyn FrameProcessor>]) -> Result<()> {

    pin_to_core(socket.queue_index() + 8)?;

    // TODO: CPu affinity.

    let mut n: u64 = 0;
    loop {
        socket.poll()?;

        if n % 4 == 0 {
            for processor in &mut *processors {
                processor.start_frame_batch();
            }
        }

        n += 1;

        let now = Instant::now();

        let mut n = 0;
        for _ in 0..64 {

            let frame = match socket.recv() {
                Some(v) => v,
                None => break
            };

            n += 1;

            process_single_packet(&mut socket, frame, processors, now);
        }

        // if n > 0 {
        //     println!("rx: {}", n);
        // }
    }

    Ok(())
    
}



fn process_single_packet(
    socket: &mut XdpSocket,
    frame: XdpReceivedPacket,
    processors: &mut [Box<dyn FrameProcessor>],
    now: Instant,
) {
    let frame_data = socket.frame_data(&frame);

    for processor in processors {

        match processor.process_frame(0, frame_data, now) {
            FrameProcessingResult::Consumed => {
                break;
            }
            FrameProcessingResult::Retransmit => {
                socket.transmit_packet(frame);
                return
            }
            FrameProcessingResult::Passthrough => {
                continue;
            }
        }
    }

    socket.recycle_packet(frame);
}


use net_router::addr::*;
use net_router::handler::*;



#[executor_main]
async fn main() -> Result<()> {

    /*

    sockaddr_ll


    Extra optimization:
    - https://docs.kernel.org/networking/packet_mmap.html

    - Should disable ICMP response in the kernel https://askubuntu.com/questions/1402550/to-disable-and-remove-the-ping-service


    TODO: Need to setup a proper isolated MAC table on the LX2's WAN VLAN
    */

    // NOTE: All sockets must be bound before we do any touching of the interface since it goes up/down per bind.
    let xdp_sockets = setup_xdp().await?;


    let lan_vlan = 200;
    let wan_vlan = 201;

    let iface_name = "router0";

    // TODO: Should ideally add multiple MAC addresses to router0
    // e.g. with 'bridge fdb add <WAN_MAC> dev router0 self permanent' to support different WAN and LAN addrs.
    // otherwise promiscous mode is needed to support different MACs so the interface
    // filters out packets in hardware.
    let (wan_addrs, lan_addrs) = {
        let wan_iface_name = iface_name; // "sw-dpmac-12";
        let lan_iface_name = iface_name; // "sw-dpmac-11";

        let wan_desc = find_interface(wan_iface_name).await?;
        let lan_desc = find_interface(lan_iface_name).await?;

        let wan_addrs = Arc::new(InterfaceAddressContainer::new(InterfaceAddresses {
            mac_address: get_iface_mac(&wan_desc)?,
            ip_v4: None,
            gateway_v4: None,
        }));

        let lan_addrs = Arc::new(InterfaceAddressContainer::new(InterfaceAddresses {
            mac_address: get_iface_mac(&lan_desc)?,
            ip_v4: Some([192, 168, 0, 1]),
            gateway_v4: None
        }));

        (wan_addrs, lan_addrs)
    };

    let router = Arc::new(Router::new());
    let iface_index = router.add_interface(iface_name).await?;

    // TODO: Need to be checking checksums everywhere.


    let lan_arp = Arc::new(ARPProcessorFactory::create(router.clone(), iface_index, Some(lan_vlan), lan_addrs.clone()));
    let wan_arp = Arc::new(ARPProcessorFactory::create(router.clone(), iface_index, Some(wan_vlan), wan_addrs.clone()));

    let nat = Arc::new(NATProcessorFactory::create(
        router.clone(),
        iface_index,
        lan_vlan,
        lan_addrs.clone(),
        lan_arp.clone(),
        iface_index,
        wan_vlan,
        wan_addrs.clone(),
        wan_arp.clone(),
    ));

    let lan_icmp = Arc::new(ICMPProcessor::create(router.clone(), Some(lan_vlan), lan_addrs.clone()));
    let wan_icmp = Arc::new(ICMPProcessor::create(router.clone(), Some(wan_vlan), wan_addrs.clone()));

    /*
    NAT can run first:
    - 
    */

    // TODO: Need to configure ips and DHCP settings.
    let lan_dhcp_server = Arc::new(DhcpServer::create(
        router.clone(),
        iface_index,
        Some(lan_vlan),
        lan_addrs.clone(),
        DhcpServerConfig {
            server_ip: [192, 168, 0, 1],
            client_start_ip: [192, 168, 0, 100],
            client_end_ip: [192, 168, 0, 200],
        }
    ));

    let wan_dhcp_client = Arc::new(DhcpClient::create(
        router.clone(),
        iface_index,
        wan_addrs.clone(),
        Some(wan_vlan),
    ));

    let factories: Vec<Arc<dyn FrameProcessorFactory>> = vec![
        nat,

        wan_arp,
        wan_icmp,
        wan_dhcp_client,

        lan_arp,
        lan_icmp,
        lan_dhcp_server,
    ];

    // for processor in processors {
    //     router.add_processor(iface_index, processor);
    // }


    let mut threads = vec![];
    for socket in xdp_sockets {
        let mut processors = vec![];
        for f in &factories {
            processors.push(f.create_processor());
        }
        
        threads.push(executor::new_thread(move || {

            eprintln!("xdp thread stopped: {:?}", xdp_socket_thread(socket, &mut processors));


        }));
    }

    println!("Running!");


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
    
    drop(threads);

    drop(factories);



    Ok(())
}