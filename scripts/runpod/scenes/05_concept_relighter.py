"""Render dark studio alternates from the portfolio's existing concept GLBs."""

import argparse
import hashlib
import json
from pathlib import Path
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
from render_config import configure_photoreal_cycles


CAMERAS = {
    'aeris-bottle': ((2.15, -5.55, 1.41), 3.77),
    'maison-vela-pendant': ((1.65, -5.6, 1.85), 3.03),
    'northline-relief': ((3.0, -4.4, 5.6), 5.65),
    'quest-mart-mosswood': ((2.9, -4.6, 2.5), 2.95),
    'stillform-chair': ((3.6, -4.1, 2.45), 4.45),
}
FORMATS = [('', 1440, 992, 1.0), ('-mobile', 720, 874, .9)]


def add_light(name, position, color, power, width):
    light = bpy.data.lights.new(name, 'AREA')
    light.shape = 'DISK'
    light.size = width
    light.color = color
    light.energy = power
    fixture = bpy.data.objects.new(name, light)
    bpy.context.collection.objects.link(fixture)
    fixture.location = position
    fixture.rotation_euler = (-Vector(position)).to_track_quat('-Z', 'Y').to_euler()


def build_studio(model, camera_position, scale):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(model))
    if not any(obj.type == 'MESH' for obj in bpy.context.scene.objects):
        raise ValueError(f'{model.name} imported without meshes')

    scene = bpy.context.scene
    scene.world = bpy.data.worlds.new('Orbital studio ambient')
    scene.world.use_nodes = True
    ambient = scene.world.node_tree.nodes.get('Background')
    ambient.inputs['Color'].default_value = (.021, .029, .049, 1)
    ambient.inputs['Strength'].default_value = .32

    bpy.ops.mesh.primitive_plane_add(size=180, location=(0, 0, -1.04))
    ground = bpy.data.materials.new('Graphite studio floor')
    ground.use_nodes = True
    surface = ground.node_tree.nodes.get('Principled BSDF')
    surface.inputs['Base Color'].default_value = (.009, .014, .023, 1)
    surface.inputs['Roughness'].default_value = .42
    surface.inputs['Metallic'].default_value = .28
    bpy.context.object.data.materials.append(ground)

    add_light('Warm diffused key', (-3.7, -4.6, 5.8), (1, .89, .75), 1150, 4.1)
    add_light('Orbital cyan rim', (3.2, 3.8, 4.2), (.35, .69, 1), 1260, 3.5)
    add_light('Neutral overhead reflection', (.2, 1.1, 6.1), (.83, .92, 1), 580, 4.7)
    add_light('Frontal reflector', (2.9, -4, .8), (.65, .76, .95), 215, 3.4)

    bpy.ops.object.camera_add(location=camera_position)
    camera = bpy.context.object
    camera.rotation_euler = (-Vector(camera_position)).to_track_quat('-Z', 'Y').to_euler()
    camera.data.type = 'ORTHO'
    camera.data.ortho_scale = scale
    scene.camera = camera
    return scene


def digest(file):
    return hashlib.sha256(file.read_bytes()).hexdigest()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--models', required=True, type=Path)
    parser.add_argument('--out', required=True, type=Path)
    parser.add_argument('--backend', choices=['OPTIX', 'CUDA', 'CPU'], default='OPTIX')
    parser.add_argument('--samples', type=int, default=192)
    parser.add_argument('--only', choices=CAMERAS)
    args = parser.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
    output = args.out.resolve()
    output.mkdir(parents=True, exist_ok=True)
    manifest_name = f'manifest-{args.only}.json' if args.only else 'manifest.json'
    manifest = {'blender': bpy.app.version_string, 'backend': args.backend, 'samples': args.samples, 'models': {}}

    for name, (camera_position, scale) in CAMERAS.items():
        if args.only and name != args.only:
            continue
        model = args.models.resolve() / f'{name}.glb'
        scene = build_studio(model, camera_position, scale)
        configure_photoreal_cycles(scene, 1440, 992, samples=args.samples, backend=args.backend)
        scene.render.image_settings.file_format = 'WEBP'
        scene.render.image_settings.quality = 91
        scene.render.image_settings.color_mode = 'RGB'
        files = {}
        for suffix, width, height, scale_ratio in FORMATS:
            file = output / f'{name}{suffix}.webp'
            scene.render.resolution_x = width
            scene.render.resolution_y = height
            scene.camera.data.ortho_scale = scale * scale_ratio
            scene.render.filepath = str(file)
            bpy.ops.render.render(write_still=True)
            files[file.name] = {'width': width, 'height': height, 'sha256': digest(file)}
            print(f'CONCEPT_RELIGHT_READY {file.name}', flush=True)
        manifest['models'][model.name] = {'sha256': digest(model), 'renders': files}

    (output / manifest_name).write_text(json.dumps(manifest, indent=2) + '\n', encoding='utf-8')


if __name__ == '__main__':
    main()
