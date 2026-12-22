use std::sync::Arc;

use cluster_client::ClusterMetaClient;
use cluster_client::service::create_rpc_channel;
use common::errors::*;
use mocap_proto::mocap::*;
use file::LocalPathBuf;

const NUM_SAMPLES: usize = 1;


#[derive(Args)]
struct GrabFramesCommand {
    camera_addr: String,
    output_dir: LocalPathBuf,
}

impl GrabFramesCommand {
    async fn run(self) -> Result<()> {
        let meta_client = ClusterMetaClient::create_from_environment().await?;
        
        file::create_dir_all(&self.output_dir).await?;

        let channel = create_rpc_channel(
            &self.camera_addr,
            meta_client.clone()
        ).await?;

        let stub = Arc::new(CameraStub ::new(channel.clone()));

        let mut snapshot_i = 0;
        loop {
            println!("Grab snapshot. Continue: [y/N]");
            if !file::read_user_confirmation().await? {
                return Ok(());
            }
            
            println!("Grabbing snapshot {}", snapshot_i);

            let req = ReadFramesRequest::default();
            let ctx = rpc::ClientRequestContext::default();

            let mut res_stream = stub.ReadFrames(&ctx, &req).await;

            let mut frames = vec![];
            while let Some(res) = res_stream.recv().await {
                frames.push(res.mjpeg().to_vec());

                if frames.len() >= NUM_SAMPLES {
                    break;
                }
            }

            if frames.len() != NUM_SAMPLES {
                res_stream.finish().await?;
            }

            for (i, frame) in frames.into_iter().enumerate() {
                let path = self.output_dir.join(&format!("{:04}_{:04}.jpg", snapshot_i, i));
                file::write(&path, frame).await?;
            }

            println!("=> Done");

            snapshot_i += 1;

        }
        
        Ok(())
    }
}
