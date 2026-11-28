"""Paso 1: carga el GLB, normaliza (pies en y=0, altura 1.78 m, frente +Z) y reduce polígonos."""
import sys, numpy as np, trimesh, pyfqmr
from scipy.spatial import cKDTree

SRC, OUT = sys.argv[1], sys.argv[2]
HEIGHT = 1.78
sc = trimesh.load(SRC)
parts = []
for name, g in sc.geometry.items():
    T = sc.graph.get(name)[0] if name in sc.graph.nodes else np.eye(4)
    v = trimesh.transformations.transform_points(g.vertices, T)
    c = np.asarray(g.visual.vertex_colors)[:, :3].astype(np.float32) / 255
    parts.append((name, v, np.asarray(g.faces), c))
allv = np.vstack([p[1] for p in parts])
lo, hi = allv.min(0), allv.max(0)
s = HEIGHT / (hi[1] - lo[1])
feet = allv[allv[:, 1] < lo[1] + 0.1 * (hi[1] - lo[1])]
off = np.array([feet[:, 0].mean(), lo[1], feet[:, 2].mean()])

def norm(v):
    return (v - off) * s

out_v, out_f, out_c, out_part = [], [], [], []
o = 0
for pi, (name, v, f, c) in enumerate(parts):
    v = norm(v)
    target = {"Nico_body_clothing_vertex_color": 70000, "photo_colored_wavy_hair_volume": 6000}.get(name)
    if target and len(f) > target:
        simp = pyfqmr.Simplify()
        simp.setMesh(v, f)
        simp.simplify_mesh(target_count=target, aggressiveness=5, preserve_border=True, verbose=0)
        nv, nf, _ = simp.getMesh()
        idx = cKDTree(v).query(nv, k=4)[1]
        nc = c[idx].mean(1)
        v, f, c = nv, nf, nc
    out_v.append(v); out_f.append(f + o); out_c.append(c); out_part += [pi] * len(v); o += len(v)
    print(f"{name}: {len(v)} vértices, {len(f)} triángulos")
np.savez(OUT, v=np.vstack(out_v).astype(np.float32), f=np.vstack(out_f).astype(np.int32), c=np.vstack(out_c).astype(np.float32),
         part=np.array(out_part, np.int16), names=np.array([p[0] for p in parts]))
V = np.vstack(out_v)
print("total", len(V), "bbox", V.min(0), V.max(0))
