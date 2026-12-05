use std::sync::Arc;

use net_packets::*;

use crate::handler::*;


/// Currently this mainly listens for ICMP echo requests and
/// sends back replies.
pub struct ICMPProcessor {
    network: Arc<dyn NetworkController>,
}

impl FrameProcessor for ICMPProcessor {
    fn process_frame(&self, interface_index: usize, data: &mut [u8]) -> FrameProcessingResult {
        self.process_impl(interface_index, data).unwrap_or(FrameProcessingResult::Passthrough)
    }
}

impl ICMPProcessor {

    pub fn create(network: Arc<dyn NetworkController>) -> Self {
        Self {
            network
        }
    }

    fn process_impl(&self, interface_index: usize, data: &mut [u8]) -> Option<FrameProcessingResult> {
        let (eth_header, eth_data) = EthernetHeader::parse(data)?;
        if eth_header.ether_type != IPV4_ETHERTYPE {
            return None;
        }

        let iface_addrs = self.network.interface_addresses(interface_index);
        if iface_addrs.mac_address != eth_header.destination_mac {
            return None;
        }

        let (ipv4_header, ipv4_options, ipv4_data) = IPv4Header::parse(eth_data)?;
        if ipv4_header.protocol != ICMP_PROTOCOL {
            return None;
        }

        if iface_addrs.ip_v4.is_none() || ipv4_header.destination_address != iface_addrs.ip_v4.unwrap() {
            return None;
        }

        let (header, icmp_data) = ICMPHeader::parse(ipv4_data)?;

        if header.typ == 8 && header.code == 0 {
            // Echo Request => Send reply

            core::mem::swap(&mut eth_header.source_mac, &mut eth_header.destination_mac);
            // NOTE: THis does not change the IPv4 checksum.
            core::mem::swap(
                &mut ipv4_header.source_address,
                &mut ipv4_header.destination_address
            );

            header.typ = 0;
            header.calculate_checksum(icmp_data);

            self.network.send(interface_index, data);

            return Some(FrameProcessingResult::Consumed);
        }

        None
    }

}
