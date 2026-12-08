use std::sync::Arc;
use std::collections::HashMap;
use std::time::{Instant, Duration};

use common::hash::FastHasherBuilder;
use common::errors::*;
use executor::sync::SyncMutex;
use net_packets::*;
use executor_multitask::TaskResource;


// TODO: NEed to heavily prioritize sending of ARP requests over all else.

use crate::utils::*;
use crate::handler::*;
use crate::addr::*;
use crate::cache::*;

/// Maximum number of entries we will store.
const MAX_ENTRIES: usize = 1000;

/// How often we will retry an ARP request for a single ip if
/// we haven't gotten a recent response.
const RETRY_INTERVAL: Duration = Duration::from_secs(2);

/// How long we will trust an ARP response since receiving it.
///
/// NOTE: We currently assume that ARP requests/responses travel fairly fast so there is
/// negligible staleness when we receive them.
const RESPONSE_TTL: Duration = Duration::from_secs(120); // TODO: Reduce to 30s

/// How long after the previous successful MAC request/response to
/// perform another request to refresh the entry.
const REFRESH_AFTER: Duration = Duration::from_secs(15);

/// How long since the last usage of an ARP entry for us to
/// continue refreshing its mapping. 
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

pub struct ARPProcessorFactory {
    shared: Arc<Shared>,
    task: TaskResource
}

struct Shared {
    interface_index: usize,
    vlan_id: Option<u16>,
    interface_addrs: Arc<InterfaceAddressContainer>,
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


impl ARPProcessorFactory {

    pub fn create(
        network: Arc<dyn NetworkController>,
        interface_index: usize,
        vlan_id: Option<u16>,
        interface_addrs: Arc<InterfaceAddressContainer>,
    ) -> Self {
        let shared = Arc::new(Shared {
            interface_index,
            vlan_id,
            interface_addrs,
            network,
            state: Default::default(),
        });

        let task = TaskResource::spawn_interruptable("ARPProcessor", Self::background_thread(shared.clone()));

        Self {
            shared,
            task
        }
    }

    async fn background_thread(shared: Arc<Shared>) -> Result<()> {

        let mut to_refresh = vec![];

        loop {
            to_refresh.clear();

            let now = Instant::now();
            shared.state.apply(|state| {

                // TODO: Remove stale entries.

                // TODO: More efficient table scans.

                for (ip, entry) in &mut state.cache {
                    let can_send = entry.last_request.is_none() || (now - entry.last_request.unwrap()) > RETRY_INTERVAL;
                    if !can_send {
                        continue;
                    }

                    let recently_used = entry.last_used.is_some() && (now - entry.last_used.unwrap()) < IN_USE_TIMEOUT;
                    if !recently_used {
                        continue;
                    }

                    let need_refresh = entry.addr.is_none() || (now - entry.addr.as_ref().unwrap().time) >= REFRESH_AFTER;
                    if !need_refresh {
                        continue;
                    }


                    to_refresh.push(*ip);
                }
            }).unwrap();

            for ip in to_refresh.drain(..) {
                // println!("REFRESH {:?}", ip);
                Self::send_arp_request(&shared, ip);
            }

            /*
            Main jobs:
            - Remove stale entries.
            - Trigger ARP request retry attempts for used entries.

            */
            
            executor::sleep(Duration::from_secs(2)).await?;
        }

        Ok(())
    }


    // fn can_send_request()

    fn send_arp_request(shared: &Shared, target_ip: Ipv4Addr) {

        // TODO: Make sure we are allowed to based on the last send time.

        let iface_addrs = shared.interface_addrs.get();

        let local_ip = match iface_addrs.ip_v4 {
            Some(v) => v,
            None => return
        };

        let mut reply = vec![];

        // println!("ASK FOR: {:?} => {:?} {:?}", local_ip, target_ip, shared.vlan_id);

        serialize_ethernet_header(
            iface_addrs.mac_address,
            BROADCAST_MAC_ADDRESS,
            ARP_ETHERTYPE,
            shared.vlan_id,
            &mut reply
        );

        let mut arp = ARPPacket::empty();
        arp.operation = ARP_REQUEST.into();
        arp.sender_hardware_address = iface_addrs.mac_address;
        arp.sender_protocol_address = local_ip;
        arp.target_protocol_address = target_ip;
        reply.extend_from_slice(arp.as_bytes());

        shared.network.send(shared.interface_index, &reply);      
    }

    fn send_with_mac_immediate(mac: MacAddress, data: &mut [u8]) -> FrameProcessingResult {
        let (eth_header, eth_data) = match EthernetHeader::parse(data) {
            Some(v) => v,
            None => return FrameProcessingResult::Consumed
        };

        eth_header.destination_mac = mac;

        FrameProcessingResult::Retransmit
    }

    fn send_with_mac(shared: &Shared, mac: MacAddress, data: &mut [u8]) {
        let _ = Self::send_with_mac_immediate(mac, data);

        shared.network.send(shared.interface_index, data);
    }

