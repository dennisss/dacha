use std::sync::Arc;
use std::time::{Instant, Duration};
use std::collections::HashSet;

use common::hash::FastHasherBuilder;
use executor::sync::SyncMutex;
use net_packets::*;

use crate::handler::*;
use crate::utils::*;
use crate::addr::*;

// TODO: NEed to implement the broadcast flag.


/// How long we will reserve an ip for a client that requests one via DHCPDISCOVER
/// and hasn't yet sent out a DHCPREQUEST.
const PENDING_LEASE_DURATION: u32 = 60 * 5;

const ACKED_LEASE_DURATION: u32 = 86400;


pub struct DhcpServerConfig {
    pub server_ip: Ipv4Addr,
    pub client_start_ip: Ipv4Addr,
    pub client_end_ip: Ipv4Addr
}

pub struct DhcpServer {
    shared: Arc<Shared>,
}


struct Shared {
    network: Arc<dyn NetworkController>,
    interface_index: usize,
    vlan_id: Option<u16>,
    interface_addrs: Arc<InterfaceAddressContainer>,

    assignable_ranges: Vec<IpRange>,
    server_ip: [u8; 4],
    gateway: [u8; 4],
    dns_server: [u8; 4],
    subnet_mask: [u8; 4],

    state: SyncMutex<State>,
}

#[derive(Default)]
struct State {
    assignments: Vec<Assignment>,
    assigned_ips: HashSet<u32, FastHasherBuilder>,
}

struct Assignment {
    client_id: Vec<u8>,
    start: Instant,
    end: Instant,
    ip: [u8; 4],
}

struct IpRange {
    start: u32,
    end: u32,
}

impl DhcpServer {
    pub fn create(
        network: Arc<dyn NetworkController>,
        interface_index: usize,
        vlan_id: Option<u16>,
        interface_addrs: Arc<InterfaceAddressContainer>,
        config: DhcpServerConfig
    ) -> Self {

        let server_ip = [24, 6, 214, 1];

        let client_ip = [24, 6, 214, 167];

        let shared = Arc::new(Shared {
            network,
            interface_index,
            vlan_id,
            interface_addrs,
            server_ip: config.server_ip,
            gateway: config.server_ip,
            dns_server: [8,8,8,8],
            subnet_mask: [255,255,255,0], // TODO: Customize
            assignable_ranges: vec![
                IpRange {
                    start: u32::from_be_bytes(config.client_start_ip),
                    end: u32::from_be_bytes(config.client_end_ip) + 1
                }
            ],
            state: SyncMutex::default()
        });

        Self {
            shared,
        }
    }

    fn receive_packet(
        shared: &Shared,
        state: &mut State,
        ethernet: &EthernetHeader,
        request_ip: &IPv4Header,
        request: &DHCPHeader,
        request_options: &[DHCPOption]
    ) -> Option<()> {
        if request.op != 1 {
            return None;
        }
        
        let request_type = *request_options.iter().find_map(|o| {
            match o {
                DHCPOption::DHCPMessageType(v) => Some(v),
                _ => None
            }
        })?;

        println!("REQ: {:?}", request_type);

        let mut custom_client_id: Option<&[u8]> = None;
        let client_id: &[u8] = {
            let opt = request_options.iter().find_map(|o| {
                match o {
                    DHCPOption::DHCPClientIdentifier(v) => Some(v),
                    _ => None
                }
            });

            match opt {
                Some(v) => {
                    if v.len() < 2 {
                        return None;
                    }

                    custom_client_id = Some(&v);
                    v
                }
                None => {
                    &request.client_hardware_addr
                }
            }
        };


        /*
            options.push(DHCPOption::DHCPRequestedIpAddress(state.client_ip));

            if include_server_id {
                options.push(DHCPOption::DHCPServerIdentifier(state.server_ip));
            }


            TODO: Check the client provided server identifier.
        */

        let mut requested_client_ip = None;
        {
            let opt = request_options.iter().find_map(|o| {
                match o {
                    DHCPOption::DHCPRequestedIpAddress(v) => Some(v),
                    _ => None
                }
            });

            match opt {
                Some(v) => {
                    requested_client_ip = Some(*v);
                }
                None => {
                    if request_ip.source_address != [0,0,0,0] {
                        requested_client_ip = Some(request_ip.source_address);
                    }
                }
            }
        }



        match request_type {

            DHCPMessageType::DHCPDISCOVER | DHCPMessageType::DHCPREQUEST => {

                let is_request = request_type == DHCPMessageType::DHCPREQUEST;

                let client_ip = Self::assign_ip(shared, state, client_id, requested_client_ip, is_request)?; 

                println!("ASSIGN IP: {:?}", client_ip);

                // let mac_addr = shared.network.mac_address(shared.interface_index);

                let mut res = vec![];

                let mut dhcp = DHCPHeader::empty();
                dhcp.op = 2; // reply
                dhcp.xid = request.xid;
                dhcp.server_ip_addr = [0,0,0,0]; // This is used for PXE stuff so better to clear
                dhcp.gateway_ip_addr = shared.gateway;
                dhcp.client_hardware_addr = request.client_hardware_addr;
                dhcp.your_ip_addr = client_ip;
                res.extend_from_slice(dhcp.as_bytes());

                for option in Self::generate_options(
                    &shared, &state, if is_request { DHCPMessageType::DHCPACK } else { DHCPMessageType::DHCPOFFER }, custom_client_id
                ) {
                    option.serialize(&mut res);
                }

                // TODO: Need to handle the broadcast flag.
                {
                    let mac_addr = shared.interface_addrs.get().mac_address;

                    let mut packet = vec![];

                    serialize_ethernet_header(
                        mac_addr,
                        ethernet.source_mac,
                        IPV4_ETHERTYPE,
                        shared.vlan_id,
                        &mut packet
                    );

                    let mut ipv4 = IPv4Header::new(
                        core::mem::size_of::<UDPHeader>() + res.len(),
                        UDP_PROTOCOL,
                        shared.server_ip,
                        client_ip,
                    );
                    ipv4.calculate_checksum(&[]);
                    packet.extend_from_slice(ipv4.as_bytes());

                    let mut udp = UDPHeader {
                        source_port: DHCP_SERVER_PORT.into(),
                        destination_port: DHCP_CLIENT_PORT.into(),
                        length: ((core::mem::size_of::<UDPHeader>() + res.len()) as u16).into(),
                        checksum: 0u16.into()
                    };
                    udp.calculate_checksum(&ipv4, &res);
                    packet.extend_from_slice(udp.as_bytes());

                    packet.extend_from_slice(&res);

                    shared.network.send(shared.interface_index, &packet);
                }

            }
            _ => {

            }


        }


        Some(())
    }

