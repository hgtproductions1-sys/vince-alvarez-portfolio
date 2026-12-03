"""Model, bake and export high-detail photorealistic orbital environments in Blender."""

import argparse
import json
import math
import random
import sys
from pathlib import Path

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from lib.render_config import configure_photoreal_cycles

MODULES = (
    "01_orbital_horizon_bay", "02_systems_bulkhead_corridor",
    "03_orbital_gallery_chamber", "04_telemetry_bridge_bay",
    "05_uplink_observation_deck",
)


def linear(hex_color):
    color = bytes.fromhex(hex_color.lstrip("#"))
    return tuple(v / 3294.6 if v < 11 else ((v / 255 + .055) / 1.055) ** 2.4 for v in color)


def material(name, color, rough=.34, metal=.88, emission=0.0, coat=0.18):
    surface = bpy.data.materials.new(name)
    surface.use_nodes = True
    tree = surface.node_tree
    shader = tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (*linear(color), 1)
    shader.inputs["Metallic"].default_value = metal
    shader.inputs["Roughness"].default_value = rough
    if "Coat Weight" in shader.inputs:
        shader.inputs["Coat Weight"].default_value = coat
    if emission:
        shader.inputs["Emission Color"].default_value = (*linear(color), 1)
        shader.inputs["Emission Strength"].default_value = emission
    else:
        coords = tree.nodes.new("ShaderNodeTexCoord")
        scale = tree.nodes.new("ShaderNodeVectorMath")
        scale.operation = "MULTIPLY"
        scale.inputs[1].default_value = (4.2, .75, 4.2)
        tree.links.new(coords.outputs["Object"], scale.inputs[0])

        noise = tree.nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = 34
        noise.inputs["Detail"].default_value = 4
        noise.inputs["Roughness"].default_value = .58
        tree.links.new(scale.outputs["Vector"], noise.inputs["Vector"])

        vor = tree.nodes.new("ShaderNodeTexVoronoi")
        vor.feature = "DISTANCE_TO_EDGE"
        vor.inputs["Scale"].default_value = 8.5
        vor.inputs["Randomness"].default_value = .08
        tree.links.new(scale.outputs["Vector"], vor.inputs["Vector"])

        seam = tree.nodes.new("ShaderNodeMapRange")
        seam.inputs["From Min"].default_value = .0
        seam.inputs["From Max"].default_value = .05
        seam.inputs["To Min"].default_value = .0
        seam.inputs["To Max"].default_value = 1.0
        tree.links.new(vor.outputs["Distance"], seam.inputs["Value"])

        rough_range = tree.nodes.new("ShaderNodeMapRange")
        rough_range.inputs["To Min"].default_value = max(.12, rough - .10)
        rough_range.inputs["To Max"].default_value = min(.68, rough + .11)
        tree.links.new(noise.outputs["Fac"], rough_range.inputs["Value"])
        tree.links.new(rough_range.outputs["Result"], shader.inputs["Roughness"])

        mix_height = tree.nodes.new("ShaderNodeMath")
        mix_height.operation = "MULTIPLY_ADD"
        mix_height.inputs[1].default_value = .35
        tree.links.new(noise.outputs["Fac"], mix_height.inputs[0])
        tree.links.new(seam.outputs["Result"], mix_height.inputs[2])

        bump = tree.nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = .19
        bump.inputs["Distance"].default_value = .008
        tree.links.new(mix_height.outputs["Value"], bump.inputs["Height"])
        tree.links.new(bump.outputs["Normal"], shader.inputs["Normal"])
    return surface


def finish(obj, surface, bevel=0.0):
    obj.data.materials.append(surface)
    if bevel > 0.0:
        edges = obj.modifiers.new("Machined bevel", "BEVEL")
        edges.width = bevel
        edges.segments = 2
        edges.limit_method = "ANGLE"
        edges.harden_normals = True
    return obj


def block(name, pos, dimensions, surface, bevel=.014):
    bpy.ops.mesh.primitive_cube_add(size=1, location=pos)
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = dimensions
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return finish(obj, surface, bevel)


def beam(name, a, b, width, depth, surface, bevel=.012):
    origin, end = Vector(a), Vector(b)
    axis = end - origin
    obj = block(name, (origin + end) / 2, (width, depth, axis.length), surface, bevel)
    obj.rotation_mode = "QUATERNION"
    obj.rotation_quaternion = axis.to_track_quat("Z", "Y")
    return obj


