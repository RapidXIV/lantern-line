"""Shared helpers for Lantern Line Phase 1 art (Option B / palette_b, art_v5 rules)."""
import os
from PIL import Image
from palette_b import PALETTE_B, rgb
from palette_b_enemy_v2 import PALETTE_CHECK, bug_keys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
DIRS = ["s", "se", "e", "ne", "n"]
# Facing switch (pending Ryan: mirroring vs 8 facings). "5mirror" (D33 default): 5 drawn rows + mirror_map.
# "8": every directional sheet gets 8 rows (s, se, e, ne, n, nw, w, sw); splat-rendered units re-render the west
# rows with correct lighting, hand-pixel units bake the mirrored rows. Set env LL_FACINGS=8 and re-run build_phase2.py.
FACING_MODE = os.environ.get("LL_FACINGS", "5mirror")
DIRS8 = ["s", "se", "e", "ne", "n", "nw", "w", "sw"]          # rows; renderer mirrors se/e/ne -> sw/w/nw

# Charter keys (palette_b)
CH = {'K':"#141A2E",'k':"#26345A",'S':"#3E5C8A",'M':"#6688B8",'L':"#9CC0E0",'R':"#C4D8EC",
      'f':"#2E4A30",'F':"#5E8A3C",'O':"#A8743A",'B':"#D8A238",'b':"#F0C870",'C':"#D06A30",
      '1':"#08506A",'2':"#10A0B0",'3':"#40F0E0",'4':"#D0FFF8",'W':"#FFFFF4",'G':"#FFF08C",
      'X':"#FFA850",'Y':"#FF5A1E",
      # Sinter (slag) keys usable on Charter sprites for carried chunks
      'g':"#7A3A1A",'h':"#A8743A",'c':"#D06A30",'r':"#C88050"}
# Burr (wine/rose anchor, D76 unchanged). Fray/Scute/Quill use BUG_FRAY / flesh_ramps() in their builders.
BUG = bug_keys("bug_burr")
BUG_FRAY = bug_keys("bug_fray")
BUG_SCUTE = bug_keys("bug_scute")
BUG_QUILL = bug_keys("bug_quill")

def blank(w, h): return Image.new("RGBA", (w, h), (0,0,0,0))

def place(img, rows, keys, ox, oy):
    px = img.load()
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            if ch in '. ': continue
            X, Y = ox+x, oy+y
            if 0 <= X < img.width and 0 <= Y < img.height:
                px[X, Y] = rgb(keys[ch]) + (255,)
    return img

def sheet(frames_by_dir, cell):
    """frames_by_dir: list (rows) of lists (cols) of RGBA images of size cell"""
    rows = len(frames_by_dir); cols = max(len(r) for r in frames_by_dir)
    out = blank(cell[0]*cols, cell[1]*rows)
    for r, fr in enumerate(frames_by_dir):
        for c, im in enumerate(fr):
            assert im.size == tuple(cell), (im.size, cell)
            out.alpha_composite(im, (c*cell[0], r*cell[1]))
    return out

def mirror(im): return im.transpose(Image.FLIP_LEFT_RIGHT)

def save(im, rel):
    p = os.path.join(ROOT, rel); os.makedirs(os.path.dirname(p), exist_ok=True); im.save(p); return rel

def check_palette(im):
    bad = set()
    for c in im.get_flattened_data():
        if c[3] == 0: continue
        assert c[3] == 255, "semi-transparent pixel"
        h = "#%02X%02X%02X" % c[:3]
        if h not in PALETTE_CHECK: bad.add(h)
    assert not bad, f"off-palette: {bad}"
