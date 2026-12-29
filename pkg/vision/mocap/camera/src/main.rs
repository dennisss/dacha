#[macro_use]
extern crate common;
#[macro_use]
extern crate macros;

use std::time::Duration;
use std::sync::Arc;

use file::LocalPathBuf;
use common::args::list::CommaSeparated;
use common::errors::*;
use executor_multitask::RootResource;
use rpc_util::NamedPortArg;
use ptp_proto::ptp::*;
use cluster_client::{ClusterServer, ClusterMetaClient};
use net::route::NetworkInterfaceRoute;
use net::ip::IPAddress;
use mocap_proto::mocap::{CameraIntoService, CameraHardwareConfig};
use mocap_camera::MocapCamera;
use mocap_camera_core::CameraHardwareConfigContainer;
use protobuf::StaticMessage;

/*

# Local Testing

cargo run --bin mocap_camera -- \
    --rpc_port=8001 \
    --ptp_port=8002 \
    --ptp_iface=eth0 \
    --dummy

cargo run --bin builder -- build //pkg/vision/mocap/camera:app

# Remote Testing

cargo run --bin cluster_cli -- start_job pkg/net/ptp/config/ptp_follower.job

cargo run --bin cluster_cli -- list workers

cargo run --bin cluster_cli -- log --worker_name=ptp_follower.amv5hvhdjxktg --latest_attempt

*/



const SERVICE_ACL_PROTO: &'static str = r#"
    rules: [
        {
            path: "/"
            is_directory: false
            principals: ["authenticated"]
        },
        {
            path: "/rpc/ptp.TimeSync"
            is_directory: true
            principals: ["authenticated"]
        },
        {
            path: "/rpc/mocap.Camera"
            is_directory: true
            principals: ["authenticated"]
        },
        {
            path: "/camera"
            is_directory: false
            principals: ["authenticated"]
        }
    ]
"#;

pub struct CameraHttpHandler {
    inst: Arc<MocapCamera>,
}

#[async_trait]
impl http::ServerHandler for CameraHttpHandler {
    async fn handle_request<'a>(
        &self,
        req: http::Request,
        ctx: http::ServerRequestContext<'a>,
    ) -> http::Response {
        self.inst.live_stream()
    }
}



#[derive(Args)]
struct Args {
    rpc_port: NamedPortArg,

    ptp_port: NamedPortArg,

    hardware_config: LocalPathBuf,

    #[arg(default = false)]
    dummy: bool,

    // Mainly here to make sure something is explicitly picked.
    mode: Mode,
}

#[derive(Args)]
enum Mode {
    #[arg(name = "RPC_INSECURE")]
    RpcInsecure
}

async fn find_network_interface(iface_name: &str) -> Result<NetworkInterfaceRoute> {
    let ifaces = net_iface::NetworkInterface::list().await?;

    let iface = ifaces.iter().find(|i| i.name == iface_name)
        .ok_or_else(|| format_err!("Failed to find interface: {}", iface_name))?;
        
    Ok(NetworkInterfaceRoute {
        name: iface.name.clone(),
        addr: IPAddress::V4([0,0,0,0]), // not currently used
        index: iface.index
    })
}


#[executor_main]
async fn main() -> Result<()> {

    let args = common::args::parse_args::<Args>()?;

    let service = RootResource::new();

    /*
    let client = ClusterMetaClient::create_from_environment().await?;
    service.register_dependency(client.clone()).await;

    let mut acl = cluster_proto::cluster::ServiceACLProto::default();
    protobuf::text::parse_text_proto(SERVICE_ACL_PROTO, &mut acl)?;

    let mut server = ClusterServer::new(args.rpc_port.value(), acl, client.clone())?;

    let web_handler = web::WebPageHandler::create(web::WebPageOptions {
        title: "Mocap Camera".into(),
        script_path: "built/pkg/vision/mocap/camera/app.js".into(),
        vars: None,
    }).await?;
    server.add_request_handler("/", false, web_handler)?;
    */

    let mut server = rpc::Http2Server::new(Some(args.rpc_port.value()));

    println!("RPC Port: {}", args.rpc_port.value());
    println!("PTP Port: {}", args.ptp_port.value());

    if args.dummy {
        let cam = Arc::new(mocap_camera::DummyMocapCamera::create(1).await?);
        server.add_service(cam.clone().into_service())?;

        let time_sync = Arc::new(ptp_core::DummyTimeSyncNode::create());
        server.add_service(time_sync.clone().into_service())?;

    } else {
        // TODO: Validate that the CPU we are running on matches the 'compute_module' entry
        // listed in here.
        let hardware_config: Arc<CameraHardwareConfigContainer> = {
            let data = file::read(&args.hardware_config).await?;
            let proto = CameraHardwareConfig::parse(&data)?;
            Arc::new(CameraHardwareConfigContainer::new(proto))
        };

        let iface = find_network_interface(&hardware_config.ptp_interface()).await?;

        net::enable_hardware_timestamp_filters(&hardware_config.ptp_interface())?;

        // TODO: Need to ensure that the device matches the interface.
        let mut ptp_device = Arc::new(ptp::PTPDevice::open_default()?);
        // TODO: Should be conditional on whether it is expected to be available.
        ptp_device.configure_pps_output()
            .map_err(|e| format_err!("While enabling PPS output: {}", e))?;

        // TODO: Use the interface bind address.
        let ptp_socket = ptp::TimestampedUdpSocket::create(
            format!("0.0.0.0:{}", args.ptp_port.value()).parse()?,
            &hardware_config.ptp_interface()
        ).await?;

        let basic_node = ptp_core::BasicTimeNode::create("0.0.0.0:400".parse()?, iface).await?;

        // TODO: Implement an offset if we are using CM5 / Pi 5
        let time_sync = Arc::new(ptp::TimeSyncNode::create(/* client.clone(), */ ptp_device.clone(), ptp_socket, Arc::new(basic_node)).await);

        service.register_dependency(time_sync.clone()).await;
        server.add_service(time_sync.clone().into_service())?;

        let cam = Arc::new(MocapCamera::create(hardware_config.clone(), ptp_device.clone(), time_sync.clone()).await?);
        service.register_dependency(cam.clone()).await;
        server.add_service(cam.clone().into_service())?;
        
        // server.add_request_handler("/camera", true, CameraHttpHandler { inst: cam.clone() })?;
    }


    // service.register_dependency(server.start()?).await;
    service.register_dependency(server.start()).await;



    println!("Running...");
    service.wait().await
}