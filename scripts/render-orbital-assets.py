"""Run Blender 4.5 in background mode to export and render the portfolio kit."""

import hashlib
import json
import math
import os
from pathlib import Path
import random
import sys

import bpy
from mathutils import Vector


def material(name, color, metallic=0, roughness=.5):
    result = bpy.data.materials.new(name)
    result.diffuse_color = (*color, 1)
    result.use_nodes = True
    shader = result.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = (*color, 1)
    shader.inputs['Metallic'].default_value = metallic
    shader.inputs['Roughness'].default_value = roughness
    return result


def set_surface(mesh, name, surface):
    mesh.name = name
    mesh.data.materials.append(surface)
    return mesh


def block(name, size, position, surface, rounding=.025):
    bpy.ops.mesh.primitive_cube_add(size=1, location=position)
    obj = set_surface(bpy.context.object, name, surface)
    obj.dimensions = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if rounding:
        bevel = obj.modifiers.new('Rounded edges', 'BEVEL')
        bevel.width = rounding
        bevel.segments = 3
        bevel.limit_method = 'ANGLE'
        obj.modifiers.new('Face normals', 'WEIGHTED_NORMAL')
    return obj


def cylinder(name, radius, height, position, surface, count=32):
    bpy.ops.mesh.primitive_cylinder_add(vertices=count, radius=radius, depth=height, location=position)
    obj = set_surface(bpy.context.object, name, surface)
    for polygon in obj.data.polygons:
        polygon.use_smooth = len(polygon.vertices) == 4
    return obj


def beam(name, start, end, radius, surface, count=12):
    first, second = Vector(start), Vector(end)
    obj = cylinder(name, radius, (second - first).length, (first + second) * .5, surface, count)
    obj.rotation_euler = (second - first).to_track_quat('Z', 'Y').to_euler()
    return obj


def curve_ring(name, radius, depth, position, surface):
    bpy.ops.mesh.primitive_torus_add(
        major_segments=48, minor_segments=6, major_radius=radius, minor_radius=depth, location=position
    )
    return set_surface(bpy.context.object, name, surface)


def text_label(name, text, location, surface, size):
    bpy.ops.object.text_add(location=location, rotation=(math.pi / 2, 0, 0))
    obj = bpy.context.object
    obj.data.body = text
    obj.data.align_x = 'CENTER'
    obj.data.align_y = 'CENTER'
    obj.data.size = size
    obj.data.extrude = .001
    bpy.ops.object.convert(target='MESH')
    return set_surface(bpy.context.object, name, surface)


def profile_mesh(name, rings, surface, close_shell=False):
    """Join chamfered rectangular rings with indexed planar optical facets."""
    vertices = []
    for z, width, depth, cut in rings:
        x, y = width / 2, depth / 2
        cut = min(cut, x * .78, y * .78)
        vertices.extend([(px, py, z) for px, py in [
            (-x + cut, -y), (x - cut, -y), (x, -y + cut), (x, y - cut),
            (x - cut, y), (-x + cut, y), (-x, y - cut), (-x, -y + cut),
        ]])
    faces = []
    intervals = len(rings) if close_shell else len(rings) - 1
    for level in range(intervals):
        base = level * 8
        above = ((level + 1) % len(rings)) * 8
        for corner in range(8):
            next_corner = (corner + 1) % 8
            faces.append((base + corner, base + next_corner, above + next_corner, above + corner))
    if not close_shell:
        faces.extend([tuple(reversed(range(8))), tuple(range(len(vertices) - 8, len(vertices)))])
    geometry = bpy.data.meshes.new(name)
    geometry.from_pydata(vertices, [], faces)
    geometry.update()
    obj = bpy.data.objects.new(name, geometry)
    bpy.context.collection.objects.link(obj)
    return set_surface(obj, name, surface)


