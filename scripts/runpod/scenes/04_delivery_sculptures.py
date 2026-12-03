"""Machined delivery facts as a family of dark orbital macro sculptures."""

import math
from pathlib import Path
import sys

import bpy

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
from plate_scene import annulus, beam, block, cylinder, render_batch


def chronometer(m):
    annulus('Forged annular titanium chronometer body', [(1.49, -.14), (1.54, -.07),
            (1.54, .105), (1.43, .194), (1.16, .194), (1.10, .137), (1.10, -.14)],
            (0, 0, .33), m['titanium'])
    annulus('Dark sapphire vernier dial', [(1.225, 0), (1.225, .05), (1.02, .05),
            (1.02, 0)], (0, 0, .46), m['sapphire'])
    cylinder('Obsidian inner dial', 1.079, .057, (0, 0, .36), m['black'], 96)
    cylinder('Polished main shaft hub', .13, .12, (0, 0, .485), m['chrome'], 32)
    beam('Precision indicator bar', (0, 0, .56), (.75, .53, .565), .027, m['chrome'], 8)
    beam('Indicator counterweight', (0, 0, .56), (-.30, -.212, .565), .043, m['titanium'], 8)
    for index in range(56):
        angle = index * math.tau / 56
        major = index % 4 == 0
        radius = 1.227 if major else 1.256
        mark = block('Machined cyan vernier tick', (.14 if major else .075, .024, .02),
                     (radius * math.cos(angle), radius * math.sin(angle), .528),
                     m['cyan'] if major else m['cyan_soft'], .004)
        mark.rotation_euler.z = angle
    for index in range(12):
        angle = index * math.tau / 12
        cylinder('Recessed precision fastener', .034, .024,
                 (1.4 * math.cos(angle), 1.4 * math.sin(angle), .526), m['black'], 8)


def constellation(m):
    # The shared meshes keep all 208 physical nodes inexpensive to submit to Cycles.
    host = block('Server node instancing source', (.081, .244, .086), (0, 0, -10), m['titanium'], .009)
    indicator = block('Uptime indicator instancing source', (.045, .067, .022),
                      (0, 0, -10), m['cyan_soft'], .005)
    host.hide_render = indicator.hide_render = True
    for row in range(2):
        radius = 1.13 + .255 * row
        for index in range(104):
            angle = (index + row / 2) * math.tau / 104
            x, y = radius * math.cos(angle), radius * math.sin(angle)
            z = .71 + y * .24 + .026 * math.sin(index * .67)
            unit = host.copy()
            unit.name = 'Precision brushed server node'
            unit.hide_render = False
            unit.location = (x, y, z)
            unit.rotation_euler.z = angle - math.pi / 2
            unit.scale.z = .79 + .18 * (index % 4)
            bpy.context.collection.objects.link(unit)
            led = indicator.copy()
            led.name = 'Glass uptime pulse'
            led.hide_render = False
            led.location = (x, y, z + .053 * unit.scale.z)
            led.rotation_euler.z = unit.rotation_euler.z
            bpy.context.collection.objects.link(led)


def launch_rail(m):
    block('Carbon infrastructure spine', (6.13, 1.01, .14), (0, 0, .14), m['black'], .037)
    for side in (-1, 1):
        beam('Hardened steel linear guide', (-3.18, side * .34, .288),
             (3.18, side * .34, .288), .058, m['titanium'], 24)
        block('Cyan machined rail marker', (5.93, .018, .022),
              (0, side * .476, .187), m['cyan_soft'], .004)
    for index, finish in enumerate(['ceramic', 'black', 'titanium', 'titanium', 'chrome']):
        x = (index - 2) * 1.16
        height = .88 + index * .15
        block('Monolith base sled', (.77, .84, .12), (x, 0, .36), m['black'], .031)
        block('Rising production monolith', (.59, .61, height),
              (x, .02, .40 + height / 2), m[finish], .035)
        block('Machined tooling inset', (.23, .038, .024), (x, -.303, .46), m['cyan_soft'], .005)
        for side in (-1, 1):
            cylinder('Sled mounting pin', .038, .021, (x + side * .29, -.364, .435), m['chrome'], 8)


def floating_stack(m):
    for index, (finish, thickness) in enumerate([('sapphire', .10), ('titanium', .116),
                                                 ('black', .077), ('glass', .092)]):
        z = .31 + index * .272
        block('Wafer-thin architectural plate', (2.08, 1.46, thickness),
              (0, 0, z), m[finish], .041)
        if index == 2:
            for line in range(15):
                block('Carbon deck weave', (1.87, .023, .013),
                      (0, (line - 7) * .085, z + .042), m['ceramic'], .004)
        for sx in (-1, 1):
            for sy in (-1, 1):
                cylinder('Chamfered corner set screw', .056, .024,
                         (sx * .89, sy * .59, z + thickness / 2 + .01), m['chrome'], 8)
    for sx in (-1, 1):
        for sy in (-1, 1):
            cylinder('Cyan optical alignment pin', .018, 1.04,
                     (sx * .89, sy * .59, .729), m['cyan_soft'], 18)


render_batch({
    '01-delivery': (chronometer, (1.15, -6.1, 3.3), (0, 0, .45), 43, -.06),
    '02-sites-supported': (constellation, (.13, -6.55, 3.76), (0, 0, .63), 44, -.06),
    '03-sites-shipped': (launch_rail, (.46, -9.75, 3.49), (0, 0, .87), 44, .01),
    '04-development-stack': (floating_stack, (2.37, -6.33, 3.64), (0, 0, .71), 50, -.04),
}, (1636, 720))
