use std::sync::Arc;
use std::time::{Instant, Duration};

use common::errors::*;

use executor_multitask::TaskResource;
use executor::sync::SyncMutex;
use crypto::random::*;
use net_packets::*;

use crate::handler::*;
use crate::utils::*;
use crate::addr::*;

/*

- Packets are DHCP over UDP over IPv4 over Ethernet packet

- Client sends DHCPDISCOVER to broadcast MAC / 255.255.255.255
    - Source address: 0.0.0.0
    - UDP source port: 68
    - Destination port: 67

    - DHCP Header:
        - client_hardware_addr
    - DHCP Options
        53 (message type) = 1 DISCOVER
        50 (requested ip)
        55 (parameter request list) : List of options the client wants

        61 : maybe a client id?

- Server sends back OFFER
    - Source port: 67
    - Destination port: 68
    - DHCP Header:
        - Sends back ip in your_ip_addres
        - also has server_ip_address, gateway_ip_address, client_hardware_addr set
    - DHCP options:
        - 1 Subnet mask
        - 3 Router
        - 5 address time (e.g. 86400)
        - 6 domain name server
        - 255

- Client sends a DHCP Request
    - Source IP: 0.0.0.0
    - Destination MAC: 0xfffffff / IP 255.255...
    - DHCP Header
        - SIADDR
        - CHADDR
    - DHCP Options
        - 53 Message type
        - 50 REquest IP Address
        - 54 DHCP Server
- Server responses from ACK
    - YIADDR, SIADDR, CHADDR,
    - Options:
        - 53 message type
        - 1 subnet mask
        - 3 router
        - 51 address time
        - 


Basic goal here is to figure out our IP
and all the other options
- 


InterfaceAddressContainer

*/


const RETRY_TIMEOUT: Duration = Duration::from_secs(2);

/// NOTE: For now this just implements a simple subset of the DHCP protocol
/// with no rebinding stage and without any 'requested ip' persistence across
/// DHCP rounds (DHCPDISCOVER always asks for a new ip assuming the server
/// handles remembering the client).
pub struct DhcpClient {
    task: TaskResource,
    shared: Arc<Shared>,
}

struct Shared {
    network: Arc<dyn NetworkController>,
    interface_index: usize,
    vlan_id: Option<u16>,
    interface_addrs: Arc<InterfaceAddressContainer>,
    state: SyncMutex<State>,
}

#[derive(Default)]
struct State {
    /// Our current IP address (if known).
    client_ip: [u8; 4],

    /// IP address of the currently bound DHCP server.
    server_ip: [u8; 4],

    /// MAC address of the currently bound DHCP server.
    server_mac: [u8; 6],

    last_send_time: Option<Instant>,

    /// If true, the lease is valid since it was accepted at least once
    /// via a DHCPACK but may or may not have expired.
    lease_acked: bool,

    lease_start_time: Option<Instant>,

    lease_duration: Duration,

    rebinding_interval: Duration,

    renewal_interval: Duration,

    subnet_mask: [u8; 4],

    gateway: [u8; 4],

    xid: [u8; 4],

    stage: Stage,
}

#[derive(Debug)]
enum Stage {
    /// Client has just started and hasn't sent anything yet.
    Init,

    /// Client has sent a DHCPDISCOVER and is waiting for a response.
    Selecting,

    /// Client got a DHCPOFFER and has sent a DHCPREQUEST and is
    /// now waiting
    Requesting,

    /// We got a DHCPACK for the last DHCPREQUEST and we are waiting
    /// for some timeout.
    Bound,

    /// We sent another DHCPREQUEST and are waiting for a reply.
    Renewing
}

impl Default for Stage {
    fn default() -> Self {
        Self::Init
    }
}

impl DhcpClient {

    pub fn create(
        network: Arc<dyn NetworkController>,
        interface_index: usize,
        interface_addrs: Arc<InterfaceAddressContainer>,
        vlan_id: Option<u16>,
    ) -> Self {

        let shared = Arc::new(Shared {
            network,
            interface_index,
            vlan_id,
            interface_addrs,
            state: SyncMutex::default()
        });

        let task = TaskResource::spawn_interruptable("DhcpClient", Self::background_thread(shared.clone()));

        Self {
            shared,
            task
        }
    }

    async fn background_thread(shared: Arc<Shared>) -> Result<()> {

        loop {
            shared.state.apply(|state| {
                Self::cycle(&shared, &mut *state);
            })?;

            // TODO: Need some sub-second randomization.
            executor::sleep(Duration::from_secs(1)).await?;
        }

        Ok(())
    }

