"""Shared Cycles, AgX and linear depth settings for the portfolio renders."""

from pathlib import Path

import bpy


def configure_photoreal_cycles(scene, width, height, samples=512,
                                noise_threshold=.012, transparent_bg=False,
                                backend='OPTIX'):
    scene.render.engine = 'CYCLES'
    if backend == 'CPU':
        scene.cycles.device = 'CPU'
    else:
        preferences = bpy.context.preferences.addons['cycles'].preferences
        preferences.compute_device_type = backend
        preferences.refresh_devices()
        devices = []
        for device in preferences.devices:
            device.use = device.type == backend
            if device.use:
                devices.append(device.name)
        if not devices:
            raise RuntimeError(f'No Cycles {backend} GPU is available')
        scene.cycles.device = 'GPU'
        print(f'CYCLES_DEVICE {backend}: {", ".join(devices)}', flush=True)

    cycles = scene.cycles
    cycles.use_adaptive_sampling = True
    cycles.adaptive_threshold = noise_threshold
    cycles.samples = samples
    cycles.use_denoising = True
    cycles.denoiser = 'OPENIMAGEDENOISE'
    cycles.denoising_input_passes = 'RGB_ALBEDO_NORMAL'
    cycles.denoising_prefilter = 'ACCURATE'
    cycles.max_bounces = 12
    cycles.diffuse_bounces = 4
    cycles.glossy_bounces = 6
    cycles.transmission_bounces = 10
    cycles.volume_bounces = 2
    cycles.transparent_max_bounces = 8
    cycles.sample_clamp_direct = 10
    cycles.sample_clamp_indirect = 5

    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = transparent_bg
    scene.view_settings.view_transform = 'AgX'
    try:
        scene.view_settings.look = 'AgX - Punchy'
    except TypeError:
        scene.view_settings.look = 'AgX - Medium High Contrast'
    scene.view_settings.exposure = 0
    scene.view_settings.gamma = 1

    layer = scene.view_layers[0]
    layer.use_pass_z = True
    layer.use_pass_mist = True
    layer.use_pass_normal = True
    layer.use_pass_ambient_occlusion = True
    return layer


def render_plate(scene, output, stem, near, far):
    """Render once, retaining a multilayer EXR plus 16-bit preview and depth PNGs."""
    output = Path(output).resolve()
    output.mkdir(parents=True, exist_ok=True)

    scene.world.mist_settings.start = near
    scene.world.mist_settings.depth = far - near
    scene.world.mist_settings.falloff = 'LINEAR'
    scene.use_nodes = True
    tree = scene.node_tree
    tree.nodes.clear()
    layers = tree.nodes.new('CompositorNodeRLayers')
    composite = tree.nodes.new('CompositorNodeComposite')
    tree.links.new(layers.outputs['Image'], composite.inputs['Image'])

    mask = tree.nodes.new('CompositorNodeMath')
    mask.operation = 'SUBTRACT'
    mask.inputs[0].default_value = 1
    tree.links.new(layers.outputs['Mist'], mask.inputs[1])
    depth = tree.nodes.new('CompositorNodeOutputFile')
    depth.base_path = str(output)
    depth.format.file_format = 'PNG'
    depth.format.color_mode = 'BW'
    depth.format.color_depth = '16'
    slot = depth.file_slots[0]
    slot.path = f'.{stem}-depth-'
    slot.save_as_render = False
    tree.links.new(mask.outputs[0], depth.inputs[0])

    settings = scene.render.image_settings
    settings.file_format = 'OPEN_EXR_MULTILAYER'
    settings.color_depth = '32'
    settings.exr_codec = 'ZIP'
    scene.render.filepath = str(output / f'{stem}.exr')
    bpy.ops.render.render(write_still=True)

    settings.file_format = 'PNG'
    settings.color_mode = 'RGB'
    settings.color_depth = '16'
    bpy.data.images['Render Result'].save_render(str(output / f'{stem}.png'), scene=scene)
    (output / f'.{stem}-depth-{scene.frame_current:04d}.png').replace(output / f'{stem}-depth16.png')
    print(f'PLATE_READY {stem}', flush=True)
