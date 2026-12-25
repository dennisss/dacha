use std::io::Read;
use std::sync::Arc;
use std::{fs::File, time::Duration};
use std::time::Instant;

use common::errors::*;
use common::io::{Readable, Writeable};
use executor::bundle::TaskResultBundle;
use file::{LocalPath, LocalPathBuf};
use file::{project_path, project_dir};
use mocap_manager::networking::*;
use mocap_proto::mocap::*;
use cluster_client::id::entity_id_to_string;
use protobuf::Message;

use crate::components::*;

#[derive(Args)]
pub struct RestartCommand {

}

impl RestartCommand {

    pub async fn run(self) -> Result<()> {
        
        let mut resolver = CameraResolver::create().await?;
        let cams = resolver.resolve().await?;

        println!("Found {} cameras", cams.len());

        for (camera_id, endpoint) in cams {
            let camera_id_str = entity_id_to_string(camera_id).unwrap();

            println!("- {} : {}", camera_id, endpoint);

            let stub = resolver.connect_to_supervisor(&endpoint).await?;
            restart_camera(&stub).await?;
        }

        Ok(())

    }
}
