"""Prepare web textures on the render worker from the photographed portrait and Earth atlas."""

import argparse
import math
import subprocess
import tempfile
from pathlib import Path
from urllib.request import urlretrieve

import numpy as np
from PIL import Image, ImageEnhance, ImageFilter

from lib.atlas_sources import ATLAS_FILES, ATLAS_URL
BUNDLE_LIMIT_BYTES = 5_500_000
DEPTH_MODEL = "depth-anything/Depth-Anything-V2-Small-hf"
RESAMPLE = Image.Resampling.LANCZOS


def encode_texture(source, target, *, srgb=False, uastc=False, rdo=1.6):
    with Image.open(source) as image:
        # Keep the tail above Basis's tiny 1x1–4x4 levels, whose compressed
        # byte ordering can fail KTX 2.0 validation even on otherwise valid maps.
        levels = max(2, int(math.log2(min(image.size))) - 3)
    args = [
        "toktx", "--t2", "--mipmap", "--levels", str(levels), "--lower_left_maps_to_s0t0",
        "--assign_oetf", "srgb" if srgb else "linear",
    ]
    if uastc:
        args += ["--encode", "uastc", "--uastc_quality", "2", "--uastc_rdo_l", str(rdo), "--zcmp", "18"]
    else:
        args += ["--encode", "etc1s", "--clevel", "4", "--qlevel", "185"]
    with tempfile.TemporaryDirectory() as temporary:
        mipmaps = [str(source)]
        with Image.open(source) as image:
            for level in range(1, levels):
                path = Path(temporary) / f"mip-{level}.png"
                image.resize((image.width >> level, image.height >> level), RESAMPLE).save(path, compress_level=1)
                mipmaps.append(str(path))
        subprocess.run([*args, str(target), *mipmaps], check=True)


def atlas_inputs(folder):
    folder.mkdir(parents=True, exist_ok=True)
    for filename in ATLAS_FILES.values():
        path = folder / filename
        if path.is_file():
            with Image.open(path) as image:
                image.verify()
            continue

        part = path.with_suffix(path.suffix + ".part")
        urlretrieve(ATLAS_URL + filename, part)
        with Image.open(part) as image:
            image.verify()
        part.replace(path)


