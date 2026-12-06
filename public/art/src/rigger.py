"""Rigger: cell 24x32, pivot 12,28. Boxy labor exo-rig, one manipulator arm (claw) forward, no barrel.
Body per facing + separate arm in 3 poses (raised / mid / down) + stubby mech legs."""
from common import *

CELL, PIVOT = (24, 32), (12, 28)
OY = 9                                        # map row 19 = y 28

BODY = {
 "s": (4, [
"......KKKK......",
".....KLRMSK.....",
".....K3322K.....",
"...KKKKKKKKKK...",
"..KLLRLMMMSSK...",
"..KLMKOOOOKSK...",
"..KMSKOBBOKSK...",
"..KMSKOOOOKkK...",
"..KBKBKBKBKBK...",
"..KkSSSSSSSkK...",
"...KKKKKKKKK....",
"....KkkkkkK.....",
"....KMSSSkK.....",
 ]),
 "se": (4, [
"......KKKK......",
".....KLRMSK.....",
".....KM332K.....",
"...KKKKKKKKKK...",
"..KLLRLMMMSSK...",
"..KLMKOOOOKSK...",
"..KMSKOBBOKkK...",
"..KMSKOOOOKkK...",
"..KBKBKBKBKBK...",
"..KkSSSSSSSkK...",
"...KKKKKKKKK....",
"....KkkkkkK.....",
"....KMSSSkK.....",
 ]),
 "e": (3, [
".....KKKK.......",
"....KLRMSK......",
"....KMS32K......",
"..KKKKKKKKKK....",
".KKLLRLMMSSK....",
"KLKMKOOOOKSK....",
"KMKSKOBBOKSK....",
"KSKSKOOOOKkK....",
"KkKBKBKBKBKK....",
".KKkSSSSSSkK....",
"...KKKKKKKKK....",
"....KkkkkkK.....",
"....KMSSSkK.....",
 ]),
 "ne": (4, [
"......KKKK......",
".....KLRMSK.....",
".....KLMS2K.....",
"...KKKKKKKKKK...",
"..KLLCCLMMSSK...",
"..KLMKCCKMSSK...",
"..KMSKSSKSSkK...",
"..KMSKCCKSkkK...",
"..KBKBKBKBKBK...",
"..KkSSSSSSSkK...",
"...KKKKKKKKK....",
"....KkkkkkK.....",
"....KMSSSkK.....",
 ]),
 "n": (4, [
"......KKKK......",
".....KLRMSK.....",
".....KLMSSK.....",
"...KKKKKKKKKK...",
"..KLLCCCCMSSK...",
"..KLMKCCKMSSK...",
"..KMSKSSKSSkK...",
"..KMSKCCKSkkK...",
"..KBKBKBKBKBK...",
"..KkSSSSSSSkK...",
"...KKKKKKKKK....",
"....KkkkkkK.....",
"....KMSSSkK.....",
 ]),
}
# arm poses: (dx, dy, map) relative to body origin; claw = copper C / brass B
ARM = {
 "s": {"mid": (11, 4, [".KKK.","KLMSK","KMSkK",".KBK.","KMSkK","KSSkK","KCKCK","KC.CK",".K.K."]),
       "raised": (11, 0, ["KC.CK","KCKCK","KSSkK","KMSkK",".KBK.","KLMSK","KMSkK",".KKK."]),
       "down": (11, 5, [".KKK.","KLMSK","KMSkK",".KBK.","KMSkK","KSSkK","KSSkK","KCKCK","KC.CK",".K.K."])},
 "se": {"mid": (11, 4, [".KKK...","KLMSK..","KMSkKK.",".KBKMSK","..KSSkK","..KCKCK","..KC.CK","...K.K."]),
        "raised": (11, 0, ["..KC.CK","..KCKCK","..KSSkK",".KMSkK.",".KBK...","KLMSK..","KMSkK..",".KKK..."]),
        "down": (11, 5, [".KKK....","KLMSK...","KMSkKK..",".KBKMSK.","...KSSkK","...KMSkK","...KCKCK","...KC.CK","....K.K."])},
 "e": {"mid": (10, 4, [".KKKKK....","KLMMSKKKK.","KSSSkKBKCK",".KKKKKKCCK","......KC.K","......KK.."]),
       "raised": (10, 1, ["......KC.K","......KCCK",".....KKCK.","....KSkK..","...KMSK...",".KKBKK....","KLMSK.....","KSSkK.....",".KKK......"]),
       "down": (10, 5, [".KKKK.....","KLMSKK....","KSSSkKK...",".KKKBSkK..","....KMSkK.","....KKCCK.",".....KC.CK",".....K...K"])},
 "ne": {"mid": (11, 3, ["...KCK.","..KCCK.",".KMSkK.","KBKKK..","KLMSK..","KMSkK..",".KKK..."]),
        "raised": (11, 0, ["..KC.CK","..KCKCK",".KMSkK.",".KBK...","KLMSK..","KMSkK..",".KKK..."]),
        "down": (11, 4, ["....KCK","...KCCK","..KMSkK",".KBKK..","KLMSK..","KMSkK..",".KKK..."])},
 "n": {"mid": (11, 2, [".KCK.",".KCK.","KMSkK",".KBK.","KLMSK","KMSkK",".KKK."]),
       "raised": (11, 0, ["KC.CK","KCKCK","KMSkK",".KBK.","KLMSK","KMSkK",".KKK."]),
       "down": (11, 3, [".KCK.","KMSkK",".KBK.","KLMSK","KMSkK",".KKK."])},
}
CLAW = {  # where a carried slag chunk sits (cell coords, top-left of the 5x4 chunk) for the mid pose
 "s": (13, 18), "se": (16, 17), "e": (18, 14), "ne": (16, 7), "n": (14, 7)}
