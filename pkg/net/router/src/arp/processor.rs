use std::sync::Arc;
use std::collections::HashMap;
use std::time::{Instant, Duration};

use common::hash::FastHasherBuilder;
use common::errors::*;
use executor::sync::SyncMutex;
use net_packets::*;

use crate::handler::*;

/// Maximum number of entries we will store.
const MAX_ENTRIES: usize = 1000;

/// How often we will retry an ARP request for a single ip if
/// we haven't gotten a recent response.
const RETRY_INTERVAL: Duration = Duration::from_secs(2);

/// How long we will trust an ARP response since receiving it.
///
/// NOTE: We currently assume that ARP requests/responses travel fairly fast so there is
/// negligible staleness when we receive them.
const RESPONSE_TTL: Duration = Duration::from_secs(30);

/// When this amount of time is remaining in the life of a response that is still being
/// used, we will attempt to re-request the latest MAC address.
const REFRESH_TIME_REMAINING: Duration = Duration::from_secs(10);

/// How long since the last usage of an ARP entry 
const IN_USE_TIMEOUT: Duration = Duration::from_secs(60);

/// Any entry in the ARP table which hasn't been used for this long
/// will be cleaned up.
const UNUSED_ENTRY_TIMEOUT: Duration = Duration::from_secs(60);

// TODO: Implement this.
const MAX_ENQUEUED_FRAME_AGE: Duration = Duration::from_secs(5);

const MAX_ENQUEUED_FRAMES: usize = 3;

// const MAX_REMAINING_TIME_FOR_


/*

TODO: Ideally higher level systems would also mark ARP entries as used to ensure we don't consistently send out ARP requests.


ARP Processor

TODO: Limit max entries.

Background task:

- Re-ping close to expiring entries
- Maybe send things from the queue
- Expire stale entries.

*/

pub struct ARPProcessor {
    shared: Arc<Shared>,
}

struct Shared {
    interface_index: usize,
    network: Arc<dyn NetworkController>,
    state: SyncMutex<State>,
}

#[derive(Default)]
struct State {
    cache: HashMap<Ipv4Addr, CacheEntry, FastHasherBuilder>,
}

#[derive(Default)]
struct CacheEntry {
    addr: Option<ResolvedAddress>,

    /// Last time we needed to use this entry.
    last_used: Option<Instant>,

    /// Last time we tried to send an ARP request to refresh this cache entry.
    last_request: Option<Instant>,

    send_queue: Vec<EnqueuedFrame>
}

struct ResolvedAddress {
    addr: MacAddress,

    /// When we last observed this address being used for the ip
    time: Instant,
}

struct EnqueuedFrame {
    time: Instant,
    data: Vec<u8>,
}


impl FrameProcessor for ARPProcessor {
    fn process_frame(&self, interface_index: usize, data: &mut [u8]) -> FrameProcessingResult {
        // TODO: Have this always consume all ARP format packets?

        self.process_impl(interface_index, data).unwrap_or(FrameProcessingResult::Passthrough)
    }
}

impl ARPProcessor {

    pub fn create(
        network: Arc<dyn NetworkController>,
        interface_index: usize,
    ) -> Self {
        Self {
            shared: Arc::new(Shared {
                interface_index,
                network,
                state: Default::default(),
            })
        }
    }

    async fn background_thread() -> Result<()> {

        loop {
            /*
            Main jobs:
            - Remove stale entries.
            - Trigger ARP request retry attempts for used entries.

            */
            
            executor::sleep(Duration::from_secs(2)).await?;
        }
    }

    /// Sends the given ethernet packet to the given IP.
    ///
    /// This may enqueue the packet if the IP doesn't have
    /// a known MAC address yet.
    pub fn send(&self, ip: Ipv4Addr, data: &mut [u8]) {

        if ip == [255,255,255,255] {
            self.send_with_mac(BROADCAST_MAC_ADDRESS, data);
            return;
        }

        let mut send_request = false;
        let mac = self.shared.state.apply(|state| {

            let entry = state.cache.entry(ip).or_default();
            let now = Instant::now();
            entry.last_used = Some(now);

            if let Some(a) = &entry.addr {
                if now - a.time < RESPONSE_TTL {
                    return Some(a.addr);
                }
            }

            if entry.last_request.is_none() || now - entry.last_request.unwrap() > RETRY_INTERVAL {
                entry.last_request = Some(now);
                send_request = true;
            }

            while entry.send_queue.len() >= MAX_ENQUEUED_FRAMES {
                entry.send_queue.remove(0);
            }

            println!("BUFFER ARP PACKET");

            entry.send_queue.push(EnqueuedFrame {
                time: now,
                data: data.to_vec()
            });

            None
        }).unwrap();

        if let Some(mac) = mac {
            self.send_with_mac(mac, data);
        }

        if send_request {
            Self::send_arp_request(&self.shared, ip);
        }
    }

