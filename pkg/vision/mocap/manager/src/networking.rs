use std::sync::Arc;
use std::collections::HashMap;

use common::errors::*;
use common::hash::FastHasherBuilder;
use net::route::NetworkInterfaceRoute;
use net::ip::SocketAddr;
use cluster_client::id::{entity_id_to_string, entity_id_from_string};
use mocap_proto::mocap::*;
use ptp_proto::ptp::TimeSyncStub;
use ptp_core::BasicTimeNode;

/*
On linux, for testing you can run the following to remove the conneciton:
    nmcli connection delete mocap

*/

pub struct CameraResolver {
    route: NetworkInterfaceRoute,
    client: net::dns::Client,
    iface_description: String,
}

pub struct CameraConnection {
    pub ptp_stub: Arc<TimeSyncStub>,
    pub camera_stub: Arc<CameraStub>,
    pub ptp_addr: String,
    pub rpc_addr: String,
}

impl CameraResolver {

    /// NOTE: In some cases this will fail if we are blocked on setup so will need to be retried later.
    pub async fn create() -> Result<Self> {
        /*
        let config = shared.config.read().await?;

        if config.camera_service().is_empty() {
            return Ok(());
        }

        let resolver = cluster_client::ServiceResolver::create(
            config.camera_service(), shared.meta_client.clone()
        )?;

        drop(config);
        */


        let (route, iface_description) = Self::find_interface().await?;

        let client = net::dns::Client::create_multicast_insecure_with_route(route.clone()).await?;

        Ok(Self {
            route, client, iface_description
        })
    }

    pub fn iface_name(&self) -> String {
        self.route.name.clone()
    }

    pub fn iface_description(&self) -> String {
        self.iface_description.clone()
    }

    pub async fn create_time_server(&self) -> Result<BasicTimeNode> {
        let bind_addr = SocketAddr::new(self.route.addr.clone(), 0); // random port
        BasicTimeNode::create(bind_addr, self.route.clone()).await
    }

    pub fn disconnect_missing_cameras(&self) -> bool {
        // With mDNS, we assume there is flakiness so we miss some broadcasts.
        // Should be true if using a clustering system since all cameras will always be in the resolved list.
        false
    }

    // NOTE: DNS currently always waits a total of 1 seconds for this to resolve all cams so
    // this won't return 'fast'
    pub async fn resolve(&mut self) -> Result<HashMap<u64, String, FastHasherBuilder>> {
        /*
        let endpoints = resolver.resolve().await?;
        if endpoints.is_empty() {
            // TODO: Instead rely on the resolver notifications
            executor::sleep(Duration::from_secs(1)).await?;
            continue;
        }

        let mut current_cameras = HashMap::new();
        for endpoint in endpoints {

            let host_name = match &endpoint.authority.host {
                http::uri::Host::Name(v) => v.to_string(),
                _ => return Err(err_msg("Unexpected host name format"))
            };

            let camera_id = match ServiceName::parse(&host_name)?.entity() {
                ServiceEntity::Worker { worker_id, .. } => entity_id_from_string(&worker_id)
                    .ok_or_else(|| err_msg("Failed to parse worker_id format"))?,
                _ => return Err(err_msg("Expected all service endpoints to be workers"))
            };

            current_cameras.insert(camera_id, host_name);
        }
        */

        let mut out = HashMap::default();

        for (addr, ptr) in self.client.resolve_ptr_many("_mocap._tcp.local.").await? {

            // Example PTR string: "camera-h1n1j102va34b._mocap._tcp.local."

            let ptr = match ptr.strip_prefix("camera-") {
                Some(v) => v,
                None => continue
            };
            let ptr = match ptr.strip_suffix("._mocap._tcp.local.") {
                Some(v) => v,
                None => continue
            };

            let id = match entity_id_from_string(&ptr) {
                Some(v) => v,
                None => continue
            };

            out.insert(id, addr.to_string());                
        }

        Ok(out)
    }

