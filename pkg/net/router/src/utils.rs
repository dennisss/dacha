use net_packets::*;

pub fn serialize_ethernet_header(
    source_mac: MacAddress,
    destination_mac: MacAddress,
    ether_type: NetworkU16,
    vlan_id: Option<u16>,
    out: &mut Vec<u8>
) {
    out.extend_from_slice(EthernetHeader {
        source_mac,
        destination_mac,
        ether_type:
            if vlan_id.is_none() { ether_type } else { VLAN_ETHERTYPE }
    }.as_bytes());

    if let Some(id) = vlan_id {
        let mut vlan = VLANHeader::default();
        vlan.ether_type = ether_type;
        vlan.set_id(id);
        out.extend_from_slice(vlan.as_bytes());
    }
}

pub fn parse_ethernet_header_for_vlan(
    data: &mut [u8],
    ether_type: NetworkU16,
    vlan_id: Option<u16>,
) -> Option<(&mut EthernetHeader, &mut [u8])> {
    let (eth_header, eth_data) = EthernetHeader::parse(data)?;
    
    if let Some(vlan_id) = vlan_id {
        if eth_header.ether_type != VLAN_ETHERTYPE {
            return None;
        }


        let (vlan_header, vlan_data) = VLANHeader::parse(eth_data)?;

        if vlan_header.id() != vlan_id {
            return None;
        }
        
        if vlan_header.ether_type != ether_type {
            return None;
        }

        return Some((eth_header, vlan_data));
    }
    
    if eth_header.ether_type != ether_type {
        return None;
    }

    Some((eth_header, eth_data))
}