CHUNK = [".KKKK.", "KrrhgK", "KhgcgK", "KgcggK", ".KKKK."]
# stubby mech legs, 7 rows starting at body row 13
LEGF = {
 "N0": ["...KMSK..KMSK...","...KSkK..KSkK...","...KBBK..KBBK...","...KMSK..KMSK...","...KMSK..KMSK...","..KLMSkK.KLMSkK.","..KKKKKK.KKKKKK."],
 "L":  ["...KMSK..KMSK...","...KSkK..KSkK...","...KBBK..KBBK...","..KLMSkK.KMSK...","..KKKKKK.KMSK...",".........KLMSkK.",".........KKKKKK."],
 "R":  ["...KMSK..KMSK...","...KSkK..KSkK...","...KBBK..KBBK...","...KMSK.KLMSkK..","...KMSK.KKKKKK..","..KLMSkK........","..KKKKKK........"],
}
LEGS_ = {
 "S0": ["....KMSK.KMSK...","....KSkK.KSkK...","...KBBK...KBBK..","...KMSK...KMSK..","..KMSK.....KMSK.","..KLMSkK...KLMSkK","..KKKKKK...KKKKKK"],
 "S1": [".....KMSKMSK....",".....KSkKSkK....",".....KBBKBBK....",".....KMSKMSKK...",".....KMSKLMSkK..","....KLMSkKKKKK..","....KKKKKK......"],
}
FRONT = [LEGF["N0"], LEGF["L"], LEGF["N0"], LEGF["R"]]
SIDE = [LEGS_["S0"], LEGS_["S1"], LEGS_["S0"], LEGS_["S1"]]
KIND = {"s":"front","n":"front","se":"side","e":"side","ne":"side"}

