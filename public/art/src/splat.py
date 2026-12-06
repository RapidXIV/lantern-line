"""Tiny surface-splat renderer for consistent multi-facing pixel sprites.
World axes: u, v on the ground (tile axes), z up, 1 unit = 1 screen px horizontally/vertically.
Screen: sx = (u - v)/sqrt2, sy = (u + v)/(2*sqrt2) - z  (2:1 iso). Closeness = (u + v)/sqrt2*0.866 + z*0.5.
Light comes from screen top-left and above (art_v5: lit NW). Shading is quantised to palette_b ramps,
then rule passes add a 1 px hue-shifted outline, internal contour lines at depth breaks and the NW rim."""
import math
import numpy as np
from PIL import Image
from common import rgb

SQ2 = math.sqrt(2)
LIGHT = np.array([-0.62, 0.22, 0.76]); LIGHT /= np.linalg.norm(LIGHT)
# facing -> heading angle in the uv plane (forward vector)
HEADING = {"s": 45, "se": 0, "e": -45, "ne": -90, "n": -135, "nw": 180, "w": 135, "sw": 90}

RAMPS = {   # dark -> light; 'out' = outline colour; 'rim' = NW rim colour (None = no rim pass)
 "steel":  dict(r=["#141A2E", "#26345A", "#3E5C8A", "#6688B8", "#9CC0E0", "#C4D8EC"], out="#141A2E", rim=None),
 "steelD": dict(r=["#141A2E", "#26345A", "#3E5C8A", "#6688B8"], out="#141A2E", rim=None),
 "team":   dict(r=["#08506A", "#10A0B0", "#40F0E0", "#D0FFF8"], out="#141A2E", rim=None),
 "brass":  dict(r=["#A8743A", "#D8A238", "#F0C870"], out="#141A2E", rim=None),
 "copper": dict(r=["#7A3A1A", "#D06A30", "#FFA850"], out="#141A2E", rim=None),
 "olive":  dict(r=["#2E4A30", "#5E8A3C", "#88A43C"], out="#141A2E", rim=None),
 "tread":  dict(r=["#141A2E", "#26345A", "#4A4E6A"], out="#141A2E", rim=None),
 "flesh":  dict(r=["#2A0C1A", "#6A1838", "#B03A5C", "#E0607A"], out="#2A0C1A", rim="#E0607A"),
 "fleshD": dict(r=["#2A0C1A", "#6A1838", "#B03A5C"], out="#2A0C1A", rim="#B03A5C"),
 "kera":   dict(r=["#4A2A10", "#7A3A1A", "#8A5418", "#C88050"], out="#2A0C1A", rim="#C88050"),
 "bone":   dict(r=["#7A3A1A", "#C88050", "#E6DCC4"], out="#2A0C1A", rim="#E6DCC4"),
 "stone":  dict(r=["#2E2A3A", "#4A4E6A", "#8A90B0", "#B4BAD4"], out="#2E2A3A", rim=None),
 "sand":   dict(r=["#7A6440", "#A08A5A", "#C8B07A"], out="#2E2A3A", rim=None),
 "sedge":  dict(r=["#4A2A10", "#8A5418", "#A8743A", "#D8A238"], out="#2E2A3A", rim=None),
 "slag":   dict(r=["#4A2A10", "#7A3A1A", "#8A5418", "#C88050"], out="#2E2A3A", rim=None),
 "dark":   dict(r=["#0E1020", "#141A2E", "#26345A"], out="#0E1020", rim=None),
}
EMISSIVE = {"lamp": "#FFFFF4", "halo": "#FFF08C", "cyan": "#40F0E0", "ember": "#FF5A1E", "hot": "#FFB020",
            "flash": "#FFA850", "red": "#FF3A3A", "acid": "#C8FF3A", "void": "#141A2E", "bugvoid": "#2A0C1A",
            "pearl": "#F4D8FF", "amber": "#FFB020", "bone": "#E6DCC4", "pink": "#FFA0B0", "teal": "#10A0B0"}

