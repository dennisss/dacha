use std::collections::HashMap;
use std::sync::Arc;

use common::errors::*;
use common::hash::FastHasherBuilder;
use executor::sync::SyncMutex;
use net::udp::MessageSocket;

use crate::arp::*;
use crate::dhcp::*;
use crate::handler::*;

pub type InterfaceIndex = u32;




// TODO: Need checksum validation everything if not handled by NIC (if check if NIC passed)

// TODO: Rename NetworkInterfaceDriver
pub struct Router {
    shared: Arc<Shared>,
}

struct Shared {
    state: SyncMutex<State>,
}

#[derive(Default)]
struct State {
    interfaces: Vec<InterfaceState>,
}

struct InterfaceState {
    socket: Arc<MessageSocket>,
    addresses: InterfaceAddresses,
    processors: Arc<Vec<Arc<dyn FrameProcessor>>>
}


/*
Multicast:
- https://en.wikipedia.org/wiki/IP_multicast
- "IPv4 multicast packets are delivered using the Ethernet MAC address range 01:00:5E:00:00:00 through 01:00:5E:7F:FF:FF"


AF_XDP references:
- https://docs.ebpf.io/linux/concepts/af_xdp/
- https://docs.kernel.org/networking/af_xdp.html
-


Basic operation:

- Need to receive ethernet packets containing MAC addresses
    - Record the source port mapping to the source MAC
    - If source == router_mac_address
        - Either:
            - It is for external internet
            - Or it has a local IP so handle that accordingly.
                - Pass through the local linux networking stack (127.0.0.1)?
    - Else
        - If destination == 0xfffffffff
            - May need to respond to an ARP packet.
        - Look up MAC address in table and forward there.


socket(AF_PACKET, SOCK_RAW)
    - 6 byte destination MAC
    - 6 byte source MAC
    - 2 byte ethertype (>= 1536)
        - Note that this is in network format
    - Parse mainly requires checking the min length.
    - payload




*/

impl NetworkController for Router {
    fn send(&self, interface_index: usize, data: &[u8]) {
        Self::send_impl(&self.shared, interface_index, data)
    }

    fn interface_addresses(&self, interface_index: usize) -> InterfaceAddresses {
        self.shared.state.apply(|s| {
            s.interfaces[interface_index].addresses.clone()
        }).unwrap()
    }

    fn set_interface_addresses(&self, interface_index: usize, addrs: InterfaceAddresses) {
        self.shared.state.apply(|s| {
            s.interfaces[interface_index].addresses = addrs;
        }).unwrap()
    }
}

use net_packets::*;

impl Router {

    pub fn new() -> Self {
        Self {
            shared: Arc::new(Shared {
                state: Default::default(),
            })
        }
    }
    
    pub async fn add_interface(
        &self, iface_name: &str, addresses: InterfaceAddresses
    ) -> Result<usize> {

        let ifaces = net_iface::NetworkInterface::list().await?;

        let mut iface_index = None;

        for iface in ifaces {
            if iface.name == iface_name {
                iface_index = Some(iface.index);
                break;
            }
        }

        // AF_PACKET/ETH_P_ALL

        let iface_index = iface_index.ok_or_else(|| err_msg("Failed to find interface"))?;

        let fd = unsafe {
            sys::socket(
                sys::AddressFamily::AF_PACKET,
                sys::SocketType::SOCK_RAW,
                sys::SocketFlags::SOCK_CLOEXEC,
                sys::SocketProtocol::ETH_P_ALL,
            )
            .map_err(|e| format_err!("Failed to create raw socket: {}", e))?
        };

        unsafe {
            sys::bind(
                &fd,
                &sys::SocketAddr::raw_interface(iface_index)
            )
            .map_err(|e| format_err!("Failed to bind socket to interface: {}", iface_index))?;
        }

        // Enable promiscuous mode on the interface so we receive everything.
        unsafe {
            let mut req = Box::new(sys::bindings::packet_mreq::default());
            req.mr_ifindex = iface_index as i32;
            req.mr_type = sys::bindings::PACKET_MR_PROMISC as u16;

            let value = core::slice::from_raw_parts(
                core::mem::transmute::<&sys::bindings::packet_mreq, &u8>(&*req),
                core::mem::size_of::<sys::bindings::packet_mreq>()
            );

            sys::setsockopt(
                &fd,
                sys::SocketOptionLevel::SOL_SOCKET,
                sys::SocketOption::SO_BROADCAST,
                value,
            )?;
        }

        let socket = Arc::new(MessageSocket::new(fd));

        let socket2 = socket.clone();
        let num = self.shared.state.apply(|s| {       
            s.interfaces.push(InterfaceState {
                socket: socket2,
                addresses,
                processors: Arc::new(vec![])
            });

            s.interfaces.len() - 1
        }).unwrap();


        println!("{} => {}", iface_name, num);

        // TODO: Hold onto this thread.
        executor::spawn(Self::interface_poller(self.shared.clone(), socket.clone(), num));

        Ok(num)
    }