    pub async fn connect(&self, endpoint: &str) -> Result<CameraConnection> {

        /*
        // TODO: Ideally we'd just re-use the entire resolved endpoint data.
        // TODO: This also needs to factor in any custom port names.
        let channel = create_rpc_channel(
            &endpoint,
            shared.meta_client.clone()
        ).await?;
        */

        let mut channel_options: rpc::Http2ChannelOptions = format!("http://{}:82", endpoint)
            .as_str()
            .try_into_result()?;
        channel_options.http.backend_balancer.backend.route = Some(self.route.clone());

        let channel = Arc::new(rpc::Http2Channel::create(channel_options).await?);

        let ptp_stub = Arc::new(TimeSyncStub::new(channel.clone()));
        let camera_stub = Arc::new(CameraStub ::new(channel.clone()));

        Ok(CameraConnection {
            ptp_stub,
            camera_stub,
            // rpc_addr: format!("_rpc.{}", endpoint),
            // ptp_addr: format!("_ptp.{}", endpoint),
            rpc_addr: format!("{}:82", endpoint),
            ptp_addr: format!("{}:319", endpoint),
        })
    }

    pub async fn connect_to_supervisor(
        &self, endpoint: &str
    ) -> Result<Arc<SupervisorStub>> {
        let mut channel_options: rpc::Http2ChannelOptions = format!("http://{}:81", endpoint)
            .as_str()
            .try_into_result()?;
        channel_options.http.backend_balancer.backend.route = Some(self.route.clone());

        let channel = Arc::new(rpc::Http2Channel::create(channel_options).await?);

        Ok(Arc::new(SupervisorStub::new(channel.clone())))
    }


    async fn find_interface() -> Result<(NetworkInterfaceRoute, String)> {

        let mut ifaces = net_iface::NetworkInterface::list().await?;

        ifaces.retain(|i| {
            match i.typ {
                net_iface::NetworkInterfaceType::PhysicalEthernet => true,
                _ => false
            }
        });

        let mut unconfigured_ifaces = vec![];

        // Try to find an already setup link local interface
        // TODO: Also check that it is 'up'?
        for iface in &ifaces {
            
            let mut has_ipv4 = false;
            for addrs in &iface.addrs {
                let ip = match &addrs.addr {
                    net_iface::NetworkInterfaceAddr::IP(v) => v,
                    _ => continue
                };

                let ipv4 = match &ip {
                    net::ip::IPAddress::V4(v) => v,
                    _ => continue
                };

                has_ipv4 = true;

                if ipv4[0] == 169 && ipv4[1] == 254 {
                    return Ok((NetworkInterfaceRoute {
                        name: iface.name.clone(),
                        addr: ip.clone(),
                        index: iface.index
                    },
                    iface.description.clone())
                    );
                }
            }

            if !has_ipv4 {
                unconfigured_ifaces.push(iface.name.clone());
            }
        }

        // Trying to setup the interface.
        //
        // NOTE: "nmcli -t -f NAME,device connection show" will not show the device if
        // a connection is not connected (e.g. cable is disconnected), so existing
        // profiles are looked up by the interface they are bound to and are re-used
        // instead of adding a new one on every retry.
        #[cfg(target_os = "linux")]
        {
            // Prefer an interface with a link so that unused ports don't get picked
            // over the one the cameras are connected to.
            let iface_name = unconfigured_ifaces.iter()
                .find(|name| linux_nm::has_carrier(name))
                .or(unconfigured_ifaces.first())
                .ok_or_else(|| err_msg("Could not find any unconfigured interface"))?;
            return Err(linux_nm::ensure_link_local_profile(iface_name));
        }

        Err(err_msg("Failed to find an appropriate ethernet interface"))
    }
}


pub struct UpdateClient {
    req_stream: rpc::ClientStreamingRequest<UpdateRequest>,
    res_stream: rpc::ClientStreamingResponse<UpdateResponse>,
}

impl UpdateClient {

    pub async fn create(stub: &SupervisorStub) -> Result<Self> {
        let ( req_stream, res_stream) = stub.Update(&rpc::ClientRequestContext::default()).await;
        Ok(Self {
            req_stream,
            res_stream
        })
    }

    pub async fn send(&mut self, req: &UpdateRequest) -> Result<()> {
        if !self.req_stream.send(req).await {
            self.req_stream.close().await;
        }

        if let Some(res) = self.res_stream.recv().await {
            // println!("Got it: {:?}", res);
        } else {
            self.res_stream.finish().await?;

            return Err(err_msg("Stream ended without an error"));
        }

        Ok(())
    }

    pub async fn start_update(&mut self) -> Result<()> {
        let mut req = UpdateRequest::default();
        req.start_update_mut();
        self.send(&req).await
    }

