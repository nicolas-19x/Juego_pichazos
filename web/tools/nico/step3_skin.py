"""Paso 3: esqueleto en la pose A del modelo, pesos de piel por regiones y exportación binaria
(web/src/assets/nico/nico.bin + texturas JPG). Las articulaciones salen de las medidas de NICO
(BodyDims en fighters/moves.ts) y de la dirección real de los brazos del modelo."""
import sys, json, numpy as np, trimesh
from PIL import Image

MESH, WORK, OUT = sys.argv[1:4]
d = np.load(MESH)
V, F, part = d["v"], d["f"], d["part"]
names = list(d["names"])
N = trimesh.Trimesh(V, F, process=False).vertex_normals.astype(np.float32)

DIMS = dict(spine=0.55, neck=0.07, headRadius=0.12, shoulderHalf=0.19, hipHalf=0.10, upperArm=0.28, foreArm=0.25,
            thigh=0.42, shin=0.415, footLength=0.27, ankleHeight=0.085)
P = np.array([0, 0.92, -0.01])
up = np.array([0, 1.0, 0])
nrm = lambda a: a / np.linalg.norm(a)
J = {"pelvis": P, "chest": P + up * DIMS["spine"] * 0.62, "neck": P + up * DIMS["spine"]}
J["head"] = J["neck"] + up * (DIMS["neck"] + DIMS["headRadius"])
for side, s in (("L", 1), ("R", -1)):
    sh = P + up * DIMS["spine"] * 0.9 + np.array([s * DIMS["shoulderHalf"], 0, 0])
    wrist = np.array([s * 0.432, 0.928, 0.037])
    a = nrm(wrist - sh)
    J["shoulder" + side] = sh; J["elbow" + side] = sh + a * DIMS["upperArm"]; J["hand" + side] = J["elbow" + side] + a * DIMS["foreArm"]
    hip = P + np.array([s * DIMS["hipHalf"], 0, 0])
    ankle_t = np.array([s * 0.135, DIMS["ankleHeight"], -0.045])
    # rodilla: en la línea medida, a la longitud del muslo
    knee_m = np.array([s * 0.132, 0.50, -0.03])
    k = hip + nrm(knee_m - hip) * DIMS["thigh"]
    an = k + nrm(ankle_t - k) * DIMS["shin"]
    J["hip" + side] = hip; J["knee" + side] = k; J["ankle" + side] = an
    J["toe" + side] = an + nrm(np.array([0, -0.2, 1.0])) * DIMS["footLength"] * 0.75

BONES = ["pelvis", "chest", "head", "upperArmL", "foreArmL", "upperArmR", "foreArmR", "thighL", "shinL", "footL", "thighR", "shinR", "footR"]
B = {b: i for i, b in enumerate(BONES)}
smooth = lambda e0, e1, x: np.clip((x - e0) / (e1 - e0), 0, 1) ** 2 * (3 - 2 * np.clip((x - e0) / (e1 - e0), 0, 1))