def pipe(name, a, b, radius, surface, segments=14):
    origin, end = Vector(a), Vector(b)
    axis = end - origin
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=segments, radius=radius, depth=axis.length, location=(origin + end) / 2,
    )
    obj = bpy.context.object
    obj.name = name
    obj.rotation_mode = "QUATERNION"
    obj.rotation_quaternion = axis.to_track_quat("Z", "Y")
    return finish(obj, surface)


def collar(name, at, radius, depth, surface, along_depth=True, segments=16):
    rotation = (math.pi / 2, 0, 0) if along_depth else (0, 0, 0)
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=segments, radius=radius, depth=depth, location=at, rotation=rotation,
    )
    obj = bpy.context.object
    obj.name = name
    return finish(obj, surface)


def ribbon(name, y, center_z, rx, rz, thick, depth, start, end, surface, steps=48):
    """Build a crisp faceted aerospace hull ring segment."""
    vertices = []
    for i in range(steps + 1):
        a = math.radians(start + (end - start) * i / steps)
        for shrink, side in ((0, -.5), (thick, -.5), (thick, .5), (0, .5)):
            vertices.append(((rx - shrink) * math.cos(a), y + side * depth, center_z + (rz - shrink) * math.sin(a)))
    faces = [(0, 1, 2, 3)]
    for i in range(steps):
        for j in range(4):
            k = (j + 1) % 4
            faces.append((i * 4 + j, (i + 1) * 4 + j, (i + 1) * 4 + k, i * 4 + k))
    faces.append(tuple(steps * 4 + i for i in reversed(range(4))))
    data = bpy.data.meshes.new(name)
    data.from_pydata(vertices, [], faces)
    data.update()
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    return finish(obj, surface, min(.018, thick * .12))


def area(name, at, target, color, watts, size, height=None):
    data = bpy.data.lights.new(name, "AREA")
    data.color = linear(color)
    data.energy = watts
    data.shape = "RECTANGLE"
    data.size = size
    data.size_y = height if height is not None else size
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    obj.location = at
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat("-Z", "Y").to_euler()


def floor_paneling(m, rng, width, start, stop):
    block("Composite under-deck", (0, (start + stop) / 2, -2.92), (width * 2.1, stop - start, .36), m["void"], 0.0)
    # Central recessed walkway grating + twin machined trim rails
    for rail in (-1.35, 1.35):
        block("Center deck trim rail", (rail, (start + stop) / 2, -2.62), (.07, stop - start, .09), m["steel"], .008)
        pipe("Sub-floor cryo line", (rail * 2.15, (start + stop) / 2, -2.64), (rail * 2.15, stop + 1.0, -2.64), .045, m["alloy"])
    count = int((stop - start) / 2.2)
    for row in range(count):
        y = start + 1.1 + row * 2.2
        for col in range(-4, 5):
            x = col * width / 4.2
            block("Deck composite plate", (x, y, -2.70), (width / 4.2 - .032, 2.12, .11), rng.choice(m["deck"]), .009)
        for side in (-1, 1):
            x = side * width * .56
            block("Recessed deck trench", (x, y, -2.62), (.16, 2.08, .05), m["void"], .006)
            block("Hairline deck optic", (x, y, -2.59), (.018, 1.48, .012), m["cove"] if row % 4 != 3 else m["cyan"], .002)
            for shift in (-.42, .42):
                collar("Floor latch pin", (x + shift, y - .86, -2.63), .038, .022, m["alloy"], False, 12)


