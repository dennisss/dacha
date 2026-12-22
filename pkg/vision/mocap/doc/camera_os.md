# Optical Motion Capture : Camera OS Design

This page explains how the OS (Linux) is setup to faciliate 3 main objectives:

- Initial provisioning of a brand new camera
- Running the camera software
- Updating the camera OS/software over time.

Note that we are also targetting a very lightweight setup that is plug-n-play and uses minimum system resources so that <256MB of RAM systems can run all the software. That means that we use minimal software management layers and services on the camera side.

## TLDR

If you are building your own camera or want to reflash the latest software, do the following:

1. [Get or build an image](#building-image)
2. [Flash the image to your compute board](#provisioning)

## Software/Config Management

Each camera essentially has the following data stored in it that we will need to push/update over time:

- Raspberry Pi Bootloader EEPROM
    - We do customize this for faster boot.
- SDCard/eMMC
    - 'Base Linux Image'
        - Contains core off the shelf packages like systemd
        - `systemd-networkd` configs are bundled in to setup the ethernet interface
        - Customizations like the custom linux kernel, camera drivers, and mocap camera software are bundled in as modular debian packages.
        - TODO: Make the default partition relatively big (ideally up to 4GB)
    - `/boot/firmware/camera_hardware.pb`
        - Contains hardware specific configs like the PCB hardware revision, factory calibration data, etc.
        - Note that this is stored on the FAT32 boot partition so that it is easy to read/write from any OS.
    - `/boot/firmware/config.txt`
        - This is the standard Pi file read by the bootloader to do initialize OS/hardware setup.
        - The base image will also have a `config-base.txt` file that contains base settings and is copied into `config.txt`
        - During provisiong and updates, `config.txt` is effectively always `config-base.txt` with customizations merged on top of it based on `camera_hardware.pb`.

As a general rule, as much as possible that is not dynamic per camera is packed into the 'Base Linux Image' to make updates easier.

## Base Linux Image

The base linux image is currently built using the `pi-gen` framework with several customizations to improve performance. Some important notes are:

- We do aggresively tune the configs to specific boards (CM4, CM5, etc.) so that the boot time is as quick as possible.
- The OS partitions are strictly read only (only made writeable on explicit user update requests) to improve long term endurance and power loss safety.
    - This does imply that the tool that writes the image to the SDCard/eMMC is responsible for all 'first boot' tasks like resizing the root partition, generating a machine-id, etc.
- Standard `apt-get` is available but the majority of packages are not installed by default.

You can also read these two pages for additional references on the image setup:

- [//pkg/rpi/index.md](/pkg/rpi/index.md)
- [//pkg/rpi/doc/compute_module.md](/pkg/rpi/doc/compute_module.md)

## [Building Image](#building-image)

NOTE: If you just want to update a small bit of the code on a camera, you can skip rebuilding an entire image and follow this [section](#partial-updates).

Either you can fetch the latest prebuilt version of the image by running the following command:

```bash
cargo run --bin source_control -- fetch dist/third_party/pi-gen/Daspbian-mocap-lite.img.gz
```

Or you can build the base linux image from source using the remaining steps in this section:

**Build Software**

Either fetch the latest prebuilt version of all the software packages

```bash
cargo run --bin source_control -- fetch 'dist/pkg/vision/mocap/*.deb'
```

Or build the camera software from source:

```bash
cargo run --bin mocap_deb -- build supervisor
cargo run --bin mocap_deb -- build camera
```

**Build Image**

Then follow the image building instructions [here](/pkg/rpi/index.md#building). The main change should be that the `build_image.sh` command should change to the following:

```bash
./pkg/rpi/scripts/build_image.sh mocap
```

## [Provisioning](#provisioning)

Now we need to flash the image and all hardware specific configs.

WARNING: Reflashing a camera will reset its id and internal calibration data. If you are trying to reflash an existing camera, copy the `camera_hardware.pb` file from the boot partition and then pass it to `mocap_imager` below using `--base_config_file=path/to/old_camera_hardware.pb`.

Plug in the camera into the USB port of your computer (using the 5 pin header), then run the following to flash EEPROM customizations and mount the eMMC/SDCard as a disk on your computer (additional docs / prequisites [here](/pkg/rpi/doc/compute_module.md)):

```bash
pkg/rpi/scripts/provision_cm4.sh
```

Then run the following to flash the image to the eMMC/SDCard:

```bash
cargo build --bin mocap_imager --release

sudo target/release/mocap_imager \
    --image=dist/third_party/pi-gen/Daspbian-mocap-lite.img.gz \
    --disk=mass-storage-gadget \
    --hardware_config="compute_module: PI_CM4_LITE compute_board_revision: 10"
```

## Startup

When the Linux OS starts the following will happen:

- `systemd` starts running
    - Everything after this point is a systemd service.
- `systemd-networkd` will start and assign an IP to the machine ([see this page](./networking.md))
- `sshd` will start (this is mainly used for debugging / development)
- `mocap-supervisor` will start
    - This runs the mDNS server that will tell the host machine about the camera's existence.
    - This will has an RPC server running on port `81` which is used for all administrative tasks like updates.
    - This service is intentionally split off from the `mocap-camera` under the expectation that this service never crashes and is always around to help debug and rescue everything else.
- `mocap-camera` will start
    - This runs the actual camera software exposed over an RPC server at port `82`
    - The first startup will also flash the MCU firmware.

Note that for simplicity, all services run as `root` (each of them requires substantial privileges anyway so there isn't much benefit to limiting permissions).

## Updates

In this section we will explain how we will go about updating the software running on cameras over time.

### Full Image

For most users, the preferred update strategy will be based on a 'full image' update approach built into the host app:

- Host app will pull the latest image from the web.
- Host app will check with the camera supervisor if this image is newer than the old one.
- Host app will compute the new values for non-trivial files like the `config.txt`
- Host app will transfer the image to the camera supervisor (which will temporarily enable writing to the FS)
- Camera supervisor will extract the image in-place
    - The image file is a `tar.gz` structured with one directory after another so it can be decompressed and streamed to the FS
    - Files like the machine-id and `config.txt` will be ignored.
    - A new `config.txt` will be written.
        - TODO: Also need to deal with changing partition ids in fstab.
- Host app will wait for the camera to come back online and check that the version has 

Note that we currently don't use an A/B partition scheme to avoid overcomplicating things since updates will be rare.

TODOs:
- EEPROM updates

### Partial Updates

If you want to update just one component of the camera, you can run the following commands:

```bash
cargo run --bin mocap_deb -- build [component-name]
# This will update all connected cameras
cargo run --bin mocap_deb -- update [component-name]
```

where `component-name` can be one of:

- `camera` for the main camera software
- `supervisor` for the camera supervisor service
- `ar0234` for the linux kernel sensor driver (requires restart to take effect)
- `kernel` for the linux kernel (requires restart to take effect)

### config.txt / EEPROM Updates

TODO

### MCU Firmware Updates

The MCU firmware is distributed as part of the `camera` component and is automatically updated by the camera software at startup. Specifically on startup, the camera software queries the 'build id' of the software loaded on the MCU and if it doesn't match what is on the SD Card, it will be re-flashed.

For fast development, the `build`/`update` commands above can be used to recompile and push a new MCU firmware image (using the `mcu` `component-name`) to the cameras but be aware that it will be reset back to the original firmware built into the `camera` component

## Logging

All the software runs as `systemd` services so use standard `systemctl` / `systemd-journald` for logging and monitoring.

Just note that since we use a read only file system, all logging stays in memory and is limited to 50MB of recent history.

## SSH

Assuming you know the IP address of the camera, you can login to it via SSH (username: `mocap`, password: `mocap`).

If you want to manually write to the SDCard over SSH, you can run the following commands to make the disk writeable:

```bash
sudo mount -o remount,rw /
sudo mount -o remount,rw /boot/firmware
```

