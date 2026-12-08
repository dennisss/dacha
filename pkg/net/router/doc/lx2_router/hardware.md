# LX2160A Router Build : Hardware

Listed below are all the parts that need to be built/bought for this build.

## PCBs

- [SolidRun LX2 + Carrier Board](../../boards/lx2_carrier/index.md)
- For PoE Support
    - [54V -> 12V Buck Converter](../../boards/buck/index.md)
    - [PoE Hat](../../boards/poe_hat/index.md)
- WiFi A+E-key M.2 Boards
    - 2 x [8devices Noni](https://shop.8devices.com/radio-modules/noni/)
- B-Key M.2 Boards
    - [GPS for Time Sync](../../boards/m2_gps/index.md)
    - [nRF52 for IoT Devices](../../boards/m2_radio/index.md)
    - Cellular Module
        - (the carrier board supports either USB 3.0 or PCIe x1)
        - Good option
            - Quectel EM05-G
                - M.2 Key B (3042 size)
                - USB 2.0 high speed
                - 1.8V / 3.0V (U)SIM
        - Top tier option
            - Quectel RM520N
                - https://www.quectel.com/content/uploads/2026/05/Quectel_Product_Brochure_V8.6.pdf
                - Size: 52 x 30 x 2.3 
                - PciE 3.0

All cross board power connectors (and AC wiring) uses 18 AWG wires.

## Power Supply

- [Wall Power Socket](https://www.digikey.com/en/products/detail/io-audio-technologies/IO-C14PP-48/21379595)
- If not using PoE
    - [LOP-200-12](https://www.digikey.com/en/products/detail/mean-well-usa-inc/LOP-200-12/22040937)
        - Directly connect to COM7 carrier board.
    - [LOP-200-54](https://www.digikey.com/en/products/detail/mean-well-usa-inc/LOP-200-54)
        - Pair with the buck converter board.

## Mechanical Spacings

- Clearance below carrier board: 5mm
    - Mainly limited by M.2 cards
    - Inductors are 3.2mm high
    - TODO: Move the battery holder to the top
- Carrier PCB thickness is 1.6mm
- Carrier board to COM7 stacking gap: 5mm
- COM7 PCB thickness is 2mm
- Top of COM7 module PCB to top of chip: 3.5mm
- Heatsink Height: 23mm

## LX2 Heatsink

Machine the heatsink out of aluminum. I use the below settings in Kiri Moto:

Drill (2mm drill bit)
- 10000 RPM
- 20 plunge rate

Rough (1/8" endmill)
- 14000 RPM
- feed rate: 800
- Plunge rate: 50
- Ease Down
- Depth first
- 0.2 step over
- 0.5mm step down

Tap the holes with M2.5 threads after milling finishing the bottom side.

## Antennas

### Connector Standards

There are a few important standards/variations to know about when buying antennas. They are not compatible with each other so care much be taken to get matching parts:

- RP-SMA / SMA
    - This is the big connector used by most externally mounted antennas.
    - RP-SMA has the center pin on the router side, SMA has the center pin on the antenna side
    - RP-SMA is the standard for WiFi
    - SMA is more prevelant for GPS, Cellular
- U.FL UMCC 1 vs MHF4/IPEX4
    - These are the small connectors found on wireless cards.
    - 'UFL 1st gen' is relatively big (2mm diameter) and used in most high power cards (like the 8devices Noni and other cards made to be WiFi access points).
        - This is what is used on all the custom M.2 PCBs in this repository.
    - 'UFL 4th gen' is a smalller version (1.5mm) that looks almost the same and is more common on small consumer WiFi cards, cellular cards.

### WiFi Antennas

- Standard Gain:
    - [White](https://www.digikey.com/en/products/detail/joymax-electronics/TWX-100BRS3W/28334981)
        - This is the one that is used in the video.
    - [Black](https://www.digikey.com/en/products/detail/joymax-electronics/TWX-100BRS3B/23023609)
- High Gain
    - [White](https://www.digikey.com/en/products/detail/joymax-electronics/TWX-180BRS3W/28334949)
    - [Black](https://www.digikey.com/en/products/detail/joymax-electronics/TWX-180BRS3B/23023618)
- Very omnidirectional / low gain
    - https://www.digikey.com/en/products/detail/joymax-electronics/TMX-221ARS3B/23023616?s=N4IgTCBcDaICoFkAaBaMYCMBBASgZQGYAhEAXQF8g
    - https://file.joymax.com.tw/Datasheet/TMX-221Acc3B_DS_RevA.pdf

**Antenna Extension Cables**

We use U.FL (UMCC 1) to RP-SMA cables to go from the WiFi cards to the outside of the case. Note that shorter cables are preferred and thicker cables (e.g. 1.37mm diameter coax) to avoid loss in the cable. Recommended cables:

- 6 inch: https://www.digikey.com/en/products/detail/adam-tech/CA-DKCA0-152L1-ALI0-O/9831223
- 12 inch: https://www.digikey.com/en/products/detail/adam-tech/CA-DKCA0-305L1-ALI0-O/9831178

Note that when inserting these into the antenna boxes, the orientation is important since the U.FL side of the cable needs to be bend to slot into the WiFi card and this should ideally be done such that there is minimal twisting of the wire.

**Diplexer Cables**

U.FL (gen 1) to U.FL (gen 1) cables are needed to connect the diplexer board to each of the wireless cards:

- 4 inch: https://www.digikey.com/en/products/detail/i-pex/8-24-0141/25021163
- 12 inch: https://www.digikey.com/en/products/detail/mueller-electric-co/BU-4150087300/30403437

The diplexer board itself just screws into the antenna box in place of the regular RP-SMA cable.

### Cellular Antennas

### GPS Antennas

## Fans

WARNING: Keep the cover on the case when testing the board for long periods of time. The fan airflow is not sufficiently constrained without the cover on.

- 3 x `NF-A4x20 PWM` 12V fans
    - The cable should be trimmed and re-crimped with a male 4-pin JST PH connector to match the fan splitter board.
    - The fans should be oriented with air flowing out the back of the case.
    - Use the included metal thread forming screws to attach to the case.

## Case Design

The current case is designed to be 3d printed out of plastic so doesn't have ideal strength / EMI shielding but works fine.

## 3D Printing

3D printed can use mostly any material though PLA produces the best overhang asthetics. A heat resistant material like ASA or HT-PLA is recommended for the case cover since it gets closest to the heatsinks.

All the standoffs on the case body should be tapped as M3 screw holes.

## Fasteners

Fasteners that are required in roughly the order they need to be assembled:

- 9 `6mm diameter x 3mm thick` N52 magnets for the case body
- 9 `6mm diameter x 2mm thick` N52 magnets for the case cover
- Superglue for attaching the magnets to the case parts
- 8 `M3 x 4mm length` heatset insert (CNC kitchen short style)
    - 2 per antenna box 3d printed part
- 8 `M3 x 6mm` **button head** machine screws for attaching the antenna boxes to the case. 
- 12 `M3 x 6mm` screws for attaching the carrier board, buck converter, PSU to the case.

COM7 Module fasteners (for attaching to carrier board):

- 5 `M2.5 Lock Nut`
- 5 `M2.5 x 5mm female + 6mm male` standoff
- 5 `M2.5 x 4mm` machine screws for attaching the COM7 module to the standoffs.

PoE PCB fasteners:

- M3 lock nut
- M3 14mm standoff
- M3 x 6mm screw

M2 Card Fasteners
- M2 1.5mm height plastic spacer 
- M2 x 5mm screw : get ones with a wide head (e.g. 3.8mm). These are usually phillips head

Heatsink fasteners:

- M2.5 0.6mm height plastic washer (3d printed)
- M2.5 2.8mm height plastic washer (3d printed)
- M2.5 ~8mm scresws (must be at least 6mm long to engage one thread)


