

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
use crate::utils::*;
use crate::addr::*;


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
pub struct NATProcessorFactory {
    shared: Arc<Shared>,

    udp_table: Arc<RestrictedConeNATTable>,
    tcp_table: Arc<RestrictedConeNATTable>,
    internal_sender: Arc<ARPProcessorFactory>,
    external_sender: Arc<ARPProcessorFactory>,
}

struct Shared {
    network: Arc<dyn NetworkController>,

    internal_iface: usize,
    internal_vlan: u16,
    internal_addrs: Arc<InterfaceAddressContainer>,


    external_iface: usize,
    external_vlan: u16,
    external_addrs: Arc<InterfaceAddressContainer>,

}

impl FrameProcessorFactory for  NATProcessorFactory {
    fn create_processor(&self) -> Box<dyn FrameProcessor> {
        Box::new(NATProcessor {
            shared: self.shared.clone(),
            udp_table: RestrictedConeNATTableCache::new(self.udp_table.clone()),
            tcp_table: RestrictedConeNATTableCache::new(self.tcp_table.clone()),
            internal_sender: self.internal_sender.create_sender(),
            external_sender: self.external_sender.create_sender(),
            internal_addrs: self.shared.internal_addrs.get(),
            external_addrs: self.shared.external_addrs.get(),

        })
    }
}



/*
Three options:
- Hold
- 

VLAN

Parse the VLAN tag.

*/

impl NATProcessorFactory {

    pub fn create(
        network: Arc<dyn NetworkController>,
        internal_iface: usize,
        internal_vlan: u16,
        internal_addrs: Arc<InterfaceAddressContainer>,
        internal_sender: Arc<ARPProcessorFactory>,

        external_iface: usize,
        external_vlan: u16,
        external_addrs: Arc<InterfaceAddressContainer>,
        external_sender: Arc<ARPProcessorFactory>,

    ) -> Self {
        Self {
            shared: Arc::new(Shared {
                network,
                internal_iface,
                internal_vlan,
                internal_addrs,

                external_iface,
                external_vlan,
                external_addrs,
            }),

            internal_sender,
            external_sender,

            udp_table: Arc::new(RestrictedConeNATTable::new()),
            tcp_table: Arc::new(RestrictedConeNATTable::new())

        }
    }
}


struct NATProcessor {
    shared: Arc<Shared>,
    udp_table: RestrictedConeNATTableCache,
    tcp_table: RestrictedConeNATTableCache,
    internal_sender: ARPSender,
    external_sender: ARPSender,

    internal_addrs: InterfaceAddresses,
    external_addrs: InterfaceAddresses,
}

impl FrameProcessor for NATProcessor {
    fn start_frame_batch(&mut self) {
        self.internal_addrs = self.shared.internal_addrs.get();
        self.external_addrs = self.shared.external_addrs.get();
    }

    fn process_frame(&mut self, interface_index: usize, data: &mut [u8], now: Instant) -> FrameProcessingResult {
        self.process_inner(interface_index, data, now).unwrap_or(FrameProcessingResult::Passthrough)
    }
}

impl NATProcessor {

