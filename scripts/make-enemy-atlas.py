"""Builds an enemy atlas under public/art/ from an owner-generated enemy sheet.

The sheet has one row of enemies in a row on a flat light background. Only background
connected to the border, or enclosed areas of at least MIN_HOLE pixels (gaps
between limbs), become transparent, so small light details (mushroom spots,
skull highlights) stay opaque. Each enemy goes into its own square cell, all at
one scale and keeping the sheet's ground line.

Run: python scripts/make-enemy-atlas.py warrens|vault   (needs pillow and numpy)
"""

from pathlib import Path

import sys

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
# Expedition: (source sheet, atlas, number of enemies, forced cuts).
# A forced cut {i: x} splits enemy i from enemy i + 1 at column x, for two
# enemies whose pixels overlap in columns (the squire's sword tip and the bat's
# wing tip). Specks below SPECK pixels that the cut leaves on its edge are dropped.
ATLASES = {
    "warrens": ("moss-warrens-enemies.png", "characters-warrens.png", 5, {}),
    "vault": ("bone-vault-enemies.png", "characters-vault.png", 6, {1: 588}),
}
SPECK = 300
CELL = 396  # the cell size of characters.png
TOLERANCE = 18
MIN_HOLE = 200


def background(rgb):
    near = np.abs(rgb - np.median(rgb[:20].reshape(-1, 3), axis=0)).max(2) <= TOLERANCE
    out = np.zeros_like(near)
    seen = ~near
    h, w = near.shape
    for start in zip(*np.nonzero(near)):
        if seen[start]:
            continue
        seen[start] = True
        region, stack, border = [], [start], False
        while stack:
            y, x = stack.pop()
            region.append((y, x))
            border = border or y in (0, h - 1) or x in (0, w - 1)
            for p in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
                if 0 <= p[0] < h and 0 <= p[1] < w and not seen[p]:
                    seen[p] = True
                    stack.append(p)
        if border or len(region) >= MIN_HOLE:
            ys, xs = zip(*region)
            out[ys, xs] = True
    return out


def spans(used, count):
    """The `count` widest-gap-separated column ranges that hold pixels."""
    cols = np.nonzero(used)[0]
    gaps = np.diff(cols)
    cuts = np.sort(np.argsort(gaps)[-(count - 1) :])
    return zip(cols[np.r_[0, cuts + 1]], cols[np.r_[cuts, len(cols) - 1]] + 1)


def drop_specks(alpha, edge_x):
    """Clears small pieces of `alpha` (a cell) that touch column `edge_x`."""
    h, w = alpha.shape
    seen = np.zeros_like(alpha, dtype=bool)
    for start in zip(*np.nonzero((alpha > 0) & ~seen)):
        if seen[start] or alpha[start] == 0:
            continue
        seen[start] = True
        region, stack = [], [start]
        while stack:
            y, x = stack.pop()
            region.append((y, x))
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    q = (y + dy, x + dx)
                    if 0 <= q[0] < h and 0 <= q[1] < w and not seen[q] and alpha[q] > 0:
                        seen[q] = True
                        stack.append(q)
        if len(region) < SPECK and any(x == edge_x for _, x in region):
            for y, x in region:
                alpha[y, x] = 0


def main(name):
    source, atlas_name, count, cuts = ATLASES[name]
    SRC = ROOT / "assets" / "source" / source
    OUT = ROOT / "public" / "art" / atlas_name
    rgb = np.array(Image.open(SRC).convert("RGB")).astype(int)
    alpha = np.where(background(rgb), 0, 255)
    sheet = Image.fromarray(np.dstack([rgb, alpha]).astype(np.uint8), "RGBA")
    top, bottom = np.nonzero(alpha.any(1))[0][[0, -1]]
    boxes = list(spans(alpha.any(0), count))
    for i, x in cuts.items():
        boxes[i] = (boxes[i][0], x)
        boxes[i + 1] = (x, boxes[i + 1][1])
        drop_specks(alpha[:, boxes[i][0] : x], x - boxes[i][0] - 1)
        drop_specks(alpha[:, x : boxes[i + 1][1]], 0)
    sheet = Image.fromarray(np.dstack([rgb, alpha]).astype(np.uint8), "RGBA")
    scale = (CELL - 8) / max(max(r - l for l, r in boxes), bottom + 1 - top)
    atlas = Image.new("RGBA", (CELL * count, CELL))
    for i, (left, right) in enumerate(boxes):
        part = sheet.crop((left, top, right, bottom + 1))
        size = (round(part.width * scale), round(part.height * scale))
        part = part.resize(size, Image.Resampling.NEAREST)
        atlas.paste(part, (i * CELL + (CELL - size[0]) // 2, CELL - 4 - size[1]))
    assert all(atlas.crop((i * CELL, 0, (i + 1) * CELL, CELL)).getbbox() for i in range(count))
    atlas.save(OUT, optimize=True)


if __name__ == "__main__":
    main(sys.argv[1])
