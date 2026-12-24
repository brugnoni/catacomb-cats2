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
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
ART = ROOT / "public" / "art"
SRC = ROOT / "assets" / "source"
CELL = 396
FEET = 378  # the row under the feet of the Vault enemies, so all stand on one line
PEEL = 3  # pixels of pale fringe to peel
SPECK = 300  # smaller loose pieces are dropped
# Luminance 0..1 to colour: deep brown shadows, orange-gold mids, pale highlights.
RAMP = [
    (0.0, (22, 11, 2)),
    (0.3, (104, 60, 6)),
    (0.6, (212, 146, 22)),
    (0.85, (255, 206, 62)),
    (1.0, (255, 246, 190)),
]


def load(name):
    spec = importlib.util.spec_from_file_location(
        name, ROOT / "scripts" / f"{name}.py"
    )
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def gold(image, shine=0.0):
    """The image recoloured with the gold ramp; alpha is kept.

    The luminance of the visible pixels is stretched to the full ramp so shadows are
    deep and highlights shine. `shine` adds local contrast (for the background).
    """
    rgba = np.array(image.convert("RGBA")).astype(float)
    lum = (rgba[..., :3] @ [0.299, 0.587, 0.114]) / 255
    lo, hi = np.percentile(lum[rgba[..., 3] > 0], [1, 99.5])
    lum = np.clip((lum - lo) / (hi - lo), 0, 1)
    if shine:
        soft = np.array(
            Image.fromarray((lum * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(6))
        ) / 255
        lum = np.clip(lum + (lum - soft) * shine, 0, 1)
    xs = [p for p, _ in RAMP]
    out = np.stack(
        [np.interp(lum, xs, [c[i] for _, c in RAMP]) for i in range(3)], axis=-1
    )
    return Image.fromarray(np.dstack([out, rgba[..., 3]]).astype(np.uint8), "RGBA")


def fit(part, scale):
    size = (round(part.width * scale), round(part.height * scale))
    return part.resize(size, Image.Resampling.NEAREST)


def components(mask, diagonal=True):
    """Lists of (y, x) for each connected piece of True pixels in `mask`."""
    h, w = mask.shape
    seen = ~mask
    steps = [(dy, dx) for dy in (-1, 0, 1) for dx in (-1, 0, 1) if (dy or dx) and (diagonal or not (dy and dx))]
    for start in zip(*np.nonzero(mask)):
        if seen[start]:
            continue
        seen[start] = True
        region, stack = [], [start]
        while stack:
            y, x = stack.pop()
            region.append((y, x))
            for dy, dx in steps:
                q = (y + dy, x + dx)
                if 0 <= q[0] < h and 0 <= q[1] < w and not seen[q]:
                    seen[q] = True
                    stack.append(q)
        yield region


def fill_holes(mask):
    """`mask` with every empty area not connected to the border filled in."""
    out = mask.copy()
    for region in components(~mask, diagonal=False):
        ys, xs = zip(*region)
        h, w = mask.shape
        if min(ys) > 0 and max(ys) < h - 1 and min(xs) > 0 and max(xs) < w - 1:
            out[ys, xs] = True
    return out


def clean_edge(sheet):
    """Peels the pale fringe left outside the black outline, and drops loose specks.

    The drawing's background removal leaves a dotted off-white halo; the outline is
    dark, so peeling light pixels that touch transparency stops at the outline.
    """
    rgba = np.array(sheet)
    alpha = rgba[..., 3] > 0
    light = rgba[..., :3].astype(int) @ [0.299, 0.587, 0.114] > 95
    for _ in range(PEEL):
        empty = ~alpha
        touch = (
            np.roll(empty, 1, 0) | np.roll(empty, -1, 0) | np.roll(empty, 1, 1) | np.roll(empty, -1, 1)
        )
        alpha = alpha & ~(touch & light)
    for region in components(alpha):
        if len(region) < SPECK:
            alpha[tuple(zip(*region))] = False
    rgba[..., 3] = np.where(alpha, 255, 0)
    return Image.fromarray(rgba, "RGBA")


def boss_parts():
    """Dr. Soggybottom with his tub, and the duck on its rim, on transparent cells."""
    atlas = load("make-enemy-atlas")
    rgb = np.array(Image.open(SRC / "hall-boss-dr-soggybottom.png").convert("RGB")).astype(int)
    alpha = np.where(atlas.background(rgb), 0, 255)
    sheet = Image.fromarray(np.dstack([rgb, alpha]).astype(np.uint8), "RGBA")
    sheet = clean_edge(sheet)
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
    closed = fill_holes(closed & box)  # and any hole fully inside
    duck_alpha = np.where(closed & box, 255, 0)
    duck = Image.fromarray(np.dstack([rgb, duck_alpha]).astype(np.uint8), "RGBA")
    return boss, duck.crop(duck.getbbox())


def main():
    vault = Image.open(ART / "vault.webp").convert("RGB")
    gold(vault, shine=0.7).convert("RGB").save(ART / "hall.webp", quality=90)

    gold(Image.open(ART / "characters.png")).save(ART / "characters-skin3.png", optimize=True)

    enemies = Image.open(ART / "characters-vault.png")
    boss, duck = boss_parts()
    atlas = Image.new("RGBA", (CELL * 7, CELL))
    for i in range(5):
        cell = enemies.crop((i * CELL, 0, (i + 1) * CELL, CELL))
        atlas.paste(gold(clean_edge(cell)), (i * CELL, 0))
    # Dr. Soggybottom fills a cell; the duck is drawn at a quarter of his height.
    scale = (CELL - 24) / max(boss.width, boss.height)
    for i, part, k in ((5, boss, scale), (6, duck, scale * 0.9)):
        part = fit(part, k if i == 5 else (CELL * 0.45) / max(part.width, part.height))
        atlas.paste(part, (i * CELL + (CELL - part.width) // 2, FEET - part.height), part)
    atlas.save(ART / "characters-hall.png", optimize=True)


if __name__ == "__main__":
    main()