    pub async fn commit_update(&mut self) -> Result<()> {
        let mut req = UpdateRequest::default();
        req.commit_update_mut();
        self.send(&req).await
    }

    pub async fn send_payload(&mut self, data: &[u8]) -> Result<()> {
        for chunk in data.chunks(8192) {
            let mut req = UpdateRequest::default();
            req.set_payload_chunk(chunk);
            self.send(&req).await?;
        }

        Ok(())
    }

    pub async fn write_file(&mut self, path: &str) -> Result<()> {
        let mut req = UpdateRequest::default();
        req.write_file_mut().set_path(path);
        self.send(&req).await
    }
}

pub async fn restart_camera(stub: &SupervisorStub) -> Result<()> {
    let mut req = SupervisorRunRequest::default();
    req.set_command("reboot");
    let res = stub.Run(&rpc::ClientRequestContext::default(), &req).await.result?;
    println!("Restart response: {:?}", res);
    Ok(())
}

pub async fn read_camera_file(stub: &SupervisorStub, path: &str) -> Result<Vec<u8>> {
    let mut req = SupervisorReadFileRequest::default();
    req.set_path(path);

    let mut res = stub.ReadFile(&rpc::ClientRequestContext::default(), &req).await;

    let mut out = vec![];

    while let Some(chunk) = res.recv().await {
        out.extend_from_slice(chunk.data());
    }

    res.finish().await?;

    Ok(out)
}


#[cfg(target_os = "linux")]
mod linux_nm {
    use std::process::Command;
    use std::sync::Mutex;
    use std::time::{Duration, Instant};

    use common::errors::*;

    /// Name of the NetworkManager profile owned by the mocap app.
    const PROFILE_NAME: &str = "mocap";

    /// Minimum time between two 'nmcli connection up' attempts.
    const ACTIVATE_INTERVAL: Duration = Duration::from_secs(20);

    static LAST_ACTIVATE: Mutex<Option<Instant>> = Mutex::new(None);

    struct Profile {
        name: String,
        uuid: String,
        device: String,
    }

    /// Splits one line of 'nmcli -t' output. Values escape ':' as '\:'.
    fn split_terse(line: &str) -> Vec<String> {
        let mut out = vec![];
        let mut cur = String::new();
        let mut chars = line.chars();
        while let Some(c) = chars.next() {
            match c {
                '\\' => {
                    if let Some(n) = chars.next() {
                        cur.push(n);
                    }
                }
                ':' => out.push(std::mem::take(&mut cur)),
                _ => cur.push(c),
            }
        }
        out.push(cur);
        out
    }

    fn nmcli(args: &[&str]) -> Result<String> {
        let output = Command::new("nmcli").args(args).output()
            .map_err(|e| format_err!("Failed to run nmcli (is NetworkManager installed?): {}", e))?;
        if !output.status.success() {
            return Err(format_err!(
                "nmcli {:?} failed: {}",
                args,
                String::from_utf8_lossy(&output.stderr).trim()
            ));
        }
        Ok(String::from_utf8_lossy(&output.stdout).to_string())
    }

    fn list_profiles() -> Result<Vec<Profile>> {
        let out = nmcli(&["-t", "-f", "NAME,UUID,TYPE,DEVICE", "connection", "show"])
            .map_err(|_| err_msg("Failed to contact NetworkManager"))?;
        let mut profiles = vec![];
        for line in out.lines() {
            let line = line.trim();
            if line.is_empty() {
                continue;
            }
            let parts = split_terse(line);
            if parts.len() < 4 {
                return Err(err_msg("Invalid NetworkManager output"));
            }
            if parts[2] != "802-3-ethernet" {
                continue;
            }
            profiles.push(Profile {
                name: parts[0].clone(),
                uuid: parts[1].clone(),
                device: parts[3].clone(),
            });
        }
        Ok(profiles)
    }

    /// Interface a profile is bound to ('' = any interface).
    fn profile_iface(uuid: &str) -> Result<String> {
        Ok(nmcli(&["-g", "connection.interface-name", "connection", "show", uuid])?.trim().to_string())
    }

    pub fn has_carrier(iface: &str) -> bool {
        std::fs::read_to_string(format!("/sys/class/net/{}/carrier", iface))
            .map(|s| s.trim() == "1")
            .unwrap_or(false)
    }

