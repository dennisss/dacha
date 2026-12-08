
use std::sync::Arc;
use std::collections::{HashSet, HashMap};
use std::time::{Instant, Duration};

use common::errors::*;
use common::hash::FastHasherBuilder;
use executor::sync::SyncMutex;
use executor_multitask::TaskResource;
use crypto::random::RngExt;
use net_packets::*;

use crate::cache::*;


const TCP_CONNECTION_TIMEOUT: Duration = Duration::from_secs(60*60*4);  // 4 hours.

const UDP_CONNECTION_TIMEOUT: Duration = Duration::from_secs(60*4);  // 4 minutes.

// TODO: Enforce this.
const MAX_CONNECTIONS: usize = 10_000;


const CACHE_TTL: Duration = Duration::from_secs(5);



pub struct RestrictedConeNATTableCache {
    table: Arc<RestrictedConeNATTable>,

    internal_cache: CacheMap<(Ipv4Addr, u16, Ipv4Addr, u16), u16>,
    external_cache: CacheMap<(u16, Ipv4Addr, u16), (Ipv4Addr, u16)>
}

// TODO: Return references instead of cloning
macro_rules! cached_fn {
    ($name: ident < $source:ident -> $cache:ident > ( $( $arg:ident : $t:ty ),* $(,)? ) -> Option < $ret:ty > ) => {

        pub fn $name(
            &mut self,
            $(
                $arg: $t,
            )*
            now: Instant,
        ) -> Option<$ret> {
            let key = ( $($arg,)* );
            if let Some(v) = self.$cache.get(&key, now) {
                return Some(v);
            }

            let new_value = self.$source.$name($($arg,)*);
            if let Some(v) = new_value {
                self.$cache.insert(key, v.clone(), now);
                return Some(v);
            }

            None
        }

    }

}

impl RestrictedConeNATTableCache {

    pub fn new(table: Arc<RestrictedConeNATTable>) -> Self {
        Self {
            table,
            internal_cache: CacheMap::new(CACHE_TTL),
            external_cache: CacheMap::new(CACHE_TTL),
        }
    }

    // TODO: These can use a shared cache to some degree

    cached_fn!(translate_internal < table -> internal_cache > (
        internal_ip: Ipv4Addr,
        internal_port: u16,
        remote_ip: Ipv4Addr,
        remote_port: u16
    ) -> Option<u16>);

    cached_fn!(translate_external < table -> external_cache > (
        external_port: u16,
        remote_ip: Ipv4Addr,
        remote_port: u16
    ) -> Option<(Ipv4Addr, u16)>);
}


/// A table for storing the mapping from an (internal device ip, port) to a
/// port on the shared external interface of a router.
///
/// NOTE: You need a separate instance of this for TCP and UDP.
///
/// This implementation will always map the same (internal ip, port) to the
/// same external port regardless of what the remote endpoint address is but
/// it will allow inbound packets for which a connection has already been established. 
///  
pub struct RestrictedConeNATTable {
    shared: Arc<Shared>,
    task: TaskResource,
}

// TODO: I can use lower precision timestamps for this.

struct Shared {
    /// Dynamically allocatable WAN port range.
    port_range: PortRange,

    state: SyncMutex<State>,
}

struct PortRange {
    start: u16,
    end: u16,
}

#[derive(Default)]
struct State {
    /// Mapping from an external facing port number (on the router) to the
    /// internal peer address which it should map to.
    external_mapping: HashMap<u16, IpPort, FastHasherBuilder>,

    internal_ports: HashMap<IpPort, InternalPortState, FastHasherBuilder>,
}

#[derive(Debug, PartialEq, Eq, Hash, Clone, Copy)]
struct IpPort {
    ip: Ipv4Addr,
    port: u16
}

struct InternalPortState {
    external_port: u16,
    connections: HashMap<IpPort, ConnectionState>,
}

struct ConnectionState {
    last_used: Instant,

    // fin1 , fin2
}

impl RestrictedConeNATTable {

    pub fn new() -> Self {

        let shared = Arc::new(Shared {
            port_range: PortRange { start: 10_000, end: 30_000 },
            state: Default::default()
        });

        let task = TaskResource::spawn_interruptable("NATTable", Self::background_thread(shared.clone()));

        Self {
            task,
            shared
        }
    }