ORGANIC = {"flesh", "fleshD", "kera", "bone"}
# hard-surface thresholds on shade = dot(normal, LIGHT): box top ~0.76, SW (lit) wall ~0.22, SE (shadow) wall ~-0.62
TH = {2: [0.0], 3: [-0.2, 0.55], 4: [-0.9, 0.0, 0.6], 5: [-0.9, 0.0, 0.5, 0.9], 6: [-0.9, 0.0, 0.5, 0.88, 0.97]}
def tone_index(m, s, ramps=None):
    R = ramps if ramps is not None else RAMPS
    n = len(R[m]["r"])
    if m in ORGANIC:
        return int(min(n - 1, max(0, math.floor((s + 0.30) / 1.25 * n))))
    return sum(1 for t in TH[n] if s > t)

class Model:
    def __init__(self): self.P, self.N, self.M = [], [], []
    def _add(self, P, N, mat):
        self.P.append(np.array(P, float).reshape(-1, 3)); self.N.append(np.array(N, float).reshape(-1, 3))
        self.M += [mat] * len(self.P[-1])
    # ---- primitives (all coordinates in a local frame: f forward, s left, z up; transformed by `frame`)
    def ellipsoid(self, c, r, mat, rot=None, step=0.45):
        a, b, cc = r
        nu = max(12, int(2 * math.pi * max(a, b) / step)); nv = max(8, int(math.pi * max(a, b, cc) / step))
        U, V = np.meshgrid(np.linspace(0, 2 * math.pi, nu, endpoint=False), np.linspace(0, math.pi, nv))
        x, y, z = a * np.cos(U) * np.sin(V), b * np.sin(U) * np.sin(V), cc * np.cos(V)
        nx, ny, nz = x / a**2, y / b**2, z / cc**2
        P = np.stack([x, y, z], -1).reshape(-1, 3); N = np.stack([nx, ny, nz], -1).reshape(-1, 3)
        if rot is not None: P = P @ rot.T; N = N @ rot.T
        self._add(P + np.asarray(c, float), N / np.linalg.norm(N, axis=1, keepdims=True), mat)
    def capsule(self, p0, p1, r0, r1, mat, step=0.4):
        p0, p1 = np.asarray(p0, float), np.asarray(p1, float); ax = p1 - p0; L = np.linalg.norm(ax)
        if L < 1e-6: self.ellipsoid(p0, (r0, r0, r0), mat); return
        ax /= L; tmp = np.array([0, 0, 1.0]) if abs(ax[2]) < 0.9 else np.array([1.0, 0, 0])
        e1 = np.cross(ax, tmp); e1 /= np.linalg.norm(e1); e2 = np.cross(ax, e1)
        nt = max(2, int(L / step)); na = max(8, int(2 * math.pi * max(r0, r1) / step))
        T, A = np.meshgrid(np.linspace(0, 1, nt), np.linspace(0, 2 * math.pi, na, endpoint=False))
        R = r0 + (r1 - r0) * T
        dirs = np.cos(A)[..., None] * e1 + np.sin(A)[..., None] * e2
        P = p0 + T[..., None] * (p1 - p0) + R[..., None] * dirs
        self._add(P, dirs, mat)
        self.ellipsoid(p0, (r0, r0, r0), mat); self.ellipsoid(p1, (r1, r1, r1), mat)
    def box(self, c, size, mat, step=0.45, faces="+u+v+z-u-v"):
        c = np.asarray(c, float); hx, hy, hz = [s / 2 for s in size]
        def face(axis, sign):
            dims = [0, 1, 2]; dims.remove(axis)
            h = [hx, hy, hz]
            a = np.linspace(-h[dims[0]], h[dims[0]], max(2, int(2 * h[dims[0]] / step) + 1))
            b = np.linspace(-h[dims[1]], h[dims[1]], max(2, int(2 * h[dims[1]] / step) + 1))
            A, B = np.meshgrid(a, b); P = np.zeros(A.shape + (3,))
            P[..., dims[0]] = A; P[..., dims[1]] = B; P[..., axis] = sign * h[axis]
            N = np.zeros_like(P); N[..., axis] = sign
            self._add(P + c, N, mat)
        for i, ax in enumerate("uvz"):
            if "+" + ax in faces: face(i, 1)
            if "-" + ax in faces and ax != "z": face(i, -1)
    def cylinder(self, c, r, h, mat, r_top=None, step=0.45, cap=True):
        r_top = r if r_top is None else r_top
        c = np.asarray(c, float); na = max(12, int(2 * math.pi * max(r, r_top) / step)); nh = max(2, int(h / step) + 1)
        A, H = np.meshgrid(np.linspace(0, 2 * math.pi, na, endpoint=False), np.linspace(0, h, nh))
        R = r + (r_top - r) * H / max(h, 1e-6)
        P = np.stack([R * np.cos(A), R * np.sin(A), H], -1)
        slope = (r - r_top) / max(h, 1e-6)
        N = np.stack([np.cos(A), np.sin(A), np.full_like(A, slope)], -1); N /= np.linalg.norm(N, axis=-1, keepdims=True)
        self._add(P + c, N, mat)
        if cap:
            rr = np.linspace(0, r_top, max(2, int(r_top / step) + 1)); A2, R2 = np.meshgrid(np.linspace(0, 2 * math.pi, na, endpoint=False), rr)
            P = np.stack([R2 * np.cos(A2), R2 * np.sin(A2), np.full_like(A2, h)], -1)
            self._add(P + c, np.broadcast_to([0, 0, 1.0], P.shape), mat)
    def quad(self, p00, p10, p01, mat, step=0.4, two_sided=True):
        p00, p10, p01 = [np.asarray(p, float) for p in (p00, p10, p01)]
        e1, e2 = p10 - p00, p01 - p00; n = np.cross(e1, e2); n /= np.linalg.norm(n)
        A, B = np.meshgrid(np.linspace(0, 1, max(2, int(np.linalg.norm(e1) / step) + 1)), np.linspace(0, 1, max(2, int(np.linalg.norm(e2) / step) + 1)))
        P = p00 + A[..., None] * e1 + B[..., None] * e2
        self._add(P, np.broadcast_to(n, P.shape), mat)
        if two_sided: self._add(P, np.broadcast_to(-n, P.shape), mat)
    def tri(self, a, b, c, mat, step=0.4):
        a, b, c = [np.asarray(p, float) for p in (a, b, c)]
        n = np.cross(b - a, c - a); n /= np.linalg.norm(n)
        k = max(2, int(max(np.linalg.norm(b - a), np.linalg.norm(c - a)) / step) + 1)
        S, T = np.meshgrid(np.linspace(0, 1, k), np.linspace(0, 1, k)); m = (S + T) <= 1
        P = a + S[m][:, None] * (b - a) + T[m][:, None] * (c - a)
        self._add(P, np.broadcast_to(n, P.shape), mat); self._add(P, np.broadcast_to(-n, P.shape), mat)
    def prism(self, c, R, h, mat, sides=6, rot=0.0, step=0.45, top_mat=None):
        c = np.asarray(c, float)
        angs = [math.radians(rot + 360 * k / sides) for k in range(sides)]
        pts = [c + np.array([R * math.cos(a), R * math.sin(a), 0]) for a in angs]
        for k in range(sides):
            a, b = pts[k], pts[(k + 1) % sides]
            self.quad(a, b, a + [0, 0, h], mat, step=step, two_sided=False) if False else None
            e1, e2 = b - a, np.array([0, 0, h])
            n = np.cross(e1, e2); n /= np.linalg.norm(n)
            if np.dot(n, (a + b) / 2 - c) < 0: n = -n
            A, B = np.meshgrid(np.linspace(0, 1, max(2, int(np.linalg.norm(e1) / step) + 1)), np.linspace(0, 1, max(2, int(h / step) + 1)))
            P = a + A[..., None] * e1 + B[..., None] * e2
            self._add(P, np.broadcast_to(n, P.shape), mat)
        top = c + [0, 0, h]
        for k in range(sides):
            a, b = pts[k] + [0, 0, h], pts[(k + 1) % sides] + [0, 0, h]
            kk = max(2, int(R / step) + 1)
            S, T = np.meshgrid(np.linspace(0, 1, kk), np.linspace(0, 1, kk)); msk = (S + T) <= 1
            P = top + S[msk][:, None] * (a - top) + T[msk][:, None] * (b - top)
            self._add(P, np.broadcast_to([0, 0, 1.0], P.shape), top_mat or mat)
    def merge(self, other, offset=(0, 0, 0)):
        for P, N in zip(other.P, other.N): self.P.append(P + np.asarray(offset)); self.N.append(N)
        self.M += other.M

