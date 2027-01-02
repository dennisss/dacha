use std::time::{Duration, Instant};
use std::sync::Arc;

use common::errors::*;
use common::io::{Readable, Writeable, SharedWriteable};
use executor::sync::{AsyncMutex, AsyncVariable};
use executor::FileHandle;
use file::LocalPathBuf;
use macros::executor_main;
use peripherals::serial::{SerialPort, SerialOptions};
use peripherals::gpio::*;
use executor_multitask::{impl_resource_passthrough, TaskResource};
use executor::{lock, lock_async};
use ptp::SignedDuration;
use flasher_swd::*;
use rpi::model::Model;
use mocap_camera_core::CameraHardwareConfigContainer;

use crate::mcu_firmware::*;
use crate::pps_divider_protocol::*;

/// The negative of this is the amount of time in cycles that a STM32G03 takes to detect a PPS pulse on a
/// timer capture channel. We will add this value to all output pulse offsets so that the output pulses
/// align with input pulses.
const HARDWARE_DELAY_OFFSET: i32 = -3; 

const MCU_FREQUENCY_HZ: u32 = 64_000_000;


pub struct PPSDividerClient {
    shared: Arc<Shared>,
    task_resource: TaskResource,
    task_resource2: TaskResource,
}

// NOTE: The widths/offsets are currently not corrected by the PPS width.
#[derive(Clone, Default, PartialEq)]
pub struct PPSDividerConfigRequest {
    pub unlock: bool,
    // TODO: Upgrade to support sub-fps.
    pub pulse_rate: u8,
    pub frame_width: Option<Duration>,
    pub frame_offset: Option<SignedDuration>,
    pub strobe_width: Option<Duration>,
    pub strobe_offset: Option<SignedDuration>,
    pub strobe_power: f32,
    pub rgb_color: u32,
}

struct Shared {
    firmware: MCUFirmwareContainer,

    hardware_config: Arc<CameraHardwareConfigContainer>,

    /// This state is held for the entirety of 'write' operations on the MCU
    /// such as re-flashing, running commands, etc. 
    writer_state: AsyncMutex<WriterState>,
    
    /// This state maintains the current status of the client and is never locked for
    /// more than a small period of time.
    state: AsyncVariable<State>,
}

struct WriterState {
    writer: Box<dyn SharedWriteable>,
    last_sequence: u8,
    reset_pin: GPIOPin,
    programmer: SWDProgrammer,

    /// Whether or not the MCU has been flashed at least once since the camera software
    /// started running.
    ///
    /// Automatic flashes of the MCU will only ever happen once per camera software
    /// restart to avoid accidentally degrading the flash endurance in a re-flash loop.
    flashed: bool,

    /// Last config written to the MCU.
    ///
    /// This is used to reconfigure if we need to (re)boot the MCU and dedup config
    /// requests.
    current_config: PPSDividerConfigRequest,
}

#[derive(Default)]
struct State {
    setup: bool,
    last_ack: Option<(u8, Packet)>,
    last_heartbeat: Option<(HeartbeatPayload, Instant)>,
    last_telemetry: Option<(TelemetryPayload, Instant)>,
    locked_count: usize,
}

impl PPSDividerClient {

    pub async fn create(
        hardware_config: Arc<CameraHardwareConfigContainer>,
        initial_config: PPSDividerConfigRequest,
    ) -> Result<Self> {
        let firmware = MCUFirmwareContainer::read().await?;

        let gpio = GPIOChip::default_chip()?;

        // Perform an initial reset of the MCU.
        let mut reset_pin = gpio.pin(hardware_config.mcu_reset_pin())?;
        reset_pin.configure(GPIOLineFlags::OUTPUT)?;
        reset_pin.write(false)?;
        executor::sleep(Duration::from_millis(1)).await?;
        reset_pin.write(true)?;

        let clk_pin = gpio.pin(hardware_config.mcu_swd_clk_pin())?;
        let io_pin = gpio.pin(hardware_config.mcu_swd_io_pin())?;
        let programmer = SWDProgrammer::create(clk_pin, io_pin)?;

        println!("MCU Serial Port: {}", hardware_config.mcu_serial_device());

        // NOTE: This is intentionally fairly slow since the MCU gets interrupted on every single byte
        // so we don't want to disrupt the timing critical pulse work or get serial overruns if we
        // are currently running the pulse logic.
        let mut serial = SerialPort::open(&hardware_config.mcu_serial_device(), 115_200)
            .map_err(|e| format_err!("While opening serial port: {}", e))?;

        let (reader, writer) = serial.split();

        let shared = Arc::new(Shared {
            firmware,
            hardware_config,
            state: AsyncVariable::default(),
            writer_state: AsyncMutex::new(WriterState {
                writer,
                last_sequence: 0,
                reset_pin,
                programmer,
                flashed: false,
                current_config: initial_config,
            })
        });

        let task_resource = TaskResource::spawn_interruptable(
            "PPSDividerClient::serial_reader()",
            Self::serial_reader(shared.clone(), reader),
        );

        let task_resource2 = TaskResource::spawn_interruptable(
            "PPSDividerClient::setup()",
            Self::setup_thread(shared.clone()),
        );
    
        Ok(Self {
            shared,
            task_resource,
            task_resource2
        })
    }