# Phase 2: Sedge bundle (carried like the chunk) + weld spark (repair/build) + chaff (cutting sedge)
SEDGE_BUNDLE = ["K.K.K.", "KdKhKd", "KhdhdK", "KbbbbK", "KdhdhK", ".KKKK."]
SEDGE_K = {'K': "#2E2A3A", 'd': "#8A5418", 'h': "#D8A238", 'b': "#4A2A10"}
WELD = [".H.H.", "H.W.H", ".WCW.", "H.W.H", ".H.H."]
WELD_K = {'W': "#FFFFF4", 'C': "#40F0E0", 'H': "#FFF08C"}
CHAFF = ["h...d", ".d.h.", "..h..", ".h.d."]
# Phase 3a: Hardpan block (carried like the chunk: pale flat top, sand band, straight faces) + stone spall (quarrying)
HARDPAN_BLOCK = [".KKKKK.", "KttttlK", "KLLLLmK", "KssssmK", "KLLLLmK", ".KKKKK."]
HARDPAN_K = {'K': "#2E2A3A", 't': "#E4E2F2", 'l': "#B4BAD4", 'L': "#B4BAD4", 'm': "#8A90B0", 's': "#C8B07A"}
SPALL = ["t...m", ".m.t.", "..t..", ".t.m."]
def frame(d, leg_i=0, pose="mid", bob=0, carry=False, spark=False, shift=(0,0), weld=False, chaff=False, spall=False):
    xo, body = BODY[d]
    im = blank(*CELL)
    legs = (FRONT if KIND[d] == "front" else SIDE)[leg_i]
    place(im, legs, CH, xo + (0 if KIND[d]=="front" else -1), OY + 13)
    ax, ay, arm = ARM[d][pose]
    back_arm = d in ("ne", "n")          # arm drawn behind the body when facing away
    if back_arm: place(im, arm, CH, xo + ax + shift[0], OY + ay + bob + shift[1])
    place(im, body, CH, xo + shift[0], OY + bob + shift[1])
    if not back_arm: place(im, arm, CH, xo + ax + shift[0], OY + ay + bob + shift[1])
    if carry == "hardpan":
        cx, cy = CLAW[d]; place(im, HARDPAN_BLOCK, HARDPAN_K, cx + shift[0] - 1, cy + bob + shift[1] - 1)
    elif carry == "sedge":
        cx, cy = CLAW[d]; place(im, SEDGE_BUNDLE, SEDGE_K, cx + shift[0] - 1, cy + bob + shift[1] - 2)
    elif carry:
        cx, cy = CLAW[d]; place(im, CHUNK, CH, cx + shift[0], cy + bob + shift[1])
    if weld or chaff:
        ax2, ay2, arm2 = ARM[d]["down"]
        cs = [(x, y) for y, r in enumerate(arm2) for x, ch in enumerate(r) if ch == 'C']
        if d in ("ne", "n"): cx_, cy_ = min(cs, key=lambda p: p[1]); cy_ -= 3
        else: cx_, cy_ = max(cs, key=lambda p: p[1]); cy_ += 1
        if weld: place(im, WELD, WELD_K, xo + ax2 + cx_ - 2, OY + ay2 + cy_ - 1)
        else: place(im, CHAFF, SEDGE_K, xo + ax2 + cx_ - 2, OY + ay2 + cy_ - 2)
    if spall:
        ax2, ay2, arm2 = ARM[d]["down"]
        cs = [(x, y) for y, r in enumerate(arm2) for x, ch in enumerate(r) if ch == 'C']
        if d in ("ne", "n"): cx_, cy_ = min(cs, key=lambda p: p[1]); cy_ -= 3
        else: cx_, cy_ = max(cs, key=lambda p: p[1]); cy_ += 1
        place(im, SPALL, HARDPAN_K, xo + ax2 + cx_ - 2, OY + ay2 + cy_ - 2)
    if spark:
        ax2, ay2, arm2 = ARM[d]["down"]
        cs = [(x, y) for y, r in enumerate(arm2) for x, ch in enumerate(r) if ch == 'C']
        if d in ("ne", "n"): cx_, cy_ = min(cs, key=lambda p: p[1]); cy_ -= 3
        else: cx_, cy_ = max(cs, key=lambda p: p[1]); cy_ += 1
        place(im, [".X.", "XYX", ".X."], CH, xo + ax2 + cx_ - 1, OY + ay2 + cy_)
    return im

