"""palette_b_enemy_v2 (D76): per-type enemy hue families on top of palette_b (48).

Recolour is by palette-index remap of the 6 body/plate roles (w x y z d r).
Shared across every type (never remapped): outline #2A0C1A, wound accent
#7A3A1A / #C88050 (keratin: head, claws, blades, the Fray bead), bone #E6DCC4,
ground ichor #6A1838 (fx_stain_*). Shear's proposal colours are NOT in the
palette until it has art (Phase 4).
"""
from palette_b import PALETTE_B

# role -> palette_b (Burr / shared) hex
ROLES = {"w": "#6A1838", "x": "#B03A5C", "y": "#E0607A", "z": "#FFA0B0", "d": "#4A2A10", "r": "#8A5418"}
SHARED = {
    "outline": "#2A0C1A",
    "wound_dark": "#7A3A1A", "wound": "#C88050",
    "bone": "#E6DCC4",
    "ichor": "#6A1838",
}
FAMILY = {
    "bug_burr":  dict(name="Burr - wine / rose (anchor, unchanged)", hue="rose-wine ~345",
                      ramp=dict(w="#6A1838", x="#B03A5C", y="#E0607A", z="#FFA0B0", d="#4A2A10", r="#8A5418")),
    "bug_fray":  dict(name="Fray - raw coral / flayed fibrin (pale tips)", hue="coral ~15",
                      ramp=dict(w="#7C1E22", x="#E05030", y="#FF8A5A", z="#FFD6B8", d="#4A2A10", r="#8A5418")),
    "bug_scute": dict(name="Scute - jade-moss green chitin (cooler than Sedge)", hue="jade-moss ~140",
                      ramp=dict(w="#123424", x="#2C6644", y="#4A9460", z="#9CD0A8", d="#0E2418", r="#1E4A34")),
    "bug_quill": dict(name="Quill - violet-magenta", hue="violet-magenta ~295",
                      ramp=dict(w="#4A1A62", x="#94309C", y="#CC5CC8", z="#F0A8EC", d="#2E1040", r="#6A2A80")),
}
SHEAR = dict(name="Shear (elite, no art: swatch only) - deep crimson-black with bone",
             ramp=dict(w="#200810", x="#4A0C1C", y="#961E2E", z="#E6DCC4", d="#140408", r="#340A14"))

# The 16 new colours (Burr's hexes are already in palette_b; Shear is proposal-only)
PALETTE_B_ENEMY_V2 = {
    "#7C1E22": "fray shadow (coral)",
    "#E05030": "fray mid (coral)",
    "#FF8A5A": "fray light (coral)",
    "#FFD6B8": "fray hi / fibrin tip",
    "#123424": "scute shadow (jade-moss)",
    "#2C6644": "scute mid (jade-moss)",
    "#4A9460": "scute light (jade-moss)",
    "#9CD0A8": "scute hi (jade-moss)",
    "#0E2418": "scute plate dark",
    "#1E4A34": "scute plate mid",
    "#4A1A62": "quill shadow (violet-magenta)",
    "#94309C": "quill mid (violet-magenta)",
    "#CC5CC8": "quill light (violet-magenta)",
    "#F0A8EC": "quill hi (violet-magenta)",
    "#2E1040": "quill plate dark",
    "#6A2A80": "quill plate mid",
}
assert len(PALETTE_B) == 48, len(PALETTE_B)
assert len(PALETTE_B_ENEMY_V2) == 16, len(PALETTE_B_ENEMY_V2)
assert set(PALETTE_B_ENEMY_V2).isdisjoint(PALETTE_B)
PALETTE_CHECK = {**PALETTE_B, **PALETTE_B_ENEMY_V2}
assert len(PALETTE_CHECK) == 64

def remap(family):
    """old hex -> new hex for roles that actually change on this family (empty for the Burr)."""
    m = {}
    for k, old in ROLES.items():
        new = FAMILY[family]["ramp"][k]
        if new.upper() != old.upper():
            m[old] = new
    return m

def bug_keys(family):
    """Hand-pixel BUG dict (fray.py / burr.py keys) for this family."""
    r = FAMILY[family]["ramp"]
    return {
        "v": SHARED["outline"],
        "w": r["w"], "x": r["x"], "y": r["y"], "z": r["z"],
        "n": SHARED["wound_dark"], "N": SHARED["wound"],
        "d": r["d"], "r": r["r"],
        "X": "#FFA850", "Y": "#FF5A1E", "T": SHARED["bone"], "H": "#FF3A3A",
    }

def flesh_ramps(family):
    """splat.py RAMPS overlays for flesh / fleshD / kera. Bone and the keratin wound steps stay shared.
    Default splat.RAMPS keep the wine set for Welt, Ledger cyst, trench packing, etc."""
    r = FAMILY[family]["ramp"]
    return {
        "flesh":  dict(r=[SHARED["outline"], r["w"], r["x"], r["y"]], out=SHARED["outline"], rim=r["y"]),
        "fleshD": dict(r=[SHARED["outline"], r["w"], r["x"]],         out=SHARED["outline"], rim=r["x"]),
        "kera":   dict(r=[r["d"], SHARED["wound_dark"], r["r"], SHARED["wound"]],
                       out=SHARED["outline"], rim=SHARED["wound"]),
    }