def prepare_earth(atlas, output, resume):
    atlas_inputs(atlas)
    destination = output / "earth"
    destination.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as temporary:
        scratch = Path(temporary)
        for tier, width in (("4k", 4096), ("2k", 2048)):
            tier_outputs = []
            for name, source in ATLAS_FILES.items():
                target = destination / f"earth-{name}-{tier}.ktx2"
                tier_outputs.append(target)
                if resume and target.is_file() and subprocess.run(
                    ["ktx", "validate", str(target)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                ).returncode == 0:
                    continue
                image = Image.open(atlas / source)
                image = image.convert("L" if name in {"clouds", "roughness"} else "RGB")
                image = image.resize((width, width // 2), RESAMPLE)
                if name == "day":
                    image = ImageEnhance.Color(image).enhance(0.90)
                elif name == "roughness":
                    # The source's bright ocean pixels become low-roughness water.
                    image = image.point(lambda value: round(209 - 168 * value / 255))
                intermediate = scratch / f"{name}.png"
                image.save(intermediate)
                encode_texture(
                    intermediate, target,
                    srgb=name in {"day", "night"},
                    uastc=name == "normal",
                )
            total = sum(path.stat().st_size for path in tier_outputs)
            if tier == "4k" and total > BUNDLE_LIMIT_BYTES:
                raise RuntimeError(f"4K Earth bundle exceeds 5.5 MB: {total} bytes")
            print(f"Earth {tier}: {total} bytes", flush=True)


def estimate_depth(rgb, model_source):
    import torch
    from transformers import AutoImageProcessor, AutoModelForDepthEstimation

    processor = AutoImageProcessor.from_pretrained(model_source)
    model = AutoModelForDepthEstimation.from_pretrained(model_source).eval()
    if not torch.cuda.is_available():
        raise RuntimeError("Portrait depth generation requires the Runpod CUDA device.")
    model = model.to("cuda")
    with torch.inference_mode():
        inputs = processor(images=rgb, return_tensors="pt").to("cuda")
        depth = model(**inputs).predicted_depth[0].cpu().numpy()
    print(f"Portrait depth inference: {torch.cuda.get_device_name()} ({DEPTH_MODEL})", flush=True)
    return Image.fromarray(depth.astype(np.float32)).resize(rgb.size, Image.Resampling.BICUBIC)


def prepare_portrait(source, output, model_source):
    destination = output / "portrait"
    destination.mkdir(parents=True, exist_ok=True)
    original = Image.open(source).convert("RGBA")
    if original.getchannel("A").getextrema()[0] > 0:
        raise ValueError("Use the existing alpha-matted portfolio portrait.")
    albedo = original.resize((1024, 1024), RESAMPLE)
    inference = Image.new("RGBA", albedo.size, (24, 26, 32, 255))
    inference.alpha_composite(albedo)
    depth_image = estimate_depth(inference.convert("RGB"), model_source).resize((512, 512), RESAMPLE)
    alpha = albedo.getchannel("A").resize((512, 512), RESAMPLE).filter(ImageFilter.GaussianBlur(3))
    matte = np.asarray(alpha, dtype=np.float32) / 255
    depth = np.asarray(depth_image, dtype=np.float32)
    valid = depth[matte > 0.8]
    low, high = np.percentile(valid, [2, 98])
    if high <= low:
        raise RuntimeError("Portrait depth estimator produced no usable range.")
    depth = np.clip((depth - low) / (high - low), 0, 1)
    depth = depth * matte + 0.5 * (1 - matte)
    depth16 = np.round(depth * 65535).astype("<u2")
    Image.fromarray(depth16).save(destination / "vince-portrait-depth16.png")
    depth16.tofile(destination / "vince-portrait-depth16.bin")

    gy, gx = np.gradient(depth)
    length = np.sqrt(1.0 + ((gx ** 2 + gy ** 2) * 36.0))
    normal = np.stack((-gx * 6 / length, gy * 6 / length, 1 / length), axis=-1)
    normal = np.round((normal * 0.5 + 0.5) * 255).astype(np.uint8)
    with tempfile.TemporaryDirectory() as temporary:
        scratch = Path(temporary)
        albedo.save(scratch / "albedo.png")
        Image.fromarray(normal).save(scratch / "normal.png")
        encode_texture(scratch / "albedo.png", destination / "vince-portrait-albedo.ktx2", srgb=True, uastc=True)
        encode_texture(scratch / "normal.png", destination / "vince-portrait-normal.ktx2", uastc=True)

    # Retain Vince's source photo for the fallback with a restrained cool grade.
    graded = ImageEnhance.Color(albedo.convert("RGB")).enhance(0.86)
    graded = graded.point([round(value * amount) for amount in (0.84, 0.91, 0.98) for value in range(256)])
    graded.putalpha(albedo.getchannel("A"))
    graded.resize((660, 660), RESAMPLE).save(destination / "vince-portrait-static.webp", quality=87)
    print(f"Portrait textures: {destination}", flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("stage", choices=("earth", "portrait"))
    parser.add_argument("--atlas", type=Path, default=Path("inputs/earth"))
    parser.add_argument("--portrait", type=Path, default=Path("inputs/vince-portrait.webp"))
    parser.add_argument("--depth-model", default=DEPTH_MODEL, help="Hugging Face model ID or local model snapshot.")
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--resume", action="store_true", help="Keep existing Earth maps that pass Khronos validation.")
    args = parser.parse_args()
    if args.stage == "earth":
        prepare_earth(args.atlas, args.out, args.resume)
    else:
        prepare_portrait(args.portrait, args.out, args.depth_model)


if __name__ == "__main__":
    main()
