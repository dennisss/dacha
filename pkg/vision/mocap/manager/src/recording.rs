use std::sync::Arc;
use std::time::{Instant, Duration, SystemTime, UNIX_EPOCH};
use std::collections::HashMap;
use std::future::Future;

use common::errors::*;
use common::hash::*;
use executor::sync::SyncMutex;
use executor::child_task::ChildTask;
use mocap_proto::mocap::*;
use file::{LocalPathBuf, LocalPath};
use image::Image;
use vision::*;
use math_proto_util::VectorProtoExt;
use executor_multitask::BroadcastChannelSubscriber;
use sstable::record_log::*;
use protobuf::Message;

// TODO: Ideally dedup this with the wanding code and allow this to run concurrently with the wanding stuff.

pub struct RecordingMode {
    shared: Arc<Shared>,
    task: ChildTask
}

struct Shared {
    start_time: Instant,
    cmd: StartRecordingCommand,
    state: SyncMutex<State>,
}

struct State {
    stopping: bool,
    result: Option<Result<(), String>>,
    last_time: Instant,
}

impl RecordingMode {

    // TODO: Ideally subscribe later after everything is ready for logging.
    pub fn create(
        cmd: &StartRecordingCommand,
        initial_status: MocapManagerStatus,
        blobs_subscriber: BroadcastChannelSubscriber<Arc<ReadBlobsResponse>>,
        points_subscriber: BroadcastChannelSubscriber<Arc<ReadTrackedPointsResponse>>
    ) -> Result<Self> {
        let now = Instant::now();
        let shared = Arc::new(Shared {
            start_time: now,
            cmd: cmd.clone(),
            state: SyncMutex::new(State {
                stopping: false,
                result: None,
                last_time: now
            })
        });

        let task = ChildTask::spawn(Self::background_thread(
            shared.clone(),
            initial_status,
            blobs_subscriber,
            points_subscriber
        ));

        Ok(Self {
            shared,
            task
        })
    }

    pub fn to_proto(&self) -> RecordingState {
        let mut proto = RecordingState::default();

        proto.set_output_path(self.shared.cmd.output_path());

        self.shared.state.apply(|state| {
            proto.set_elapsed_seconds((state.last_time - self.shared.start_time).as_secs_f64());

            match &state.result {
                Some(Ok(())) => {
                    
                }
                Some(Err(s)) => {
                    proto.set_error(s.clone());
                }
                None => {}
            }

        }).unwrap();

        proto
    }

    /// Stops recording data.
    ///
    /// Blocks until all background threads are cleaned up.
    pub fn finish(&self) -> impl Future<Output=()> + 'static {
        self.shared.state.apply(|state| {
            state.stopping = true;
        }).unwrap();

        let shared = self.shared.clone();

        async move {
            loop {
                let done = shared.state.apply(|state| state.result.is_some()).unwrap();
                if done {
                    break;
                }

                let _ = executor::sleep(Duration::from_millis(100)).await;
            }
        }
    }

    async fn background_thread(
        shared: Arc<Shared>,
        initial_status: MocapManagerStatus,
        blobs_subscriber: BroadcastChannelSubscriber<Arc<ReadBlobsResponse>>,
        points_subscriber: BroadcastChannelSubscriber<Arc<ReadTrackedPointsResponse>>
    ) {
        let r = Self::background_thread_inner(
            &shared,
            initial_status,
            blobs_subscriber,
            points_subscriber
        ).await;

        if let Err(e) = r {
            shared.state.apply(|state| {
                state.result = Some(Err(e.to_string()));
                state.last_time = Instant::now();
            }).unwrap();
        }
    }

    // TODO: Read both subscribers.
    async fn background_thread_inner(
        shared: &Shared,
        initial_status: MocapManagerStatus,
        mut blobs_subscriber: BroadcastChannelSubscriber<Arc<ReadBlobsResponse>>,
        mut points_subscriber: BroadcastChannelSubscriber<Arc<ReadTrackedPointsResponse>>
    ) -> Result<()> {
        let output_path = LocalPath::new(shared.cmd.output_path());

        let mut log_writer = RecordWriter::create_new(
            output_path
        ).await
        .map_err(|e| format_err!("Failed to create new log at {}: {}", output_path.display(), e))?;

        {
            let mut entry = MocapLogEntry::default();
            entry.set_system_state(initial_status.clone());
            log_writer.append(&entry.serialize()?).await?;
        }

        loop {
            race!(
                async move { executor::sleep(Duration::from_millis(100)); },
                blobs_subscriber.wait(),
                points_subscriber.wait()
            );

            let stopping = shared.state.apply(|state| {
                state.last_time = Instant::now();
                state.stopping
            })?;
            if stopping {
                break;
            }

            if let Some(res) = blobs_subscriber.try_recv() {
                let res = res?;

                let mut entry = MocapLogEntry::default();
                entry.set_blobs(res.as_ref().clone());
                log_writer.append(&entry.serialize()?).await?;
            }

            if let Some(res) = points_subscriber.try_recv() {
                let res = res?;

                let mut entry = MocapLogEntry::default();
                entry.set_points(res.as_ref().clone());
                log_writer.append(&entry.serialize()?).await?;
            }

        }

        log_writer.flush().await?;
        drop(log_writer);

        println!("Done writing recording data!");

        shared.state.apply(|state| {
            state.result = Some(Ok(()));
            state.last_time = Instant::now();
        })?;

        Ok(())
    }


}

