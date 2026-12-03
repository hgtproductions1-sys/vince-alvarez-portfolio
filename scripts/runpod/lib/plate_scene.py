"""Shared geometry, lighting, and command-line entry point for Cycles plates."""

import argparse
import math
from pathlib import Path
import runpy
import sys

import bpy
from mathutils import Vector

from pbr_materials import orbital_materials, pbr
from render_config import configure_photoreal_cycles, render_plate


geometry = runpy.run_path(str(Path(__file__).resolve().parents[2] / 'render-orbital-assets.py'))
block = geometry['block']
cylinder = geometry['cylinder']
beam = geometry['beam']
set_surface = geometry['set_surface']


def filament(name, points, radius, surface, smooth=False):
    curve = bpy.data.curves.new(name, 'CURVE')
    curve.dimensions = '3D'
    curve.bevel_depth = radius
    curve.bevel_resolution = 3
    spline = curve.splines.new('BEZIER' if smooth else 'POLY')
    if smooth:
        spline.bezier_points.add(len(points) - 1)
        for point, coordinate in zip(spline.bezier_points, points):
            point.co = coordinate
            point.handle_left_type = 'AUTO'
            point.handle_right_type = 'AUTO'
    else:
        spline.points.add(len(points) - 1)
        for point, coordinate in zip(spline.points, points):
            point.co = (*coordinate, 1)
    obj = bpy.data.objects.new(name, curve)
    bpy.context.collection.objects.link(obj)
    curve.materials.append(surface)
    return obj


def rectangle(name, x, y, z, width, height, radius, surface):
    left, right = x - width / 2, x + width / 2
    base, top = z - height / 2, z + height / 2
    return filament(name, [(left, y, base), (right, y, base), (right, y, top),
                           (left, y, top), (left, y, base)], radius, surface)


def annulus(name, profile, position, surface, steps=96):
    vertices = []
    for radius, z in profile:
        for index in range(steps):
            angle = math.tau * index / steps
            vertices.append((radius * math.cos(angle), radius * math.sin(angle), z))
    faces = []
    for level in range(len(profile)):
        start = level * steps
        next_level = ((level + 1) % len(profile)) * steps
        for index in range(steps):
            successor = (index + 1) % steps
            faces.append((start + index, start + successor,
                          next_level + successor, next_level + index))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = position
    bpy.context.collection.objects.link(obj)
    mesh.materials.append(surface)
    for face in mesh.polygons:
        face.use_smooth = True
    bevel = obj.modifiers.new('Machined edges', 'BEVEL')
    bevel.width = .006
    bevel.segments = 3
    bevel.limit_method = 'ANGLE'
    obj.modifiers.new('Face normals', 'WEIGHTED_NORMAL')
    return obj


def area_light(name, position, focus, color, energy, size):
    data = bpy.data.lights.new(name, 'AREA')
    data.energy = energy
    data.color = color
    data.shape = 'DISK'
    data.size = size
    light = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(light)
    light.location = position
    light.rotation_euler = (Vector(focus) - light.location).to_track_quat('-Z', 'Y').to_euler()


def orbital_studio(camera_position, focus, lens, floor_height):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    world = bpy.data.worlds.new('Obsidian space studio')
    world.use_nodes = True
    background = world.node_tree.nodes.get('Background')
    background.inputs['Color'].default_value = (.018, .027, .049, 1)
    background.inputs['Strength'].default_value = .37
    scene.world = world

    floor = pbr('Graphite studio floor', (.012, .019, .032), .39, .26, finish=.08)
    block('Dark reflection floor', (150, 150, .08), (0, 0, floor_height - .04), floor, 0)
    area_light('Soft white key', (-3.4, -4.8, 6.2), focus, (1, .93, .83), 1350, 5.7)
    area_light('Cool cyan rim', (2.4, 3.6, 5.0), focus, (.29, .65, 1), 1600, 4.6)
    area_light('Overhead silver bounce', (.8, .4, 7.0), focus, (.8, .9, 1), 1050, 5.5)
    area_light('Slate frontal reflector', (4.2, -4.3, 2.8), focus, (.42, .62, .93), 460, 3.2)

    camera = bpy.data.cameras.new('Orbital studio camera')
    camera.lens = lens
    camera.dof.use_dof = True
    camera.dof.aperture_fstop = 5.6
    obj = bpy.data.objects.new('Orbital studio camera', camera)
    bpy.context.collection.objects.link(obj)
    obj.location = camera_position
    toward = Vector(focus) - obj.location
    obj.rotation_euler = toward.to_track_quat('-Z', 'Y').to_euler()
    camera.dof.focus_distance = toward.length
    scene.camera = obj
    return scene, toward.length


def render_batch(designs, dimensions):
    parser = argparse.ArgumentParser()
    parser.add_argument('--out', required=True, type=Path)
    parser.add_argument('--backend', choices=['OPTIX', 'CUDA', 'CPU'], default='OPTIX')
    parser.add_argument('--samples', type=int, default=512)
    parser.add_argument('--only', choices=list(designs))
    args = parser.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])

    for stem, (build, camera, focus, lens, floor) in designs.items():
        if args.only and args.only != stem:
            continue
        scene, focus_distance = orbital_studio(camera, focus, lens, floor)
        configure_photoreal_cycles(scene, *dimensions, samples=args.samples, backend=args.backend)
        build(orbital_materials())
        render_plate(scene, args.out, stem, max(.1, focus_distance - 2.7), focus_distance + 3.8)
