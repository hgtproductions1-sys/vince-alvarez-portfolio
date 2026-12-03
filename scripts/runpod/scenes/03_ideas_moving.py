"""An amethyst prompt core and three escalating optical storyboard frames."""

import math
from pathlib import Path
import sys

import bpy

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
from plate_scene import block, cylinder, filament, rectangle, render_batch, set_surface


def build(m):
    block('Carbon workstation deck', (2.39, 1.29, .26), (-1.95, .10, .29), m['black'], .059)
    block('Smoked glass work surface', (2.19, 1.08, .067), (-1.95, .052, .455), m['sapphire'], .027)
    block('Amethyst emitter mount', (.75, .68, .12), (-2.22, .27, .55), m['titanium'], .033)
    for index in range(6):
        cylinder('Knurled encoders', .058, .08, (-2.76 + index * .252, -.36, .54), m['chrome'], 20)
        block('Recessed status dot', (.048, .031, .017), (-2.76 + index * .252, -.452, .478),
              m['violet'], .004)

    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=.47, location=(-2.22, .27, 1.04))
    core = set_surface(bpy.context.object, 'Faceted amethyst optical emitter', m['violet'])
    core.scale = (.65, .62, 1.41)
    for panel_index, (x, y, z) in enumerate([(-.72, .25, 1.16), (.75, .37, 1.40), (2.31, .56, 1.60)]):
        width, height = 1.25, .88
        block('Beveled sapphire storyboard panel', (width, .069, height),
              (x, y, z), m['sapphire'], .032)
        rectangle('Dark optical edge retainer', x, y - .044, z, width, height, .025, m['titanium'])
        rectangle('Violet internally projected border', x, y - .056, z, width - .09,
                  height - .08, .012, m['violet'])
        if panel_index == 0:
            filament('Prompt waveform', [(x - .46 + index * .052, y - .071,
                     z + (1 - abs(index - 9) / 10) * .24 * math.sin(index * 1.78))
                     for index in range(19)], .014, m['cyan'], smooth=True)
        elif panel_index == 1:
            for size in (.31, .47, .63):
                filament('Layered geometric light composition', [(x, y - .071, z + size * .46),
                         (x + size / 2, y - .071, z - size * .36),
                         (x - size / 2, y - .071, z - size * .36),
                         (x, y - .071, z + size * .46)], .011, m['cyan_soft'])
        else:
            for offset in (-.16, -.056, .05):
                filament('Projected cinematic mountain frame', [(x - .48 + index * .064, y - .071,
                         z + offset + .087 * math.sin(index * .49) + .054 * math.sin(index * 1.2))
                         for index in range(16)], .013, m['cyan'], smooth=True)

        filament('Coherent amethyst projection path', [(-2.13, .3, .91),
                 (x * .42 - .68, y + .26, .72 + panel_index * .08), (x, y + .06, z - .38)],
                 .013, m['violet'], smooth=True)


render_batch({'03-ideas-that-keep-moving': (build, (.12, -9.5, 4.22), (-.07, .18, 1.16), 47, -.34)}, (2160, 1080))