def rot_z(deg):
    t = math.radians(deg); c, s = math.cos(t), math.sin(t)
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1.0]])
def rot_y(deg):           # pitch about the side axis (positive = nose up)
    t = math.radians(deg); c, s = math.cos(t), math.sin(t)
    return np.array([[c, 0, -s], [0, 1, 0], [s, 0, c]])
def rot_x(deg):           # roll about the forward axis
    t = math.radians(deg); c, s = math.cos(t), math.sin(t)
    return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])

def render(model, cell, pivot, facing=None, heading=None, contour=3.0, rim=True, outline=True, tone_bias=0.0, mats_no_contour=(), zclip=None, scale=1.0, ramps=None):
    W, H = cell
    P = np.concatenate(model.P); N = np.concatenate(model.N); M = np.array(model.M, dtype=object)
    if scale != 1.0: P = P * scale
    if zclip is not None:
        keep = P[:, 2] <= zclip; P, N, M = P[keep], N[keep], M[keep]
    hd = HEADING[facing] if facing is not None else (heading or 0)
    RP = RAMPS if not ramps else {**RAMPS, **ramps}            # per-type enemy overlay (D76); default wine stays for Welt / Ledger cyst / trench
    R = rot_z(hd); P = P @ R.T; N = N @ R.T                    # local f,s -> world u,v
    u, v, z = P[:, 0], P[:, 1], P[:, 2]
    sx = (u - v) / SQ2 + pivot[0]; sy = (u + v) / (2 * SQ2) - z + pivot[1]
    depth = (u + v) / SQ2 * 0.866 + z * 0.5
    # back-face cull: normal must face the camera
    view = np.array([1 / SQ2 * 0.866, 1 / SQ2 * 0.866, 0.5]) / 1.0
    vis = (N @ np.array([0.6124, 0.6124, 0.5])) > -0.05
    ix = np.floor(sx).astype(int); iy = np.floor(sy).astype(int)
    ok = vis & (ix >= 0) & (ix < W) & (iy >= 0) & (iy < H)
    ix, iy, depth, N2, M2 = ix[ok], iy[ok], depth[ok], N[ok], M[ok]
    key = iy * W + ix
    order = np.lexsort((depth, key)); key_s = key[order]
    last = np.r_[key_s[1:] != key_s[:-1], True]
    sel = order[last]
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0)); px = img.load()
    dep = np.full((H, W), -1e9); mat = np.empty((H, W), dtype=object)
    shade = (N2[sel] @ LIGHT)
    for k, s_, m in zip(key[sel], shade, M2[sel]):
        y, x = divmod(int(k), W)
        dep[y, x] = depth[sel][0] if False else 0
        mat[y, x] = m
        if m in EMISSIVE: col = EMISSIVE[m]
        else:
            ramp = RP[m]["r"]; col = ramp[tone_index(m, s_ + tone_bias, RP)]
        px[x, y] = rgb(col) + (255,)
    dsel = depth[sel]
    for k, dv in zip(key[sel], dsel):
        y, x = divmod(int(k), W); dep[y, x] = dv
    filled = mat != None
    out = img.copy(); op = out.load()
    def fam_out(m): return EMISSIVE.get(m) and "#141A2E" if m in EMISSIVE else RP[m]["out"]
    for y in range(H):
        for x in range(W):
            m = mat[y, x]
            if m is None:
                if outline:
                    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                        xx, yy = x + dx, y + dy
                        if 0 <= xx < W and 0 <= yy < H and mat[yy, xx] is not None:
                            mm = mat[yy, xx]; op[x, y] = rgb(RP[mm]["out"] if mm in RP else ("#2A0C1A" if mm in ("bugvoid", "pink", "bone") else "#141A2E")) + (255,); break
                continue
            if m in EMISSIVE: continue
            # internal contour: a neighbour clearly in front of this pixel -> dark line on this (farther) surface
            if contour and m not in mats_no_contour:
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    xx, yy = x + dx, y + dy
                    if 0 <= xx < W and 0 <= yy < H and mat[yy, xx] is not None and dep[yy, xx] - dep[y, x] > contour:
                        op[x, y] = rgb(RP[m]["out"]) + (255,); break
                else:
                    pass
            if rim and RP[m]["rim"]:
                if (x - 1 < 0 or mat[y, x - 1] is None) or (y - 1 < 0 or mat[y - 1, x] is None):
                    op[x, y] = rgb(RP[m]["rim"]) + (255,)
    return out
