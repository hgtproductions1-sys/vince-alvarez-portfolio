"""Optical and machined finishes shared by the orbital studio scenes."""

import bpy


def pbr(name, color, roughness, metal=0, transmission=0, ior=1.5,
        emission=0, finish=0, anisotropy=0):
    surface = bpy.data.materials.new(name)
    surface.diffuse_color = (*color, 1)
    surface.use_nodes = True
    nodes = surface.node_tree.nodes
    links = surface.node_tree.links
    shader = nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = (*color, 1)
    shader.inputs['Roughness'].default_value = roughness
    shader.inputs['Metallic'].default_value = metal
    shader.inputs['Transmission Weight'].default_value = transmission
    shader.inputs['IOR'].default_value = ior
    shader.inputs['Emission Color'].default_value = (*color, 1)
    shader.inputs['Emission Strength'].default_value = emission
    shader.inputs['Anisotropic'].default_value = anisotropy

    if finish:
        coords = nodes.new('ShaderNodeTexCoord')
        mapping = nodes.new('ShaderNodeVectorMath')
        mapping.operation = 'MULTIPLY'
        mapping.inputs[1].default_value = (80, 7, 92) if anisotropy else (45, 51, 57)
        noise = nodes.new('ShaderNodeTexNoise')
        noise.inputs['Scale'].default_value = 12
        noise.inputs['Detail'].default_value = 2
        bump = nodes.new('ShaderNodeBump')
        bump.inputs['Strength'].default_value = finish
        bump.inputs['Distance'].default_value = .008
        links.new(coords.outputs['Generated'], mapping.inputs[0])
        links.new(mapping.outputs['Vector'], noise.inputs['Vector'])
        links.new(noise.outputs['Fac'], bump.inputs['Height'])
        links.new(bump.outputs['Normal'], shader.inputs['Normal'])
    return surface


def orbital_materials():
    return {
        'black': pbr('Hard anodized obsidian', (.022, .03, .04), .28, .83, finish=.14),
        'titanium': pbr('Brushed titanium', (.31, .36, .4), .25, .95, finish=.18, anisotropy=.48),
        'chrome': pbr('High polish chrome', (.62, .68, .72), .14, .97, finish=.06, anisotropy=.3),
        'ceramic': pbr('Matte aerospace ceramic', (.031, .04, .056), .37, finish=.1),
        'kapton': pbr('Crinkled amber Kapton foil', (.49, .235, .054), .28, .68, finish=.39),
        'glass': pbr('Optical borosilicate', (.62, .84, .95), .065, transmission=.94, ior=1.52),
        'sapphire': pbr('Smoked sapphire', (.073, .23, .36), .085, transmission=.78, ior=1.76),
        'solar': pbr('Anti-reflective photovoltaic cells', (.028, .085, .19), .24, .62),
        'cyan': pbr('Cyan emitter', (.016, .64, .9), .23, emission=2.4),
        'cyan_soft': pbr('Cyan glass etching', (.035, .45, .68), .3, emission=.78),
        'violet': pbr('Amethyst prompt core', (.39, .064, .72), .12, transmission=.32, emission=1.6),
        'warm': pbr('Warm white optical light', (.92, .64, .29), .26, emission=1.7),
    }