def portal(m, y, span, top, labeled=False):
    """Multi-tiered machined bulkhead ring with recessed shadow gap and hairline light cove."""
    path = [
        (-span, -2.66), (-span, top - 1.78), (-span + 1.55, top - .28),
        (-2.2, top), (2.2, top), (span - 1.55, top - .28),
        (span, top - 1.78), (span, -2.66),
    ]
    for i, ((x, z), (xx, zz)) in enumerate(zip(path, path[1:])):
        beam("Structural hull rib", (x, y, z), (xx, y, zz), .54, .58, m["titanium"], .022)
        beam("Stepped web flange", (x, y - .29, z), (xx, y - .29, zz), .64, .11, m["steel"], .014)
        beam("Recessed shadow channel", (x, y - .36, z), (xx, y - .36, zz), .20, .05, m["void"], .008)
        a, b = Vector((x, y - .39, z)), Vector((xx, y - .39, zz))
        if i not in (0, 3, 6) or labeled:
            beam("Recessed cove diffuser", a.lerp(b, .14), a.lerp(b, .86), .019, .016, m["cove"] if i != 3 else m["cyan"], .003)
    for s in (-1, 1):
        pipe("Vertical coolant riser", (s * (span - .38), y - .24, -2.55), (s * (span - .38), y - .24, top - 1.55), .055, m["alloy"])
        for h in (-1.85, -.95, .05, 1.05):
            collar("Rib tension bolt", (s * span, y - .38, h), .048, .028, m["alloy"], True, 12)


def service_wall(m, side, y, bridge=False):
    x = side * (6.95 if bridge else 5.88)
    block("Outer pressure hull", (x, y, .38), (.42, 3.15, 4.95), m["carbon"], .012)
    block("Machined acoustic panel", (x - side * .24, y, .42), (.16, 2.52, 3.35), m["titanium"], .016)
    block("Recessed avionics bay", (x - side * .35, y, .40), (.12, 1.88, 2.32), m["void"], .012)
    # Fine horizontal thermal radiator fins instead of chunky slats
    for step in range(9):
        block("Thermal fin louver", (x - side * .43, y, -.08 + .11 * step), (.05, 1.38, .022), m["steel"], .003)
    # Twin lengthwise conduit pipes + clamp rings
    for h in (1.72, 1.98):
        pipe("Longitudinal feed conduit", (x - side * .38, y - 1.55, h), (x - side * .38, y + 1.55, h), .034, m["alloy"])
    # Subtle micro-LED status pips (no big yellow blocks)
    for j in range(3):
        block("Status micro-pip", (x - side * .45, y - .68 + .18 * j, 1.44), (.024, .055, .016), m["cyan"] if j < 2 else m["amber"], .002)


def glass_braces(m, center, start, lengths, level):
    for i in range(lengths):
        d = start + i * 2.85
        for side in (-1, 1):
            x = side * center
            block("Observation mullion", (x, d, level), (.18, .42, 3.55), m["titanium"], .014)
            block("Mullion trim cap", (x - side * .11, d - .18, level), (.045, .055, 3.05), m["alloy"], .006)
            pipe("Lower viewport rail", (x - side * .22, d - 1.4, level - 1.32), (x - side * .22, d + 1.4, level - 1.32), .032, m["alloy"])