def bottle():
    glass = material('Optical clear glass', (.94, .98, .96), 0, .068)
    glass_bsdf = glass.node_tree.nodes.get('Principled BSDF')
    glass_bsdf.inputs['Transmission Weight'].default_value = 1
    glass_bsdf.inputs['IOR'].default_value = 1.47
    liquid = material('Scent liquid', (.64, .305, .055), 0, .11)
    liquid_bsdf = liquid.node_tree.nodes.get('Principled BSDF')
    liquid_bsdf.inputs['Transmission Weight'].default_value = .58
    liquid_bsdf.inputs['IOR'].default_value = 1.33
    paper = material('Warm cotton label stock', (.71, .607, .455), 0, .8)
    ink = material('Charcoal letterpress', (.023, .024, .017), 0, .72)
    cap = material('Satin black anodized metal', (.037, .032, .028), .64, .35)
    gasket = material('Brushed champagne metal', (.29, .23, .145), .71, .34)
    spray_tube = material('Clear pump tube', (.62, .637, .565), .03, .21)
    spray_tube.node_tree.nodes.get('Principled BSDF').inputs['Transmission Weight'].default_value = .78

    profile_mesh('Optical glass vessel', [
        (-.995, .10, .10, .026), (-.995, .94, .61, .079), (-.901, 1.18, .72, .109),
        (-.748, 1.28, .738, .112), (.403, 1.28, .738, .112), (.533, 1.14, .665, .107),
        (.602, .466, .420, .087), (.680, .405, .385, .077), (.681, .303, .282, .047),
        (.566, .295, .273, .043), (.485, .988, .523, .091), (.371, 1.095, .558, .091),
        (-.731, 1.095, .558, .091), (-.810, .920, .482, .076), (-.811, .100, .101, .026),
    ], glass, close_shell=True)
    # The compact center ring closes the nested shell without a coplanar face.
    profile_mesh('Scent liquid volume', [
        (-.803, .917, .479, .075), (-.729, 1.089, .551, .087), (.258, 1.089, .551, .087),
        (.267, 1.082, .544, .085), (.262, .963, .421, .064),
    ], liquid)
    beam('Internal atomizer pickup', (.08, .052, -.63), (-.071, .023, .584), .018, spray_tube, 12)
    cylinder('Brushed collar', .235, .072, (0, 0, .664), gasket, 64)
    cylinder('Rounded black cap', .300, .385, (0, 0, .867), cap, 72)
    cylinder('Cap upper crown', .287, .029, (0, 0, 1.065), cap, 72)
    cylinder('Cap lower ring', .309, .038, (0, 0, .688), cap, 72)
    for index in range(48):
        angle = math.tau * index / 48
        flute = block('Cap flute', (.014, .025, .335), (.3 * math.cos(angle), .3 * math.sin(angle), .872), cap, .004)
        flute.rotation_euler.z = angle - math.pi / 2
    block('Cotton paper label', (.856, .011, .561), (0, -.3705, -.106), paper, .014)
    for z in [-.346, .134]:
        block('Printed label rule', (.724, .0018, .005), (0, -.3776, z), ink, 0)
    text_label('AERIS letterpress', 'A E R I S', (0, -.379, .033), ink, .132)
    text_label('Fragrance descriptor', 'E A U  D E  P A R F U M', (0, -.379, -.131), ink, .040)
    text_label('Product volume', '100 mL    /    3.4 FL OZ', (0, -.379, -.253), ink, .032)


def tactile_finish(surface, kind):
    """Pack a fine UV texture so the finish is shared by Blender and glTF."""
    nodes = surface.node_tree.nodes
    nodes.new('ShaderNodeTexImage')
    texture = next(node for node in nodes if node.type == 'TEX_IMAGE')
    size = 256
    image = bpy.data.images.new(kind + ' fine surface', width=size, height=size, alpha=False)
    rng = random.Random(kind)
    values = []
    for y in range(size):
        v = y / size
        for x in range(size):
            u = x / size
            if kind == 'Oak':
                grain = math.sin(u * math.tau * 35 + math.sin(v * math.tau * 2) * 2)
                pore = math.sin(u * math.tau * 81 + math.cos(v * math.tau * 3) * 1.7)
                shade = .78 + .091 * grain + .040 * pore + .045 * rng.random()
                values.extend((shade, shade * .952, shade * .89, 1))
            else:
                threads = math.sin(u * math.tau * 44) * math.sin(v * math.tau * 37)
                shade = .82 + .098 * threads + .049 * rng.random()
                values.extend((shade, shade * .972, shade * .925, 1))
    image.pixels.foreach_set(values)
    image.pack()
    texture.image = image
    texture.label = kind + ' grain'
    surface.node_tree.links.new(texture.outputs['Color'], nodes.get('Principled BSDF').inputs['Base Color'])
    texture.image.colorspace_settings.name = 'sRGB'


