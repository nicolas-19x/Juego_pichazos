"""ARIANA: del modelo GLB (vestido de gala, malla estática con la cara rota) al personaje con piel.

Uso:
  python3 build_ariana.py Ariana_modelo_rostro_realista.glb Modelo_Nico_HD_final.glb ../../src/assets/ariana

- Escala a 1,66 m con los pies en y=0 y frente +Z.
- Sustituye la cara (un cono deformado) por una cabeza escaneada feminizada con la foto de su cara
  proyectada (head.py); el pelo largo del modelo se empuja hacia fuera para envolverla.
- Reduce la falda (269k → ~40k triángulos), recolorea con los tonos de la imagen de referencia,
  añade lentejuelas a la falda y fruncido metálico al corpiño.
- Esqueleto de 13 huesos + hueso de falda (vuelo en los giros) y pesos de piel por regiones.
- Exporta ariana.bin (mismo formato que nico.bin, con materiales por malla) y las texturas JPG.
"""
import sys, json, os
import numpy as np, trimesh, pyfqmr
from PIL import Image
from scipy.spatial import cKDTree

sys.path.insert(0, os.path.dirname(__file__))
import head as H

SRC, BASE_HEAD, OUT = sys.argv[1:4]
HEIGHT = 1.66
sc = trimesh.load(SRC)
S = HEIGHT / (0.913 + 1.002)
OFF = np.array([0, 1.002, 0])
G = {n: g for n, g in sc.geometry.items()}

def T(v):
    return (np.asarray(v) + OFF) * S

def smooth(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)

# ------------------------------------------------------------------ Esqueleto (pose A del modelo)
DIMS = dict(spine=0.5, neck=0.06, headRadius=0.11, shoulderHalf=0.15, hipHalf=0.075, upperArm=0.225, foreArm=0.195,
            thigh=0.42, shin=0.365, footLength=0.22, ankleHeight=0.077)
up = np.array([0, 1.0, 0])
nrm = lambda a: a / np.linalg.norm(a)
PEL = np.array([0, 0.862, 0.0])
J = {"pelvis": PEL, "chest": PEL + up * DIMS["spine"] * 0.62, "neck": PEL + up * DIMS["spine"]}
J["head"] = J["neck"] + up * (DIMS["neck"] + DIMS["headRadius"])
WRIST = {"L": np.array([0.425, 1.0, 0.06]), "R": np.array([-0.44, 1.01, 0.055])}
ANKLE = {"L": np.array([0.05, DIMS["ankleHeight"], 0.0]), "R": np.array([-0.075, DIMS["ankleHeight"], 0.015])}
for side, s in (("L", 1), ("R", -1)):
    sh = PEL + up * DIMS["spine"] * 0.9 + np.array([s * DIMS["shoulderHalf"], 0, 0])
    a = nrm(WRIST[side] - sh)
    J["shoulder" + side] = sh; J["elbow" + side] = sh + a * DIMS["upperArm"]; J["hand" + side] = J["elbow" + side] + a * DIMS["foreArm"]
    hip = PEL + np.array([s * DIMS["hipHalf"], 0, 0])
    k = hip + nrm(np.array([ANKLE[side][0], 0.44, 0.0]) - hip) * DIMS["thigh"]
    an = k + nrm(ANKLE[side] - k) * DIMS["shin"]
    J["hip" + side] = hip; J["knee" + side] = k; J["ankle" + side] = an
    J["toe" + side] = an + nrm(np.array([0, -0.3, 1.0])) * DIMS["footLength"] * 0.75
BONES = ["pelvis", "chest", "head", "upperArmL", "foreArmL", "upperArmR", "foreArmR", "thighL", "shinL", "footL", "thighR", "shinR", "footR", "skirt"]
B = {b: i for i, b in enumerate(BONES)}

def finish(W):
    W = W / np.maximum(W.sum(1, keepdims=True), 1e-9)
    idx = np.argsort(-W, axis=1)[:, :4]
    w = np.take_along_axis(W, idx, 1)
    w /= w.sum(1, keepdims=True)
    return idx.astype(np.uint8), np.round(w * 255).astype(np.uint8)

def torso_weights(v, W):
    y = v[:, 1]
    hw = smooth(1.37, 1.43, y)
    cw = smooth(0.98, 1.16, y) * (1 - hw)
    W[:, B["head"]] += hw; W[:, B["chest"]] += cw; W[:, B["pelvis"]] += 1 - hw - cw