def model(index, p):
    rng = random.Random(410 + index)
    warm = index == 3
    m = {
        "void": material("Obsidian seams", p["voidObsidian"], .56, .28, coat=0.05),
        "carbon": material("Carbon composite hull", "#0B111B", .42, .76, coat=0.12),
        "titanium": material("Dark gunmetal titanium", "#172233", .31, .88, coat=0.20),
        "steel": material("Machined steel ribs", "#26364A", .26, .91, coat=0.24),
        "alloy": material("Brushed chrome conduit", "#586F89", .21, .94, coat=0.30),
        "cove": material("Diffused lunar cove", "#D6EEFF", .22, .15, 2.8, coat=0.0),
        "cyan": material("Ion cyan optical line", p["orbitalCyan"], .24, .18, 3.5, coat=0.0),
        "amber": material("Telemetry micro-amber", p["earthAmberTerminator"], .26, .18, 2.2, coat=0.0),
        "deck": [
            material("Composite deck " + str(i), shade, .18 + .035 * i, .84, coat=0.22)
            for i, shade in enumerate(("#0E1520", "#131D2B", "#172334", "#101824"))
        ],
    }

    if index == 0:
        for j, (d, r) in enumerate(((4.2, 8.8), (11.5, 11.6), (22.0, 16.0))):
            for a, b in ((18, 157), (173, 218)):
                ribbon("Horizon structural ring", d, 1.0, r, r * .55, .54, .48, a, b, m["titanium"])
                ribbon("Horizon brushed flange", d - .26, 1.0, r - .14, r * .55 - .14, .06, .04, a + 4, b - 4, m["alloy"])
                ribbon("Horizon hair optical", d - .29, 1.0, r - .23, r * .55 - .23, .018, .018, a + 10, b - 14, m["cyan"] if j == 1 else m["cove"])
            for s in (-1, 1):
                block("Horizon gimbal bracket", (s * (r - .44), d - .20, 1.88), (.28, .44, 1.24), m["carbon"], .014)
        area("Earth limb bounce", (8, -3, -2.5), (0, 12, 2.5), "#5FA4F5", 2200, 15)
        area("Crisp orbital key", (-11, -3, 9.5), (0, 9, 1), "#D8EEFF", 3800, 14)

    if index == 1:
        floor_paneling(m, rng, 6.6, -6, 33)
        for j in range(6):
            y = 1.0 + j * 5.2
            portal(m, y, 5.55, 3.42, j % 2 == 1)
            for side in (-1, 1):
                service_wall(m, side, y + 1.8)
                beam("Diagonal structural brace", (side * 5.8, y, 2.48), (side * 5.8, y + 3.1, -2.05), .24, .22, m["carbon"], .012)
            area("Linear cove wash", (0, y + 1.6, 3.35), (0, y + .2, -2.4), "#9ED8FF", 340, 3.6, 1.4)
        for sign in (-1, 1):
            pipe("Overhead main cryo trunk", (sign * 4.18, 14, 3.25), (sign * 4.18, 30, 3.25), .12, m["steel"], 16)
            pipe("Overhead secondary bus", (sign * 4.46, 14, 3.12), (sign * 4.46, 30, 3.12), .06, m["alloy"], 12)

    if index == 2:
        floor_paneling(m, rng, 9.8, -7, 29)
        for y, radius in ((3.8, 8.6), (10.6, 9.2), (20.2, 10.4)):
            for a, b in ((8, 171), (186, 352)):
                ribbon("Observation rib shell", y, .64, radius, 4.48, .54, .46, a, b, m["titanium"], 52)
                ribbon("Recessed gasket ring", y - .25, .64, radius - .14, 4.34, .22, .07, a, b, m["carbon"], 52)
                ribbon("Recessed gallery optic", y - .30, .64, radius - .22, 4.26, .022, .020, a + 8, b - 9, m["cove"], 52)
        glass_braces(m, 8.3, 5.0, 6, .05)
        for s in (-1, 1):
            for z in (-1.58, -1.92):
                pipe("Observation deck rail", (s * 5.95, 1, z), (s * 8.5, 17, z), .045, m["alloy"])
            area("Cupola grazing light", (s * 7.8, 6, 1.8), (0, 14, -2.2), "#7EC6FF", 1100, 7, 3.8)

    if index == 3:
        floor_paneling(m, rng, 8.4, -6, 29)
        for j in range(5):
            y = 1.4 + j * 5.0
            portal(m, y, 7.15, 3.74, j % 2 == 0)
            for s in (-1, 1):
                service_wall(m, s, y + 1.2, True)
                block("Command pedestal", (s * 5.25, y + 1.2, -1.94), (1.18, 2.65, 1.42), m["carbon"], .018)
                board = block("Sloped instrument housing", (s * 5.22, y + 1.2, -1.04), (1.48, 2.72, .20), m["titanium"], .014)
                board.rotation_euler.y = s * .21
                for k in range(5):
                    block("Console micro-indicator", (s * 5.08, y + .52 + k * .32, -.91), (.06, .025, .012), m["cyan"] if k % 3 else m["amber"], .002)
        area("Bridge key graze", (-7.2, 2, 3.8), (-1.5, 16, -1.0), "#CBE4FF", 1450, 8.5)
        area("Subtle terminator fill", (6.2, 16, 3.6), (1, 5, -2.1), "#F2B679" if warm else "#76B8F5", 950, 8.0)

    if index == 4:
        floor_paneling(m, rng, 8.6, -6, 30)
        for y, radius in ((2.6, 7.8), (9.4, 7.6), (20.3, 7.4)):
            ribbon("Forward viewport armor", y, .47, radius, 4.24, .72, .68, 7, 173, m["carbon"], 52)
            ribbon("Viewport machined seal", y - .38, .47, radius - .22, 4.02, .24, .10, 9, 171, m["steel"], 52)
            ribbon("Viewport hair optic", y - .44, .47, radius - .30, 3.94, .024, .022, 15, 165, m["cyan"], 52)
            for s in (-1, 1):
                beam("Uplink diagonal pylon", (s * (radius - .3), y, -2.55), (s * (radius - 1.9), y + 2.1, 2.86), .40, .42, m["titanium"], .018)
                pipe("Pylon hydraulic sleeve", (s * (radius - 1.15), y, 1.5), (s * (radius - 2.05), y + 1.9, 3.41), .036, m["alloy"])
        glass_braces(m, 7.2, 3.4, 7, .23)
        for s in (-1, 1):
            area("Viewport rim graze", (s * 7.8, 13, 3.8), (s * .7, 4, -2.4), "#9CD2FF", 1250, 7.5, 2.8)
            pipe("Deck data trunk", (s * 5.48, -2, -2.50), (s * 5.48, 25, -2.50), .07, m["steel"], 14)

    if index > 0:
        area("Cold deep-space fill", (-2.5, -5, 4.8), (0, 10, -2.6), "#B5D5F5", 620, 9.5, 5)
        area("Back-bay bounce", (2.5, 26, 3.6), (1, 9, -.7), "#3A8FD6", 920, 8, 6)


