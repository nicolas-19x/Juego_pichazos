"""Cabeza de ARIANA: geometría de cabeza escaneada (base neutra de web/tools/nico, paso 1) feminizada
(más pequeña, mandíbula más estrecha, mentón algo más largo) y colocada sobre el cuello del modelo de
Ariana; la textura proyecta la foto de alta resolución de su cara alineando ojos y boca."""
import numpy as np, trimesh
from PIL import Image, ImageFilter, ImageEnhance

# Rasgos de la cabeza base (espacio normalizado del paso 1 de NICO).
EYE_Y, MOUTH_Y, EYE_X = 1.629, 1.560, 0.003
P0 = np.array([EYE_X, EYE_Y, -0.005])
# Rasgos de la foto de la cara (textura de 1024 px del GLB de Ariana).
PH_EYE = (516.0, 424.0)   # entre los ojos
PH_IPD = 367.0
PH_MOUTH_Y = 773.0
BASE_IPD = 0.07
HEAD_SCALE = 0.95

def cut_head(V, F, part):
    """Cabeza y cuello de la malla base (sin el volumen de pelo ni la capucha)."""
    x, y, z = V[:, 0], V[:, 1], V[:, 2]
    r = np.sqrt(x ** 2 + (z + 0.01) ** 2)
    keep_v = (part == 0) & (((y > 1.47) & (r < 0.105)) | (y > 1.555))
    keep_f = keep_v[F].all(1)
    sub = F[keep_f]
    used, inv = np.unique(sub, return_inverse=True)
    m = trimesh.Trimesh(V[used], inv.reshape(-1, 3), process=False)
    # Quedarse con el componente más grande (fuera restos del cuello de la sudadera).
    comps = m.split(only_watertight=False)
    m = max(comps, key=lambda c: len(c.faces))
    return m

def feminize(p, eye_target):
    d = (p - P0) * HEAD_SCALE
    d[:, 0] *= 0.93
    below = np.clip(-d[:, 1] / 0.1, 0, 1)
    d[:, 0] *= 1 - 0.1 * below ** 2           # mandíbula y mentón más finos
    low = d[:, 1] < -0.062
    d[low, 1] = -0.062 + (d[low, 1] + 0.062) * 1.12  # mentón algo más largo
    return eye_target + d

def photo_coords(pn):
    """Coordenadas en la foto de un punto de la cabeza base (sin deformar)."""
    kx = PH_IPD / BASE_IPD
    ky = (PH_MOUTH_Y - PH_EYE[1]) / (EYE_Y - MOUTH_Y)
    px = PH_EYE[0] + (pn[:, 0] - EYE_X) * kx
    py = PH_EYE[1] + (EYE_Y - pn[:, 1]) * ky
    return px, py

def load_photo(path):
    im = Image.open(path).convert("RGBA")
    rgb = im.convert("RGB").filter(ImageFilter.UnsharpMask(radius=2, percent=70, threshold=2))
    rgb = ImageEnhance.Contrast(rgb).enhance(1.06)
    a = np.asarray(im)[:, :, 3].astype(np.float32) / 255
    return np.asarray(rgb).astype(np.float32) / 255, a

def load_base_head(glb_path, target_tris=16000):
    """Cabeza base a resolución completa, normalizada como el paso 1 de NICO (1,78 m, pies en y=0)."""
    import pyfqmr
    sc = trimesh.load(glb_path)
    parts = []
    for name, g in sc.geometry.items():
        T = sc.graph.get(name)[0]
        parts.append((name, trimesh.transformations.transform_points(g.vertices, T), np.asarray(g.faces)))
    allv = np.vstack([p[1] for p in parts])
    lo, hi = allv.min(0), allv.max(0)
    s = 1.78 / (hi[1] - lo[1])
    feet = allv[allv[:, 1] < lo[1] + 0.1 * (hi[1] - lo[1])]
    off = np.array([feet[:, 0].mean(), lo[1], feet[:, 2].mean()])
    name, v, f = next(p for p in parts if p[0] == "Nico_body_clothing_vertex_color")
    v = (v - off) * s
    m = cut_head(v, f, np.zeros(len(v), np.int16))
    simp = pyfqmr.Simplify()
    simp.setMesh(m.vertices, m.faces)
    simp.simplify_mesh(target_count=target_tris, aggressiveness=4, preserve_border=True, verbose=0)
    nv, nf, _ = simp.getMesh()
    m = fill_small_holes(trimesh.Trimesh(nv, nf, process=False))
    # Cuero cabelludo suave: el escaneo tenía mechones en las sienes que asomaban como picos.
    sm = m.copy()
    trimesh.smoothing.filter_taubin(sm, lamb=0.5, nu=-0.53, iterations=25)
    w = _smooth(EYE_Y + 0.045, EYE_Y + 0.085, m.vertices[:, 1])[:, None]
    m.vertices = m.vertices * (1 - w) + sm.vertices * w
    return m