def chair():
    oak = material('Oak frame', (.40, .237, .11), .03, .43)
    dark_oak = material('Oak joint details', (.21, .122, .062), .03, .48)
    cord = material('Cord weave seat', (.61, .502, .34), .02, .78)
    brass = material('Recessed brass pins', (.46, .29, .12), .62, .31)
    tactile_finish(oak, 'Oak')
    tactile_finish(cord, 'Cord')
    for side in (-1, 1):
        beam('Front oak leg', (side * .56, -.45, -1.0), (side * .49, -.36, .01), .064, oak)
        beam('Back oak leg and upright', (side * .57, .49, -1.0), (side * .49, .36, .94), .061, oak)
        beam('Oak arm', (side * .63, -.46, .43), (side * .54, .40, .58), .064, oak)
        beam('Oak arm support', (side * .49, -.36, -.1), (side * .63, -.46, .43), .047, oak)
        beam('Oak seat rail', (side * .53, -.466, -.103), (side * .51, .414, -.02), .06, dark_oak)
        cap = cylinder('Brass joint', .027, .024, (side * .571, -.38, -.148), brass, 16)
        cap.rotation_euler.y = math.pi / 2
    beam('Back crest oak rail', (-.52, .36, .95), (.52, .36, .95), .058, oak)
    beam('Back lower oak rail', (-.51, .385, .276), (.51, .385, .276), .058, oak)
    beam('Front oak rail', (-.53, -.48, -.103), (.53, -.48, -.103), .063, oak)
    for index in range(24):
        x = -.473 + index * .041
        beam('Seat cord', (x, -.44, -.045), (x, .407, .025), .015, cord, 7)
        beam('Back weave', (x, .379, .31), (x, .344, .918), .013, cord, 7)
    for index in range(19):
        y = -.438 + index * .045
        beam('Seat weave cross', (-.483, y, -.037 + index * .004), (.482, y, -.037 + index * .004), .012, cord, 7)


def transport():
    hull = material('Ceramic graphite hull', (.105, .17, .23), .52, .34)
    side = material('Recessed armor', (.023, .049, .073), .54, .42)
    stripe = material('Blue alloy stripe', (.17, .46, .58), .42, .34)
    glow = material('Drive nacelles', (.028, .54, .78), .12, .32)
    shader = glow.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Emission Color'].default_value = (.022, .40, .68, 1)
    shader.inputs['Emission Strength'].default_value = 1.25
    vertices = [(-.56, -.61, .11), (.56, -.61, .11), (.25, .59, .05), (0, 1.38, .07),
                (-.25, .59, .05), (0, -.33, .33), (0, -.46, -.16)]
    faces = [(0, 1, 5), (1, 2, 5), (2, 3, 5), (3, 4, 5), (4, 0, 5),
             (1, 0, 6), (2, 1, 6), (3, 2, 6), (4, 3, 6), (0, 4, 6)]
    geometry = bpy.data.meshes.new('Shuttle wedge hull')
    geometry.from_pydata(vertices, [], faces)
    geometry.update()
    obj = bpy.data.objects.new('Orbital survey transport', geometry)
    bpy.context.collection.objects.link(obj)
    set_surface(obj, 'Orbital survey transport', hull)
    for sign in (-1, 1):
        wing = block('Outer stabilizer', (.47, .80, .067), (sign * .55, -.23, .007), hull, .037)
        wing.rotation_euler.z = sign * .28
        block('Drive housing', (.24, 1.04, .24), (sign * .56, -.37, -.08), side, .047)
        block('Engine lamp', (.153, .026, .081), (sign * .56, -.904, -.076), glow, .013)
        block('Wing stripe', (.225, .045, .019), (sign * .61, -.13, .065), stripe, .006)
        block('Hull cooling plate', (.12, .257, .032), (sign * .245, -.36, .2), side, .007)
    block('Cabin window', (.188, .36, .053), (0, .10, .245), stripe, .023).rotation_euler.x = -.265


