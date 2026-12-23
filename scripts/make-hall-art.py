"""Builds the Final Hall art under public/art/ from art the game already has.

- hall.webp: the Bone Vault background in gold.
- characters-skin3.png: the Companion atlas in gold (the Golden Skin).
- characters-hall.png: a one-row atlas of seven square cells: the Vault enemies
  in gold (Bone sentry, Bone squire, Cave bat, Spore imp, Royal wisp), then
  Dr. Soggybottom and his Rubber duck cut from the owner's boss drawing.

Gold is a fixed colour ramp applied to the luminance of the original, so outlines
and shading survive. Run: python scripts/make-hall-art.py   (needs pillow, numpy)
"""

import importlib.util
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
ART = ROOT / "public" / "art"
SRC = ROOT / "assets" / "source"
CELL = 396
# Luminance 0..1 to colour, dark brown through gold to pale yellow.
RAMP = [
    (0.0, (34, 20, 6)),
    (0.35, (140, 92, 18)),
    (0.7, (232, 176, 48)),
    (1.0, (255, 238, 150)),
]


def load(name):
    spec = importlib.util.spec_from_file_location(
        name, ROOT / "scripts" / f"{name}.py"
    )
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def gold(image):
    """The image recoloured with the gold ramp; alpha is kept."""
    rgba = np.array(image.convert("RGBA")).astype(float)
    lum = (rgba[..., :3] @ [0.299, 0.587, 0.114]) / 255
    xs = [p for p, _ in RAMP]
    out = np.stack(
        [np.interp(lum, xs, [c[i] for _, c in RAMP]) for i in range(3)], axis=-1
    )
    return Image.fromarray(np.dstack([out, rgba[..., 3]]).astype(np.uint8), "RGBA")


def fit(part, scale):
    size = (round(part.width * scale), round(part.height * scale))
    return part.resize(size, Image.Resampling.NEAREST)


def boss_parts():
    """Dr. Soggybottom with his tub, and the duck on its rim, on transparent cells."""
    atlas = load("make-enemy-atlas")
    rgb = np.array(Image.open(SRC / "hall-boss-dr-soggybottom.png").convert("RGB")).astype(int)
    alpha = np.where(atlas.background(rgb), 0, 255)
    sheet = Image.fromarray(np.dstack([rgb, alpha]).astype(np.uint8), "RGBA")
    boss = sheet.crop(sheet.getbbox())
    # The duck: yellow and orange pixels in the lower left, plus their dark outline,
    # with the small gaps between them closed.
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    box = np.zeros(r.shape, bool)
    box[628:760, 320:445] = True
    yellow = (r > 140) & (g > 80) & (r - b > 55) & box

    def grow(mask, times):
        for _ in range(times):
            mask = mask | np.roll(mask, 1, 0) | np.roll(mask, -1, 0) | np.roll(mask, 1, 1) | np.roll(mask, -1, 1)
        return mask

    near = grow(yellow, 4)
    keep = (yellow | ((rgb.max(2) < 90) & near)) & box
    closed = ~grow(~grow(keep, 3), 3) | keep  # fills holes of up to 3 px
    duck_alpha = np.where(closed & box, 255, 0)
    duck = Image.fromarray(np.dstack([rgb, duck_alpha]).astype(np.uint8), "RGBA")
    return boss, duck.crop(duck.getbbox())


def main():
    vault = Image.open(ART / "vault.webp").convert("RGB")
    gold(vault).convert("RGB").save(ART / "hall.webp", quality=90)

    gold(Image.open(ART / "characters.png")).save(ART / "characters-skin3.png", optimize=True)

    enemies = Image.open(ART / "characters-vault.png")
    boss, duck = boss_parts()
    atlas = Image.new("RGBA", (CELL * 7, CELL))
    for i in range(5):
        cell = enemies.crop((i * CELL, 0, (i + 1) * CELL, CELL))
        atlas.paste(gold(cell), (i * CELL, 0))
    # Dr. Soggybottom fills a cell; the duck is drawn at a quarter of his height.
    scale = (CELL - 8) / max(boss.width, boss.height)
    for i, part, k in ((5, boss, scale), (6, duck, scale * 0.9)):
        part = fit(part, k if i == 5 else (CELL * 0.45) / max(part.width, part.height))
        atlas.paste(part, (i * CELL + (CELL - part.width) // 2, CELL - 4 - part.height), part)
    atlas.save(ART / "characters-hall.png", optimize=True)


if __name__ == "__main__":
    main()