def selected_mesh():
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    bpy.ops.object.select_all(action="DESELECT")
    for item in meshes:
        item.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    bpy.ops.object.convert(target="MESH")
    bpy.ops.object.join()
    obj = bpy.context.object
    obj.name = "Station architecture"
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    if obj.data.uv_layers:
        for layer in tuple(obj.data.uv_layers):
            obj.data.uv_layers.remove(layer)
    obj.data.uv_layers.new(name="Atlas")
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=.0045)
    bpy.ops.object.mode_set(mode="OBJECT")
    obj.data.uv_layers.new(name="Lightmap", do_init=True)
    obj.data.uv_layers.active_index = 0
    return obj


def bake(scene, obj, out, size, kind, suffix, samples):
    image = bpy.data.images.new(suffix, width=size, height=size, alpha=False)
    if kind != "COMBINED":
        image.colorspace_settings.name = "Non-Color"
    for surf in obj.data.materials:
        nodes = surf.node_tree.nodes
        target = nodes.new("ShaderNodeTexImage")
        target.image = image
        nodes.active = target
    scene.cycles.samples = samples
    scene.render.bake.margin = 6 if size >= 1024 else 4
    scene.render.bake.use_clear = True
    if kind == "COMBINED":
        bpy.ops.object.bake(type=kind, pass_filter={"DIRECT", "INDIRECT", "DIFFUSE", "GLOSSY", "EMIT"})
    else:
        bpy.ops.object.bake(type=kind)
    image.filepath_raw = str(out / (suffix + ".png"))
    image.file_format = "PNG"
    image.save()
    for surf in obj.data.materials:
        surf.node_tree.nodes.remove(surf.node_tree.nodes.active)
    bpy.data.images.remove(image)
    print("BAKE_READY", suffix, size, flush=True)


def environment(scene, tint, strength):
    world = bpy.data.worlds.new("Distant orbital starlight")
    world.use_nodes = True
    scene.world = world
    tree = world.node_tree
    bg = tree.nodes.get("Background")
    coords = tree.nodes.new("ShaderNodeTexCoord")
    normal = coords.outputs["Normal"]
    nebula = tree.nodes.new("ShaderNodeTexNoise")
    nebula.inputs["Scale"].default_value = 3.1
    nebula.inputs["Detail"].default_value = 6
    tree.links.new(normal, nebula.inputs["Vector"])
    ramp = tree.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = .28
    ramp.color_ramp.elements[0].color = (.001, .002, .008, 1)
    ramp.color_ramp.elements[1].position = .84
    ramp.color_ramp.elements[1].color = (*linear(tint), 1)
    tree.links.new(nebula.outputs["Fac"], ramp.inputs[0])
    stars = tree.nodes.new("ShaderNodeTexVoronoi")
    stars.inputs["Scale"].default_value = 180
    tree.links.new(normal, stars.inputs["Vector"])
    spread = tree.nodes.new("ShaderNodeMapRange")
    spread.inputs["From Min"].default_value = .003
    spread.inputs["From Max"].default_value = .07
    spread.inputs["To Min"].default_value = 7.5
    spread.inputs["To Max"].default_value = 0
    tree.links.new(stars.outputs["Distance"], spread.inputs["Value"])
    add = tree.nodes.new("ShaderNodeMixRGB")
    add.blend_type = "ADD"
    add.inputs[0].default_value = 1
    tree.links.new(ramp.outputs[0], add.inputs[1])
    tree.links.new(spread.outputs[0], add.inputs[2])
    tree.links.new(add.outputs[0], bg.inputs["Color"])
    bg.inputs["Strength"].default_value = strength