def station():
    frame = material('Graphite modular frame', (.049, .091, .128), .67, .41)
    trim = material('Bead-blasted cyan alloy', (.19, .39, .47), .53, .39)
    glass = material('Dark information glass', (.013, .041, .074), .25, .2)
    glow = material('Instrument light', (.17, .53, .67), .11, .45)
    glow.node_tree.nodes.get('Principled BSDF').inputs['Emission Color'].default_value = (.025, .42, .63, 1)
    glow.node_tree.nodes.get('Principled BSDF').inputs['Emission Strength'].default_value = .55
    cylinder('Octagonal module base', 1.45, .22, (0, 0, -1), frame, 8)
    curve_ring('Base light channel', 1.23, .019, (0, 0, -.87), glow)
    for index in range(3):
        x = (index - 1) * .82
        y = -.17 + abs(index - 1) * .15
        deck = block('System assembly / ' + str(index + 1), (.73, .24, 1.19), (x, y, -.15), frame, .067)
        deck.rotation_euler.y = (index - 1) * .09
        block('Flush glass panel', (.57, .033, .88), (x, y - .135, -.072), glass, .038)
        block('Frame highlight', (.51, .014, .022), (x, y - .16, .369), glow, .004)
        for row in range(3):
            block('Slot status bar', (.38 - row * .06, .017, .028), (x - row * .014, y - .152, .091 - row * .14), trim, .006)
        beam('Base support', (x, y, -.71), (x * .96, .11, -.9), .065, trim)


def asteroids():
    basalt = material('Weathered basalt', (.075, .089, .103), .09, .91)
    for index in range(3):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=.55, location=((index - 1) * 1.1, 0, -.32))
        rock = set_surface(bpy.context.object, f'Asteroid {index + 1}', basalt)
        for vertex in rock.data.vertices:
            x, y, z = vertex.co
            shape = 1 + .22 * math.sin(11 * x + 5 * y + index) * math.cos(9 * z - x)
            shape += .09 * math.cos(23 * x - 14 * y + z)
            vertex.co *= shape
        rock.scale = (1.1, .62 + index * .09, .79)
        rock.rotation_euler = (.21 + index * .24, .46 - index * .24, .2 + index * .4)


def terrain():
    shale = material('Northline · coastal shale', (.109, .199, .188), .05, .96)
    granite = material('Northline · high granite', (.205, .259, .231), .06, .92)
    snow = material('Northline · old snow', (.483, .555, .523), 0, .81)
    divisions = 55
    vertices = []
    for row in range(divisions + 1):
        y = (row / divisions - .5) * 2.6
        for col in range(divisions + 1):
            x = (col / divisions - .5) * 4.1
            crest = .94 * math.exp(-((x + .38 + y * .43) ** 2 * 1.23 + (y - .28) ** 2 * .63))
            spur = .51 * math.exp(-((x - .94) ** 2 * 1.85 + (y + .34) ** 2 * 1.7))
            ridges = (abs(math.sin(x * 7.1 - y * 2.8)) * .10 + math.cos(x * 14.6 + y * 16) * .025)
            coast = min(1, max(0, (y + 1.48 - math.sin(3.6 * x) * .17) * 2.25))
            vertices.append((x, y, -.81 + (crest + spur + ridges) * coast))
    faces = []
    stride = divisions + 1
    for row in range(divisions):
        for col in range(divisions):
            start = row * stride + col
            faces.extend([(start, start + 1, start + stride), (start + 1, start + stride + 1, start + stride)])
    geometry = bpy.data.meshes.new('Hand-shaped coastal relief')
    geometry.from_pydata(vertices, [], faces)
    geometry.update()
    obj = bpy.data.objects.new('Northline coastal terrain', geometry)
    bpy.context.collection.objects.link(obj)
    for surface in (shale, granite, snow):
        geometry.materials.append(surface)
    for face in geometry.polygons:
        elevation = sum(geometry.vertices[index].co.z for index in face.vertices) / 3
        face.material_index = 2 if elevation > .04 else 1 if elevation > -.32 else 0
    block('Low coastal shelf', (4.11, 2.61, .16), (0, 0, -.88), shale, .026)


