"""A modular orbital hub connecting three specialized service satellites."""

import math
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
from plate_scene import annulus, beam, block, cylinder, filament, render_batch


def build(m):
    annulus('Brushed orbital docking ring', [(1.24, -.13), (1.24, .15), (1.17, .23),
            (.79, .23), (.72, .14), (.72, -.12)], (-.16, .2, 1.0), m['titanium'])
    annulus('Structural graphite underside', [(1.19, -.18), (1.24, -.06), (.73, -.06),
            (.73, -.18)], (-.16, .2, 1.0), m['black'])
    cylinder('Service hub bulkhead', .51, .39, (-.16, .2, 1.07), m['black'], 72)
    cylinder('Machined insignia plate', .36, .038, (-.16, .2, 1.29), m['titanium'], 64)
    annulus('Perimeter insignia inlay', [(.27, 0), (.276, .009), (.253, .009),
            (.253, 0)], (-.16, .2, 1.311), m['chrome'])
    filament('Machined WordPress geometry', [(-.33, .29, 1.322), (-.26, .09, 1.322),
             (-.16, .24, 1.322), (-.08, .09, 1.322), (.02, .29, 1.322)],
             .015, m['chrome'])
    for index in range(36):
        angle = index * math.tau / 36
        px, py = -.16 + 1.06 * math.cos(angle), .2 + 1.06 * math.sin(angle)
        plate = block('Clocked hull joint', (.072, .096, .018), (px, py, 1.24),
                      m['ceramic'] if index % 3 else m['warm'], .006)
        plate.rotation_euler.z = angle
    for index in range(6):
        angle = index * math.tau / 6
        beam('Radial docking truss', (-.16 + .42 * math.cos(angle), .2 + .42 * math.sin(angle), 1.07),
             (-.16 + .86 * math.cos(angle), .2 + .86 * math.sin(angle), 1.07), .053, m['chrome'])

    block('Content satellite housing', (.77, .55, .27), (-2.47, -.16, .77), m['titanium'], .043)
    for index in range(6):
        block('Frosted content cartridge', (.087, .48, .39), (-2.72 + index * .1, -.16, .97),
              m['glass'], .013)
        block('Cartridge optical status', (.069, .03, .022), (-2.72 + index * .1, -.412, .93),
              m['cyan_soft'], .006)

    block('Repair pod amber housing', (.70, .54, .39), (1.76, 1.20, 1.34), m['kapton'], .059)
    for sign in (-1, 1):
        beam('Maintenance arm first segment', (1.76 + sign * .20, .97, 1.3),
             (1.76 + sign * .40, .70, 1.27), .049, m['titanium'])
        beam('Maintenance arm articulated end', (1.76 + sign * .40, .70, 1.27),
             (1.76 + sign * .25, .55, 1.18), .044, m['titanium'])
        block('Inspection lamp', (.15, .085, .115), (1.76 + sign * .17, .906, 1.34), m['warm'], .021)

    for radius, depth, y, surface in [(.39, .39, -.51, 'black'), (.315, .056, -.735, 'chrome'),
                                     (.25, .032, -.77, 'cyan_soft'), (.209, .048, -.799, 'sapphire')]:
        lens = cylinder('QA optical lens stack', radius, depth, (2.22, y, .87), m[surface], 72)
        lens.rotation_euler.x = math.pi / 2

    for endpoint in [(-2.2, -.16, .78), (1.54, 1.02, 1.34), (1.94, -.58, .86)]:
        target_x, target_y, target_z = endpoint
        filament('Curved optical service telemetry', [(-.16, .2, 1.26),
                 (target_x * .5, target_y * .75, 1.41), endpoint], .014, m['cyan_soft'], smooth=True)


render_batch({'02-care-at-a-different-scale': (build, (.12, -8.9, 5.1), (0, .22, 1.06), 49, -.34)}, (2160, 1080))