def arm_weights(v, W, assigned):
    x, y = v[:, 0], v[:, 1]
    for side, s in (("L", 1), ("R", -1)):
        sh = J["shoulder" + side]
        a = nrm(J["hand" + side] - sh)
        rel = v - sh
        t = rel @ a
        radial = np.linalg.norm(rel - np.outer(t, a), axis=1)
        arm = (t > -0.03) & (radial < 0.11) & (x * s > 0.12) & ~((x * s < 0.19) & (y < 1.27))
        fore = smooth(DIMS["upperArm"] - 0.05, DIMS["upperArm"] + 0.04, t)
        sho = smooth(-0.02, 0.06, t)
        W[arm] = 0
        W[arm, B["upperArm" + side]] = (sho * (1 - fore))[arm]
        W[arm, B["foreArm" + side]] = (sho * fore)[arm]
        W[arm, B["chest"]] = (1 - sho)[arm]
        assigned |= arm

# ------------------------------------------------------------------ Mallas
meshes = []  # (name, V, F, UV|None, N|None, weights, mat, colors|None)

def add_mesh(name, V, F, UV, W, mat, N=None, colors=None):
    if N is None:
        N = trimesh.Trimesh(V, F, process=False).vertex_normals
    idx, w = finish(W)
    meshes.append(dict(name=name, V=V.astype(np.float32), F=F, UV=UV, N=N.astype(np.float32), idx=idx, w=w, mat=mat, colors=colors))
    print(f"{name}: {len(V)} vértices, {len(F)} triángulos")

# Cabeza nueva.
base = H.load_base_head(BASE_HEAD)
photo = os.path.join(os.path.dirname(OUT.rstrip("/")) or ".", "_face_photo.png")
face_img = G["face_reference_projection"].visual.material.baseColorTexture
face_img.save(photo)
EYE = np.array([0.0, 1.53, 0.0])
hv, hf, huv, himg, hn = H.bake_head(base, photo, EYE, size=2048)
os.remove(photo)
himg.save(f"{OUT}/ariana_head.jpg", quality=90, optimize=True)
W = np.zeros((len(hv), len(BONES)), np.float32)
hw = smooth(1.36, 1.42, hv[:, 1])
W[:, B["head"]] = hw; W[:, B["chest"]] = 1 - hw
add_mesh("ariana_head", hv, hf, huv, W, {"tex": "ariana_head", "spec": [0.18, 0.15, 0.14], "power": 26, "glow": 0.2})
head_tree = cKDTree(hv)

# Pelo largo: se empuja hacia fuera donde la cabeza nueva lo atraviesa.
hair = G["body_hair"]
v = T(hair.vertices)
hf_ = np.asarray(hair.faces)
# Fuera los mechones que la cara antigua (más estrecha) tenía delante: tapaban la cara nueva.
cent = v[hf_].mean(1)
front = (cent[:, 2] > -0.005) & (np.abs(cent[:, 0]) < 0.082) & (cent[:, 1] > 1.36) & (cent[:, 1] < 1.62)
# Y el casquete alto (hecho para una cabeza más alta): el cuero cabelludo ya lleva el pelo pintado.
cap = (cent[:, 1] > 1.575) & (np.hypot(cent[:, 0], cent[:, 2] - 0.0) < 0.125)
hf_ = hf_[~front & ~cap]
d, i = head_tree.query(v)
off = np.einsum("ij,ij->i", v - hv[i], hn[i])
push = off < 0.012
v[push] = hv[i[push]] + hn[i[push]] * 0.012
hair_tex = np.asarray(hair.visual.material.baseColorTexture.convert("RGB")).astype(np.float32)
hair_tex = np.clip(hair_tex * np.array([2.0, 2.1, 2.2]) + 6, 0, 255)  # castaño muy oscuro (referencia)
Image.fromarray(hair_tex.astype(np.uint8)).resize((512, 512)).save(f"{OUT}/ariana_hair.jpg", quality=88)
W = np.zeros((len(v), len(BONES)), np.float32)
hwt = smooth(1.3, 1.47, v[:, 1])
W[:, B["head"]] = hwt; W[:, B["chest"]] = 1 - hwt
add_mesh("ariana_hair", v, hf_, np.asarray(hair.visual.uv, np.float32), W,
         {"tex": "ariana_hair", "spec": [0.35, 0.3, 0.28], "power": 40, "twoSided": True})