def pendant():
    gold = material('18K amber alloy', (.53, .27, .084), .75, .27)
    lapis = material('Midnight blue spinel', (.018, .068, .126), .44, .18)
    warm = material('Satin gold inlay', (.37, .191, .082), .63, .38)
    centerpiece = curve_ring('Sculpted pendant halo', .46, .063, (0, 0, -.21), gold)
    centerpiece.rotation_euler.x = math.pi / 2
    inner = curve_ring('Inset bezel', .283, .034, (0, -.025, -.21), warm)
    inner.rotation_euler.x = math.pi / 2
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=.277, location=(0, -.051, -.21))
    stone = set_surface(bpy.context.object, 'Faceted center stone', lapis)
    stone.scale = (1, .46, 1)
    for index in range(12):
        angle = index * math.tau / 12
        curve_ring('Decorative engraved setting', .036, .013, (.371 * math.cos(angle), -.052, -.21 + .371 * math.sin(angle)), warm).rotation_euler.x = math.pi / 2
    curve_ring('Pendant bail', .095, .028, (0, 0, .336), gold).rotation_euler.x = math.pi / 2
    for index in range(43):
        offset = index / 42
        x = (offset - .5) * 1.64
        height = .42 + abs(x) ** 1.29 * .86
        link = curve_ring('Linked chain', .038, .011, (x, .034, height), gold)
        link.rotation_euler = (math.pi / 2, (index % 2) * math.pi / 3, .15)


def mosswood():
    moss = material('Mosswood · sage enamel', (.111, .266, .152), .03, .71)
    leaves = material('Mosswood · leaf accents', (.253, .444, .219), .08, .60)
    timber = material('Mosswood · bark shell', (.21, .112, .067), .05, .81)
    eyes = material('Mosswood · amber lenses', (.97, .48, .115), .21, .33)
    base = cylinder('Mosswood display disc', .69, .16, (0, 0, -.88), timber, 10)
    base.rotation_euler.z = .18
    block('Bark torso', (.70, .42, .70), (0, 0, -.14), timber, .12)
    block('Enamel face', (.81, .45, .54), (0, -.045, .39), moss, .129)
    block('Chest shield', (.49, .073, .37), (0, -.23, -.12), moss, .05)
    for direction in (-1, 1):
        block('Wood foot', (.26, .46, .22), (direction * .24, -.026, -.69), timber, .059)
        beam('Mosswood arm', (direction * .33, 0, .09), (direction * .57, -.03, -.30), .125, moss, 9)
        block('Amber eye', (.124, .043, .082), (direction * .19, -.276, .42), eyes, .022)
        shoot = block('Leaf crown', (.14, .26, .43), (direction * .33, .01, .70), leaves, .044)
        shoot.rotation_euler.y = direction * .47
    beam('Enamel crown stem', (0, .06, .68), (.03, .08, .972), .045, leaves)
    block('Bark smile', (.19, .04, .034), (0, -.268, .265), timber, .009)


def bench():
    oak = material('Ash wood frame', (.42, .263, .136), .05, .43)
    dark = material('Ash wood joints', (.26, .159, .083), .08, .47)
    weave = material('Seat weave', (.57, .462, .327), .03, .74)
    tactile_finish(oak, 'Oak')
    tactile_finish(weave, 'Cord')
    for x in (-.81, .81):
        for y in (-.29, .29):
            beam('Ash leg', (x * 1.12, y * 1.17, -.85), (x, y, -.05), .064, oak)
        beam('Ash side stretcher', (x, -.29, -.22), (x, .29, -.22), .047, dark)
    for y in (-.33, .33):
        beam('Ash long rail', (-.93, y, -.035), (.93, y, -.035), .069, oak)
    for index in range(40):
        x = -.884 + index * .045
        beam('Bench seat cord', (x, -.322, .015), (x, .322, .015), .015, weave, 7)
    for index in range(12):
        y = -.286 + index * .052
        beam('Bench cross weave', (-.898, y, .03), (.898, y, .03), .012, weave, 7)