    fn assign_ip(
        shared: &Shared,
        state: &mut State,
        client_id: &[u8],
        requested_client_ip: Option<[u8; 4]>,
        is_request: bool,
    ) -> Option<[u8; 4]> {

        let now = Instant::now();

        let lease_duration = Duration::from_secs(
            if is_request { ACKED_LEASE_DURATION } else { PENDING_LEASE_DURATION } as u64
        );

        // TODO: Clean up old assignments.

        for assignment in &mut state.assignments {
            if assignment.client_id == client_id {
                if is_request && Some(assignment.ip) != requested_client_ip {
                    return None;
                }

                assignment.start = now;

                let new_end = assignment.start + lease_duration;
                assignment.end = assignment.end.max(new_end);

                return Some(assignment.ip);
            }
        }

        let mut assigned_ip = None;

        if let Some(requested_ip) = requested_client_ip {

            let mut can_assign = false;

            let ip_int = u32::from_be_bytes(requested_ip);
            for range in &shared.assignable_ranges {
                if ip_int >= range.start && ip_int < range.end {
                    can_assign = true;
                    break;
                }
            }

            if state.assigned_ips.contains(&ip_int) {
                can_assign = false;
            }

            if is_request && !can_assign {
                return None;
            }

            if can_assign {
                assigned_ip = Some(requested_ip);
            }
        }

        // Generate a new ip address from the allocatable ranges.
        if assigned_ip.is_none() {
            for range in &shared.assignable_ranges {

                for i in range.start..range.end {
                    if state.assigned_ips.contains(&i) {
                        continue;
                    }

                    assigned_ip = Some(i.to_be_bytes());
                    break;
                }

                if assigned_ip.is_some() {
                    break;
                }
            }
        }

        let ip = assigned_ip?;

        state.assignments.push(Assignment {
            client_id: client_id.to_vec(),
            start: now,
            end: now + lease_duration,
            ip
        });
        state.assigned_ips.insert(u32::from_be_bytes(ip));

        Some(ip)
    }


    fn generate_options(
        shared: &Shared,
        state: &State,
        message_type: DHCPMessageType,
        client_id: Option<&[u8]>
    ) -> Vec<DHCPOption> {
        let mut out = vec![
            DHCPOption::DHCPMessageType(
                message_type,
            ),
            DHCPOption::DHCPServerIdentifier(
                shared.server_ip,
            ),
            DHCPOption::DHCPIpAddressLeaseTime(
                ACKED_LEASE_DURATION,
            ),
            DHCPOption::DHCPRenewalTimeValue(
                43200,
            ),
            DHCPOption::DHCPRebindingTimeValue(
                75600,
            ),
            DHCPOption::SubnetMask(
                shared.subnet_mask,
            ),
            DHCPOption::Router(vec![shared.gateway]),
            DHCPOption::DomainNameServer(
                vec![shared.dns_server],
            ),
        ];

        if let Some(id) = client_id {
            out.push(DHCPOption::DHCPClientIdentifier(id.to_vec()));
        }

        out.push(DHCPOption::End(()));

        out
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

        if udp_header.destination_port.get() != DHCP_SERVER_PORT {
            return None;
        }


        // TODO: After this point, we can always mark as consumed.

        //

        println!("SERVER Packet!");

        // TODO: Validate that we find an 'end' option
        let (header, options) = DHCPHeader::parse_with_options(udp_data)?;

        println!("{:?}", header);

        shared.state.apply(|state| {

            DhcpServer::receive_packet(
                shared,
                &mut *state,
                eth_header,
                ipv4_header,
                header,
                &options
            );


        }).unwrap();

        Some(FrameProcessingResult::Consumed)
    }


}

impl FrameProcessorFactory for DhcpServer {
    fn create_processor(&self) -> Box<dyn FrameProcessor> {
        Box::new(DhcpServerProcessor {
            shared: self.shared.clone()
        })
    }
}



struct DhcpServerProcessor {
    shared: Arc<Shared>
}

impl FrameProcessor for DhcpServerProcessor {
    fn process_frame(&mut self, interface_index: usize, data: &mut [u8], now: Instant) -> FrameProcessingResult {
        DhcpServer::process_impl(&self.shared, interface_index, data).unwrap_or(FrameProcessingResult::Passthrough)
    }
}