    /// Makes sure exactly one link-local 'mocap' profile exists for the
    /// interface and that it is being activated. Always returns the status to
    /// report (the caller retries until the interface has a 169.254.x.x address).
    pub fn ensure_link_local_profile(iface_name: &str) -> Error {
        match ensure_inner(iface_name) {
            Ok(msg) => err_msg(msg),
            Err(e) => e,
        }
    }

    fn ensure_inner(iface_name: &str) -> Result<String> {
        if !has_carrier(iface_name) {
            return Ok(format!(
                "Interface '{}' has no link (check the cable / camera switch power). Waiting...",
                iface_name
            ));
        }

        let profiles = list_profiles()?;

        // Something else is already active on this interface (e.g. a user profile).
        if let Some(active) = profiles.iter().find(|p| p.device == iface_name) {
            return Ok(format!(
                "Interface '{}' is already configured under connection '{}'. Waiting to get an IP...",
                iface_name, active.name
            ));
        }

        // Existing mocap profiles for this interface (or unbound ones) and any other
        // profile that was set up for exactly this interface.
        let mut ours = vec![];
        let mut other = None;
        for p in &profiles {
            let bound = profile_iface(&p.uuid)?;
            if p.name == PROFILE_NAME {
                if bound.is_empty() || bound == iface_name {
                    ours.push(p);
                }
            } else if bound == iface_name {
                other = Some(p);
            }
        }

        if let Some(keep) = ours.first() {
            // Clean up duplicates created by older versions of this software.
            let mut removed = 0;
            for dup in ours.iter().skip(1) {
                if dup.device.is_empty() && nmcli(&["connection", "delete", "uuid", &dup.uuid]).is_ok() {
                    removed += 1;
                }
            }
            if removed > 0 {
                println!("Removed {} duplicate '{}' NetworkManager profiles", removed, PROFILE_NAME);
            }

            {
                let mut last = LAST_ACTIVATE.lock().unwrap();
                if let Some(t) = *last {
                    if t.elapsed() < ACTIVATE_INTERVAL {
                        return Ok(format!(
                            "Waiting for '{}' on '{}' to get a link-local IP...", PROFILE_NAME, iface_name
                        ));
                    }
                }
                *last = Some(Instant::now());
            }

            // Make sure the profile is bound to the interface, autoconnects and is link-local only.
            let _ = nmcli(&[
                "connection", "modify", "uuid", &keep.uuid,
                "connection.interface-name", iface_name,
                "connection.autoconnect", "yes",
                "ipv4.method", "link-local",
                "ipv6.method", "link-local",
            ]);
            println!("Activating existing '{}' profile on {}...", PROFILE_NAME, iface_name);
            if let Err(e) = nmcli(&["connection", "up", "uuid", &keep.uuid, "ifname", iface_name]) {
                return Ok(format!("Activating '{}' on '{}' failed ({}). Retrying...", PROFILE_NAME, iface_name, e));
            }
            return Ok(format!("Activated '{}' on '{}'. Waiting for connection...", PROFILE_NAME, iface_name));
        }

        // Don't compete with a profile that the user created for this interface.
        if let Some(other) = other {
            return Ok(format!(
                "Interface '{}' is already configured under connection '{}'. Waiting to get an IP...",
                iface_name, other.name
            ));
        }

        println!("Newly configuring iface {} for link local addressing...", iface_name);
        nmcli(&[
            "connection", "add", "type", "ethernet",
            "con-name", PROFILE_NAME,
            "ifname", iface_name,
            "connection.autoconnect", "yes",
            "ipv4.method", "link-local",
            "ipv6.method", "link-local",
        ]).map_err(|e| format_err!("Failed to configure {} in NetworkManager: {}", iface_name, e))?;
        *LAST_ACTIVATE.lock().unwrap() = Some(Instant::now());

        // We can't immediately return since network manager takes some time to setup the IP.
        Ok(format!("Configured '{}'. Waiting for connection...", iface_name))
    }

    #[cfg(test)]
    mod tests {
        use super::*;

        #[test]
        fn split_terse_handles_escapes() {
            assert_eq!(split_terse("mocap:abc:802-3-ethernet:"), vec!["mocap", "abc", "802-3-ethernet", ""]);
            assert_eq!(split_terse(r"a\:b:c"), vec!["a:b", "c"]);
        }
    }
}
