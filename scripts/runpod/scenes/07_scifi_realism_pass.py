"""Render Cycles-baked sci-fi orbital telemetry drone (.gltf) and tileable aerospace hull detail maps (.json) on Runpod GPU."""

import argparse
import base64
import hashlib
import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

PALETTE = {
    "voidObsidian": "#04060B",
    "hullCharcoal": "#0B101A",
    "anodizedTitanium": "#151E2E",
    "machinedSteel": "#243247",
    "brushedAluminum": "#64748B",
    "orbitalCyan": "#38BDF8",
    "reactorCyanCore": "#7DD3FC",
    "earthAmberTerminator": "#F59E0B",
}


def srgb_to_linear(hex_color: str):
    raw = bytes.fromhex(hex_color.lstrip("#"))
    return tuple(v / 3294.6 if v < 11 else ((v / 255.0 + 0.055) / 1.055) ** 2.4 for v in raw)


def configure_cycles_gpu(scene, samples: int, res_x: int, res_y: int):
    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "CUDA"
    prefs.refresh_devices()
    gpu_names = []
    for dev in prefs.devices:
        dev.use = dev.type == "CUDA"
        if dev.use:
            gpu_names.append(dev.name)
    if not gpu_names:
        raise RuntimeError("No CUDA GPU devices detected for Cycles.")
    scene.cycles.device = "GPU"
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.018
    scene.cycles.use_denoising = True
    scene.cycles.denoiser = "OPENIMAGEDENOISE"
    scene.cycles.max_bounces = 8
    scene.cycles.diffuse_bounces = 3
    scene.cycles.glossy_bounces = 4
    scene.cycles.sample_clamp_direct = 10.0
    scene.cycles.sample_clamp_indirect = 4.0
    scene.render.resolution_x = res_x
    scene.render.resolution_y = res_y
    scene.render.resolution_percentage = 100
    scene.view_settings.view_transform = "AgX"
    try:
        scene.view_settings.look = "AgX - Punchy"
    except TypeError:
        scene.view_settings.look = "AgX - Medium High Contrast"
    scene.view_settings.exposure = 0.05
    return gpu_names