def stage(name, path, builder, camera_position, view_size, backdrop):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    builder()
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=str(path / f'{name}.glb'), export_format='GLB', use_selection=True)
    stage_floor = material('Render floor', backdrop, .08, .86)
    block('Preview floor', (200, 200, .02), (0, 0, -1.04), stage_floor, 0)
    scene = bpy.context.scene
    scene.world = bpy.data.worlds.new('Soft studio surround')
    scene.world.use_nodes = True
    scene.world.node_tree.nodes.get('Background').inputs['Color'].default_value = (.12, .18, .23, 1)
    scene.world.node_tree.nodes.get('Background').inputs['Strength'].default_value = .32
    for number, (position, strength, size, color) in enumerate([
        ((-3.7, -4.4, 5.8), 700, 4.0, (.77, .9, 1.0)),
        ((4.6, 3.4, 2.2), 525, 2.9, (.37, .68, 1.0)),
        ((1.7, -3.9, .8), 170, 3.2, (1.0, .79, .58)),
    ]):
        data = bpy.data.lights.new(f'Studio {number + 1}', 'AREA')
        data.energy, data.shape, data.size, data.color = strength, 'DISK', size, color
        obj = bpy.data.objects.new(data.name, data)
        scene.collection.objects.link(obj)
        obj.location = position
        obj.rotation_euler = (-Vector(position)).to_track_quat('-Z', 'Y').to_euler()
    bpy.ops.object.camera_add(location=camera_position)
    camera = bpy.context.object
    camera.rotation_euler = (-camera.location).to_track_quat('-Z', 'Y').to_euler()
    camera.data.type = 'ORTHO'
    camera.data.ortho_scale = view_size
    scene.camera = camera
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 32
    scene.cycles.use_denoising = True
    use_gpu = os.environ.get('BLENDER_CPU', '') != '1'
    if use_gpu:
        preferences = bpy.context.preferences.addons['cycles'].preferences
        preferences.compute_device_type = 'OPTIX'
        preferences.get_devices()
        selected = [device for device in preferences.devices if device.type == 'OPTIX']
        if not selected:
            raise RuntimeError('No OptiX devices were detected')
        for device in preferences.devices:
            device.use = device in selected
        scene.cycles.device = 'GPU'
    scene.render.image_settings.file_format = 'WEBP'
    scene.render.image_settings.quality = 82
    scene.render.resolution_percentage = 100
    scene.view_settings.view_transform = 'AgX'
    scene.render.resolution_x, scene.render.resolution_y = (900, 620)
    scene.render.filepath = str(path / f'{name}.webp')
    bpy.ops.wm.save_as_mainfile(filepath=str(path / f'{name}.blend'))
    bpy.ops.render.render(write_still=True)
    camera.data.ortho_scale = view_size * .86
    scene.render.resolution_x, scene.render.resolution_y = (560, 680)
    scene.render.filepath = str(path / f'{name}-mobile.webp')
    bpy.ops.render.render(write_still=True)


def main():
    args = sys.argv[sys.argv.index('--') + 1:]
    target = Path(args[0]).resolve()
    target.mkdir(parents=True, exist_ok=True)
    jobs = {
        'orbit-transport': (transport, (3.5, -4.0, 2.7), 3.25, (.019, .038, .056)),
        'orbit-station': (station, (3.8, -4.6, 2.7), 4.15, (.019, .038, .056)),
        'aeris-bottle': (bottle, (2.15, -5.55, 1.41), 3.77, (.235, .245, .175)),
        'stillform-chair': (chair, (3.6, -4.1, 2.45), 4.45, (.26, .21, .15)),
        'orbit-asteroids': (asteroids, (2.8, -6.8, 3.3), 4.45, (.019, .038, .056)),
        'northline-relief': (terrain, (3.0, -4.4, 5.6), 5.65, (.12, .22, .22)),
        'maison-vela-pendant': (pendant, (1.65, -5.6, 1.85), 3.03, (.19, .105, .076)),
        'quest-mart-mosswood': (mosswood, (2.9, -4.6, 2.5), 2.95, (.12, .085, .23)),
        'stillform-bench': (bench, (3.2, -4.3, 2.48), 3.52, (.26, .21, .15)),
    }
    for name, recipe in jobs.items():
        if len(args) == 1 or name in args[1:]:
            stage(name, target, *recipe)
    manifest = {
        'blender': bpy.app.version_string,
        'files': {file.name: {'bytes': file.stat().st_size, 'sha256': hashlib.sha256(file.read_bytes()).hexdigest()}
                  for file in sorted(target.iterdir()) if file.suffix in {'.glb', '.webp', '.blend'}},
    }
    (target / 'manifest.json').write_text(json.dumps(manifest, indent=2) + '\n')


if __name__ == '__main__':
    main()