    /// Note that config changes only sync on the MCU at the start of each PPS pulse.
    pub async fn configure(&self, req: &PPSDividerConfigRequest) -> Result<()> {
        lock_async!(writer_state <= self.shared.writer_state.lock().await?, {
            if req == &writer_state.current_config {
                return Ok(());
            }

            Self::configure_locked(&self.shared, req.clone(), &mut writer_state).await
        })?;


        if req.unlock {
            lock!(state <= self.shared.state.lock().await?, {
                state.locked_count = 0;
            });
        }

        Ok(())
    }

    // NOTE: Doesn't do 'unlocking' in the state.
    //
    // This always sends the config as the MCU forgets it after a reset or flash.
    async fn configure_locked(
        shared: &Shared,
        mut req: PPSDividerConfigRequest,
        writer_state: &mut WriterState
    ) -> Result<()> {
        let packet = Packet::Config(ConfigPayload {
            sequence: 0, // set later
            unlock: if req.unlock { 1 } else { 0 },
            pulse_rate: req.pulse_rate,
            frame_width_ticks: Self::duration_to_ticks(req.frame_width),
            frame_offset_ticks: Self::signed_duration_to_ticks(req.frame_offset) + HARDWARE_DELAY_OFFSET,
            strobe_offset_ticks: Self::signed_duration_to_ticks(req.strobe_offset) + HARDWARE_DELAY_OFFSET,
            strobe_width_ticks: Self::duration_to_ticks(req.strobe_width),
            strobe_dimming: (req.strobe_power * (u16::max_value() as f32)).round() as u16,
            rgb_color: req.rgb_color
        });

        println!("Sending config: {:?}", packet);

        Self::send_request_with_lock(shared, packet, writer_state).await?;

        req.unlock = false;
        writer_state.current_config = req;

        Ok(())
    }

    /// NOT CANCEL SAFE
    async fn send_request(shared: &Shared, mut packet: Packet) -> Result<Packet> {
        lock_async!(writer_state <= shared.writer_state.lock().await?, {
            Self::send_request_with_lock(shared, packet, &mut *writer_state).await
        })
    }

    async fn send_request_with_lock(
        shared: &Shared, mut packet: Packet, writer_state: &mut WriterState
    ) -> Result<Packet> {
        let mut sequence = writer_state.last_sequence.wrapping_add(1);
        if sequence == 0 {
            sequence = 1;
        }

        match &mut packet {
            Packet::Config(p) => { p.sequence = sequence; }
            Packet::GetBuildId(p) => { p.sequence = sequence; }
            Packet::Setup(p) => { p.sequence = sequence; }
            _ => { return Err(err_msg("Request packet type not supported")); } 
        }

        writer_state.last_sequence = sequence;

        let data = packet.to_bytes();

        // Retries
        for _ in 0..3 {
            writer_state.writer.write_all(&[0,0,0,0,0]).await?;

            writer_state.writer.write_all(&data).await?;

            let res = executor::timeout(
                Duration::from_millis(500),
                Self::wait_for_ack(shared, sequence)
            ).await;

            let pkt = match res {
                Ok(v) => v?,
                Err(_) => {
                    // Timeout. Retry.
                    continue;
                }
            };

            if let Packet::Ack(p) = &pkt {
                if p.status != 0 {
                    return Err(format_err!("Response contains non-zero status: {}", p.status));
                }
            }

            return Ok(pkt);
        }

        Err(err_msg("Exceeded max retries in contacting MCU."))
    }

