#!/usr/bin/env python3
"""Generate email-optimized showreel animated GIF preview and HD poster JPEG in public/email/."""

from __future__ import annotations

import os
import subprocess
import tempfile
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
VIDEO_PATH = ROOT / "public" / "video" / "vince-showreel.mp4"
POSTER_WEBP = ROOT / "public" / "video" / "vince-showreel-poster.webp"
OUT_DIR = ROOT / "public" / "email"
GIF_PATH = OUT_DIR / "vince-showreel-preview.gif"
POSTER_JPG_PATH = OUT_DIR / "vince-showreel-poster.jpg"

FONT_CANDIDATES = [
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
    "/usr/share/fonts/truetype/freefont/FreeSansBold.ttf",
]


def load_font(size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    for candidate in FONT_CANDIDATES:
        if os.path.exists(candidate):
            return ImageFont.truetype(candidate, size)
    return ImageFont.load_default()


def draw_scifi_hud(img: Image.Image, label: str = "WATCH SHOWREEL  \u00b7  VINCEALVAREZ.SITE") -> Image.Image:
    base = img.convert("RGBA")
    w, h = base.size
    overlay = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)

    scale = w / 560.0
    font = load_font(max(11, int(round(11.5 * scale))))
    tag_font = load_font(max(9, int(round(9.5 * scale))))

    pill_h = int(round(34 * scale))
    circle_r = int(round(10 * scale))
    pad_left = int(round(8 * scale))
    gap = int(round(8 * scale))
    pad_right = int(round(15 * scale))
    text_w = draw.textlength(label, font=font)
    pill_w = int(round(pad_left + circle_r * 2 + gap + text_w + pad_right))

    pad_x = int(round(14 * scale))
    pad_y = int(round(14 * scale))
    x0 = pad_x
    y0 = h - pad_y - pill_h
    x1 = x0 + pill_w
    y1 = y0 + pill_h
    radius = pill_h // 2

    # Dark orbital glass pill + cyan rim
    draw.rounded_rectangle(
        [x0, y0, x1, y1],
        radius=radius,
        fill=(4, 6, 11, 228),
        outline=(56, 189, 248, 225),
        width=max(1, int(round(1.4 * scale))),
    )

    cx = x0 + pad_left + circle_r
    cy = (y0 + y1) // 2
    draw.ellipse([cx - circle_r, cy - circle_r, cx + circle_r, cy + circle_r], fill=(56, 189, 248, 255))

    tri_r = max(4, int(round(5 * scale)))
    draw.polygon(
        [
            (cx - int(tri_r * 0.4), cy - tri_r),
            (cx - int(tri_r * 0.4), cy + tri_r),
            (cx + tri_r, cy),
        ],
        fill=(4, 6, 11, 255),
    )

    tx = cx + circle_r + gap
    ty = cy - int(round(6.8 * scale))
    draw.text((tx, ty), label, font=font, fill=(244, 247, 251, 255))

    # Top-right subtle HUD corner tag
    tag_text = "00:42 REEL"
    tag_tw = draw.textlength(tag_text, font=tag_font)
    tag_w = int(round(tag_tw + 18 * scale))
    tag_h = int(round(22 * scale))
    tx0 = w - pad_x - tag_w
    ty0 = pad_y
    draw.rounded_rectangle(
        [tx0, ty0, tx0 + tag_w, ty0 + tag_h],
        radius=int(round(6 * scale)),
        fill=(4, 6, 11, 210),
        outline=(36, 50, 71, 230),
        width=max(1, int(round(1 * scale))),
    )
    draw.text((tx0 + int(round(9 * scale)), ty0 + int(round(5 * scale))), tag_text, font=tag_font, fill=(125, 211, 252, 255))

    # 1px perimeter border
    draw.rectangle([0, 0, w - 1, h - 1], outline=(36, 50, 71, 255), width=max(1, int(round(1 * scale))))

    combined = Image.alpha_composite(base, overlay)
    return combined.convert("RGB")


def build_poster() -> None:
    src = Image.open(POSTER_WEBP).convert("RGB")
    resized = src.resize((1120, 630), Image.Resampling.LANCZOS)
    hud = draw_scifi_hud(resized)
    hud.save(POSTER_JPG_PATH, format="JPEG", quality=86, optimize=True, progressive=True)


