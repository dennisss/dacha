# LX2160A COM7 Router Carrier Board

This directory contains the Kicad PCB design files for a carrier board for a SolidRun LX2160A COM7 board.

Note that while most of this design is compatible with various COM7 modules, the SFP and ethernet ports leverage LX2 specific features.

## PCB Specifications

This board is a 6-layer design and requires the following paramters during PCB manufacturing:

- Material: `S1000H TG155`
    - This is the best FR4 type offered by most manufacturers in terms of loss tangent / dielectric loss (want as small of a loss coefficient as possible without jumping to expensive materials like Rogers/PTFE)
- Surface Finish: ENIG
- Capped Vias
- Impedance Control
    - Either use the impedance control setting of the manufacturer or make sure that all trace widths/gaps exactly match the manufacturer's calculator right before ordering the boards.
- Stackup
    - JLCPCB JLC06161H-3313
        - 50 ohm
            - 0.1509mm
        - 85 ohm
            - 0.1234mm / 0.1mm
        - 90 ohm
            - 0.1278mm / 0.13mm
        - 100 ohm
            - 0.1191mm / 0.2mm
    - NextPCB 06161HA5-2116
        - 100 ohm : 4.78mil width; 5.22mil spacing
        - 50 ohm SE : 7.78mil width
        - 85 ohm DP : 6.16mil width; 3.84mil spacing
        - 90 ohm DP : 5.63mil width; 4.37mil spacing

Note that the "weave style" in the stackup name is important for minimizing signal skew ('3313' is better than '1080' which is better than '2116').

The board uses quite a few controlled impedance traces:

- USB 3.0 
    - 90 ohm differential
- PCIe 3.0
    - 85 ohm differential
- Ethernet / SFP / SGMII
    - 100 ohm differential

High speed signals / signal pairs should ideally have 3-5x trace width spacing from other high speed signals.

## Assembly Notes

For the most part, this PCB can be assembled just following the Kicad BOM but:

- Read the 1G PHY section below to determine which strapping resistors to use
- Read the Buck Converter section to read which IC and voltage setting resistors to use.


## Power Consumption

Below are rough estimates of peak power consumption of the board with all peripherals powered up:

- COM : 21W idle; 40W peak
    - 12V
    - TODO: Optimize idle power
- Ethernet PHY : 0.5W
    - So ~2W total across 4
- SFP+ : 2W per module
    - 4W total
    - 3.3V
- WiFI : 10W per module
    - 20W total
    - 3.3V
- Cellular : 10W peak
- Retimer : TODO

So ~76W power budget minimum for all devices at full power.

Recommend having a 100W PSU (12V / 8A).

## Buck Converters

There are a bunch of buck converters on this board, so some quick notes are listed below:

