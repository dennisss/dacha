use std::sync::Arc;
use std::time::Instant;

use net_packets::*;

use crate::handler::*;
use crate::addr::*;
use crate::utils::*;


/// Currently this mainly listens for ICMP echo requests and
/// sends back replies.
#[derive(Clone)]
pub struct ICMPProcessor {
    network: Arc<dyn NetworkController>,
    vlan_id: Option<u16>,
    interface_addrs: Arc<InterfaceAddressContainer>
}

impl FrameProcessorFactory for ICMPProcessor {
    fn create_processor(&self) -> Box<dyn FrameProcessor> {
        Box::new(self.clone())
    }
}

impl FrameProcessor for ICMPProcessor {
    fn process_frame(&mut self, interface_index: usize, data: &mut [u8], now: Instant) -> FrameProcessingResult {
        self.process_impl(interface_index, data).unwrap_or(FrameProcessingResult::Passthrough)
    }
}

impl ICMPProcessor {

    pub fn create(
        network: Arc<dyn NetworkController>,
        vlan_id: Option<u16>,
        interface_addrs: Arc<InterfaceAddressContainer>,
    ) -> Self {
        Self {
            network,
            vlan_id,
            interface_addrs
        }
    }

    fn process_impl(&mut self, interface_index: usize, data: &mut [u8]) -> Option<FrameProcessingResult> {
        let (eth_header, eth_data) = parse_ethernet_header_for_vlan(
            data,
            IPV4_ETHERTYPE,
            self.vlan_id
        )?;


        let iface_addrs = self.interface_addrs.get();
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