    fn cycle(shared: &Shared, state: &mut State) {

        match state.stage {
            Stage::Init => {
                Self::new_transaction(state);

                let mac_addr = shared.interface_addrs.get().mac_address;

                let mut offer_req = vec![];

                let mut dhcp = DHCPHeader::empty();
                dhcp.op = 1;

                dhcp.client_hardware_addr[0..mac_addr.len()].copy_from_slice(&mac_addr);
                offer_req.extend_from_slice(dhcp.as_bytes());

                let options = vec![
                    DHCPOption::DHCPMessageType(DHCPMessageType::DHCPDISCOVER),
                    DHCPOption::End(())
                ];

                for option in options {
                    option.serialize(&mut offer_req);
                }

                state.xid = dhcp.xid;
                state.stage = Stage::Selecting;

                Self::send_packet(&shared, state, &offer_req, true);
            }

            Stage::Selecting => {
                if Self::can_retry(state) {
                    state.stage = Stage::Init;
                    Self::cycle(shared, state);
                }
            }

            Stage::Requesting => {
                // if Self::can_retry(state) {
                //     state.stage = Stage::Init;
                //     Self::cycle(shared, state);
                // }


                if Self::can_retry(state) {
                    Self::send_request(shared, state, true, true);
                }

                // TODO: Eventually stop and go back to init. 
            }
            
            Stage::Bound => {
                let elapsed = Instant::now() - state.lease_start_time.unwrap();

                if elapsed >= state.rebinding_interval || elapsed >= state.lease_duration /* || elapsed > Duration::from_secs(5)  */{
                    state.stage = Stage::Init;
                    state.lease_acked = false;
                    Self::cycle(shared, state);
                    return;
                }

                if elapsed >= state.renewal_interval {
                    state.stage = Stage::Renewing;
                    Self::cycle(shared, state);
                    return;
                }
            }
            
            Stage::Renewing => {
                // Directed request towards the one server.
                if Self::can_retry(state) {
                    Self::new_transaction(state);
                    Self::send_request(shared, state, false, false);
                }

                // TODO: Must timeout for the standard reasons in 'Bound' above
            }

        }
    }

    // TODO: Need some backoff.
    fn can_retry(state: &State) -> bool {
        match state.last_send_time {
            Some(last_send_time) => {
                let now = Instant::now();
                now - last_send_time >= RETRY_TIMEOUT
            }
            // Should not retry if nothing sent.
            None => panic!()
        }
    }

    fn receive_packet(
        shared: &Shared,
        state: &mut State,
        ethernet: &EthernetHeader,
        dhcp: &DHCPHeader,
        options: &[DHCPOption]
    ) -> Option<()> {
        if dhcp.op != 2 {
            return None;
        }
        
        let message_type = *options.iter().find_map(|o| {
            match o {
                DHCPOption::DHCPMessageType(v) => Some(v),
                _ => None
            }
        })?;

        // TODO: Check sent to our MAC

        match state.stage {
            Stage::Init => {},
            Stage::Selecting => {
                if message_type != DHCPMessageType::DHCPOFFER {
                    return None;
                }

                println!("Got DHCPOFFER");

                if dhcp.xid != state.xid {
                    return None;
                }

                // TODO: Collect multiple offers over time?

                state.server_ip = *options.iter().find_map(|o| {
                    match o {
                        DHCPOption::DHCPServerIdentifier(v) => Some(v),
                        _ => None
                    }
                })?;
                
                // TODO: Need to do this more.
                // TODO: This is only applicable if we are not going through a proxy.
                state.server_mac = ethernet.source_mac;

                state.client_ip = dhcp.your_ip_addr;

                state.gateway = *options.iter().find_map(|o| {
                    match o {
                        DHCPOption::Router(v) => v.get(0),
                        _ => None
                    }
                })?;

                state.subnet_mask = *options.iter().find_map(|o| {
                    match o {
                        DHCPOption::SubnetMask(v) => Some(v),
                        _ => None
                    }
                })?;

                state.rebinding_interval = Duration::from_secs(*options.iter().find_map(|o| {
                    match o {
                        DHCPOption::DHCPRebindingTimeValue(v) => Some(v),
                        _ => None
                    }
                })? as u64);

                state.renewal_interval = Duration::from_secs(*options.iter().find_map(|o| {
                    match o {
                        DHCPOption::DHCPRenewalTimeValue(v) => Some(v),
                        _ => None
                    }
                })? as u64);

                state.lease_duration = Duration::from_secs(*options.iter().find_map(|o| {
                    match o {
                        DHCPOption::DHCPIpAddressLeaseTime(v) => Some(v),
                        _ => None
                    }
                })? as u64);

                

                /*
                TODO:
                The client SHOULD perform a
                check on the suggested address to ensure that the address is not
                already in use
                */

                Self::send_request(shared, state, true, true);
            }

            Stage::Requesting | Stage::Renewing => {
                if message_type != DHCPMessageType::DHCPACK {
                    return None;
                }

                if dhcp.xid != state.xid {
                    return None;
                }

                println!("BOUND: {:?}!", state.client_ip);

                // Generally this is the same stuff.
                println!("OPTIONS: {:#?}", options);

                // TODO: Extract latest options.

                {
                    let mut iface_addrs = shared.interface_addrs.get();
                    iface_addrs.ip_v4 = Some(state.client_ip);
                    iface_addrs.gateway_v4 = Some(state.gateway);
                    shared.interface_addrs.set(iface_addrs);
                }

                state.lease_acked = true;
                state.lease_start_time = state.last_send_time;
                state.stage = Stage::Bound;
            }
                        
            Stage::Bound => {}
        }

        Some(())
    }