    pub fn add_processor(&self, interface_index: usize, processor: Arc<dyn FrameProcessor>) {
        self.shared.state.apply(|s| {
            let processors = Arc::make_mut(&mut s.interfaces[interface_index].processors);
            processors.push(processor);
        }).unwrap();
    }

    async fn interface_poller(shared: Arc<Shared>, socket: Arc<MessageSocket>, iface_index: usize) {

        let mut buf = vec![0u8; 1024 * 64];

        loop {
            let (n, addr) = match socket.recv_from(&mut buf).await {
                Ok(v) => v,
                Err(e) => {
                    eprintln!("Interface failed: {}", e);
                    return;
                }
            };
            // println!("RX: {}: {}", n, common::format::format_bytes(&buf[0..n]));
            Self::handle_ethernet_frame(&shared, iface_index, &mut buf[0..n]);
        }



    }

    /*
    Packets will need to be ref counted to 
    */

    fn handle_ethernet_frame(shared: &Shared, iface_index: usize, data: &mut [u8]) {

        let processors = shared.state.apply(|s| {
            s.interfaces[iface_index].processors.clone()
        }).unwrap();

        for processor in processors.iter() {
            if processor.process_frame(iface_index, data) == FrameProcessingResult::Consumed {
                return;
            }
        }

        println!("[iface: {}] Packet dropped: {}", iface_index, common::format::format_bytes(data));
        {
            let (eth, eth_payload) = match EthernetHeader::parse(data) {
                Some(v) => v,
                None => {
                    eprintln!("Invalid ethernet header");
                    return;
                }
            };

            println!("- {:?}", eth);

            match eth.ether_type {
                ARP_ETHERTYPE => {

                }

                IPV4_ETHERTYPE => {

                    let (ipv4_header, ipv4_options, ipv4_data) = match IPv4Header::parse(eth_payload) {
                        Some(v) => v,
                        None => {
                            eprintln!("Invalid IPv4 packet");
                            return;
                        }
                    };

                    println!("- {:?}", ipv4_header);

                    match ipv4_header.protocol {

                        UDP_PROTOCOL => {
                            let (udp_header, udp_data) = match UDPHeader::parse(ipv4_data) {
                                Some(v) => v,
                                None => {
                                    eprintln!("Invalid UDP packet");
                                    return;
                                }
                            };

                            println!("- {:?}", udp_header)
                        }

                        TCP_PROTOCOL => {
                            let (tcp_header, tcp_options, tcp_data) = match TCPHeader::parse(ipv4_data) {
                                Some(v) => v,
                                None => {
                                    eprintln!("Invalid TCP packet");
                                    return;
                                }
                            };

                            println!("- {:?}", tcp_header);
                        }

                        _ => {

                        }

                    }


                }

                _ => {


                }

            }
        }

        /*




        let ether_type = eth.ether_type.get();
        // Legacy length field.
        if ether_type < 1536 {
            /*
            TODO: THis is 802.3 LLC frames

            Spanning Tree Protocol (STP / RSTP / MSTP)
            */

            eprintln!("Unsupported legacy ethernet length field used: {}", ether_type);
            return;
        }

        */

        /*
        if eth.destination_mac == BROADCAST_MAC_ADDRESS {

            // TODO: Maybe decrement IPv4 TTL

            // TODO: Handle DHCP / ARP

            // Broadcast to all interfaces except the current one.

        } else if eth.destination_mac == shared.local_mac_address {
            // Handle locally.
        } else {

            // Look up in MAC table.

        }
        */

        // TODO: Every ethernet packet gives us MAC table cache info

        // Based on the MAC table, forward the packet to other ports.

        // 

        /*

        */

    }

    fn send_impl(shared: &Shared, interface_index: usize, data: &[u8]) {
        let socket = shared.state.apply(|s| s.interfaces[interface_index].socket.clone()).unwrap();
        let data = data.to_vec();

        executor::spawn(async move {
            if let Err(e) = socket.send(&data).await {
                eprintln!("Send failed: {}", e);
            }
        });
    }


}