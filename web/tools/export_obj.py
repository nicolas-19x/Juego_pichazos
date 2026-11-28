"""Exporta los modelos con piel (nico.bin / ariana.bin) a OBJ + MTL + texturas, listos para subir a Mixamo
u otro auto-rigger. Salida: un ZIP por personaje. Las mallas con color de vértice y sin UV (corpiño de
ARIANA) se desenvuelven con xatlas y se hornean en una textura.

Uso: python3 export_obj.py <carpeta de assets> <carpeta de salida>
"""
import json, os, sys, zipfile
import numpy as np
from PIL import Image

ASSETS, OUT = sys.argv[1:3]
os.makedirs(OUT, exist_ok=True)


def read_bin(path):
    raw = open(path, "rb").read()
    magic, jl = np.frombuffer(raw[:8], np.uint32)
    assert magic == 0x4F43494E
    head = json.loads(raw[8:8 + jl])
    base = 8 + int(jl)
    meshes = []
    for m in head["meshes"]:
        n = m["vertices"]
        at = lambda k: base + m[k]
        pos = np.frombuffer(raw, np.float32, n * 3, at("position")).reshape(n, 3)
        nor = np.frombuffer(raw, np.int16, n * 3, at("normal")).reshape(n, 3) / 32767.0
        uv = np.frombuffer(raw, np.uint16, n * 2, at("uv")).reshape(n, 2) / 65535.0
        idt = np.uint32 if m.get("index32") else np.uint16
        idx = np.frombuffer(raw, idt, m["indices"], at("index")).reshape(-1, 3).astype(np.int64)
        col = np.frombuffer(raw, np.uint8, n * 4, at("color")).reshape(n, 4)[:, :3] if "color" in m else None
        meshes.append(dict(name=m["name"], pos=pos, nor=nor, uv=uv, idx=idx, col=col, mat=m.get("mat")))
    return meshes


def bake_vertex_colors(m, size=1024, path=None):
    import xatlas
    atlas = xatlas.Atlas()
    atlas.add_mesh(m["pos"], m["idx"].astype(np.uint32))
    po = xatlas.PackOptions(); po.resolution = size; po.padding = 4
    atlas.generate(pack_options=po)
    vmap, faces, uvs = atlas[0]
    col = m["col"][vmap].astype(np.float32)
    img = np.zeros((size, size, 3), np.float32); fill = np.zeros((size, size), bool)
    k = 12
    for a in range(k + 1):
        for b in range(k + 1 - a):
            w = np.array([a, b, k - a - b], np.float32) / k
            uv = (uvs[faces] * w[None, :, None]).sum(1)
            c = (col[faces] * w[None, :, None]).sum(1)
            x = np.clip((uv[:, 0] * size).astype(int), 0, size - 1); y = np.clip(((1 - uv[:, 1]) * size).astype(int), 0, size - 1)
            img[y, x] = c; fill[y, x] = True
    from scipy import ndimage
    idx = ndimage.distance_transform_edt(~fill, return_distances=False, return_indices=True)
    Image.fromarray(img[idx[0], idx[1]].astype(np.uint8)).save(path, quality=92)
    return dict(m, pos=m["pos"][vmap], nor=m["nor"][vmap], uv=uvs, idx=faces.astype(np.int64), col=None)


def export(name, binfile, textures):
    work = os.path.join(OUT, name)
    os.makedirs(work, exist_ok=True)
    meshes = read_bin(os.path.join(ASSETS, binfile))
    mtl, obj = [], [f"mtllib {name}.mtl", f"o {name}"]
    off = 0
    used = set()
    for m in meshes:
        spec = m["mat"] or {}
        tex = spec.get("tex") or (m["name"] if m["name"] in textures else None)
        mname = m["name"]
        if tex:
            src = textures[tex]
            dst = os.path.join(work, os.path.basename(src))
            Image.open(src).convert("RGB").save(dst, quality=92)
            mtl += [f"newmtl {mname}", "Ka 1 1 1", "Kd 1 1 1", "Ks 0.1 0.1 0.1", f"map_Kd {os.path.basename(src)}", ""]
        elif m["col"] is not None:
            tpath = os.path.join(work, f"{mname}_color.jpg")
            m = bake_vertex_colors(m, path=tpath)
            mtl += [f"newmtl {mname}", "Ka 1 1 1", "Kd 1 1 1", "Ks 0.4 0.3 0.2", f"map_Kd {mname}_color.jpg", ""]
        else:
            r, g, b = spec.get("color", [0.6, 0.6, 0.6])
            mtl += [f"newmtl {mname}", f"Ka {r:.3f} {g:.3f} {b:.3f}", f"Kd {r:.3f} {g:.3f} {b:.3f}", "Ks 0.2 0.2 0.2", ""]
        obj.append(f"g {mname}")
        obj.append(f"usemtl {mname}")
        obj += [f"v {x:.5f} {y:.5f} {z:.5f}" for x, y, z in m["pos"]]
        obj += [f"vt {u:.5f} {v:.5f}" for u, v in m["uv"]]
        obj += [f"vn {x:.4f} {y:.4f} {z:.4f}" for x, y, z in m["nor"]]
        for a, b, c in m["idx"] + 1 + off:
            obj.append(f"f {a}/{a}/{a} {b}/{b}/{b} {c}/{c}/{c}")
        off += len(m["pos"])
    open(os.path.join(work, f"{name}.obj"), "w").write("\n".join(obj) + "\n")
    open(os.path.join(work, f"{name}.mtl"), "w").write("\n".join(mtl) + "\n")
    zpath = os.path.join(OUT, f"{name}_mixamo.zip")
    with zipfile.ZipFile(zpath, "w", zipfile.ZIP_DEFLATED) as z:
        for f in os.listdir(work):
            z.write(os.path.join(work, f), f)
    print(name, "→", zpath, round(os.path.getsize(zpath) / 1e6, 1), "MB,", sum(len(m["pos"]) for m in meshes), "vértices")


A = ASSETS
export("Nico", "nico/nico.bin", {"nico_head": f"{A}/nico/nico_head.jpg", "nico_body": f"{A}/nico/nico_body.jpg"})
export("Ariana", "ariana/ariana.bin", {"ariana_head": f"{A}/ariana/ariana_head.jpg", "ariana_hair": f"{A}/ariana/ariana_hair.jpg", "ariana_skirt": f"{A}/ariana/ariana_skirt.jpg"})
