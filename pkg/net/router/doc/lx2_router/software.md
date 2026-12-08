# LX2160A Router Build : Software

This page describes how to build and setup the router software. We will be installing the OS/software into a microSD card and booting the system from there.

Important notes:

- The images currently assume you are using 2400Mhz capable RAM or faster.
- Currently the OS is not configured by default for secure operation as passwords are still using default values (user name `root` and password `root`)

## Software Architecture

Our goal is to run all the packet processing software in userspace with AF_XDP. To acheive this efficiently, we set things up as follows:

- All ethernet ports are bridged together via a DPSW instance in the LX2 CPU
    - This includes both the LAN and WAN ports in one switch by splitting them into separate VLANs with the software inspecting the VLAN tagging on each packet to see which port packets are sent/received to/from. 
    - 3 additional 'virtual' DPNI ports are created and exposed to like
        - 1 is polled by the userspace space.
        - 2 are used for WiFi packet redirection.
- WiFi packets are redirected via an eBPF program to one of the virtual switch ports
    - (and vice verse)
    - This is used because WiFi doesn't work well with AF_XDP without memcpy's while staying in the kernel should be zerocopy.

- Kernel optimizations
    - iommu in passthrough mode
    - Userspace uses hugepages for AF_XDP UMEM
    - 64K memory pages are used in order to allow AF_XDP to support jumbo frames.
        - This is technically not needed since hugepages would guarantee contiguous memory but Linux needs some hacks to support higher limits at 4K page size.
- CPU core affinities
    - Cores `[0,3]`
        - Reserved for Wifi card 1 (each qualcomm wifi card internally has 4 hardware packet queues)
        - Receive interrupts mainly for wifi card 1 and its DPNI
    - Cores `[4,8]`
        - Similarly reserved for Wifi card 2
    - Cores `[8,16]`
        - Reserved for AF_XDP
        - Individual queues, interrupts, and userspace threads are carefully aligned to run on the same dedicated cores.


## OS Setup

First clone the `lx2160a_build` repo:

```bash
git clone --recurse-submodules https://github.com/dennisss/lx2160a_build.git
```

If this is your first time doing this, build the docker build environment image:

```bash
docker build -t lx2160a_build docker
```

Then in order to compile the SDCard image, run the following:

```bash
docker run --rm -i -t -v "$PWD":/work lx2160a_build -u $(id -u) -g $(id -g)
```

Note that the left-most RJ-45 port is used as the management port and will by default try to acquire an IP via DHCP and will be accessible via SSH.

Then the following command will flash the image to an SDCard (modify the output device path appropriately):

```bash
sudo dd if=images/lx2160a_rev2_cex7_router_sd_2000_700_2400_8_9_3-router.img of=/dev/sdd
```

If you connect a USB to serial adapter to your computer and to the carrier board, you can view the boot shell using the following command:

```bash
picocom -b 115200 /dev/ttyUSB0
```

### MAC Address Setup

```bash
# Check if there is already MAC data assigned
tlvtool

# If there are no MACs, you can setup a range of locally provisioned MAC addresses 
tlvtool init
# Sets up 32 MAC addresses started at the given address (will be handed out in the order of the DPMAC instances)
tlvtool set mac-base 02:00:00:00:00:00 mac-count 32
reboot
```

## Network Interfaces

From left to right, the interfaces associated with the physical ethernet ports are:

- 4 x SFP
    - `eth-dpmac-3`
    - `eth-dpmac-4`
    - `eth-dpmac-5`
    - `eth-dpmac-6`
- 5 x 1G RJ45
    - `eth-dpmac-17` (uses COM7 AR8035)
    - `eth-dpmac-18`
    - broken : This one can't be used since it the lane internally is muxed to the AR8035
    - `eth-dpmac-12`
    - `eth-dpmac-11`

WiFi Interfaces:

- `wifi-pcie5` (top M.2)
- `wifi-pcie6` (middle M.2)

### SFP Testing

**Switching Speeds**

NOTE: The ports only run at one rate

You can switch the OS image to use either 10G or 25G speed SFP connections. 

Use 10G SFP (default):

```bash
serdes-protocol set 8_9_3 --reboot
```

Use 25G SFP:

```bash
serdes-protocol set 21_9_3 --reboot
```

**Getting a port to work**

Network interfaces start out as down so must be brought up:

```bash
ip link set dev eth-dpmac-3 up
```

If the port is connected to a healthy remote port, then `ip addr` should show it as up.

If not, the SFP port equalizers may need to be tuned to lock onto the remote signal:

```bash
linktool rx-tune sfp0
```

**Single Port Traffic Loopback**

For each of the SFP ports, plug in the loopback module and then run the following command to run the test on a single port:

```bash
linktool traffic sfp3 -t 10
```

In this test, we use an SFP loopback module plugged into a single SFP port to verify an individual port is generally functional. We will send real ethernet packets over the port, these will bounce back through the loopback module into the RX path of the same LX2 port and we expect to get all the packets back.

**Cross Port Traffic Test**

In this test, connect a 'real world' length of DAC cable (e.g. few meters of length) between two SFP ports and run the following command to verify the connection between them:

```bash
linktool traffic sfp0 sfp3 -t 10
linktool traffic sfp1 sfp2 -t 10


linktool traffic sfp0 sfp1 -t 10
```

DAC cables will propagate any signal loss from our board so are a worst case scenario so this helps to verify that PCB TX loss + DAC loss + PCB RX loss is low enough for an E2E connection to work.

**Port 0 PCB Loss Measurement**

Keep SFP0 empty and run the following commands to capture 

(these assume that TX and RX loss is roughly the same)

```bash
linktool measure --tx sfp0 --no-markers -o rev2-sfp0-eye-25g

linktool measure --tx sfp1 --no-markers -o rev2-sfp1-eye-10g

# Then run on you local machine
scp root@10.1.0.173:/root/rev2-sfp0-eye-25g.html .
```

## Router Software

TODO: Document it.

- Setup network switch
- Wifi redirection
- Start software

## References

Software stuff:

- All SolidRun Docs: https://dev.solid-run.com/nxp/lx2160a/sbc-platform/lx2160a-software
- BDP: https://github.com/SolidRun/lx2160a_build
- DPDK: https://dev.solid-run.com/nxp/lx2160a/sbc-platform/lx2160a-software/dpdk-on-lx2160a
    - Custom Branch: https://github.com/nxp-qoriq/dpdk
    - `25.11-lf-rel` is the latest branch
- Setting up UEFI Bootloader in SPI flash: https://dev.solid-run.com/nxp/lx2160a/sbc-platform/lx2160a-software/ubuntu-on-lx2160a

## Unsorted

- RX queue length is fixed at 1280 in the kernel