def fill_small_holes(m, max_perimeter=0.16):
    """Cierra los agujeros pequeños (la boca abierta del escaneo); deja abierto el corte del cuello."""
    import networkx as nx
    edges = m.edges_sorted
    uniq, counts = np.unique(edges, axis=0, return_counts=True)
    border = uniq[counts == 1]
    g = nx.Graph()
    g.add_edges_from(border.tolist())
    V = list(m.vertices)
    F = list(m.faces)
    for comp in nx.connected_components(g):
        sub = g.subgraph(comp)
        try:
            cyc = [e[0] for e in nx.find_cycle(sub)]
        except nx.NetworkXNoCycle:
            continue
        pts = m.vertices[cyc]
        per = np.linalg.norm(np.roll(pts, -1, 0) - pts, axis=1).sum()
        if per > max_perimeter:
            continue
        c = len(V)
        V.append(pts.mean(0))
        for a, b in zip(cyc, cyc[1:] + cyc[:1]):
            F.append([a, b, c])
    out = trimesh.Trimesh(np.array(V), np.array(F), process=False)
    trimesh.repair.fix_normals(out)
    return out

def _smooth(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)

def bake_head(base: "trimesh.Trimesh", photo_path, eye_target, size=2048):
    """UV (xatlas) + textura: foto proyectada de frente donde la cara mira a la cámara; piel y pelo
    del mismo tono en el resto. Devuelve (vértices deformados, caras, uvs, imagen, normales)."""
    import xatlas
    from scipy import ndimage
    photo, alpha = load_photo(photo_path)
    H, W, _ = photo.shape
    skin = np.median(np.vstack([photo[600:700, 260:340].reshape(-1, 3), photo[600:700, 690:770].reshape(-1, 3)]), 0)
    hair = np.array([0.085, 0.068, 0.062])
    Vb = base.vertices.astype(np.float32)
    Nb = base.vertex_normals.astype(np.float32)
    atlas = xatlas.Atlas()
    atlas.add_mesh(Vb, base.faces.astype(np.uint32))
    po = xatlas.PackOptions(); po.resolution = size; po.padding = 6; po.bilinear = True
    atlas.generate(pack_options=po)
    vmap, faces, uvs = atlas[0]
    P, N = Vb[vmap], Nb[vmap]
    tex = np.zeros((size, size, 3), np.float32); filled = np.zeros((size, size), bool)
    k = 16
    ws = np.array([(a / k, b / k, (k - a - b) / k) for a in range(k + 1) for b in range(k + 1 - a)], np.float32)
    for w in ws:
        wb = w[None, :, None]
        uv = (uvs[faces] * wb).sum(1); p = (P[faces] * wb).sum(1); n = (N[faces] * wb).sum(1)
        n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
        px, py = photo_coords(p)
        inside = (px >= 0) & (px < W - 1) & (py >= 0) & (py < H - 1)
        xi = np.clip(px.astype(int), 0, W - 2); yi = np.clip(py.astype(int), 0, H - 2)
        fx = (px - xi)[:, None]; fy = (py - yi)[:, None]
        col = photo[yi, xi] * (1 - fx) * (1 - fy) + photo[yi, xi + 1] * fx * (1 - fy) + photo[yi + 1, xi] * (1 - fx) * fy + photo[yi + 1, xi + 1] * fx * fy
        a = alpha[yi, xi]
        wgt = _smooth(0.2, 0.55, n[:, 2]) * a * inside
        x, y, z = p[:, 0], p[:, 1], p[:, 2]
        hairy = np.maximum.reduce([_smooth(1.655, 1.69, y), _smooth(-0.0, -0.05, z) * _smooth(1.56, 1.6, y),
                                   _smooth(0.075, 0.095, np.abs(x)) * _smooth(1.6, 1.64, y)])
        neck = _smooth(1.53, 1.49, y)
        fb = skin[None, :] * (1 - 0.18 * neck[:, None])
        fb = fb * (1 - hairy[:, None]) + hair[None, :] * hairy[:, None]
        c = col * wgt[:, None] + fb * (1 - wgt[:, None])
        ux = np.clip((uv[:, 0] * size).astype(int), 0, size - 1); uy = np.clip(((1 - uv[:, 1]) * size).astype(int), 0, size - 1)
        tex[uy, ux] = c; filled[uy, ux] = True
    idx = ndimage.distance_transform_edt(~filled, return_distances=False, return_indices=True)
    tex = tex[idx[0], idx[1]]
    img = Image.fromarray(np.clip(tex * 255, 0, 255).astype(np.uint8))
    Vd = feminize(P.astype(np.float64), eye_target)
    md = trimesh.Trimesh(Vd, faces, process=False)
    return Vd, faces, uvs, img, md.vertex_normals