WRECK = [
"......KKK.......",
"....KKLMSKK.....",
"...KLMSOOBKK....",
"..KMSKBKBKSKKCK.",
".KSSkKKKKKSkKCK.",
"KKKKKKKKKKKKKKK.",
]
def death(d):
    xo, body = BODY[d]
    f0 = frame(d, 0, "raised", shift=(0, 1), spark=False)
    place(f0, ["X.Y", ".X.", "Y.X"], CH, xo + 6, OY + 5)
    f1 = blank(*CELL)
    place(f1, LEGF["N0"][3:], CH, xo, OY + 16); place(f1, body[:11], CH, xo, OY + 6)
    place(f1, ARM[d]["down"][2][:6], CH, xo + 11, OY + 9)
    f2 = blank(*CELL); place(f2, WRECK, CH, xo - 1, 28 - len(WRECK) + 1)
    fr = [f0, f1, f2]
    if d in ("ne","n"): fr[2] = mirror(fr[2])
    return fr

def build(phase2=False, phase3=False):
    A = {}
    A["idle"] = [[frame(d), frame(d, bob=1)] for d in DIRS]
    A["move"] = [[frame(d, i, bob=(1 if i in (1,3) else 0)) for i in range(4)] for d in DIRS]
    A["mine"] = [[frame(d, 0, "raised"), frame(d, 0, "down", spark=True), frame(d, 0, "down", bob=1), frame(d, 0, "mid")] for d in DIRS]
    A["attack"] = [[frame(d, 0, "raised"), frame(d, 0, "down", shift=(0,0)), frame(d, 0, "mid")] for d in DIRS]
    A["death"] = [death(d) for d in DIRS]
    A["carry_idle"] = [[frame(d, carry=True), frame(d, bob=1, carry=True)] for d in DIRS]
    A["carry_move"] = [[frame(d, i, bob=(1 if i in (1,3) else 0), carry=True) for i in range(4)] for d in DIRS]
    if phase2:
        # Phase 2 (§13.2: Rigger repair D31.6, building, Sedge gathering)
        A["repair"] = [[frame(d, 0, "raised"), frame(d, 0, "down", weld=True), frame(d, 0, "down", bob=1), frame(d, 0, "down", weld=True)] for d in DIRS]
        A["gather_sedge"] = [[frame(d, 0, "raised"), frame(d, 0, "down", chaff=True), frame(d, 0, "down", bob=1), frame(d, 0, "mid")] for d in DIRS]
        A["carry_sedge_idle"] = [[frame(d, carry="sedge"), frame(d, bob=1, carry="sedge")] for d in DIRS]
        A["carry_sedge_move"] = [[frame(d, i, bob=(1 if i in (1,3) else 0), carry="sedge") for i in range(4)] for d in DIRS]
    if phase3:
        # Phase 3a (D46): Hardpan quarrying + carrying a cut block
        A["quarry"] = [[frame(d, 0, "raised"), frame(d, 0, "down", spall=True), frame(d, 0, "down", bob=1), frame(d, 0, "mid")] for d in DIRS]
        A["carry_hardpan_idle"] = [[frame(d, carry="hardpan"), frame(d, bob=1, carry="hardpan")] for d in DIRS]
        A["carry_hardpan_move"] = [[frame(d, i, bob=(1 if i in (1,3) else 0), carry="hardpan") for i in range(4)] for d in DIRS]
    return A

FPS = {"idle":(2,4,True), "move":(4,10,True), "mine":(4,8,True), "attack":(3,12,False), "death":(3,10,False),
       "carry_idle":(2,4,True), "carry_move":(4,10,True),
       "repair":(4,8,True), "gather_sedge":(4,8,True), "carry_sedge_idle":(2,4,True), "carry_sedge_move":(4,10,True),
       "quarry":(4,8,True), "carry_hardpan_idle":(2,4,True), "carry_hardpan_move":(4,10,True)}
PHASE2_ANIMS = ["repair", "gather_sedge", "carry_sedge_idle", "carry_sedge_move"]
PHASE3A_ANIMS = ["quarry", "carry_hardpan_idle", "carry_hardpan_move"]