def make_pbr_mat(name: str, hex_color: str, metal: float = 0.86, rough: float = 0.30, emit: float = 0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    col = (*srgb_to_linear(hex_color), 1.0)
    bsdf.inputs["Base Color"].default_value = col
    bsdf.inputs["Metallic"].default_value = metal
    bsdf.inputs["Roughness"].default_value = rough
    if emit > 0.0:
        bsdf.inputs["Emission Color"].default_value = col
        bsdf.inputs["Emission Strength"].default_value = emit
    return mat


def add_bevel(obj, width: float = 0.015):
    mod = obj.modifiers.new("Bevel", "BEVEL")
    mod.width = width
    mod.segments = 1
    mod.limit_method = "ANGLE"
    return obj


def build_orbital_relay_drone(out_dir: Path, tokens: dict):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    gpu_names = configure_cycles_gpu(scene, samples=64, res_x=256, res_y=256)

    pal = tokens.get("palette", PALETTE)
    mat_hull = make_pbr_mat("HullTitanium", pal["anodizedTitanium"], metal=0.90, rough=0.30)
    mat_frame = make_pbr_mat("FrameSteel", pal["machinedSteel"], metal=0.92, rough=0.26)
    mat_dark = make_pbr_mat("CoreVoid", pal["hullCharcoal"], metal=0.45, rough=0.48)
    mat_cyan = make_pbr_mat("IonWaveguide", pal["orbitalCyan"], metal=0.15, rough=0.22, emit=4.2)
    mat_amber = make_pbr_mat("TelemetryBeacon", pal["earthAmberTerminator"], metal=0.15, rough=0.25, emit=3.2)

    # Central octagonal telemetry chassis
    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.44, depth=0.38, location=(0, 0, 0))
    core = bpy.context.object
    core.name = "TelemetryCore"
    core.data.materials.append(mat_hull)
    add_bevel(core, 0.025)

    # Dorsal & ventral machined caps
    for z_sign in (-1, 1):
        bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.32, depth=0.12, location=(0, 0, z_sign * 0.22))
        cap = bpy.context.object
        cap.data.materials.append(mat_frame)
        add_bevel(cap, 0.016)

        bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.13, depth=0.05, location=(0, 0, z_sign * 0.29))
        lens = bpy.context.object
        lens.data.materials.append(mat_cyan)

    # Dual canted gyroscopic gimbal rings
    for idx, rot in enumerate(((0.42, 0.18, 0.0), (-0.42, 0.18, 1.57))):
        bpy.ops.mesh.primitive_torus_add(
            major_segments=20, minor_segments=6,
            major_radius=0.72 + idx * 0.13, minor_radius=0.032,
            location=(0, 0, 0), rotation=rot,
        )
        ring = bpy.context.object
        ring.data.materials.append(mat_frame if idx == 0 else mat_hull)

        # Recessed optical waveguide strips along each gimbal ring
        bpy.context.view_layer.update()
        ring_mtx = ring.matrix_world.copy()
        for node_i in range(4):
            a = node_i * (math.pi / 2) + 0.35
            r = 0.72 + idx * 0.13
            local_v = Vector((r * math.cos(a), r * math.sin(a), 0.0))
            bpy.ops.mesh.primitive_cube_add(size=1.0, location=ring_mtx @ local_v, rotation=rot)
            marker = bpy.context.object
            marker.dimensions = (0.06, 0.06, 0.06)
            bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
            marker.data.materials.append(mat_cyan if node_i % 2 == 0 else mat_amber)

    # Micro-louvered radiator fins on four flanks
    for side_i in range(4):
        ang = side_i * (math.pi / 2) + math.pi / 4
        for fin in range(3):
            z = (fin - 1) * 0.10
            bpy.ops.mesh.primitive_cube_add(
                size=1.0,
                location=(0.50 * math.cos(ang), 0.50 * math.sin(ang), z),
                rotation=(0, 0, ang),
            )
            blade = bpy.context.object
            blade.dimensions = (0.28, 0.22, 0.025)
            bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
            blade.data.materials.append(mat_dark if fin == 1 else mat_frame)
            add_bevel(blade, 0.005)

        # End optical thruster tip
        bpy.ops.mesh.primitive_cube_add(
            size=1.0,
            location=(0.64 * math.cos(ang), 0.64 * math.sin(ang), 0),
            rotation=(0, 0, ang),
        )
        tip = bpy.context.object
        tip.dimensions = (0.04, 0.12, 0.05)
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        tip.data.materials.append(mat_cyan if side_i % 2 == 0 else mat_amber)

    # Orbital studio lighting
    world = bpy.data.worlds.new("OrbitalSpace")
    world.use_nodes = True
    scene.world = world
    bg = world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (*srgb_to_linear("#162840"), 1.0)
    bg.inputs["Strength"].default_value = 0.55

    for lname, loc, target, hex_c, watts, size in (
        ("LunarKey", (-3.2, -2.8, 3.0), (0, 0, 0), "#E0F4FF", 260, 3.0),
        ("EarthBounce", (2.6, -2.0, -2.5), (0, 0, 0), "#38BDF8", 190, 3.5),
        ("TerminatorRim", (2.8, 3.2, 1.4), (0, 0, 0), "#F59E0B", 145, 2.5),
    ):
        ldata = bpy.data.lights.new(lname, "AREA")
        ldata.color = srgb_to_linear(hex_c)
        ldata.energy = watts
        ldata.size = size
        lobj = bpy.data.objects.new(lname, ldata)
        scene.collection.objects.link(lobj)
        lobj.location = loc
        lobj.rotation_euler = (Vector(target) - lobj.location).to_track_quat("-Z", "Y").to_euler()

    # Apply transforms and join all mesh parts cleanly
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    bpy.ops.object.select_all(action="DESELECT")
    for obj in meshes:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = core
    bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
    bpy.ops.object.convert(target="MESH")
    bpy.ops.object.join()
    drone = bpy.context.object
    drone.name = "OrbitalRelayDrone"
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    # Smart UV unwrap
    if drone.data.uv_layers:
        for uv in tuple(drone.data.uv_layers):
            drone.data.uv_layers.remove(uv)
    drone.data.uv_layers.new(name="DroneAtlas")
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.015)
    bpy.ops.object.mode_set(mode="OBJECT")

    # Bake 256x256 Cycles lighting + emission atlas
    bake_img = bpy.data.images.new("DroneBake", width=256, height=256, alpha=False)
    for mat in drone.data.materials:
        nodes = mat.node_tree.nodes
        tex = nodes.new("ShaderNodeTexImage")
        tex.image = bake_img
        nodes.active = tex
    scene.render.bake.margin = 3
    scene.render.bake.use_clear = True
    bpy.ops.object.bake(type="COMBINED", pass_filter={"DIRECT", "INDIRECT", "DIFFUSE", "GLOSSY", "EMIT"})
    bake_png = out_dir / "drone_bake.png"
    bake_img.filepath_raw = str(bake_png)
    bake_img.file_format = "PNG"
    bake_img.save()

    # Re-assign single glTF-friendly PBR material using the Cycles-baked map as both BaseColor + subtle Emission
    drone.data.materials.clear()
    export_mat = bpy.data.materials.new("DroneBakedPBR")
    export_mat.use_nodes = True
    nt = export_mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    tex_node = nt.nodes.new("ShaderNodeTexImage")
    loaded_img = bpy.data.images.load(str(bake_png))
    tex_node.image = loaded_img
    nt.links.new(tex_node.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(tex_node.outputs["Color"], bsdf.inputs["Emission Color"])
    bsdf.inputs["Emission Strength"].default_value = 0.85
    bsdf.inputs["Metallic"].default_value = 0.78
    bsdf.inputs["Roughness"].default_value = 0.30
    drone.data.materials.append(export_mat)

    bpy.ops.object.select_all(action="DESELECT")
    drone.select_set(True)
    sep_dir = out_dir / "_drone_sep"
    sep_dir.mkdir(parents=True, exist_ok=True)
    sep_gltf = sep_dir / "orbital-relay-drone.gltf"
    bpy.ops.export_scene.gltf(
        filepath=str(sep_gltf),
        export_format="GLTF_SEPARATE",
        use_selection=True,
        export_image_format="JPEG",
        export_jpeg_quality=82,
        export_yup=True,
    )
    gltf_doc = json.loads(sep_gltf.read_text(encoding="utf-8"))
    for buf in gltf_doc.get("buffers", []):
        uri = buf.get("uri", "")
        if uri and not uri.startswith("data:"):
            raw = (sep_dir / uri).read_bytes()
            buf["uri"] = "data:application/octet-stream;base64," + base64.b64encode(raw).decode("ascii")
    for img in gltf_doc.get("images", []):
        uri = img.get("uri", "")
        if uri and not uri.startswith("data:"):
            raw = (sep_dir / uri).read_bytes()
            mime = "image/png" if uri.lower().endswith(".png") else "image/jpeg"
            img["uri"] = f"data:{mime};base64," + base64.b64encode(raw).decode("ascii")
    gltf_path = out_dir / "orbital-relay-drone.gltf"
    gltf_path.write_text(json.dumps(gltf_doc, separators=(",", ":")), encoding="utf-8")
    print(f"DRONE_READY polygons={len(drone.data.polygons)} bytes={gltf_path.stat().st_size} gpus={gpu_names}", flush=True)
    return gpu_names, len(drone.data.polygons)


def render_hull_detail_pack(out_dir: Path, gpu_names):
    """Render tileable machined titanium hull normal + roughness maps in Cycles."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    configure_cycles_gpu(scene, samples=24, res_x=128, res_y=128)

    # Build a 2x2m tiled aerospace hull relief panel with 4 symmetric quadrants & fasteners
    panel_mat = make_pbr_mat("HullPanel", "#90A0B5", metal=0.0, rough=0.30)
    grooves_mat = make_pbr_mat("HullGroove", "#404855", metal=0.0, rough=0.52)

    bpy.ops.mesh.primitive_plane_add(size=2.0, location=(0, 0, 0))
    base_plane = bpy.context.object
    base_plane.data.materials.append(panel_mat)

    # Raised beveled sub-plates so tangent normal pass captures crisp machined bevels
    for sx in (-0.5, 0.5):
        for sy in (-0.5, 0.5):
            bpy.ops.mesh.primitive_cube_add(size=1.0, location=(sx, sy, 0.012))
            tile = bpy.context.object
            tile.dimensions = (0.94, 0.94, 0.024)
            bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
            tile.data.materials.append(panel_mat)
            add_bevel(tile, 0.012)
            # Corner recessed fasteners
            for fx in (-0.39, 0.39):
                for fy in (-0.39, 0.39):
                    bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.022, depth=0.01, location=(sx + fx, sy + fy, 0.025))
                    pin = bpy.context.object
                    pin.data.materials.append(grooves_mat)
                    add_bevel(pin, 0.004)

    # Micro brushed aluminum strips along X
    for row in range(16):
        y = -0.9375 + row * 0.125
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, y, 0.0242))
        strip = bpy.context.object
        strip.dimensions = (1.96, 0.008, 0.004)
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        strip.data.materials.append(grooves_mat if row % 4 == 0 else panel_mat)

    # Orthographic top-down camera covering exact [-1, 1] tile bounds
    cam_data = bpy.data.cameras.new("TileCam")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = 2.0
    cam_obj = bpy.data.objects.new("TileCam", cam_data)
    scene.collection.objects.link(cam_obj)
    cam_obj.location = (0, 0, 2.0)
    cam_obj.rotation_euler = (0, 0, 0)
    scene.camera = cam_obj

    layer = scene.view_layers[0]
    layer.use_pass_normal = True
    layer.use_pass_diffuse_color = True
    scene.use_nodes = True
    tree = scene.node_tree
    tree.nodes.clear()
    rl = tree.nodes.new("CompositorNodeRLayers")
    comp = tree.nodes.new("CompositorNodeComposite")

    # Convert world-space normal [-1,1] (pointing +Z) to tangent-space RGB [0,1]: N * 0.5 + 0.5
    sep = tree.nodes.new("CompositorNodeSeparateXYZ")
    tree.links.new(rl.outputs["Normal"], sep.inputs["Vector"])
    comb = tree.nodes.new("CompositorNodeCombineColor")
    for ch_in, ch_out in (("X", "Red"), ("Y", "Green"), ("Z", "Blue")):
        mul = tree.nodes.new("CompositorNodeMath")
        mul.operation = "MULTIPLY_ADD"
        mul.inputs[1].default_value = 0.5
        mul.inputs[2].default_value = 0.5
        tree.links.new(sep.outputs[ch_in], mul.inputs[0])
        tree.links.new(mul.outputs[0], comb.inputs[ch_out])
    tree.links.new(comb.outputs["Image"], comp.inputs["Image"])

    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    scene.view_settings.view_transform = "Raw"
    normal_path = out_dir / "hull_normal.png"
    scene.render.filepath = str(normal_path)
    bpy.ops.render.render(write_still=True)

    # Roughness/mask pass via diffuse albedo channel
    tree.links.new(rl.outputs["DiffCol"], comp.inputs["Image"])
    rough_path = out_dir / "hull_rough.png"
    scene.render.filepath = str(rough_path)
    bpy.ops.render.render(write_still=True)

    norm_b64 = base64.b64encode(normal_path.read_bytes()).decode("ascii")
    rough_b64 = base64.b64encode(rough_path.read_bytes()).decode("ascii")
    pack = {
        "meta": {
            "blenderVersion": bpy.app.version_string,
            "gpuDevices": gpu_names,
            "cyclesSamples": 24,
            "resolution": 128,
            "normalSha256": hashlib.sha256(normal_path.read_bytes()).hexdigest(),
            "roughSha256": hashlib.sha256(rough_path.read_bytes()).hexdigest(),
        },
        "normalDataUri": f"data:image/png;base64,{norm_b64}",
        "roughnessDataUri": f"data:image/png;base64,{rough_b64}",
    }
    pack_path = out_dir / "machined-hull-detail.json"
    pack_path.write_text(json.dumps(pack, separators=(",", ":")), encoding="utf-8")
    print(f"HULL_PACK_READY bytes={pack_path.stat().st_size}", flush=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--tokens", type=Path, required=False)
    opts = parser.parse_args(sys.argv[sys.argv.index("--") + 1 :])
    opts.out = opts.out.resolve()
    opts.out.mkdir(parents=True, exist_ok=True)
    tokens = json.loads(opts.tokens.read_text(encoding="utf-8")) if opts.tokens and opts.tokens.exists() else {"palette": PALETTE}
    gpu_names, _ = build_orbital_relay_drone(opts.out, tokens)
    render_hull_detail_pack(opts.out, gpu_names)


if __name__ == "__main__":
    main()