def build_gif() -> None:
    with tempfile.TemporaryDirectory() as tmp:
        tmp_dir = Path(tmp)
        hud_png = tmp_dir / "hud_overlay.png"

        # Transparent 560x316 HUD overlay using exact text metrics
        base_transparent = Image.new("RGBA", (560, 316), (0, 0, 0, 0))
        hud_rgb = draw_scifi_hud(Image.new("RGBA", (560, 316), (0, 0, 0, 0)))
        # Draw directly with transparency on empty RGBA canvas
        overlay = Image.new("RGBA", (560, 316), (0, 0, 0, 0))
        draw = ImageDraw.Draw(overlay)
        font = load_font(12)
        tag_font = load_font(10)
        label = "WATCH SHOWREEL  \u00b7  VINCEALVAREZ.SITE"
        text_w = draw.textlength(label, font=font)
        pill_w = int(round(8 + 20 + 8 + text_w + 15))
        draw.rounded_rectangle([14, 268, 14 + pill_w, 302], radius=17, fill=(4, 6, 11, 228), outline=(56, 189, 248, 225), width=1)
        draw.ellipse([22, 275, 42, 295], fill=(56, 189, 248, 255))
        draw.polygon([(29, 280), (29, 290), (38, 285)], fill=(4, 6, 11, 255))
        draw.text((50, 278), label, font=font, fill=(244, 247, 251, 255))

        tag_text = "00:42 REEL"
        tag_w = int(round(draw.textlength(tag_text, font=tag_font) + 18))
        draw.rounded_rectangle([546 - tag_w, 14, 546, 36], radius=6, fill=(4, 6, 11, 210), outline=(36, 50, 71, 230), width=1)
        draw.text((546 - tag_w + 9, 19), tag_text, font=tag_font, fill=(125, 211, 252, 255))

        draw.rectangle([0, 0, 559, 315], outline=(36, 50, 71, 255), width=1)
        Image.alpha_composite(base_transparent, overlay).save(hud_png)

        concat_mp4 = tmp_dir / "highlights.mp4"
        palette_png = tmp_dir / "palette.png"

        # Extract 3 distinct high-visual segments (~5.4s total) and composite the sci-fi HUD
        subprocess.run(
            [
                "ffmpeg",
                "-y",
                "-ss", "2.5", "-t", "1.8", "-i", str(VIDEO_PATH),
                "-ss", "15.0", "-t", "1.8", "-i", str(VIDEO_PATH),
                "-ss", "29.0", "-t", "1.8", "-i", str(VIDEO_PATH),
                "-i", str(hud_png),
                "-filter_complex",
                "[0:v]fps=10,scale=560:316:flags=lanczos,setsar=1[v0];"
                "[1:v]fps=10,scale=560:316:flags=lanczos,setsar=1[v1];"
                "[2:v]fps=10,scale=560:316:flags=lanczos,setsar=1[v2];"
                "[v0][v1][v2]concat=n=3:v=1:a=0[cat];"
                "[cat][3:v]overlay=0:0[out]",
                "-map", "[out]",
                "-c:v", "libx264",
                "-pix_fmt", "yuv420p",
                "-crf", "12",
                str(concat_mp4),
            ],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.PIPE,
        )

        # Generate optimal 128-color global palette first to keep GIF <= 1.2 MB
        subprocess.run(
            [
                "ffmpeg",
                "-y",
                "-i", str(concat_mp4),
                "-vf", "palettegen=max_colors=112:stats_mode=diff",
                str(palette_png),
            ],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )

        subprocess.run(
            [
                "ffmpeg",
                "-y",
                "-i", str(concat_mp4),
                "-i", str(palette_png),
                "-lavfi", "paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle",
                "-loop", "0",
                str(GIF_PATH),
            ],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )

        # If GIF exceeds 1.35 MB, re-encode at 8 fps / 480x270 / 88 colors
        if GIF_PATH.stat().st_size > 1_350_000:
            small_mp4 = tmp_dir / "highlights_small.mp4"
            subprocess.run(
                [
                    "ffmpeg", "-y", "-i", str(concat_mp4),
                    "-vf", "fps=8,scale=480:270:flags=lanczos",
                    "-c:v", "libx264", "-pix_fmt", "yuv420p", str(small_mp4),
                ],
                check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
            )
            subprocess.run(
                [
                    "ffmpeg", "-y", "-i", str(small_mp4),
                    "-vf", "palettegen=max_colors=88:stats_mode=diff",
                    str(palette_png),
                ],
                check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
            )
            subprocess.run(
                [
                    "ffmpeg", "-y", "-i", str(small_mp4), "-i", str(palette_png),
                    "-lavfi", "paletteuse=dither=bayer:bayer_scale=3:diff_mode=rectangle",
                    "-loop", "0", str(GIF_PATH),
                ],
                check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
            )


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    build_poster()
    build_gif()
    print(f"Created {POSTER_JPG_PATH} ({POSTER_JPG_PATH.stat().st_size / 1024:.1f} KB)")
    print(f"Created {GIF_PATH} ({GIF_PATH.stat().st_size / 1024:.1f} KB)")


if __name__ == "__main__":
    main()
