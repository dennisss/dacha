

use std::sync::Arc;
use std::collections::{HashSet, HashMap};
use std::time::{Instant, Duration};

use common::errors::*;
use common::hash::FastHasherBuilder;
use executor::sync::SyncMutex;
use executor_multitask::TaskResource;
use crypto::random::RngExt;
use net_packets::*;

use crate::arp::*;
use crate::handler::*;
use crate::nat::table::*;


/*
TODO: Need thread local caching of NAT results.

Mappings I need:
- external port -> (internal port, )


Each tuple has a separate entry to monitor duration.

- (internal_ip, internal_port, external_ip, external_port) -> 



(external_ip, external_port) -> (internal_ip, internal_port)

(internal_ip, internal_port) -> Vec<Connection entry>


So I do need to have a port list.

()



I need to know 


mapping from 'internal addr' -> 'external port, connection list'

- Usage time is CAS-able.
- Only really need to lock if 


Filter on:
    mac_address == local_mac_address

*/




/// NOTE: This is strictly an IPv4 NAT
pub struct NATProcessor {
    network: Arc<dyn NetworkController>,

    internal_iface: usize,
    internal_sender: Arc<ARPProcessor>,

    external_iface: usize,
    external_sender: Arc<ARPProcessor>,

    udp_table: RestrictedConeNATTable,

    tcp_table: RestrictedConeNATTable,
}

impl FrameProcessor for NATProcessor {
    fn process_frame(&self, interface_index: usize, data: &mut [u8]) -> FrameProcessingResult {
        self.process_inner(interface_index, data).unwrap_or(FrameProcessingResult::Passthrough)
    }
}

/*
Three options:
- Hold
- 

VLAN

Parse the VLAN tag.

*/

impl NATProcessor {

    pub fn create(
        network: Arc<dyn NetworkController>,
        internal_iface: usize,
        internal_sender: Arc<ARPProcessor>,
        external_iface: usize,
        external_sender: Arc<ARPProcessor>,
    ) -> Self {
        Self {
            network,
            internal_iface,
            internal_sender,
            external_iface,
            external_sender,   

            udp_table: RestrictedConeNATTable::new(),
            tcp_table: RestrictedConeNATTable::new()
        }
    }

    // TODO: Need a 

    /*
    Easiest to abstract away the VLAN/Iface stuff


    */