def camera_at(scene, start, look):
    cam = bpy.data.cameras.new("Flight camera")
    cam.lens_unit = "FOV"
    cam.sensor_fit = "VERTICAL"
    cam.angle = math.radians(38)
    cam.dof.use_dof = True
    cam.dof.focus_distance = 13.5
    cam.dof.aperture_fstop = 2.8
    camera = bpy.data.objects.new("Flight camera", cam)
    scene.collection.objects.link(camera)
    camera.location = start
    camera.rotation_euler = (Vector(look) - camera.location).to_track_quat("-Z", "Y").to_euler()
    scene.camera = camera
    return cam


def render_module(index, opts, tokens):
    stem = MODULES[index]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    configure_photoreal_cycles(scene, 1920, 1080, samples=opts.samples, backend=opts.backend)
    scene.view_settings.exposure = tokens["blenderCyclesCalibration"]["exposure"]
    environment(scene, "#1A3359", .14)
    camera_at(scene, (0, -10.9, .16), (0, 11, -.14))
    model(index, tokens["palette"])
    obj = selected_mesh()
    bake(scene, obj, opts.out, opts.atlas, "COMBINED", stem + "-light", opts.bake_samples)
    if not opts.quick:
        ao_size = min(1024, opts.atlas)
        bake(scene, obj, opts.out, ao_size, "AO", stem + "-ao", 32)
        bake(scene, obj, opts.out, ao_size, "ROUGHNESS", stem + "-rough", 8)
    scene.cycles.samples = opts.samples
    scene.render.image_settings.file_format = "PNG"
    scene.render.filepath = str(opts.out / (stem + "-poster.png"))
    bpy.ops.render.render(write_still=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(opts.out / (stem + ".blend")), compress=True)
    obj.data.materials.clear()
    bpy.ops.export_scene.gltf(
        filepath=str(opts.out / (stem + ".glb")), export_format="GLB", use_selection=True,
        export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6,
        export_materials="NONE", export_extras=False, export_yup=True,
    )
    print("MODULE_READY", stem, len(obj.data.polygons), flush=True)


def panorama(opts):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    width = 2048 if opts.quick else 8192
    configure_photoreal_cycles(scene, width, width // 2, samples=4, backend=opts.backend)
    scene.cycles.use_denoising = False
    environment(scene, "#345A92", .68)
    cam = camera_at(scene, (0, 0, 0), (0, 1, 0))
    cam.type = "PANO"
    cam.panorama_type = "EQUIRECTANGULAR"
    cam.dof.use_dof = False
    scene.render.image_settings.file_format = "OPEN_EXR"
    scene.render.image_settings.color_depth = "16"
    scene.render.filepath = str(opts.out / "scifi-orbital-8k.exr")
    bpy.ops.render.render(write_still=True)
    scene.render.resolution_x, scene.render.resolution_y = 1024, 512
    scene.render.filepath = str(opts.out / "scifi-orbital-reflections.exr")
    bpy.ops.render.render(write_still=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--tokens", type=Path, required=True)
    parser.add_argument("--backend", choices=["OPTIX", "CPU"], default="OPTIX")
    parser.add_argument("--samples", type=int, default=512)
    parser.add_argument("--bake-samples", type=int, default=128)
    parser.add_argument("--atlas", type=int, default=2048)
    parser.add_argument("--station", type=int, nargs="+", choices=range(1, 6), default=range(1, 6))
    parser.add_argument("--skip-hdri", action="store_true")
    parser.add_argument("--quick", action="store_true")
    opts = parser.parse_args(sys.argv[sys.argv.index("--") + 1:])
    opts.out = opts.out.resolve()
    opts.out.mkdir(parents=True, exist_ok=True)
    tokens = json.loads(opts.tokens.read_text(encoding="utf-8"))
    for station in opts.station:
        render_module(station - 1, opts, tokens)
    if not opts.skip_hdri:
        panorama(opts)


if __name__ == "__main__":
    main()