    fn process_inner(&mut self, _iface_index: usize, data: &mut [u8], now: Instant) -> Option<FrameProcessingResult> {
        let (eth_header, eth_raw_data) = EthernetHeader::parse(data)?;
        if eth_header.ether_type != VLAN_ETHERTYPE {
            return None;
        }

        let (vlan_header, eth_data) = VLANHeader::parse(eth_raw_data)?;
        if vlan_header.ether_type != IPV4_ETHERTYPE {
            return None;
        }

        let vlan_id = vlan_header.id();

        // TODO: 

        // TODO: Chech based on vlan
        /*
        // All NAT'ed packets should be ones that were directly send to our local MAC address.
        let iface_addrs = self.network.interface_addresses(iface_index);
        if iface_addrs.mac_address != eth_header.destination_mac {
            return None;
        }
        */


        let (ipv4_header, ipv4_options, ipv4_data) = IPv4Header::parse(eth_data)?;

        // Probably DHCP.
        if ipv4_header.destination_address == [255,255,255,255] {
            return None;
        }

        if vlan_id == self.shared.internal_vlan {
            if ipv4_header.destination_address == self.internal_addrs.ip_v4? {
                return None;
            }

        } else if vlan_id == self.shared.external_vlan {
            if ipv4_header.destination_address != self.external_addrs.ip_v4? {
                return None;
            }
        } else {
            return None;
        }


        // TODO: Ignore stuff directed at our internal ip (when internal NAT'ing)

        match ipv4_header.protocol {
            // TODO: ICMP ping NATing

            TCP_PROTOCOL => {
                let (tcp_header, tcp_options, tcp_data) = TCPHeader::parse(ipv4_data)?;

                if vlan_id == self.shared.internal_vlan {
                    
                    let external_port = self.tcp_table.translate_internal(
                        ipv4_header.source_address, // internal_ip
                        tcp_header.source_port.get(), // internal_port
                        ipv4_header.destination_address, // remote_ip
                        tcp_header.destination_port.get(), // remote_port
                        now
                    )?;

                    tcp_header.source_port = external_port.into();

                    ipv4_header.source_address = self.external_addrs.ip_v4?;

                    eth_header.source_mac = self.external_addrs.mac_address;
                    eth_header.destination_mac = Default::default();

                    // tcp_header.calculate_checksum(ipv4_header, tcp_options, tcp_data);
                    // ipv4_header.calculate_checksum(ipv4_options);

                    vlan_header.set_id(self.shared.external_vlan);
                    return Some(self.external_sender.send(self.external_addrs.gateway_v4?, data, now));


                } else if vlan_id == self.shared.external_vlan {

                    let (internal_ip, internal_port) = self.tcp_table.translate_external(
                        tcp_header.destination_port.get(), // external_port
                        ipv4_header.source_address, // remote_ip
                        tcp_header.source_port.get(), // remote_port
                        now
                    )?;

                    tcp_header.destination_port = internal_port.into();
                    ipv4_header.destination_address = internal_ip;

                    eth_header.source_mac = self.internal_addrs.mac_address;

                    // tcp_header.calculate_checksum(ipv4_header, tcp_options, tcp_data);
                    // ipv4_header.calculate_checksum(ipv4_options);

                    vlan_header.set_id(self.shared.internal_vlan);
                    return Some(self.internal_sender.send(internal_ip, data, now));

                }

            }
            UDP_PROTOCOL => {
             
                let (udp_header, udp_data) = UDPHeader::parse(ipv4_data)?;

                if vlan_id == self.shared.internal_vlan {
                    
                    let external_port = self.udp_table.translate_internal(
                        ipv4_header.source_address, // internal_ip
                        udp_header.source_port.get(), // internal_port
                        ipv4_header.destination_address, // remote_ip
                        udp_header.destination_port.get(), // remote_port
                        now
                    )?;

                    udp_header.source_port = external_port.into();

                    ipv4_header.source_address = self.external_addrs.ip_v4?;

                    eth_header.source_mac = self.external_addrs.mac_address;

                    // udp_header.calculate_checksum(ipv4_header, udp_data);
                    // ipv4_header.calculate_checksum(ipv4_options);

                    let gateway = self.external_addrs.gateway_v4?;

                    vlan_header.set_id(self.shared.external_vlan);
                    return Some(self.external_sender.send(gateway, data, now));

                } else if vlan_id == self.shared.external_vlan {


                    let (internal_ip, internal_port) = self.udp_table.translate_external(
                        udp_header.destination_port.get(), // external_port
                        ipv4_header.source_address, // remote_ip
                        udp_header.source_port.get(), // remote_port
                        now
                    )?;

                    udp_header.destination_port = internal_port.into();
                    ipv4_header.destination_address = internal_ip;

                    eth_header.source_mac = self.internal_addrs.mac_address;

                    // udp_header.calculate_checksum(ipv4_header, udp_data);
                    // ipv4_header.calculate_checksum(ipv4_options);

                    vlan_header.set_id(self.shared.internal_vlan);
                    return Some(self.internal_sender.send(internal_ip, data, now));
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

        ipv4_header.source_address = external_addrs.ip_v4?;

        eth_header.source_mac = external_addrs.mac_address;
        eth_header.destination_mac = Default::default();

        tcp_header.calculate_checksum(ipv4_header, tcp_options, tcp_data);
        ipv4_header.calculate_checksum(ipv4_options);

        self.external_sender.send(external_addrs.gateway_v4?, data);
    }
    */
}



