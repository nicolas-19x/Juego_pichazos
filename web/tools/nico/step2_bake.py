"""Paso 2: desenvuelve UV (xatlas) y hornea texturas combinando los colores de vértice del modelo con
las imágenes de referencia de frente y espalda proyectadas (más detalle en cara, pelo y sudadera)."""
import sys, numpy as np, trimesh, xatlas
from PIL import Image
from scipy import ndimage

MESH, FRONT, BACK, OUTDIR = sys.argv[1:5]
d = np.load(MESH)
V, F, C, part = d["v"], d["f"], d["c"], d["part"]
names = list(d["names"])
mesh = trimesh.Trimesh(V, F, process=False)
N = mesh.vertex_normals.astype(np.float32)

# Limpieza de colores del modelo original:
# - manchas color piel en la capucha y los hombros → azul marino de la sudadera;
# - laterales y parte alta de la cabeza → pelo (el modelo los tenía calvos).
C = C.copy()
x, y, z = V[:, 0], V[:, 1], V[:, 2]
skinlike = (C[:, 0] > C[:, 2] + 0.12) & (C[:, 1] > 0.25) & (C[:, 0] > 0.4)
hands = (np.abs(x) > 0.33) & (y < 1.02)
torso = (part == 0) & (y < 1.53) & ~hands
neck = (np.abs(x) < 0.075) & (z > -0.07) & (z < 0.09) & (y > 1.44)
C[torso & skinlike & ~neck] = [0.11, 0.13, 0.27]
legs = (part == 0) & (y < 0.86) & (y > 0.13) & (np.abs(x) < 0.3)
lum = C.mean(1)
C[legs & (lum > 0.32)] = [0.1, 0.12, 0.24]
head = (part == 0) & (y >= 1.53) & (np.abs(x) < 0.15)
nz = N[:, 2]
hairy = head & ((y > 1.665) | ((nz < -0.25) & (y > 1.575)) | ((nz < 0.3) & (np.abs(x) > 0.065) & (y > 1.648)))
C[hairy] = [0.07, 0.06, 0.06]

# Proyecciones (ajustadas superponiendo la silueta del modelo a cada imagen).
PROJ = {
    "front": dict(img=FRONT, cx=383, sx=717, cy=1330, sy=717, sign=1),
    "back": dict(img=BACK, cx=346, sx=505, cy=1290, sy=505, sign=-1),
}

def load_ref(path):
    im = np.asarray(Image.open(path).convert("RGB")).astype(np.float32)
    bg = np.concatenate([im[:, :30], im[:, -30:]], 1).mean(1, keepdims=True)
    mask = np.abs(im - bg).sum(2) > 45
    mask = ndimage.binary_erosion(ndimage.binary_fill_holes(mask), iterations=6)
    return im, mask

def samples(tri, k):
    out = []
    for a in range(k + 1):
        for b in range(k + 1 - a):
            out.append((a / k, b / k, (k - a - b) / k))
    return np.array(out, np.float32)

def depth_map(pr, H, W):
    """Profundidad vista desde la cámara de la proyección (para no pintar zonas tapadas)."""
    s = pr["sign"]
    z = np.full((H, W), -1e9, np.float32)
    tri = V[F]
    for w in samples(None, 8):
        p = (tri * w[None, :, None]).sum(1)
        x = (pr["cx"] + s * p[:, 0] * pr["sx"]).astype(int)
        y = (pr["cy"] - p[:, 1] * pr["sy"]).astype(int)
        ok = (x >= 0) & (x < W) & (y >= 0) & (y < H)
        np.maximum.at(z, (y[ok], x[ok]), s * p[ok, 2])
    return ndimage.grey_dilation(z, size=3)

refs = {}
for k, pr in PROJ.items():
    im, mask = load_ref(pr["img"])
    refs[k] = (im, mask, depth_map(pr, *mask.shape))

