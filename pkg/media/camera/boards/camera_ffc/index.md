38mm 22pin 0.5mm pitch FPC cable for Pi 5 cameras.

The cable is entirely auto

Ordering settings:

- Flex
- Layers: 2
- 0.11mm PCB thickness
- ENIG
- 0.25mm Polyimide (PI) stiffener on User.Eco1 layer
- Gold Finger Thickness: 0.3mm
- Outer Copper Weight: 1/3oz

PI stiffener locations are specified on the User.Eco1 layer (11.5mm by 3.5mm on both ends)

Exporting:

```
PCB=pkg/media/camera/boards/camera_ffc/latest/latest.kicad_pcb
OUTPUT_DIR=pkg/media/camera/boards/camera_ffc/latest/plot/

kicad-cli pcb export gerbers \
    --output $OUTPUT_DIR \
    --layers F.Cu,F.Mask,Edge.Cuts,User.Eco1 \
    --exclude-value \
    --exclude-refdes \
    $PCB

```