    /// May return None due to port exhaustion
    pub fn translate_internal(
        &self,
        internal_ip: Ipv4Addr,
        internal_port: u16,
        remote_ip: Ipv4Addr,
        remote_port: u16
    ) -> Option<u16> {
        let internal_addr = IpPort { ip: internal_ip, port: internal_port };
        let remote_addr = IpPort { ip: remote_ip, port: remote_port };
        let now = Instant::now();

        self.shared.state.apply(|state| {

            let internal_port = match state.internal_ports.get_mut(&internal_addr) {
                Some(v) => v,
                None => {
                    let external_port = self.generate_port(&state)?;

                    state.external_mapping.insert(external_port, internal_addr);

                    state.internal_ports.insert(internal_addr, InternalPortState {
                        external_port,
                        connections: Default::default()
                    });

                    state.internal_ports.get_mut(&internal_addr).unwrap()
                }
            };

            let connection = internal_port.connections.entry(remote_addr).or_insert_with(|| ConnectionState { last_used: now });
            connection.last_used = now;

            Some(internal_port.external_port)
        }).unwrap()
    }

    pub fn translate_external(
        &self,
        external_port: u16,
        remote_ip: Ipv4Addr,
        remote_port: u16
    ) -> Option<(Ipv4Addr, u16)> {
        let remote_addr = IpPort { ip: remote_ip, port: remote_port };
        let now = Instant::now();

        self.shared.state.apply(|state| {
            let internal_addr = state.external_mapping.get(&external_port)?;
            let internal_port = state.internal_ports.get_mut(&internal_addr)?;
            let connection = internal_port.connections.get_mut(&remote_addr)?;

            connection.last_used = now;

            Some((internal_addr.ip, internal_addr.port))

        }).unwrap()
    }

    // tODO: Move this to the parent.
    async fn background_thread(shared: Arc<Shared>) -> Result<()> {
        loop {
            // Self::garbage_collect(&shared);
            executor::sleep(Duration::from_secs(10)).await?;
        }
    }

    /// NOTE: THe translation methods do not check if an entry is expired so this must be
    /// periodically called to invalidate old connections 
    fn garbage_collect(shared: &Shared) {
        // TODO: use common::tree::binary_heap::BinaryHeap;
        // (or minimally break up the iterator so that it yields between chunks of keys)

        let now = Instant::now();

        shared.state.apply(|state| {
            state.internal_ports.retain(|internal_addr, internal_port| {
                internal_port.connections.retain(|_, connection| {
                    now - connection.last_used < TCP_CONNECTION_TIMEOUT
                });

                if internal_port.connections.is_empty() {
                    state.external_mapping.remove(&internal_port.external_port);
                }

                !internal_port.connections.is_empty()
            });

        }).unwrap();
    }

    fn generate_port(&self, state: &State) -> Option<u16> {
        let mut rng = crypto::random::clocked_rng();

        for _ in 0..5 {
            let port = rng.between::<u16>(self.shared.port_range.start, self.shared.port_range.end);
            if !state.external_mapping.contains_key(&port) {
                return Some(port);
            }
        }

        None
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    
    #[testcase]
    async fn table_works() {
        let table = RestrictedConeNATTable::new();

        assert_eq!(table.translate_external(10000, [8,8,8,8], 80), None);

        let port = table.translate_internal(
            [10,1,0,50],
            1000,
            [8,8,8,8],
            80
        ).unwrap();

        assert_eq!(table.translate_external(port, [8,8,8,8], 80), Some(([10,1,0,50], 1000)));
        assert_eq!(table.translate_external(port, [8,8,8,8], 81), None);
        assert_eq!(table.translate_external(port, [7,7,7,7], 81), None);
        assert_eq!(table.translate_external(port, [7,7,7,7], 80), None);

        let port2 = table.translate_internal(
            [10,1,0,50],
            1000,
            [7,7,7,7],
            81
        ).unwrap(); 

        assert_eq!(port, port2);

        assert_eq!(table.translate_external(port, [8,8,8,8], 80), Some(([10,1,0,50], 1000)));
        assert_eq!(table.translate_external(port, [7,7,7,7], 81), Some(([10,1,0,50], 1000)));


        let port3 = table.translate_internal(
            [10,1,0,51],
            1000,
            [8,8,8,8],
            80
        ).unwrap();

        assert_ne!(port, port3);

        assert_eq!(table.translate_external(port, [8,8,8,8], 80), Some(([10,1,0,50], 1000)));
        assert_eq!(table.translate_external(port, [7,7,7,7], 81), Some(([10,1,0,50], 1000)));
        assert_eq!(table.translate_external(port3, [8,8,8,8], 80), Some(([10,1,0,51], 1000)));

    }
}