    async fn wait_for_ack(shared: &Shared, sequence: u8) -> Result<Packet> {
        loop {
            let state = shared.state.lock().await?.read_exclusive();

            if let Some((seq, pkt)) = &state.last_ack {
                if *seq == sequence {
                    return Ok(pkt.clone());
                }
            }

            state.wait().await;
        }
    }

    // TODO: Make this go back into setup and unhealthy mode.
    pub async fn flash(&self, data: &[u8]) -> Result<()> {
        lock_async!(writer_state <= self.shared.writer_state.lock().await?, {
            Self::flash_locked(&self.shared, &mut writer_state, data).await
        })
    }

    async fn flash_locked(shared: &Shared, writer_state: &mut WriterState, data: &[u8]) -> Result<()> {
        let swd = &mut writer_state.programmer;
        
        lock!(state <= shared.state.lock().await.unwrap(), {
            state.setup = false;

            // TODO: This ideally needs to be reset later since it may still trigger from the last progrma
            // state.last_heartbeat = None;
        });

        println!("Code: {}", swd.probe()?);

        println!("Init debug...");
        swd.init_debug()?;
        println!("=> Done!");

        println!("Halting core...");
        swd.halt_core()?;

        // TODO: Clear all the health state.

        let s = Instant::now();

        swd.flash_chip(McuTarget::STM32G031, &data)?;

        let e = Instant::now();

        println!("Flash {} bytes in {:?}", data.len(), e - s);

        println!("Verifying...");

        let s_verify = Instant::now();
        swd.verify_flash(&data)?;
        let e_verify = Instant::now();

        println!("Verified {} bytes in {:?}", data.len(), e_verify - s_verify);

        println!("Resetting...");

        swd.reset_core()?;

        // This tends to be necessary for getting the new program to start running immediately.
        writer_state.reset_pin.write(false)?;
        executor::sleep(Duration::from_millis(1)).await?;
        writer_state.reset_pin.write(true)?;

        writer_state.flashed = true;

        Ok(())
    }

    fn signed_duration_to_ticks(dur: Option<SignedDuration>) -> i32 {
        let dur = match dur {
            Some(v) => v,
            None => return 0
        };

        let v = Self::duration_to_ticks(Some(dur.duration));

        (v as i32) * dur.sign
    }

    fn duration_to_ticks(dur: Option<Duration>) -> u32 {
        let dur = match dur {
            Some(v) => v,
            None => return 0
        };

        (dur.as_secs_f64() * (MCU_FREQUENCY_HZ as f64)).round() as u32
    }

    pub async fn last_heartbeat(&self) -> Result<Option<(HeartbeatPayload, Instant)>> {
        lock!(state <= self.shared.state.lock().await?, {
            Ok(state.last_heartbeat.clone())
        })
    }

    pub async fn last_telemetry(&self) -> Result<Option<(TelemetryPayload, Instant)>> {
        lock!(state <= self.shared.state.lock().await?, {
            Ok(state.last_telemetry.clone())
        })
    }

    pub async fn wait_until_healthy(&self) -> Result<()> {
        loop {
            let healthy = lock!(state <= self.shared.state.lock().await?, {
                state.last_heartbeat.is_some()
            });

            if healthy {
                return Ok(());
            }

            executor::sleep(Duration::from_millis(100)).await?;
        }
    }

    // TODO: Also require that the samples were all recently acquired
    pub async fn is_locked(&self) -> Result<bool> {
        lock!(state <= self.shared.state.lock().await?, {
            Ok(state.locked_count >= 2)
        })        
    }

    pub async fn wait_until_locked(&self) -> Result<()> {
        loop {
            let healthy = self.is_locked().await?;

            if healthy {
                return Ok(());
            }

            executor::sleep(Duration::from_millis(100)).await?;
        }
    }

    async fn setup_thread(shared: Arc<Shared>) -> Result<()> {
        // Wait for initial MCU startup.
        executor::sleep(Duration::from_millis(100)).await?;

        loop {

            let already_setup = lock!(state <= shared.state.lock().await.unwrap(), {
                state.setup
            });

            if !already_setup {
                let res = Self::setup_attempt(&shared).await;

                match res {
                    Ok(()) => {
                        lock!(state <= shared.state.lock().await.unwrap(), {
                            println!("[MCU setup complete!]");
                            state.setup = true;
                        });
                    }
                    Err(e) => {
                        eprintln!("Failed to setup MCU: {}", e);
                    }
                }
            }

            // TODO: Backoff.
            executor::sleep(Duration::from_secs(2)).await?;
        }

        Ok(())
    }

