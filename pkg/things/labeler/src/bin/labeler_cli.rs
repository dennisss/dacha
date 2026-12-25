/*
cargo run --bin labeler_cli -- --codes=a,b --dry_run=true
*/

#[macro_use]
extern crate macros;
#[macro_use]
extern crate common;

use base_error::*;
use common::args::list::CommaSeparated;
use labeler_proto::labeler::*;
use rpc_util::NamedPortArg;
use cluster_client::ClusterMetaClient;
use cluster_client::service::create_rpc_channel;


#[derive(Args)]
struct Args {
    codes: CommaSeparated<String>,
    dry_run: bool
}

#[executor_main]
async fn main() -> Result<()> {
    let args = common::args::parse_args::<Args>()?;

    let client = ClusterMetaClient::create_from_environment().await?;

    let channel = create_rpc_channel(
        "labeler.job.local.cluster.internal",
        client.clone()
    ).await?;

    let stub = LabelerStub::new(channel);
    let ctx = rpc::ClientRequestContext::default();

    // Find the device with 12mm width
    let device = {
        let req = ListDevicesRequest::default();
        let res = stub.ListDevices(&ctx, &req).await.result?;

        let mut found_dev = None;
        for dev in res.devices() {
            if dev.tape().width() == 85 && dev.tape().dpi() == 180 { // 12mm
                found_dev = Some(dev.as_ref().clone());
                break;
            }
        }

        found_dev.ok_or_else(|| rpc::Status::not_found("No device found with right tape width"))?
    };

    let mut req = PrintLabelRequest::default();
    req.set_device_id(device.id());
    req.set_dry_run(args.dry_run);

    req.set_concat_pages(true);

    for code in &args.codes.values {
        let page = req.new_pages();
        page.set_quantity(1u32);
        
        page.datamatrix_mut().set_data(code);
        page.datamatrix_mut().set_position(LabelDatamatrix_Position::LEFT_OF_TEXT);
    }

    let res = stub.Print(&ctx, &req).await.result?;

    Ok(())
}