    fn new_transaction(state: &mut State) {
        let mut rng = clocked_rng();
        rng.generate_bytes(&mut state.xid);
    }

    fn send_request(
        shared: &Shared,
        state: &mut State,
        broadcast: bool,
        include_server_id: bool,
    ) {
        let mac_addr = shared.interface_addrs.get().mac_address;

        let mut req = vec![];

        let mut dhcp = DHCPHeader::empty();
        dhcp.op = 1;
        dhcp.xid = state.xid;
        dhcp.client_hardware_addr[0..mac_addr.len()].copy_from_slice(&mac_addr);
        req.extend_from_slice(dhcp.as_bytes());

        let mut options = vec![
            DHCPOption::DHCPMessageType(DHCPMessageType::DHCPREQUEST)
        ];

        if broadcast {
            options.push(DHCPOption::DHCPRequestedIpAddress(state.client_ip));

            if include_server_id {
                options.push(DHCPOption::DHCPServerIdentifier(state.server_ip));
            }
        } else {
            dhcp.client_ip_addr = state.client_ip;
        }

        options.push(DHCPOption::End(()));

        for option in options {
            option.serialize(&mut req);
        }

        state.stage = Stage::Requesting;

        Self::send_packet(&shared, state, &req, broadcast);
    }

    fn send_packet(shared: &Shared, state: &mut State, data: &[u8], broadcast: bool) {
        let mac_addr = shared.interface_addrs.get().mac_address;

        let mut packet = vec![];

        serialize_ethernet_header(
            mac_addr,
            if broadcast { BROADCAST_MAC_ADDRESS} else { state.server_mac },
            IPV4_ETHERTYPE,
            shared.vlan_id,
            &mut packet
        );

        let mut ipv4 = IPv4Header::new(
            core::mem::size_of::<UDPHeader>() + data.len(),
            UDP_PROTOCOL,
            if broadcast { [0,0,0,0] } else { state.client_ip },
            if broadcast { [255,255,255,255] } else { state.server_ip }
        );
        ipv4.calculate_checksum(&[]);
        packet.extend_from_slice(ipv4.as_bytes());

        let mut udp = UDPHeader {
            source_port: DHCP_CLIENT_PORT.into(),
            destination_port: DHCP_SERVER_PORT.into(),
            length: ((core::mem::size_of::<UDPHeader>() + data.len()) as u16).into(),
            checksum: 0u16.into()
        };
        udp.calculate_checksum(&ipv4, data);
        packet.extend_from_slice(udp.as_bytes());

        packet.extend_from_slice(data);

        state.last_send_time = Some(Instant::now());

        shared.network.send(shared.interface_index, &packet);
    }

    fn process_impl(shared: &Shared, interface_index: usize, data: &mut [u8]) -> Option<FrameProcessingResult> {
        let (eth_header, eth_data) = parse_ethernet_header_for_vlan(
            data, IPV4_ETHERTYPE, shared.vlan_id
        )?;

        let iface_addrs = shared.interface_addrs.get();
        if (
            eth_header.destination_mac != iface_addrs.mac_address &&
            eth_header.destination_mac != BROADCAST_MAC_ADDRESS
        ) {
            return None;
        }

        let (ipv4_header, ipv4_options, ipv4_data) = IPv4Header::parse(eth_data)?;
        if ipv4_header.protocol != UDP_PROTOCOL {
            return None;
        }

        let (udp_header, udp_data) = UDPHeader::parse(ipv4_data)?;

        if udp_header.destination_port.get() != DHCP_CLIENT_PORT {
            return None;
        }


        // TODO: After this point, we can always mark as consumed.


        // TODO: Ignore stuff not directed at us.        

        println!("Packet!");

        // TODO: Validate that we find an 'end' option
        let (header, options) = DHCPHeader::parse_with_options(udp_data)?;

        println!("{:?}", header);

        shared.state.apply(|state| {

            DhcpClient::receive_packet(
                shared,
                &mut *state,
                eth_header,
                header,
                &options
            );


        }).unwrap();

        Some(FrameProcessingResult::Consumed)

    }


}

impl FrameProcessorFactory for DhcpClient {
    fn create_processor(&self) -> Box<dyn FrameProcessor> {
        Box::new(DhcpClientProcessor {
            shared: self.shared.clone()
        })
    }
}

struct DhcpClientProcessor {
    shared: Arc<Shared>,
}

impl FrameProcessor for DhcpClientProcessor {
    fn process_frame(&mut self, interface_index: usize, data: &mut [u8], now: Instant) -> FrameProcessingResult {
        DhcpClient::process_impl(&self.shared, interface_index, data).unwrap_or(FrameProcessingResult::Passthrough)
    }
}

