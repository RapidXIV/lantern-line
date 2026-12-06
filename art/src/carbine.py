"""Carbine: cell 32x40, pivot 16,36 (foot contact). 5 drawn facings (s,se,e,ne,n) + mirror.
Upper bodies are hand-authored per facing; legs are hand-authored walk-cycle maps."""
from common import *

CELL, PIVOT = (32, 40), (16, 36)
OY = 12                                      # map row 24 = y 36 (foot point)

UP = {
 "s": (7, [
"......KKKKK.......",
".....KLRLMSK......",
"....KLRLMMMSK.....",
"....KLMMMMSSK.....",
"....K333322kK.....",
"....KKKKKKKKK.....",
"....KKLKKKKKK.....",
".....KkSSSkK......",
"..KKKKOOOOOKKKK...",
".KLRMSkOOOkSMSkK..",
".KLMSSKFOFKSSSkK..",
".K3322KFOFK2221K..",
".KKKKKKKKKKKKKKK..",
"..KMLLLMSKKKKKKKK.",
"..KSSSSSkkLLLLLRK.",
"..KKkBKKKKKKKKKKK.",
"...KkKOOOOK.......",
 ]),
 "se": (6, [
"......KKKKK...........",
".....KLRLMSK..........",
"....KLRLMMMSK.........",
"....KLMMMMSSK.........",
"....KM333322K.........",
"....KMSKKKKKK.........",
"....KMSKLKKKK.........",
".....KkSSSkKK.........",
"..KKKKOOOOkKK.........",
".KLRMSkOOOKSMK........",
".KLMSSKFOFKLMSK.......",
".K3322KFOFKKKKKKK.....",
".KKKKKFFOKMLLLMSKK....",
"...KKKFFKSSSSSkkLLKK..",
".....KOBOKKBKKKKkLLRK.",
 ]),
 "e": (4, [
"......KKKKK.............",
".....KLRLMSK............",
"....KLRLMMSSK...........",
"....KLMMMSS2K...........",
"....KMSS23KKKK..........",
"....KSSS2KLKKK..........",
".....KkSSkkkK...........",
"...KKKkOOOOkKK..........",
"..KMLSKkOOkSLMK.........",
"..KMSSKFFOFKLMSK........",
"..KSSkKFFOFK2233K.......",
"..KSkkKFOFFKKKKKKK......",
"..KkkKKFFOKMLLLMSKKKKKKK",
"...KKKfFFKSSSSSkkLLLLLRK",
".....KOBOKKkBKKKKKKKKKKK",
 ]),
 "ne": (4, [
"......................K.",
".....................KRK",
"......KKKKK........KKLK.",
".....KLRLMSK.....KKLKK..",
"....KLRLMMSSK..KKLKK....",
"....KLMMMSSSKKKLKK......",
"....KMMMMSSkKMSKK.......",
"....K22333SkKSSkK.......",
".....KkSSkkKKkBK........",
"...KKKOOOOkKKKK.........",
"..KLMMKOOKMSSK..........",
"..KMLMMKkKSS2K..........",
"..KMMSSSSKSk2K..........",
"..KSSSSkkKkkKK..........",
"..KSkkkkkKFFK...........",
 ]),
 "n": (7, [
"......KKKKK.......",
".....KLRLMSK......",
"....KLRLMMMSK.....",
"....KLMMMMSSK.....",
"....KMS22SSSK..KK.",
"....KMMSSSSkK.KRK.",
".....KkSSSkK..KLK.",
"..KKKKKKKKKKKKLK..",
".KLRMKLLMSKSMKLK..",
".KLMSKLMSSKSSKSK..",
".K332KMSSkK22KkK..",
".KKKKKSSkkKKKKBK..",
"..KMSKSkkkKSkKK...",
"..KKKKKKKKKKKK....",
"...KFOOOOOOFK.....",
"....KFFFFFFK......",
"....KKOOBOOK......",
 ]),
}
# legs: front/back view (s, n): 8 rows starting at map row 17
FRONT = {
 "N0": ["....KFFFKFFfK.....","....KFFfKFFfK.....","....KFFfKFFfK.....","....KFfK.KFfK.....",
        "....KFfK.KFfK.....","...KLMSK.KMSkK....","...KSSkK.KSSkK....","...KKKKK.KKKKK...."],
 "L1": ["....KFFFKFFfK.....","....KFFfKFFfK.....","....KFFfKFFfK.....","....KFfK.KFfK.....",
        "...KLMSK.KFfK.....","...KSSkK.KMSkK....","...KKKKK.KSSkK....",".........KKKKK...."],
 "L2": ["....KFFFKFFfK.....","....KFFfKFFfK.....","....KFFfKFFfK.....","...KLMSK.KFfK.....",
        "...KSSkK.KFfK.....","...KKKKK.KMSkK....",".........KSSkK....",".........KKKKK...."],
 "R1": ["....KFFFKFFfK.....","....KFFfKFFfK.....","....KFFfKFFfK.....","....KFfK.KFfK.....",
        "....KFfK.KMSkK....","...KLMSK.KSSkK....","...KSSkK.KKKKK....","...KKKKK.........."],
 "R2": ["....KFFFKFFfK.....","....KFFfKFFfK.....","....KFFfKFFfK.....","....KFfK.KMSkK....",
        "....KFfK.KSSkK....","...KLMSK.KKKKK....","...KSSkK..........","...KKKKK.........."],
}
# legs: side view (e, se, ne): 10 rows starting at map row 15 (E-map columns)
SIDE = {
 "S0": [".....KFFFFK.....",".....KfFFFFfK...","....KfFFKFFFK...","....KfFK.KfFFK..","....KfFK..KfFK..",
        "...KfFK...KfFK..","...KfFK....KfFK.","..KLMSK....KLMSK","..KSSSkK...KSSSkK","..KKKKKK...KKKKKK"],
 "S1": [".....KFFFFK.....",".....KfFFFFfK...",".....KfFKFFfK...","....KfFK.KfFK...","....KfFK.KfFK...",
        "...KfFK...KfFK..","...KfFK...KfFK..","..KLMSK...KLMSK.","..KSSSkK..KSSSkK","..KKKKKK..KKKKKK"],
 "S2": [".....KFFFFK.....",".....KfFFFFfK...",".....KfFFFFfK...",".....KfFKKfFK...",".....KfFKKfFK...",
        ".....KfFK.KfFK..",".....KfFK.KLMSK.","....KLMSK.KSSSkK","....KSSSkK.KKKKK","....KKKKKK......"],
}
def _swap_back_leg(rows):
    """second half of the cycle: the other leg leads -> darken the rear leg (x<=8) one step"""
    out = []
    for i, r in enumerate(rows):
        if i < 3: out.append(r); continue
        out.append("".join(({'F':'f','f':'k'}.get(c, c) if x <= 8 else c) for x, c in enumerate(r)))
    return out