    fn table_insert(shared: &Shared, time: Instant, ip: Ipv4Addr, mac: MacAddress) {
        let send_queue = shared.state.apply(|state| {
            // TODO: Randomly delete entries over the limit

            let entry = state.cache.entry(ip).or_default();
            entry.addr = Some(ResolvedAddress {
                addr: mac,
                time
            });

            entry.send_queue.split_off(0)
        }).unwrap();

        for mut frame in send_queue {
            Self::send_with_mac(shared, mac, &mut frame.data);
        }
    }

    fn process_impl(shared: &Shared, interface_index: usize, data: &mut [u8]) -> Option<FrameProcessingResult> {
        if interface_index != shared.interface_index {
            return None;
        }
    
        let (eth_header, eth_data) = parse_ethernet_header_for_vlan(
            data, ARP_ETHERTYPE, shared.vlan_id,
        )?;

        // Mainly relevant if it is for our IP address

        let pkt = ARPPacket::parse(eth_data)?;

        // println!("GOT ARP: {:?} {:?}", shared.vlan_id, pkt);

        let iface_addrs = shared.interface_addrs.get();

        Self::table_insert(shared, Instant::now(), pkt.sender_protocol_address, pkt.sender_hardware_address);

        if pkt.operation.get() == ARP_RESPONSE && pkt.target_hardware_address == iface_addrs.mac_address {
            return Some(FrameProcessingResult::Consumed);
        }

        if (
            pkt.operation.get() == ARP_REQUEST &&
            iface_addrs.ip_v4.is_some() &&
            pkt.target_protocol_address == iface_addrs.ip_v4.unwrap()
        ) {
            let mut reply = vec![];

            serialize_ethernet_header(
                iface_addrs.mac_address,
                eth_header.source_mac,
                ARP_ETHERTYPE,
                shared.vlan_id,
                &mut reply
            );
    
            let mut arp = ARPPacket::empty();
            arp.operation = ARP_RESPONSE.into();
            arp.sender_hardware_address = iface_addrs.mac_address;
            arp.sender_protocol_address = iface_addrs.ip_v4.unwrap();
            arp.target_hardware_address = pkt.sender_hardware_address;
            arp.target_protocol_address = pkt.sender_protocol_address;
            reply.extend_from_slice(arp.as_bytes());

            shared.network.send(interface_index, &reply);            

            return Some(FrameProcessingResult::Consumed);
        }

        None
    }

    pub fn create_sender(&self) -> ARPSender {
        ARPSender {
            shared: self.shared.clone(),
            cache: CacheMap::new(Duration::from_secs(5)),
        }

    }

}


pub struct ARPSender {
    shared: Arc<Shared>,
    cache: CacheMap<Ipv4Addr, MacAddress>
}

impl ARPSender {
    /// Sends the given ethernet packet to the given IP.
    ///
    /// This may enqueue the packet if the IP doesn't have
    /// a known MAC address yet.
    pub fn send(&mut self, ip: Ipv4Addr, data: &mut [u8], now: Instant) -> FrameProcessingResult {

        if ip == [255,255,255,255] {
            return ARPProcessorFactory::send_with_mac_immediate(BROADCAST_MAC_ADDRESS, data);
        }

        let (mac, send_request) = self.lookup(ip, data, now);

        if let Some(mac) = mac {
            return ARPProcessorFactory::send_with_mac_immediate(mac, data);
        }

        if send_request {
            ARPProcessorFactory::send_arp_request(&self.shared, ip);
        }

        FrameProcessingResult::Consumed
    }

    fn lookup(&mut self, ip: Ipv4Addr, data: &[u8], now: Instant) -> (Option<MacAddress>, bool) {
        if let Some(mac) = self.cache.get(&ip, now) {
            return (Some(mac), false);
        }

        // println!("CACHE MISS: {:?}", ip);

        let (mac, send_request) = self.lookup_in_state(ip, data); 

        if let Some(mac) = mac {
            self.cache.insert(ip, mac, now);
        }

        (mac, send_request)
    }


    fn lookup_in_state(&self, ip: Ipv4Addr, data: &[u8]) -> (Option<MacAddress>, bool) {
        let mut send_request = false;
        let mac = self.shared.state.apply(|state| {

            let entry = state.cache.entry(ip).or_default();
            let now = Instant::now();
            entry.last_used = Some(now);

            if let Some(a) = &entry.addr {
                if now - a.time < RESPONSE_TTL {
                    return Some(a.addr);
                }

                // println!("Expired: {:?} : {:?}", ip, now - a.time);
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

        (mac, send_request)
    }

}



impl FrameProcessorFactory for ARPProcessorFactory {
    fn create_processor(&self) -> Box<dyn FrameProcessor> {
        Box::new(ARPProcessor {
            shared: self.shared.clone(),
        })
    }
}


struct ARPProcessor {
    shared: Arc<Shared>,
}

impl FrameProcessor for ARPProcessor {
    fn process_frame(&mut self, interface_index: usize, data: &mut [u8], now: Instant) -> FrameProcessingResult {
        // TODO: Have this always consume all ARP format packets?

        ARPProcessorFactory::process_impl(
            &self.shared, interface_index, data).unwrap_or(FrameProcessingResult::Passthrough)
    }
}