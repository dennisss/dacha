# Router PoE Hat Board

This directory contains the Kicad design files for a PCB that connects on top of the [LX2 carrier board](../lx2_carrier/index.md).

- Inputs
    - 3.3V + I2C from the LX2 carrier board (isolated)
    - 54V Power to pass through to PoE devices.
- Outputs
    - PoE power to the taps on the ethernet jacks through the 2-pin connectors to the carrier board
        - Note: The design version only uses one tap per ethernet port since it only targets PoE+ and not PoE++

## Components

- TPS23881
    - https://www.digikey.com/en/products/detail/texas-instruments/TPS23881B1RTQR/24420995
- TVS Diode:
    - SMAJ58A-13-F
    - https://www.digikey.com/en/products/detail/diodes-incorporated/SMAJ58A-13-F/1934273
- MOSFET:
    - Good: https://www.digikey.com/en/products/detail/texas-instruments/CSD19537Q3/5438037
    - Best: https://www.digikey.com/en/products/detail/texas-instruments/CSD19538Q3A/6098062
- Per-port fuse (1206)
    - https://www.digikey.com/en/products/detail/littelfuse-inc/046801-5NR/700867
    - TODO: Maybe lower current rating.
- System wide fuse (DO-214AB):
    - SMDJ58A : https://www.digikey.com/en/products/detail/bourns-inc/5-0SMDJ58A/7671847
- Isolator:
    - https://www.digikey.com/en/products/detail/analog-devices-inc/ADM3260ARSZ/4863478
- Bulk capacitors for PoE
    - https://www.digikey.com/en/products/detail/nichicon/UUX2A470MNL1GS/2550559
- Elevated socket
    - https://www.digikey.com/en/products/detail/samtec-inc/ESQ-102-12-G-S/6691940?s=N4IgTCBcDaIKIGUCKBaAjABjO7BxFCIAugL5A
    - Use this for all the 0.1" connectors on the hat board since the capacitors are fairly tall so the hat needs to extra elevation above the main carrier board.