def weights(v, pidx):
    n = len(v)
    W = np.zeros((n, len(BONES)), np.float32)
    x, y, z = v[:, 0], v[:, 1], v[:, 2]
    assigned = np.zeros(n, bool)
    # Brazos.
    for side, s in (("L", 1), ("R", -1)):
        sh, el = J["shoulder" + side], J["elbow" + side]
        a = nrm(J["hand" + side] - sh)
        rel = v - sh
        t = rel @ a
        radial = np.linalg.norm(rel - np.outer(t, a), axis=1)
        # El costado del tronco nunca es brazo (si no, el pecho se estira al golpear).
        torso_side = (x * s < 0.205) & (y < 1.37)
        arm = (t > -0.03) & (radial < 0.15) & (x * s > 0.15) & ~torso_side
        fore = smooth(DIMS["upperArm"] - 0.06, DIMS["upperArm"] + 0.05, t)
        sho = smooth(-0.02, 0.07, t)  # mezcla con el pecho en el hombro
        W[arm, B["upperArm" + side]] = (sho * (1 - fore))[arm]
        W[arm, B["foreArm" + side]] = (sho * fore)[arm]
        W[arm, B["chest"]] = (1 - sho)[arm]
        assigned |= arm
    # Piernas.
    for side, s in (("L", 1), ("R", -1)):
        hip, knee, ankle = J["hip" + side], J["knee" + side], J["ankle" + side]
        leg = ~assigned & (y < hip[1] + 0.02) & (x * s >= 0) & (pidx != names.index("photo_colored_wavy_hair_volume"))
        leg &= ~((np.abs(x) < 0.015) & (y > 0.6))  # costura central: queda en la pelvis
        top = smooth(hip[1] - 0.02, hip[1] - 0.16, y)  # 0 en la cadera → 1 abajo
        sh_ = smooth(knee[1] + 0.06, knee[1] - 0.05, y)
        ft = smooth(ankle[1] + 0.03, ankle[1] - 0.03, y)
        W[leg, B["pelvis"]] = (1 - top)[leg]
        W[leg, B["thigh" + side]] = (top * (1 - sh_))[leg]
        W[leg, B["shin" + side]] = (top * sh_ * (1 - ft))[leg]
        W[leg, B["foot" + side]] = (top * sh_ * ft)[leg]
        assigned |= leg
    # Tronco, cuello y cabeza.
    rest = ~assigned
    # Cuello y cabeza giran con la cabeza; la capucha sigue al pecho con un poco de cabeza arriba.
    r = np.sqrt(x ** 2 + (z + 0.02) ** 2)
    headw = np.where(r < 0.12, smooth(1.45, 1.52, y), 0.35 * smooth(1.5, 1.62, y))
    headw = np.where(y > 1.6, 1.0, headw)
    chestw = smooth(0.98, 1.2, y) * (1 - headw)
    W[rest, B["head"]] = headw[rest]
    W[rest, B["chest"]] = chestw[rest]
    W[rest, B["pelvis"]] = (1 - headw - chestw)[rest]
    W /= W.sum(1, keepdims=True)
    # Cuatro huesos como máximo.
    idx = np.argsort(-W, axis=1)[:, :4]
    w = np.take_along_axis(W, idx, 1)
    w /= w.sum(1, keepdims=True)
    return idx.astype(np.uint8), np.round(w * 255).astype(np.uint8)

header = {"bones": BONES, "joints": {k: [round(float(c), 5) for c in v] for k, v in J.items()}, "meshes": []}
blobs = []
off = 0
def push(arr):
    global off
    b = arr.tobytes()
    pad = (-len(b)) % 4
    blobs.append(b + b"\0" * pad)
    o = off; off += len(b) + pad
    return o

for name in ["nico_head", "nico_body"]:
    g = np.load(f"{WORK}/{name}_geo.npz")
    gv, faces, uvs = g["gv"], g["faces"].astype(np.uint16 if len(g["gv"]) < 65536 else np.uint32), g["uvs"].astype(np.float32)
    idx, w = weights(V[gv], part[gv])
    if name == "nico_head":  # el pelo y la cabeza van rígidos con la cabeza (salvo el cuello)
        pass
    m = {"name": name, "vertices": int(len(gv)), "indices": int(faces.size), "index32": bool(faces.dtype == np.uint32)}
    m["position"] = push(V[gv].astype(np.float32))
    m["normal"] = push(np.round(N[gv] * 32767).astype(np.int16))
    m["uv"] = push(np.round(uvs * 65535).astype(np.uint16))
    m["boneIndex"] = push(idx)
    m["boneWeight"] = push(w)
    m["index"] = push(faces)
    header["meshes"].append(m)
    q = 88 if name == "nico_body" else 92
    Image.open(f"{WORK}/{name}.png").convert("RGB").save(f"{OUT}/{name}.jpg", quality=q, optimize=True)

hj = json.dumps(header, separators=(",", ":")).encode()
hj += b" " * ((-len(hj)) % 4)
with open(f"{OUT}/nico.bin", "wb") as fh:
    fh.write(np.array([0x4F43494E, len(hj)], np.uint32).tobytes())
    fh.write(hj)
    for b in blobs: fh.write(b)
print("ok", {k: round(float(np.linalg.norm(J[k])), 3) for k in ["handL", "ankleL"]}, "bytes", 8 + len(hj) + off)
