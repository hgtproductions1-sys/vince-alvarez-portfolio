"""Render the Earth-limb fallback and a linear-space equirectangular sky on Runpod."""

import argparse
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from lib.atlas_sources import ATLAS_FILES
from lib.render_config import configure_photoreal_cycles

NAGA_LONGITUDE = math.radians(123.1948)
NAGA_LATITUDE = math.radians(13.6218)


def math_node(tree, operation, first, second=0):
    node = tree.nodes.new("ShaderNodeMath")
    node.operation = operation
    for index, value in enumerate((first, second)):
        if isinstance(value, (int, float)):
            node.inputs[index].default_value = value
        else:
            tree.links.new(value, node.inputs[index])
    return node.outputs[0]


def blend(tree, weight, first, second):
    node = tree.nodes.new("ShaderNodeMixShader")
    tree.links.new(weight, node.inputs[0])
    tree.links.new(first, node.inputs[1])
    tree.links.new(second, node.inputs[2])
    return node.outputs[0]


def texture(tree, atlas, name, linear=False):
    node = tree.nodes.new("ShaderNodeTexImage")
    node.image = bpy.data.images.load(str(atlas / ATLAS_FILES[name]), check_existing=True)
    if linear:
        node.image.colorspace_settings.name = "Non-Color"
    return node.outputs["Color"]


def fresh(camera_type="PERSP"):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    camera = bpy.data.cameras.new("Orbit camera")
    camera.type = camera_type
    camera.lens_unit = "FOV"
    camera.sensor_fit = "VERTICAL"
    camera.angle = math.radians(45)
    camera.clip_end = 500
    scene.camera = bpy.data.objects.new("Orbit camera", camera)
    scene.collection.objects.link(scene.camera)
    return scene


def sky(scene):
    world = bpy.data.worlds.new("Deep orbital sky")
    world.use_nodes = True
    scene.world = world
    tree = world.node_tree
    coord = tree.nodes.new("ShaderNodeTexCoord")
    direction = coord.outputs["Generated"]
    if "Normal" in coord.outputs:
        direction = coord.outputs["Normal"]
    stars = tree.nodes.new("ShaderNodeTexVoronoi")
    stars.inputs["Scale"].default_value = 92
    tree.links.new(direction, stars.inputs["Vector"])
    core = math_node(tree, "SUBTRACT", 0.083, stars.outputs["Distance"])
    power = math_node(tree, "POWER", math_node(tree, "MAXIMUM", core), 1.25)
    brilliance = math_node(tree, "MULTIPLY", power, 43)
    variation = tree.nodes.new("ShaderNodeTexNoise")
    variation.inputs["Scale"].default_value = 2.35
    variation.inputs["Detail"].default_value = 4
    tree.links.new(direction, variation.inputs["Vector"])
    dust = math_node(tree, "POWER", variation.outputs["Fac"], 5)
    floor = math_node(tree, "ADD", 0.007, math_node(tree, "MULTIPLY", dust, 0.045))
    strength = math_node(tree, "ADD", brilliance, floor)
    background = tree.nodes.get("Background")
    background.inputs["Color"].default_value = (0.34, 0.57, 0.92, 1)
    tree.links.new(strength, background.inputs["Strength"])


def fitted_orbit(width, height):
    portrait = height > width
    if portrait:
        points = ((0.15, 0.96), (0.55, 0.805), (0.99, 0.73))
        naga_screen = (0.87, 0.87)
    else:
        points = ((0.58, 0.99), (0.77, 0.755), (0.998, 0.605))
        naga_screen = (0.90, 0.84)
    lens = math.tan(math.pi / 8)

    def screen_ray(point):
        x, y = point
        return Vector(((2 * x - 1) * lens * width / height, (1 - 2 * y) * lens, -1)).normalized()

    rays = [screen_ray(point) for point in points]
    first, middle, last = rays
    axis = (middle - first).cross(last - first).normalized()
    if axis.z > 0:
        axis.negate()
    distance = 67
    radius = distance * math.sqrt(max(0, 1 - axis.dot(first) ** 2))
    center = axis * distance
    target = screen_ray(naga_screen)
    reach = target.dot(center)
    hit = target * (reach - math.sqrt(reach ** 2 - distance ** 2 + radius ** 2))
    normal = (hit - center).normalized()
    meridian = math.asin(normal.x / math.cos(NAGA_LATITUDE))
    lon0 = NAGA_LONGITUDE - meridian
    lat0 = math.atan2(normal.z, normal.y) - math.atan2(
        math.cos(NAGA_LATITUDE) * math.cos(meridian), math.sin(NAGA_LATITUDE))
    upstream = Vector((0.63, 0.59, -0.51))
    sun = (upstream - normal * (normal.dot(upstream) + 0.035)).normalized()
    return center, radius, (lon0, lat0), sun