# Piel (brazos, hombros, escote y cuello) en color liso del tono de la cara.
# Tono de las mejillas de la foto (el mismo que lleva la cara), algo más oscuro porque la piel lisa
# recibe más luz que la textura con sombras.
ph = np.asarray(face_img.convert("RGB")).astype(np.float32) / 255
skin_rgb = np.median(np.vstack([ph[600:700, 260:340].reshape(-1, 3), ph[600:700, 690:770].reshape(-1, 3)]), 0) * np.array([0.74, 0.67, 0.62])
print("piel", skin_rgb.round(3))
sk = G["body_skin"]
v = T(sk.vertices)
skf = np.asarray(sk.faces)
# Fuera el cuello antiguo que asomaba delante de la barbilla nueva y las caderas ocultas bajo la falda.
c_ = v[skf].mean(1)
skf = skf[(c_[:, 1] < 1.385) & (c_[:, 1] > 1.0)]
W = np.zeros((len(v), len(BONES)), np.float32)
torso_weights(v, W)
assigned = np.zeros(len(v), bool)
arm_weights(v, W, assigned)
add_mesh("ariana_skin", v, skf, None, W, {"color": skin_rgb.round(3).tolist(), "spec": [0.09, 0.08, 0.07], "power": 16, "glow": 0.08})

# Corpiño de satén cobrizo: fruncido horizontal en color de vértice.
bd = G["body_bodice"]
v = T(bd.vertices)
x, y, z = v[:, 0], v[:, 1], v[:, 2]
ang = np.arctan2(x, z)
fold = 0.5 + 0.5 * np.sin(y * 95 + 1.8 * np.sin(ang * 3) + 0.6 * np.sin(ang * 7))
drape = 0.5 + 0.5 * np.sin(ang * 5 + y * 20)
k = 0.55 + 0.35 * fold + 0.15 * drape
cop = np.array([0.42, 0.24, 0.12])
col = np.clip(cop[None, :] * k[:, None] + np.array([0.1, 0.06, 0.03]) * (fold ** 6)[:, None], 0, 1)
W = np.zeros((len(v), len(BONES)), np.float32)
torso_weights(v, W)
add_mesh("ariana_bodice", v, np.asarray(bd.faces), None, W, {"color": [1, 1, 1], "spec": [1.0, 0.72, 0.48], "power": 48, "metal": True},
         colors=np.round(col * 255).astype(np.uint8))

# Falda: reducción, tonos de champán y lentejuelas doradas.
sk = G["body_skirt"]
v0 = T(sk.vertices); uv0 = np.asarray(sk.visual.uv, np.float32)
simp = pyfqmr.Simplify()
simp.setMesh(v0, np.asarray(sk.faces))
simp.simplify_mesh(target_count=42000, aggressiveness=5, preserve_border=True, verbose=0)
v, f, _ = simp.getMesh()
uv = uv0[cKDTree(v0).query(v)[1]]
# La falda empieza en la cintura: su parte alta (bajo el corpiño) asomaba en el pecho y los hombros.
f = f[v[f].mean(1)[:, 1] < 1.02]
tex = np.asarray(sk.visual.material.baseColorTexture.convert("RGB")).astype(np.float32) / 255
base_mean = np.array([232, 216, 187]) / 255
target = np.array([0.9, 0.79, 0.64])
lum = tex.mean(2, keepdims=True) / base_mean.mean()
gold = np.clip((0.93 - lum) / 0.12, 0, 1)  # las líneas doradas del modelo (más oscuras que el tul)
tex = target[None, None, :] * np.clip(lum, 0.85, 1.05) * (1 - gold) + np.array([0.86, 0.66, 0.32])[None, None, :] * gold
Hh, Ww, _ = tex.shape
rng = np.random.default_rng(7)
uu, vv = np.meshgrid(np.linspace(0, 1, Ww), np.linspace(0, 1, Hh))
vine = 0.5 + 0.5 * np.sin(uu * 70 + 4 * np.sin(vv * 18) + 2 * np.sin(vv * 47 + uu * 9))
vine2 = 0.5 + 0.5 * np.sin(uu * 33 - 3 * np.sin(vv * 13 + 1.3))
dens = np.clip((vine ** 8) * 1.0 + (vine2 ** 12) * 0.7 + 0.08, 0, 1)
n = 420000
px = rng.integers(0, Ww, n); py = rng.integers(0, Hh, n)
keep = rng.random(n) < dens[py, px]
px, py = px[keep], py[keep]
b = rng.uniform(0.75, 1.15, len(px))[:, None]
fleck = np.array([0.98, 0.8, 0.42])[None, :] * b
for dx, dy in ((0, 0), (1, 0), (0, 1)):
    tex[np.clip(py + dy, 0, Hh - 1), np.clip(px + dx, 0, Ww - 1)] = np.clip(fleck, 0, 1)
