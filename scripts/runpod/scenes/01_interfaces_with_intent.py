"""Borosilicate interface and Kapton-wrapped orbital edge server."""

import math
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
from plate_scene import beam, block, cylinder, filament, rectangle, render_batch


def build(m):
    block('Hard anodized display chassis', (2.62, .34, 1.67), (-2.02, .04, 1.16), m['black'], .074)
    block('Display optics gasket', (2.49, .105, 1.54), (-2.02, -.14, 1.16), m['titanium'], .042)
    block('Smoked display rear electrode', (2.35, .075, 1.41), (-2.02, -.19, 1.16), m['sapphire'], .03)
    block('Thick beveled borosilicate', (2.37, .107, 1.43), (-2.02, -.25, 1.16), m['glass'], .045)
    rectangle('Edge lit inset', -2.02, -.318, 1.16, 2.16, 1.24, .013, m['cyan_soft'])
    rectangle('Latency trace matrix', -2.17, -.325, 1.30, 1.55, .48, .008, m['cyan_soft'])
    filament('Cyan optical telemetry', [(-2.89 + index * .066, -.333,
             1.28 + .075 * math.sin(index * .8) + .028 * math.sin(index * 1.9))
             for index in range(22)], .013, m['cyan'], smooth=True)
    for index in range(8):
        width = .055 + .018 * ((index * 3) % 5)
        block('Micro-etched status bar', (width, .009, .015),
              (-2.86 + index * .17, -.333, .81 + index % 2 * .055), m['cyan_soft'], .002)
    for sign in (-1, 1):
        for end in (-1, 1):
            screw = cylinder('Titanium hex fastener', .051, .035,
                             (-2.02 + 1.235 * sign, -.173, 1.16 + .754 * end), m['chrome'], 6)
            screw.rotation_euler.x = math.pi / 2

    block('Radiation-shielded edge compute case', (1.47, .88, .84), (2.07, .23, 1.12), m['kapton'], .092)
    block('Bolt-on thermal face', (1.31, .08, .69), (2.07, -.222, 1.11), m['black'], .041)
    for index in range(14):
        block('Anodized heat sink fin', (.052, .18, .55),
              (1.49 + index * .086, -.27, 1.11), m['titanium'], .01)
    block('Tactile shield cap', (1.52, .86, .064), (2.07, .23, 1.56), m['titanium'], .022)
    for index in range(7):
        block('Recessed memory status LED', (.06, .012, .033),
              (1.67 + .133 * index, -.355, .9), m['cyan_soft'], .005)

    for side in (-1, 1):
        endpoint = (2.07 + side * 1.02, .8, 1.37)
        beam('Solar deployment hinge', (2.07 + side * .62, .25, 1.31), endpoint,
             .047, m['chrome'])
        x = 2.07 + side * 1.18
        block('Titanium solar wing frame', (.79, .77, .072), (x, .88, 1.39), m['titanium'], .02)
        for row in range(4):
            for column in range(4):
                block('Lapped solar microcell', (.172, .158, .015),
                      (x + (column - 1.5) * .182, .88 + (row - 1.5) * .172, 1.431),
                      m['solar'], .003)

    for index in range(3):
        offset = index * .13
        route = [(-.72, .03, .87 + offset), (-.21, -.27, .67 + offset),
                 (.62, -.02, .61 + offset), (1.36, .12, .88 + offset)]
        filament('Armored orbital umbilical', route, .035, m['sapphire'], smooth=True)
        filament('Internal cyan fiber', [(x, y - .026, z + .008) for x, y, z in route],
                 .013, m['cyan'], smooth=True)


render_batch({'01-interfaces-with-intent': (build, (.04, -9.6, 4.25), (0, .13, 1.11), 45, -.35)}, (2160, 1080))