def globe_mesh(name, scene, center, radius, orientation):
    rings, segments = 128, 192
    lon0, lat0 = orientation
    vertices, faces, uvs = [], [], []
    for row in range(rings + 1):
        v = row / rings
        lat = math.pi * (v - 0.5)
        for col in range(segments + 1):
            u = col / segments
            lon = math.tau * (u - 0.5) - lon0
            x = math.cos(lat) * math.sin(lon)
            y = math.sin(lat)
            z = math.cos(lat) * math.cos(lon)
            vertices.append((x * radius, (y * math.cos(lat0) - z * math.sin(lat0)) * radius,
                             (y * math.sin(lat0) + z * math.cos(lat0)) * radius))
            uvs.append((u, v))
    stride = segments + 1
    for row in range(rings):
        for col in range(segments):
            corner = row * stride + col
            faces.append((corner, corner + 1, corner + stride + 1, corner + stride))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, (), faces)
    uv_layer = mesh.uv_layers.new(name="Geographic coordinates")
    for polygon in mesh.polygons:
        polygon.use_smooth = True
        for index in polygon.loop_indices:
            uv_layer.data[index].uv = uvs[mesh.loops[index].vertex_index]
    result = bpy.data.objects.new(name, mesh)
    result.location = center
    scene.collection.objects.link(result)
    return result


def surface(atlas, sun):
    material = bpy.data.materials.new("Earth · day, relief, ocean roughness and cities")
    material.use_nodes = True
    tree = material.node_tree
    base = tree.nodes.get("Principled BSDF")
    tree.links.new(texture(tree, atlas, "day"), base.inputs["Base Color"])
    base.inputs["Metallic"].default_value = 0
    mask = texture(tree, atlas, "roughness", linear=True)
    roughness = math_node(tree, "SUBTRACT", 0.82, math_node(tree, "MULTIPLY", mask, 0.66))
    tree.links.new(roughness, base.inputs["Roughness"])
    normal = tree.nodes.new("ShaderNodeNormalMap")
    normal.inputs["Strength"].default_value = 0.34
    tree.links.new(texture(tree, atlas, "normal", linear=True), normal.inputs["Color"])
    tree.links.new(normal.outputs[0], base.inputs["Normal"])

    geometry = tree.nodes.new("ShaderNodeNewGeometry")
    daylight = tree.nodes.new("ShaderNodeVectorMath")
    daylight.operation = "DOT_PRODUCT"
    tree.links.new(geometry.outputs["Normal"], daylight.inputs[0])
    daylight.inputs[1].default_value = sun
    night = math_node(tree, "MINIMUM", math_node(tree, "MAXIMUM",
        math_node(tree, "MULTIPLY", math_node(tree, "SUBTRACT", 0.10, daylight.outputs["Value"]), 4.5)), 1)
    emission = tree.nodes.new("ShaderNodeEmission")
    emission.inputs["Color"].default_value = (1.0, 0.50, 0.20, 1)
    city = texture(tree, atlas, "night")
    city = math_node(tree, "MULTIPLY", math_node(tree, "POWER", city, 0.78), 2.4)
    tree.links.new(math_node(tree, "MULTIPLY", city, night), emission.inputs["Strength"])
    combined = tree.nodes.new("ShaderNodeAddShader")
    tree.links.new(base.outputs[0], combined.inputs[0])
    tree.links.new(emission.outputs[0], combined.inputs[1])
    tree.links.new(combined.outputs[0], tree.nodes.get("Material Output").inputs["Surface"])
    return material


def cloud_deck(atlas):
    material = bpy.data.materials.new("Earth · high cloud deck")
    material.use_nodes = True
    tree = material.node_tree
    cloud = texture(tree, atlas, "clouds", linear=True)
    opacity = math_node(tree, "POWER", math_node(tree, "MAXIMUM", math_node(tree, "SUBTRACT", cloud, 0.12)), 1.08)
    light = tree.nodes.get("Principled BSDF")
    light.inputs["Base Color"].default_value = (0.76, 0.81, 0.87, 1)
    light.inputs["Roughness"].default_value = 0.84
    transparent = tree.nodes.new("ShaderNodeBsdfTransparent")
    tree.links.new(blend(tree, opacity, transparent.outputs[0], light.outputs[0]),
                   tree.nodes.get("Material Output").inputs["Surface"])
    return material


