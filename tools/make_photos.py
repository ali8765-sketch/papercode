"""Make synthetic 'phone photos' of PaperCode cards on a table, for automated testing.

Each scene renders printed cards (same marker bits as the app's print sheet), places them in rows
with small rotations, then applies a camera perspective, uneven light, blur, noise and JPEG
compression. Writes JPEGs plus manifest.json with the expected card sequence for each image.
These are simulated photos, not real camera captures.
"""
import json
import sys
from pathlib import Path

import cv2
import numpy as np

HERE = Path(__file__).resolve().parent
BITS = json.loads((HERE / "marker_bits.json").read_text())
NAMES = {1: "FORWARD", 2: "TURN LEFT", 3: "TURN RIGHT", 4: "REPEAT 2x", 5: "REPEAT 3x",
         6: "REPEAT 4x", 7: "END", 8: "PICK UP", 9: "IF WALL", 10: "UNTIL GOAL"}
K = {"FORWARD": 1, "LEFT": 2, "RIGHT": 3, "REPEAT2": 4, "REPEAT3": 5, "REPEAT4": 6,
     "END": 7, "PICK": 8, "IF_WALL": 9, "UNTIL_GOAL": 10}


def marker(id_, px):
    """White quiet zone 1 unit, black border 1 unit, 6x6 data bits ('1' = white)."""
    code = BITS["codes"][str(id_)]
    units = 10
    img = np.full((units, units), 255, np.uint8)
    img[1:9, 1:9] = 0
    for y in range(6):
        for x in range(6):
            if code[y * 6 + x] == "1":
                img[2 + y, 2 + x] = 255
    return cv2.resize(img, (px, px), interpolation=cv2.INTER_NEAREST)


def card(id_):
    w, h = 300, 330
    c = np.full((h, w, 3), 250, np.uint8)
    m = marker(id_, 210)
    c[18:228, 45:255] = cv2.cvtColor(m, cv2.COLOR_GRAY2BGR)
    text = NAMES[id_]
    scale = 0.9 if len(text) < 9 else 0.75
    (tw, th), _ = cv2.getTextSize(text, cv2.FONT_HERSHEY_DUPLEX, scale, 2)
    cv2.putText(c, text, ((w - tw) // 2, 280), cv2.FONT_HERSHEY_DUPLEX, scale, (30, 30, 30), 2, cv2.LINE_AA)
    cv2.rectangle(c, (0, 0), (w - 1, h - 1), (200, 200, 200), 1)
    return c


def desk(w, h, rng):
    base = np.zeros((h, w, 3), np.float32)
    base[:] = (70, 110, 150)  # BGR warm wood
    grain = rng.normal(0, 1, (h, w // 8 + 1)).astype(np.float32)
    grain = cv2.resize(cv2.GaussianBlur(grain, (0, 0), 3), (w, h))
    base += grain[..., None] * 12
    return base


def scene(rows, seed, size=(1600, 1200), tilt=0.12, light=0.35, blur=1.2, noise=6, card_w=170, rot=6):
    rng = np.random.default_rng(seed)
    W, H = size
    img = desk(W, H, rng)
    ch = int(card_w * 330 / 300)
    gap = int(card_w * 0.22)
    total_h = len(rows) * ch + (len(rows) - 1) * gap
    y0 = (H - total_h) // 2
    for r, row in enumerate(rows):
        total_w = len(row) * card_w + (len(row) - 1) * gap
        x0 = (W - total_w) // 2
        for i, id_ in enumerate(row):
            if id_ is None:  # an empty slot, e.g. a card lifted off the table
                continue
            cimg = cv2.resize(card(id_), (card_w, ch), interpolation=cv2.INTER_AREA).astype(np.float32)
            cx = x0 + i * (card_w + gap) + card_w / 2 + rng.uniform(-8, 8)
            cy = y0 + r * (ch + gap) + ch / 2 + rng.uniform(-8, 8)
            M = cv2.getRotationMatrix2D((card_w / 2, ch / 2), rng.uniform(-rot, rot), 1.0)
            M[0, 2] += cx - card_w / 2
            M[1, 2] += cy - ch / 2
            mask = cv2.warpAffine(np.ones((ch, card_w), np.float32), M, (W, H))
            warped = cv2.warpAffine(cimg, M, (W, H))
            img = img * (1 - mask[..., None]) + warped * mask[..., None]
    # camera perspective: top edge further away
    d = tilt * W
    src = np.float32([[0, 0], [W, 0], [W, H], [0, H]])
    dst = np.float32([[d, d * 0.4], [W - d * 0.8, 0], [W, H], [0, H - d * 0.2]])
    img = cv2.warpPerspective(img, cv2.getPerspectiveTransform(src, dst), (W, H), borderValue=(60, 95, 130))
    # uneven light
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    g = 1 - light * (0.6 * xx / W + 0.4 * (1 - yy / H))
    img = img * g[..., None]
    if blur > 0:
        img = cv2.GaussianBlur(img, (0, 0), blur)
    img += rng.normal(0, noise, img.shape).astype(np.float32)
    return np.clip(img, 0, 255).astype(np.uint8)


def ids(keys):
    return [K[k] for k in keys]


SCENES = {
    "L6_solution_2rows": dict(rows=[ids(["UNTIL_GOAL", "IF_WALL", "RIGHT"]), ids(["END", "FORWARD", "END"])], seed=1),
    "L4_buggy_2rows": dict(rows=[ids(["REPEAT3", "FORWARD", "END", "LEFT"]), ids(["REPEAT3", "FORWARD", "END"])], seed=2),
    "L4_fixed_2rows": dict(rows=[ids(["REPEAT3", "FORWARD", "END", "RIGHT"]), ids(["REPEAT3", "FORWARD", "END"])], seed=3),
    "L3_solution_dim_tilted": dict(rows=[ids(["REPEAT4", "FORWARD", "LEFT"]), ids(["FORWARD", "RIGHT", "END"])], seed=4,
                                   tilt=0.18, light=0.55, blur=1.6),
    "L5_column": dict(rows=[[i] for i in ids(["REPEAT4", "REPEAT3", "FORWARD", "END", "PICK", "RIGHT", "END"])], seed=5,
                      size=(1200, 1800), card_w=130),
    "L2_one_row_small": dict(rows=[ids(["FORWARD", "FORWARD", "FORWARD", "RIGHT", "FORWARD", "FORWARD", "FORWARD"])], seed=6,
                             card_w=150, blur=1.0),
    "L1_phone_res": dict(rows=[ids(["FORWARD", "FORWARD", "FORWARD"])], seed=7, size=(800, 600), card_w=120, blur=0.8),
}


def main(out_dir):
    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    manifest = {}
    for name, cfg in SCENES.items():
        img = scene(**cfg)
        path = out / f"{name}.jpg"
        cv2.imwrite(str(path), img, [cv2.IMWRITE_JPEG_QUALITY, 82])
        manifest[name] = [i for row in cfg["rows"] for i in row]
    (out / "manifest.json").write_text(json.dumps(manifest, indent=1))
    print("wrote", len(manifest), "scenes to", out)


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else str(HERE.parent / "test" / "photos"))