Image.fromarray((tex * 255).astype(np.uint8)).save(f"{OUT}/ariana_skirt.jpg", quality=86, optimize=True)
x, y = v[:, 0], v[:, 1]
W = np.zeros((len(v), len(BONES)), np.float32)
up_part = y > 0.99
torso_weights(v, W)
low = ~up_part
sw = smooth(0.98, 0.6, y)
side_l = smooth(-0.12, 0.12, x)
tw = 0.28 * smooth(0.95, 0.45, y)
W[low] = 0
W[low, B["skirt"]] = (sw * (1 - tw))[low]
W[low, B["thighL"]] = (tw * side_l)[low]
W[low, B["thighR"]] = (tw * (1 - side_l))[low]
W[low, B["pelvis"]] = ((1 - sw) * (1 - tw))[low]
add_mesh("ariana_skirt", v, f, uv, W, {"tex": "ariana_skirt", "spec": [0.5, 0.42, 0.28], "power": 30, "twoSided": True, "glitter": True})

# Zapatos (y parte baja de la pierna bajo la falda).
for nm, side in (("shoe_1", "R"), ("shoe_2", "L")):
    g = G[nm]; v = T(g.vertices)
    W = np.zeros((len(v), len(BONES)), np.float32)
    fw = smooth(0.14, 0.06, v[:, 1])
    W[:, B["shin" + side]] = 1 - fw; W[:, B["foot" + side]] = fw
    add_mesh("ariana_" + nm, v, np.asarray(g.faces), None, W, {"color": [0.52, 0.36, 0.22], "spec": [0.9, 0.7, 0.5], "power": 50, "metal": True})

# Joyas: collar y cruz (pecho), tiara (cabeza; gemas que brillan).
def merge(names):
    vs, fs, o = [], [], 0
    for nm in names:
        g = G[nm]; vs.append(T(g.vertices)); fs.append(np.asarray(g.faces) + o); o += len(g.vertices)
    return np.vstack(vs), np.vstack(fs)
v, f = merge([n for n in G if n.startswith("necklace") or n.startswith("cross")])
W = np.zeros((len(v), len(BONES)), np.float32); W[:, B["chest"]] = 1
add_mesh("ariana_gold", v, f, None, W, {"color": [0.82, 0.62, 0.3], "spec": [1, 0.85, 0.5], "power": 80, "metal": True})
v, f = merge([n for n in G if n.startswith("tiara")])
# La tiara se apoya sobre la cabeza nueva: se baja hasta tocar el cuero cabelludo en su centro.
zc = v[:, 2].mean() - 0.012
top = hv[(np.abs(hv[:, 0]) < 0.025) & (np.abs(hv[:, 2] - zc) < 0.012)][:, 1].max()
center = np.abs(v[:, 0]) < 0.03
v = v + np.array([0, top - 0.006 - v[center, 1].min(), -0.012])
W = np.zeros((len(v), len(BONES)), np.float32); W[:, B["head"]] = 1
add_mesh("ariana_tiara", v, f, None, W, {"color": [0.86, 0.86, 0.9], "spec": [1, 1, 1], "power": 90, "metal": True, "gem": True})

# ------------------------------------------------------------------ Exportación
header = {"bones": BONES, "joints": {k: [round(float(c), 5) for c in v] for k, v in J.items()}, "meshes": []}
blobs, off = [], 0
def push(arr):
    global off
    b = np.ascontiguousarray(arr).tobytes(); pad = (-len(b)) % 4
    blobs.append(b + b"\0" * pad); o = off; off += len(b) + pad; return o
for m in meshes:
    n = len(m["V"])
    faces = m["F"].astype(np.uint16 if n < 65536 else np.uint32)
    e = {"name": m["name"], "vertices": n, "indices": int(faces.size), "index32": bool(faces.dtype == np.uint32), "mat": m["mat"]}
    e["position"] = push(m["V"])
    e["normal"] = push(np.round(m["N"] * 32767).astype(np.int16))
    uv = m["UV"] if m["UV"] is not None else np.zeros((n, 2), np.float32)
    e["uv"] = push(np.round(np.clip(uv, 0, 1) * 65535).astype(np.uint16))
    e["boneIndex"] = push(m["idx"]); e["boneWeight"] = push(m["w"])
    if m["colors"] is not None:
        e["color"] = push(np.hstack([m["colors"], np.full((n, 1), 255, np.uint8)]))
    e["index"] = push(faces)
    header["meshes"].append(e)
hj = json.dumps(header, separators=(",", ":")).encode(); hj += b" " * ((-len(hj)) % 4)
with open(f"{OUT}/ariana.bin", "wb") as fh:
    fh.write(np.array([0x4F43494E, len(hj)], np.uint32).tobytes()); fh.write(hj)
    for b in blobs: fh.write(b)
print("ariana.bin", 8 + len(hj) + off, "bytes")