LEGS = {
 "front": [FRONT["N0"], FRONT["L1"], FRONT["L2"], FRONT["N0"], FRONT["R1"], FRONT["R2"]],
 "side":  [SIDE["S0"], SIDE["S1"], SIDE["S2"], _swap_back_leg(SIDE["S0"]), _swap_back_leg(SIDE["S1"]), _swap_back_leg(SIDE["S2"])],
}
KIND = {"s":"front","n":"front","e":"side","se":"side","ne":"side"}
LEG_ROW = {"front":17, "side":15}
LEG_DX = {"s":0, "n":0, "e":0, "se":2, "ne":0}       # side legs authored in E-map columns (xoff 4)
RECOIL = {"s":(0,-1), "se":(-1,0), "e":(-1,0), "ne":(-1,1), "n":(0,1)}
# muzzle tip in cell coords (used for in-sprite flash and exported to the manifest for FX spawn)
MUZZLE = {"s":(24,26), "se":(26,27), "e":(28,25), "ne":(27,11), "n":(22,15)}

def frame(d, leg_i=0, bob=0, shift=(0,0), flash=False, legs_override=None):
    xo, rows = UP[d]
    kind = KIND[d]
    im = blank(*CELL)
    lr = LEG_ROW[kind]
    legs = legs_override if legs_override is not None else LEGS[kind][leg_i]
    lx = 4 + LEG_DX[d] if kind == "side" else xo
    place(im, legs, CH, lx, OY + lr)
    upper = rows[:lr] if len(rows) > lr else rows
    place(im, upper, CH, xo + shift[0], OY + bob + shift[1])
    if flash:
        mx, my = MUZZLE[d][0] + shift[0], MUZZLE[d][1] + shift[1]
        place(im, ["X"], CH, mx, my)
        place(im, ["Y"], CH, mx + (1 if d in ("se","e","ne") else 0), my + (-1 if d in ("ne","n") else 1 if d == "s" else 0))
    return im

KNEEL = ["...KFFFKFFfK......","..KFFfKKFFFFfK....","..KLMSKKKKKLMSK...","..KKKKK...KKKKK..."]
SLUMP = [
"....KKKKK.........",
"...KLRLMSK........",
"...KL3332K........",
"...KKKKKKK........",
".KKKKOOOOKKK......",
"KLMSkOOOkSMSK.....",
"KM32KFOFK22K......",
"KKKKKFFFFKKKKKK...",
"...KFFFFFFFFFSK...",
"..KLMSKKKKKKLMSK..",
"..KKKKK....KKKKK..",
]
PRONE = [
"........KKKK............",
"..KKKKKKLLMSKKKKKKKKK...",
"KKLRLMSSOOOKFFFFFFFFKK..",
"KLMMMSkOOOKfFFFFFFFFFSK.",
"K333SkKKKKKKKKKfFFFfKSSK",
"KKKKKKkLLLLLLRK.KKKKKKKK",
"......KKKKKKKKK.........",
]

def death(d):
    xo, rows = UP[d]
    fr = []
    f0 = frame(d, 0, shift=(-RECOIL[d][0]*-1, 1)); fr.append(f0)      # stagger back
    im = blank(*CELL); place(im, KNEEL, CH, xo, OY + 21); place(im, rows[:13], CH, xo, OY + 8); fr.append(im)
    im = blank(*CELL); place(im, SLUMP, CH, xo, 36 - len(SLUMP) + 1); fr.append(im)
    im = blank(*CELL); place(im, PRONE, CH, 4, 36 - len(PRONE) + 1); fr.append(im)
    if d in ("ne", "n"):            # 2 death facings + mirror: back-facing rows fall the other way
        fr = fr[:2] + [mirror(f) for f in fr[2:]]
    return fr

def build():
    anims = {}
    anims["idle"] = [[frame(d), frame(d, bob=1)] for d in DIRS]
    anims["move"] = [[frame(d, i, bob=(1 if i in (1,4) else 0)) for i in range(6)] for d in DIRS]
    anims["attack"] = [[frame(d), frame(d, shift=RECOIL[d], flash=True), frame(d, shift=RECOIL[d]), frame(d)] for d in DIRS]
    anims["death"] = [death(d) for d in DIRS]
    return anims

FPS = {"idle":(2,4,True), "move":(6,12,True), "attack":(4,12,False), "death":(4,10,False)}