- All the switching converters use the following inductor:
    - [Wurth 74439324022](https://www.digikey.com/en/products/detail/w%C3%BCrth-elektronik/74439324022/22677861)
    - Alternative: [Codaca VSEB0430H-2R2MC](https://www.digikey.com/en/products/detail/codaca/VSEB0430H-2R2MC/16731485)
- The main 12V -> X bucks are designed around the TPS56838
    - It is recommended to swap out this chip for the TPS56836 which has slightly higher ripple but is has much less wasted power when the board is idle.
- You should swap out the TPS56838 buck converters's 43.5K voltage setting resistor for an appropriate one for each instance:
    - 45.3K : 3.3V (default for most of them)
    - 49.9K for 3.59V (for the cellular one)
        - Cellular modems tend to have spiky power usage so many routers will boost the input voltage to allow some voltage drop during high current while staying in the operating voltage range of the chip.
    - 75K for 5.1V (for the USB one)

## Compute Module

Below is information on the specific module we are optimizing for and how we are configuring it:

- [SolidRun LX2160A COM Express 7 Module](https://www.solid-run.com/embedded-networking/nxp-lx2160a-family/cex7-lx2160/)
    - [Hardware User Manual](https://dev.solid-run.com/nxp/lx2160a/com-som/lx2160a-com-hardware-user-manual)
    - [Errata](https://dev.solid-run.com/nxp/lx2160a/com-som/lx2160a-com-hardware-user-manual/lx2160a-com-errata-list)
    - [Boot Select Documentation](https://dev.solid-run.com/nxp/lx2160a/sbc-platform/honeycomb-lx2-clearfog-cx-lx2-quick-start-guide#boot-select)
- SerDes I/O Configuration
    - (see the `26.1.5 SerDes Protocol Mapping  : Page  1916` table in the NXP reference manual)
    - SerDes 1 : `RCW[SRDS_PRTCL_S1] = 3` 
        - SerDes 1 Lanes 0-3
            - 4 x 10G USXGMII (`KR 0:3` pins on COM 7 connector).
            - All 4 I2C buses are also avaialble on the COM7 (via I2C Mux)
                - These all have 2.2K pullups on the COM7 module
        - SerDes 1 Lanes 4-7
            - 1 x `PCIe 3.0 x 4` interface (`PCIe 16:19` pins on COM 7 connector).
        - TODO: Switch to protocol 21
    - SerDes 2 : `RCW[SRDS_PRTCL_S2] = 9`
        - SerDes 2 Lanes 0-5
            - 6 x 1Gbps SGMII (`PCIe 0:5` pins on COM 7 connector)
                - Note that we are hijacking PCIe as SGMII (the PCIe traces will be routed at 85 ohm impedance on the module and 100 ohm on our carrier board so this is sub-optimal but should work at these low speeds)
                - WARNING: Lane 2 is unusable as it overlaps with the onboard PHY on the COM7 module (which also muxes to dpmac17)
        - SerDes 2 Lanes 6-7
            - 2 x 1Gbps SGMII (SATA pins on COM 7 connector) 
    - SerDes 3 : `RCW[SRDS_PRTCL_S3] = 3`
        - 2 x `PCIe 3.0 x 4` (`PCIe 8:15` pins on COM 7 connector)
            - So use 8:9 and 12:13 for 2 2x devices
            - These are PCIe 5 and 6
- Other Ports
    - SER0 and SER1 on COM7
    - MDI 1Gbps on COM7
    - USB0 on COM7 is directly to the CPU
    - USB1-3 on COM7 go through a USB hub
    - SDCard on GPI/O pins (specific to the SolidRun LX2)

Onboard stuff:

- eMMC 64GB
- SPI NOR Flash 64MB
- 2Mb I2C EEPROM and RTC
    - Both on I2C5
- 512Kb Bootable I2C
    - I2C1  address 0x50
- 2Kb EEPROM for varialbes
    - I2C1 address 0x57

PTP Pins used:

- PULSE_IN2 (D17)
    - Need `R527` installed with a 0 ohm resistor
- PULSE_OUT2 (D40)
    - Need `R526` installed with a 0 ohm resistor

Note that stock boards do not have the resistors required for PTP functionality so these may need to be installed manually.

**PCIe Routing**

Goal is to take the PCIe lanes distribute them to each of the following:

- 2 x WiFi M.2 (PCIe x2)
- 1 x Cellular M.2 (PCIe x1)

This fits nicely within the root controller limits so we don't need a PCIe switch.

COM7 only provides a single PCIe clock signal though so we need a [PI6CB33402](https://www.digikey.com/en/products/detail/diodes-incorporated/PI6CB33402ZHIEX/11496507) to split this out 3 ways.

**AC Coupling Resistors**

These are the AC coupling capacitors that are already present on the COM7 module we are using (so don't need to be on the carrier board):

(note: naming here is based on COM7 pin definitions though we will hijack some PCIe for SGMII)

- PCIe
    - TX: 220nF
    - RX: None
- SFP
    - None
- USB 3.0
    - TX: 100nF
    - RX: None
- SATA
    - TX: 10nF
    - RX: 10nF

Note: SFP modules are required to have internal AC coupling so you don't need to add capacitors to the carrier board and if anything, adding them will make things worse by adding another impedance mismatch point.

**MDIO/MDC**

The LX2 board has 2 MDC/MDIO ports:

- These are all pulled up to 3.3V on the COM7 module.
- Since COM7 exposes 4 MDC/MDIO interfaces, each port is shorted to 2 ports on the COM7 connector. 
- EMI1: Used by the onboard 1Gbps ethernet PHY
    - MDC: `10G_PHY_MDC_SCL0` / `C46` + `10G_PHY_MDC_SCL2` / `C16`
    - Onboard ethernet has ADDR = 0x01
    - An RC filter with 49.9 ohm + 150pF cap is recommended near `C16` for earlier module board revisions
- EMI2
    - MDC: `10G_PHY_MDC_SCL1` / `C45` + `10G_PHY_MDC_SCL3` / `C15`
    - MDIO: `10G_PHY_MDIO_SDA1` / `D45` + `10G_PHY_MDIO_SDA3` / `D15`
    - In general, will add series termination of ~22 ohm on the MDC (near connection) to prevent reflections.


**Power Up / Reset**

The power on sequencing of the board goes as follows:

- The PWR_OK input on the COM7 module is held low by a [TPS3840DL](https://www.digikey.com/en/products/detail/texas-instruments/TPS3840DL42DBVRQ1/10715342) until the 12V rail is stable (+ some small delay to give time for carrier board regulators to stabilitize)
- Once PWR_OK is released, the COM7 module starts powering up.
- Eventually the COM7 module outputs a high CB_RESET signal
    - This is buffered through a [SN74LVC2G17DBVR](https://www.digikey.com/en/products/detail/texas-instruments/SN74LVC2G17DBVR/479735) and used as the PCIe 'PERST' signal for all PCIe devices on the carrier board.


## Retimer

- https://www.digikey.com/en/products/detail/texas-instruments/DS250DF230ZLST/9860748
- Oscillator for retimer:
    - https://www.digikey.com/en/products/detail/ecs-inc/ECS-2520MV-250-BN-TR/8593607


## 1G Ethernet PHY

We will use the [DP83867CS](https://www.digikey.com/en/products/detail/texas-instruments/DP83867CSRGZR/6572257) chip to bridge from the SGMII ports to RJ-45 1Gbps ethernet 

- VDDA2P5 = 2.5V (analog power)
- VDD1P0 = 1V
- VDDIO = 3.3V, 2.5V, or 1.8V
- Clock Input = 25MHz 
- Supports mirroring the pins

- Power Consumption: 495mW
    - 2.5V: 137mA
    - 1.0V : 108mA
    - IO (will use 3.3V) : ~24mA (at 1.8V)
    - Reference board uses TPS62441WRQRR to do dual step down to 1.0V and 2.5V 
        - https://www.ti.com/lit/ug/snlu325/snlu325.pdf?ts=1791741929280&ref_url=https%253A%252F%252Fwww.google.com%252F

- Crystal:
    - https://www.digikey.com/en/products/detail/ecs-inc/ECS-250-18-36B2-CTY-TR/14663279
    - Note: We currently use 1 crystal per PHY for simplicity but the PHY does support daisy chaining via the CLK_OUT pin.

Pinout Notes:

- LEDs will default to active high and we will reconfigure them to active low later.
- If RX_CTRL is left floating, INT_TST_MODE_1 needs to be unset via MDC immediately.
- RX_D0 will be used for configuring the PHY address across 4 PHYs (having more than 4 PHYs is hard to do without adding resistors to the SGMII pins which is )

Power supply design (shared across all chip instances)

- Overall 12V -> 3.3V switching buck converter
- Use an LDO for 3.3V to 2.5V
    - And add Pi filters per chip
- Switching buck converter from 3.3V to 1.0V

**Strapping Settings (up / down):**

From left PHY to right PHY, the following pair of up/down strapping resistors are needed to give each PHY a unique address on the shared MDIO bus: 

- Open / Open
- 10K / 2.49K
- 5.76K / 2.49K
- 2.49K / Open


## M.2 Connectors

Parts:

- [A+E Key Connector](https://www.digikey.com/en/products/detail/jae-electronics/SM3ZS067U310AER1200/4162218)
- [B key Connector](https://www.digikey.com/en/products/detail/jae-electronics/SM3ZS067U310ABR1200/4162215)
- [M2 Screw Standoff](https://www.digikey.com/en/products/detail/w%C3%BCrth-elektronik/9774015243R/5320612)
    - Attach to the OPPOSITE side of the board if you want to support multiple lengths of M.2 cards 

M.2 connectors and boards come in a bunch of different sizes and stacking heights. All the M.2 connectors we use will leave a ~1.5mm gap between the carrier board and the M.2 board which is expected to support slim double sided PCBs.

**Common M.2 width/length sizes**

- 3042 / 3052 for cellular
- Noni: 3042
- Most GPS time stuff is 2242

**Standard M.2 Heights**

Below are the standard heights you will see of M.2 board connectors to the standoff height they are for (the distance between the carrier PCB and bottom of the M.2 PCB).

Connector Height mm : Standoff Height mm:

- 2.3 : 0.35
- 2.5 : 0.55
- 3.2 : 1.45
- 4.2 : 2.45


## Other Connectors

- Power Input: [2x2 Molex Microfit](https://www.digikey.com/en/products/detail/molex/0430450423/3044577)
    - 2 12V and 2 GND pins
    - Microfit+ is more annoying / expensive to get and probably overkill
    - [Mating connectpr](https://www.digikey.com/en/products/detail/molex/0430250400/252497)
- Old RTC Battery Holder
    - https://www.digikey.com/en/products/detail/mpd-memory-protection-devices/BU2032-1-HD-G/755445
- New RTC Battery Holder
    - https://www.digikey.com/en/products/detail/keystone-electronics/1074/9921784
- SFP+ Connector
    - 16Gb/s rating:
        - https://www.digikey.com/en/products/detail/amphenol-cs-commercial-products/UE76A202000T/3465016
    - 28Gb/s rating
        - UE763GA202600T
        - https://www.digikey.com/en/products/detail/amphenol-cs-commercial-products/UE763GA202600T/5721561
    - Cheaper 28Gb/s
        - https://www.digikey.com/en/products/detail/amphenol-cs-commercial-products/UE763GA203600T/5721562?s=N4IgTCBcDaIKoFEDsA2AzAcQIJgAxpV1wBUQBdAXyA
- SFP+ Cage
    - https://www.digikey.com/en/products/detail/amphenol-cs-commercial-products/U77A16182001/2135232
- Nano SIM connector
    - https://www.digikey.com/en/products/detail/gct/SIM8055-6-1-14-00-A/9859629
- Fan connector
    - https://www.digikey.com/en/products/detail/molex/0470531000/2421261