    fn send_arp_request(shared: &Shared, target_ip: Ipv4Addr) {

        // TODO: Make sure we are allowed to based on the last send time.

        let iface_addrs = shared.network.interface_addresses(shared.interface_index);

        let local_ip = match iface_addrs.ip_v4 {
            Some(v) => v,
            None => return
        };

        let mut reply = vec![];

        reply.extend_from_slice(EthernetHeader {
            destination_mac: BROADCAST_MAC_ADDRESS,
            source_mac: iface_addrs.mac_address,
            ether_type: ARP_ETHERTYPE,
        }.as_bytes());

        let mut arp = ARPPacket::empty();
        arp.operation = ARP_REQUEST.into();
        arp.sender_hardware_address = iface_addrs.mac_address;
        arp.sender_protocol_address = local_ip;
        arp.target_protocol_address = target_ip;
        reply.extend_from_slice(arp.as_bytes());

        shared.network.send(shared.interface_index, &reply);      
    }

    fn send_with_mac(&self, mac: MacAddress, data: &mut [u8]) {
        let (eth_header, eth_data) = match EthernetHeader::parse(data) {
            Some(v) => v,
            None => return
        };

        eth_header.destination_mac = mac;

        self.shared.network.send(self.shared.interface_index, data);
    }

    fn table_insert(&self, time: Instant, ip: Ipv4Addr, mac: MacAddress) {
        let send_queue = self.shared.state.apply(|state| {
            // TODO: Randomly delete entries over the limit

            let entry = state.cache.entry(ip).or_default();
            entry.addr = Some(ResolvedAddress {
                addr: mac,
                time
            });

            entry.send_queue.split_off(0)
        }).unwrap();

        for mut frame in send_queue {
            self.send_with_mac(mac, &mut frame.data);
        }
    }

    fn process_impl(&self, interface_index: usize, data: &mut [u8]) -> Option<FrameProcessingResult> {
        if interface_index != self.shared.interface_index {
            return None;
        }
    
        let (eth_header, eth_data) = EthernetHeader::parse(data)?;
        // tODO: Just do all comparisons in network endian
        if eth_header.ether_type != ARP_ETHERTYPE {
            return None;
        }

        // Mainly relevant if it is for our IP address

        let pkt = ARPPacket::parse(eth_data)?;

        let iface_addrs = self.shared.network.interface_addresses(interface_index);

        self.table_insert(Instant::now(), pkt.sender_protocol_address, pkt.sender_hardware_address);

        if pkt.operation.get() == ARP_RESPONSE && pkt.target_hardware_address == iface_addrs.mac_address {
            return Some(FrameProcessingResult::Consumed);
        }

        if (
            pkt.operation.get() == ARP_REQUEST &&
            iface_addrs.ip_v4.is_some() &&
            pkt.target_protocol_address == iface_addrs.ip_v4.unwrap()
        ) {
            let mut reply = vec![];
    
            reply.extend_from_slice(EthernetHeader {
                destination_mac: eth_header.source_mac,
                source_mac: iface_addrs.mac_address,
                ether_type: ARP_ETHERTYPE,
            }.as_bytes());

            let mut arp = ARPPacket::empty();
            arp.operation = ARP_RESPONSE.into();
            arp.sender_hardware_address = iface_addrs.mac_address;
            arp.sender_protocol_address = iface_addrs.ip_v4.unwrap();
            arp.target_hardware_address = pkt.sender_hardware_address;
            arp.target_protocol_address = pkt.sender_protocol_address;
            reply.extend_from_slice(arp.as_bytes());

            self.shared.network.send(interface_index, &reply);            

            return Some(FrameProcessingResult::Consumed);
        }

        None
    }

}