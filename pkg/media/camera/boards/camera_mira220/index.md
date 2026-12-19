# Mira 220 Camera Board

- PCB Stackup: 6-layer; `JLC06161H-3313`
- Need to use via-in-pad processing (capped/plated over vias)
- Max input current (3.3V):  0.24A
    - So ~0.16A on 5V rail.


Power Supplies:

- 2.5V (analog) : 25mA max
- 1.8V (IO)
- 1.35V
    - analog : 21mA max
    - digital : 42mA max
    - PHY : 6mA max

Parts:

- Sensor: https://www.digikey.com/en/products/detail/ams-osram-ag/MIRA220-2QM1WA-FT-SE/16628096
- 2.5V LDO: https://www.digikey.com/en/products/detail/toshiba-semiconductor-and-storage/TCR3DF25-LM-CT/6109118
- 1.8V LDO: https://www.digikey.com/en/products/detail/toshiba-semiconductor-and-storage/TCR2EF18-LM-CT/4503176
- 1.35V LDO: https://www.digikey.com/en/products/detail/toshiba-semiconductor-and-storage/TCR2EF135-LM-CT/10379957
- 38.4MHz Oscillator: https://www.digikey.com/en/products/detail/ecs-inc/ECS-2520SMV-384-FN-TR/20534427
- Power Sequencer: https://www.digikey.com/en/products/detail/texas-instruments/LM3880MF-1AA-NOPB/1534090