    fn process_inner(&self, iface_index: usize, data: &mut [u8]) -> Option<FrameProcessingResult> {
        let (eth_header, eth_data) = EthernetHeader::parse(data)?;
        if eth_header.ether_type != IPV4_ETHERTYPE {
            return None;
        }

        // let (vlan_header, eth_data) = VLANHeader::parse(eth_raw_data)?;
        // if vlan_header.ether_type != IPV4_ETHERTYPE {
        //     return None;
        // }

        // All NAT'ed packets should be ones that were directly send to our local MAC address.
        let iface_addrs = self.network.interface_addresses(iface_index);
        if iface_addrs.mac_address != eth_header.destination_mac {
            return None;
        }


        let (ipv4_header, ipv4_options, ipv4_data) = IPv4Header::parse(eth_data)?;

        if iface_index == self.internal_iface {
            if ipv4_header.destination_address == iface_addrs.ip_v4? {
                return None;
            }
        }
        if iface_index == self.external_iface {
            if ipv4_header.destination_address != iface_addrs.ip_v4? {
                return None;
            }
        }


        // TODO: Ignore stuff directed at our internal ip (when internal NAT'ing)

        match ipv4_header.protocol {
            // TODO: ICMP ping NATing

            TCP_PROTOCOL => {
                let (tcp_header, tcp_options, tcp_data) = TCPHeader::parse(ipv4_data)?;

                if iface_index == self.internal_iface {
                    
                    let external_port = self.tcp_table.translate_internal(
                        ipv4_header.source_address, // internal_ip
                        tcp_header.source_port.get(), // internal_port
                        ipv4_header.destination_address, // remote_ip
                        tcp_header.destination_port.get() // remote_port
                    )?;

                    tcp_header.source_port = external_port.into();

                    let external_addrs = self.network.interface_addresses(self.external_iface);
                    ipv4_header.source_address = external_addrs.ip_v4?;

                    eth_header.source_mac = external_addrs.mac_address;
                    eth_header.destination_mac = Default::default();

                    // tcp_header.calculate_checksum(ipv4_header, tcp_options, tcp_data);
                    // ipv4_header.calculate_checksum(ipv4_options);

                    let external_addrs = self.network.interface_addresses(self.external_iface);
                    self.external_sender.send(external_addrs.gateway_v4?, data);

                    return Some(FrameProcessingResult::Consumed);

                } else if iface_index == self.external_iface {

                    let (internal_ip, internal_port) = self.tcp_table.translate_external(
                        tcp_header.destination_port.get(), // external_port
                        ipv4_header.source_address, // remote_ip
                        tcp_header.source_port.get() // remote_port
                    )?;

                    tcp_header.destination_port = internal_port.into();
                    ipv4_header.destination_address = internal_ip;

                    let internal_addrs = self.network.interface_addresses(self.internal_iface);
                    eth_header.source_mac = internal_addrs.mac_address;

                    // tcp_header.calculate_checksum(ipv4_header, tcp_options, tcp_data);
                    // ipv4_header.calculate_checksum(ipv4_options);

                    self.internal_sender.send(internal_ip, data);

                    return Some(FrameProcessingResult::Consumed);
                }

            }
            UDP_PROTOCOL => {
             
                let (udp_header, udp_data) = UDPHeader::parse(ipv4_data)?;

                if iface_index == self.internal_iface {
                    
                    let external_port = self.udp_table.translate_internal(
                        ipv4_header.source_address, // internal_ip
                        udp_header.source_port.get(), // internal_port
                        ipv4_header.destination_address, // remote_ip
                        udp_header.destination_port.get() // remote_port
                    )?;

                    udp_header.source_port = external_port.into();

                    let external_addrs = self.network.interface_addresses(self.external_iface);
                    ipv4_header.source_address = external_addrs.ip_v4?;

                    eth_header.source_mac = external_addrs.mac_address;

                    // udp_header.calculate_checksum(ipv4_header, udp_data);
                    // ipv4_header.calculate_checksum(ipv4_options);

                    let external_addrs = self.network.interface_addresses(self.external_iface);
                    self.external_sender.send(external_addrs.gateway_v4?, data);

                    return Some(FrameProcessingResult::Consumed);

                } else if iface_index == self.external_iface {


                    let (internal_ip, internal_port) = self.udp_table.translate_external(
                        udp_header.destination_port.get(), // external_port
                        ipv4_header.source_address, // remote_ip
                        udp_header.source_port.get() // remote_port
                    )?;

                    udp_header.destination_port = internal_port.into();
                    ipv4_header.destination_address = internal_ip;

                    let internal_addrs = self.network.interface_addresses(self.internal_iface);
                    eth_header.source_mac = internal_addrs.mac_address;

                    // udp_header.calculate_checksum(ipv4_header, udp_data);
                    // ipv4_header.calculate_checksum(ipv4_options);

                    self.internal_sender.send(internal_ip, data);

                    return Some(FrameProcessingResult::Consumed);
                }
            }
            _ => {
                println!("TODO: NAT: {}", ipv4_header.protocol);
            }
        };

        None
    }

    /*
    fn process_internal<P: PortHeader>(
        &self,
        table: &RestrictedConeNATTable,
        ipv4_header: &IPv4Header,
        transport_header: &mut P
    ) {
        let external_port = table.translate_internal(
            ipv4_header.source_address, // internal_ip
            tcp_header.source_port.get(), // internal_port
            ipv4_header.destination_address, // remote_ip
            tcp_header.destination_port.get() // remote_port
        )?;

        tcp_header.source_port = external_port.into();

        let external_addrs = self.network.interface_addresses(self.external_iface);
        ipv4_header.source_address = external_addrs.ip_v4?;

        eth_header.source_mac = external_addrs.mac_address;
        eth_header.destination_mac = Default::default();

        tcp_header.calculate_checksum(ipv4_header, tcp_options, tcp_data);
        ipv4_header.calculate_checksum(ipv4_options);

        let external_addrs = self.network.interface_addresses(self.external_iface);
        self.external_sender.send(external_addrs.gateway_v4?, data);
    }
    */
}