def atmosphere(sun):
    material = bpy.data.materials.new("Earth · thin scattering atmosphere")
    material.use_nodes = True
    tree = material.node_tree
    tree.nodes.remove(tree.nodes.get("Principled BSDF"))
    volume = tree.nodes.new("ShaderNodeVolumeScatter")
    volume.inputs["Density"].default_value = 0.043
    volume.inputs["Color"].default_value = (0.14, 0.44, 1.0, 1.0)
    volume.inputs["Anisotropy"].default_value = 0.41
    output = tree.nodes.get("Material Output")
    tree.links.new(volume.outputs[0], output.inputs["Volume"])
    geometry = tree.nodes.new("ShaderNodeNewGeometry")
    angle = tree.nodes.new("ShaderNodeVectorMath")
    angle.operation = "DOT_PRODUCT"
    tree.links.new(geometry.outputs["Normal"], angle.inputs[0])
    tree.links.new(geometry.outputs["Incoming"], angle.inputs[1])
    limb = math_node(tree, "POWER", math_node(tree, "SUBTRACT", 1,
        math_node(tree, "ABSOLUTE", angle.outputs["Value"])), 5.2)
    lit = tree.nodes.new("ShaderNodeVectorMath")
    lit.operation = "DOT_PRODUCT"
    tree.links.new(geometry.outputs["Normal"], lit.inputs[0])
    lit.inputs[1].default_value = sun
    twilight = math_node(tree, "MAXIMUM", math_node(tree, "ADD", lit.outputs["Value"], 0.36))
    opacity = math_node(tree, "MULTIPLY", math_node(tree, "MULTIPLY", limb, twilight), 0.24)
    glow = tree.nodes.new("ShaderNodeEmission")
    glow.inputs["Color"].default_value = (0.034, 0.34, 1.0, 1.0)
    transparent = tree.nodes.new("ShaderNodeBsdfTransparent")
    tree.links.new(blend(tree, opacity, transparent.outputs[0], glow.outputs[0]), output.inputs["Surface"])
    return material


def render_poster(atlas, target, width, height, quick, backend):
    scene = fresh()
    configure_photoreal_cycles(scene, width, height, samples=24 if quick else 256, backend=backend)
    sky(scene)
    center, radius, orientation, sun = fitted_orbit(width, height)
    globe_mesh("Planetary surface", scene, center, radius, orientation).data.materials.append(surface(atlas, sun))
    globe_mesh("Cloud deck", scene, center, radius * 1.0085, orientation).data.materials.append(cloud_deck(atlas))
    globe_mesh("Atmospheric shell", scene, center, radius * 1.021, orientation).data.materials.append(atmosphere(sun))
    light = bpy.data.lights.new("5600 K sun", "SUN")
    light.energy = 5.5
    light.color = (1, 0.94, 0.88)
    light.angle = math.radians(0.53)
    solar = bpy.data.objects.new(light.name, light)
    solar.rotation_euler = (-sun).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(solar)
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_depth = "16"
    scene.render.filepath = str(target)
    bpy.ops.render.render(write_still=True)


def render_hdri(target, quick, backend):
    scene = fresh("PANO")
    scene.camera.data.panorama_type = "EQUIRECTANGULAR"
    width = 1024 if quick else 8192
    configure_photoreal_cycles(scene, width, width // 2, samples=16 if quick else 32, backend=backend)
    scene.cycles.use_denoising = False
    sky(scene)
    scene.render.image_settings.file_format = "OPEN_EXR"
    scene.render.image_settings.color_depth = "16"
    scene.render.image_settings.exr_codec = "ZIP"
    scene.render.filepath = str(target)
    bpy.ops.render.render(write_still=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--atlas", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--preview", action="store_true")
    parser.add_argument("--hdri", action="store_true")
    parser.add_argument("--backend", choices=("OPTIX", "CUDA", "CPU"), default="OPTIX")
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:])
    args.out.mkdir(parents=True, exist_ok=True)
    width, height = (480, 270) if args.preview else (1920, 1080)
    render_poster(args.atlas, args.out / "hero-orbital-poster.png", width, height, args.preview, args.backend)
    width, height = (287, 431) if args.preview else (860, 1292)
    render_poster(args.atlas, args.out / "hero-orbital-poster-mobile.png", width, height, args.preview, args.backend)
    if args.hdri:
        render_hdri(args.out / "deep-space-hdri.exr", args.preview, args.backend)


if __name__ == "__main__":
    main()