    async fn setup_attempt(shared: &Shared) -> Result<()> {
        // TODO: Reset MCU

        if let Err(e) = Self::check_build_id(shared).await {
            eprintln!("MCU build id check failed: {}", e);

            lock_async!(writer_state <= shared.writer_state.lock().await?, {
                if writer_state.flashed {
                    return Err(err_msg("Already tried auto-flashing MCU. Not retrying."));
                }

                eprintln!("Flashing MCU firmware. Build id: {}", shared.firmware.build_id);

                Self::flash_locked(shared, &mut writer_state, &shared.firmware.flash).await
            })?;

            // Re-check after flashing.
            Self::check_build_id(shared).await?;
        }

        Self::send_request(&shared, Packet::Setup(SetupPayload {
            sequence: 0, // populated later
            pcb_revision: shared.hardware_config.compute_board_revision() as u16
        })).await?;

        lock_async!(writer_state <= shared.writer_state.lock().await?, {
            Self::configure_locked(shared, writer_state.current_config.clone(), &mut writer_state).await
        })?;

        Ok(())
    }

    async fn check_build_id(shared: &Shared) -> Result<()> {
        let pkt = Self::send_request(&shared, Packet::GetBuildId(GetBuildIdPayload {
            sequence: 0 // populated later
        })).await?;

        let build_id = match pkt {
            Packet::BuildId(p) => {
                p.build_id
            }
            _ => return Err(err_msg("MCU didn't return a build id packet"))
        };

        if build_id != shared.firmware.build_id {
            return Err(format_err!(
                "MCU firmware build id doesn't match camera build: {} vs {}",
                build_id,
                shared.firmware.build_id
            ));
        }

        Ok(())
    }


    // TODO: Want to be complaining if we don't get a Telemetry or Heartbeat packet in a while.
    async fn serial_reader(shared: Arc<Shared>, mut reader: Box<dyn Readable + Sync>) -> Result<()> {
        // TODO: Reset the parser on timeout of not getting bytes for a while.
        let mut parser = PacketParser::new();

        let mut buf = [0u8; 64];

        loop {
            let n = reader.read(&mut buf[..]).await?;
            let time = Instant::now();
            // if n > 0 {
            //     println!("{}: {:?}", n, &buf[..n] /*common::format::format_bytes(&buf[..n])*/);
            // }

            let mut remaining = &buf[..n];

            while !remaining.is_empty() {
                let (pkt, n) = parser.parse(remaining);
                assert!(n > 0);
                remaining = &remaining[n..];
                if let Some(pkt) = pkt {
                    // println!("{:#?}", pkt);

                    match &pkt {
                        // client -> mcu (we should never see these)
                        Packet::Config(_) | Packet::GetBuildId(_) | Packet::Setup(_) => {},

                        Packet::BuildId(p) => {
                            lock!(state <= shared.state.lock().await?, {
                                state.last_ack = Some((p.sequence, pkt.clone()));
                                state.notify_all();
                            });
                        }
                        Packet::Ack(p) => {
                            lock!(state <= shared.state.lock().await?, {
                                state.last_ack = Some((p.sequence, pkt.clone()));
                                state.notify_all();
                            });
                        }
                        Packet::Telemetry(p) => {
                            // TODO: Need monitoring for errors.
                            
                            lock!(state <= shared.state.lock().await?, {
                                // The MCU restarted by itself, so it has to be set up again.
                                if p.config_sequence == 0 {
                                    state.setup = false;
                                }

                                if p.prediction_error.abs() < 10 {
                                    state.locked_count += 1;
                                } else {
                                    state.locked_count = 0;
                                }

                                state.last_telemetry = Some((p.clone(), time));
                                state.notify_all();
                            });
                        }
                        Packet::Heartbeat(p) => {
                            lock!(state <= shared.state.lock().await?, {
                                if state.last_heartbeat.is_none() {
                                    eprintln!("[Got first pps_divider heartbeat]");
                                }

                                state.last_heartbeat = Some((p.clone(), time));
                                state.notify_all();
                            });
                        }
                    }
                }
            }
        }
    }


}