def project(k, p, n):
    pr = PROJ[k]; im, mask, depth = refs[k]; s = pr["sign"]
    H, W = mask.shape
    x = pr["cx"] + s * p[:, 0] * pr["sx"]
    y = pr["cy"] - p[:, 1] * pr["sy"]
    xi = np.clip(x.astype(int), 0, W - 1); yi = np.clip(y.astype(int), 0, H - 1)
    inside = (x >= 0) & (x < W - 1) & (y >= 0) & (y < H - 1)
    vis = inside & mask[yi, xi] & (s * p[:, 2] > depth[yi, xi] - 0.025)
    facing = np.clip((s * n[:, 2] - 0.25) / 0.35, 0, 1)
    w = facing * vis
    # Bilineal.
    x0 = np.clip(np.floor(x).astype(int), 0, W - 2); y0 = np.clip(np.floor(y).astype(int), 0, H - 2)
    fx = (x - x0)[:, None]; fy = (y - y0)[:, None]
    col = (im[y0, x0] * (1 - fx) * (1 - fy) + im[y0, x0 + 1] * fx * (1 - fy) + im[y0 + 1, x0] * (1 - fx) * fy + im[y0 + 1, x0 + 1] * fx * fy) / 255
    return col, w

def bake(face_ids, size, name):
    sub_f = F[face_ids]
    used, inv = np.unique(sub_f, return_inverse=True)
    lf = inv.reshape(-1, 3).astype(np.uint32)
    lv = V[used]
    atlas = xatlas.Atlas()
    atlas.add_mesh(lv, lf)
    po = xatlas.PackOptions(); po.resolution = size; po.padding = 4; po.bilinear = True
    atlas.generate(pack_options=po)
    vmap, faces, uvs = atlas[0]
    gv = used[vmap]  # índice global de cada vértice nuevo
    tex = np.zeros((size, size, 3), np.float32); filled = np.zeros((size, size), bool)
    P, Nn, Cc = V[gv], N[gv], C[gv]
    ws = samples(None, 14)
    for i0 in range(0, len(faces), 8000):
        fc = faces[i0:i0 + 8000]
        for w in ws:
            wb = w[None, :, None]
            uv = (uvs[fc] * wb).sum(1); p = (P[fc] * wb).sum(1); n = (Nn[fc] * wb).sum(1); c = (Cc[fc] * wb).sum(1)
            n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
            cf, wf = project("front", p, n); cb, wbk = project("back", p, n)
            tot = wf + wbk
            base = np.clip(1 - tot, 0, 1)[:, None]
            col = (cf * wf[:, None] + cb * wbk[:, None] + c * base) / np.maximum(1, tot)[:, None] if True else c
            x = np.clip((uv[:, 0] * size).astype(int), 0, size - 1); y = np.clip(((1 - uv[:, 1]) * size).astype(int), 0, size - 1)
            tex[y, x] = col; filled[y, x] = True
    # Relleno de bordes (evita costuras con el filtrado).
    idx = ndimage.distance_transform_edt(~filled, return_distances=False, return_indices=True)
    tex = tex[idx[0], idx[1]]
    Image.fromarray(np.clip(tex * 255, 0, 255).astype(np.uint8)).save(f"{OUTDIR}/{name}.png")
    np.savez(f"{OUTDIR}/{name}_geo.npz", gv=gv, faces=faces, uvs=uvs)
    print(name, "vértices", len(gv), "triángulos", len(faces), "cobertura", filled.mean().round(3))

cent = V[F].mean(1)
hair = names.index("photo_colored_wavy_hair_volume")
is_head = (part[F[:, 0]] == hair) | ((cent[:, 1] > 1.53) & (np.abs(cent[:, 0]) < 0.14) & (part[F[:, 0]] == 0))
bake(np.where(is_head)[0], 1024, "nico_head")
bake(np.where(~is_head)[0], 2048, "nico_body")
