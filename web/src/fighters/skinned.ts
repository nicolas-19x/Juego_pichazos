/**
 * Cuerpo con piel (modelo escaneado con esqueleto): lo usa NICO. Lo mueve exactamente el mismo
 * animador procedural que a los demás (poses → solvePose → articulaciones); aquí cada articulación
 * se convierte en la matriz de un hueso y la GPU deforma la malla (skinning de 4 huesos por vértice).
 *
 * Datos (web/src/assets/<id>, generados por web/tools/<id>): <id>.bin con cabecera JSON
 * (huesos, articulaciones de la pose de referencia, mallas con su material) y texturas JPG.
 * ARIANA añade un hueso de falda (vuelo en giros y vaivén al moverse), colores de vértice
 * (fruncido del corpiño), lentejuelas que centellean y gemas de la tiara que brillan.
 */
import {
  Bone, Color3, DynamicTexture, Matrix, Mesh, MeshBuilder, Quaternion, Scene, Skeleton, StandardMaterial, Texture, TransformNode, Vector3, VertexBuffer, VertexData,
  type ShadowGenerator,
} from "@babylonjs/core";
import binUrl from "../assets/nico/nico.bin?url";
import headTexUrl from "../assets/nico/nico_head.jpg?url";
import bodyTexUrl from "../assets/nico/nico_body.jpg?url";
import arianaBinUrl from "../assets/ariana/ariana.bin?url";
import arianaHeadUrl from "../assets/ariana/ariana_head.jpg?url";
import arianaHairUrl from "../assets/ariana/ariana_hair.jpg?url";
import arianaSkirtUrl from "../assets/ariana/ariana_skirt.jpg?url";
import type { CharacterBody, Limb } from "./moves";
import { solvePose, type Joints, type Pose, type V3 } from "./pose";
import type { RagdollSegment } from "./rig";
import { Paddle } from "./paddle";
import { weaponFrame } from "./weapon";

interface MeshData {
  name: string;
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
  indices: Uint16Array | Uint32Array;
  boneIdx: Float32Array;
  boneW: Float32Array;
  colors: Float32Array | null;
  mat: MatSpec | null;
}

/** Material de una malla (cabecera del .bin). Sin él, textura con el nombre de la malla. */
interface MatSpec {
  tex?: string;
  color?: [number, number, number];
  spec?: [number, number, number];
  power?: number;
  /** Autoiluminación con la propia textura (0..1). */
  glow?: number;
  twoSided?: boolean;
  metal?: boolean;
  glitter?: boolean;
  gem?: boolean;
}

interface SkinnedAsset {
  bones: string[];
  joints: Record<string, [number, number, number]>;
  meshes: MeshData[];
  textures: Record<string, string>;
}

const ASSETS: Record<string, { bin: string; textures: Record<string, string> }> = {
  nico: { bin: binUrl, textures: { nico_head: headTexUrl, nico_body: bodyTexUrl } },
  ariana: { bin: arianaBinUrl, textures: { ariana_head: arianaHeadUrl, ariana_hair: arianaHairUrl, ariana_skirt: arianaSkirtUrl } },
};
const cache = new Map<string, SkinnedAsset>();

/** Carga y decodifica los modelos con piel (una vez, antes de crear el juego). */
export async function loadSkinnedAssets(): Promise<void> {
  for (const [id, a] of Object.entries(ASSETS)) {
    if (cache.has(id)) continue;
    const buf = await (await fetch(a.bin)).arrayBuffer();
    cache.set(id, { ...parseBin(buf), textures: a.textures });
  }
}

function parseBin(buf: ArrayBuffer): Omit<SkinnedAsset, "textures"> {
  const head = new Uint32Array(buf, 0, 2);
  if (head[0] !== 0x4f43494e) throw new Error("nico.bin: formato desconocido");
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, head[1])));
  const base = 8 + head[1];
  const meshes: MeshData[] = json.meshes.map((m: Record<string, number | string | boolean>) => {
    const n = m.vertices as number;
    const at = (key: string) => base + (m[key] as number);
    const nrm = new Int16Array(buf, at("normal"), n * 3);
    const uv = new Uint16Array(buf, at("uv"), n * 2);
    const bi = new Uint8Array(buf, at("boneIndex"), n * 4);
    const bw = new Uint8Array(buf, at("boneWeight"), n * 4);
    return {
      name: m.name as string,
      positions: new Float32Array(buf.slice(at("position"), at("position") + n * 12)),
      normals: Float32Array.from(nrm, (x) => x / 32767),
      uvs: Float32Array.from(uv, (x) => x / 65535),
      indices: m.index32 ? new Uint32Array(buf.slice(at("index"), at("index") + (m.indices as number) * 4)) : new Uint16Array(buf.slice(at("index"), at("index") + (m.indices as number) * 2)),
      boneIdx: Float32Array.from(bi),
      boneW: Float32Array.from(bw, (x) => x / 255),
      colors: m.color !== undefined ? Float32Array.from(new Uint8Array(buf, at("color"), n * 4), (x) => x / 255) : null,
      mat: (m.mat as unknown as MatSpec) ?? null,
    };
  });
  // El GLB de origen usa caras en sentido antihorario (glTF); Babylon, también en modo diestro,
  // toma el horario como cara frontal: se invierte el orden para no ver el interior de la malla.
  for (const m of meshes) {
    const ix = m.indices;
    for (let i = 0; i < ix.length; i += 3) {
      const t = ix[i + 1];
      ix[i + 1] = ix[i + 2];
      ix[i + 2] = t;
    }
  }
  return { bones: json.bones, joints: json.joints, meshes };
}

// ------------------------------------------------------------------ Marcos de los huesos

const v = (p: V3): Vector3 => new Vector3(p.x, p.y, p.z);

interface BendState {
  armL: Vector3 | null;
  armR: Vector3 | null;
  legL: Vector3 | null;
  legR: Vector3 | null;
}

/** Matriz de un marco (filas: ejes x, y, z y origen; convención de Babylon). */
function frameMatrix(x: Vector3, y: Vector3, z: Vector3, o: Vector3, out: Matrix): Matrix {
  Matrix.FromValuesToRef(x.x, x.y, x.z, 0, y.x, y.y, y.z, 0, z.x, z.y, z.z, 0, o.x, o.y, o.z, 1, out);
  return out;
}

function axesMatrix(frame: [V3, V3, V3], o: V3, out: Matrix): Matrix {
  const y = v(frame[1]).normalize();
  const x0 = v(frame[0]);
  const x = x0.subtract(y.scale(Vector3.Dot(x0, y))).normalize();
  const z = Vector3.Cross(x, y).normalize();
  return frameMatrix(x, y, z, v(o), out);
}

/**
 * Normal del plano de flexión de un miembro (codo o rodilla). Con el miembro estirado el plano
 * no está definido: se conserva el del fotograma anterior (o uno de referencia) para que no gire.
 */
function bendNormal(a: Vector3, b: Vector3, c: Vector3, prev: Vector3 | null, ref: Vector3, straight = false): Vector3 {
  const u = b.subtract(a).normalize();
  const f = c.subtract(b).normalize();
  const n = Vector3.Cross(u, f);
  const s = n.length();
  const fallback = (prev ?? Vector3.Cross(u, ref)).clone();
  // Quitar la componente a lo largo del hueso.
  fallback.subtractInPlace(u.scale(Vector3.Dot(fallback, u)));
  if (fallback.lengthSquared() < 1e-8) fallback.copyFrom(Vector3.Cross(u, ref.add(new Vector3(0.3, 0.1, 0))));
  fallback.normalize();
  if (straight || s < 0.04) return fallback;
  n.scaleInPlace(1 / s);
  // Transición suave cerca de la extensión completa.
  const k = Math.min(1, (s - 0.04) / 0.12);
  return Vector3.Lerp(fallback, n, k).normalize();
}

function limbMatrices(a: Vector3, b: Vector3, c: Vector3, n: Vector3, out1: Matrix, out2: Matrix): void {
  for (const [from, to, out] of [[a, b, out1], [b, c, out2]] as const) {
    const y = to.subtract(from).normalize();
    const x = n.subtract(y.scale(Vector3.Dot(n, y))).normalize();
    const z = Vector3.Cross(x, y).normalize();
    frameMatrix(x, y, z, from, out);
  }
}

function footMatrix(ankle: Vector3, toe: Vector3, right: Vector3, out: Matrix): void {
  const y = toe.subtract(ankle).normalize();
  let x = Vector3.Cross(Vector3.Up(), y);
  if (x.lengthSquared() < 1e-6) x = right.clone();
  x.normalize();
  const z = Vector3.Cross(x, y).normalize();
  frameMatrix(x, y, z, ankle, out);
}

const BONE_ORDER = ["pelvis", "chest", "head", "upperArmL", "foreArmL", "upperArmR", "foreArmR", "thighL", "shinL", "footL", "thighR", "shinR", "footR", "skirt"];

/** Estado dinámico de la falda: vuelo (escala radial) y vaivén (inclinación) respecto a la pelvis. */
interface SkirtState {
  flare: number;
  tiltX: number;
  tiltZ: number;
}

/**
 * Matrices de los huesos (en el orden de BONE_ORDER) para unas articulaciones. El hueso de falda
 * (índice 13, si existe) es el marco de la pelvis con vuelo radial e inclinación.
 */
function boneMatrices(j: Joints, st: BendState, out: Matrix[], bind = false, skirt: SkirtState | null = null): void {
  axesMatrix(j.pelvisFrame, j.pelvis, out[0]);
  axesMatrix(j.chestFrame, j.chest, out[1]);
  // La cabeza gira algo menos respecto al pecho que en los cuerpos de piezas: el cuello y la capucha
  // del modelo no admiten giros grandes sin atravesarse.
  const hf = j.headFrame.map((a, i) => {
    const c = j.chestFrame[i];
    return { x: c.x + (a.x - c.x) * 0.6, y: c.y + (a.y - c.y) * 0.6, z: c.z + (a.z - c.z) * 0.6 };
  }) as [V3, V3, V3];
  axesMatrix(hf, j.neck, out[2]);
  const chestFwd = v(j.chestFrame[2]);
  const pelvisBack = v(j.pelvisFrame[2]).scale(-1);
  for (const [side, i] of [["L", 3], ["R", 5]] as const) {
    const s = v(j[`shoulder${side}`]);
    const e = v(j[`elbow${side}`]);
    const h = v(j[`hand${side}`]);
    const key = side === "L" ? "armL" : "armR";
    const n = bendNormal(s, e, h, st[key], chestFwd, bind);
    st[key] = n;
    limbMatrices(s, e, h, n, out[i], out[i + 1]);
  }
  for (const [side, i] of [["L", 7], ["R", 10]] as const) {
    const hip = v(j[`hip${side}`]);
    const k = v(j[`knee${side}`]);
    const a = v(j[`ankle${side}`]);
    const key = side === "L" ? "legL" : "legR";
    const n = bendNormal(hip, k, a, st[key], pelvisBack, bind);
    st[key] = n;
    limbMatrices(hip, k, a, n, out[i], out[i + 1]);
    footMatrix(a, v(j[`toe${side}`]), v(j.pelvisFrame[0]), out[i + 2]);
  }
  if (out.length > 13) {
    const s = skirt ?? { flare: 0, tiltX: 0, tiltZ: 0 };
    // En el espacio de la pelvis: escala radial (x, z) y una ligera inclinación del bajo.
    const local = Matrix.Scaling(1 + s.flare, 1 - 0.25 * s.flare, 1 + s.flare)
      .multiply(Matrix.RotationX(s.tiltX))
      .multiply(Matrix.RotationZ(s.tiltZ));
    local.multiplyToRef(out[0], out[13]);
  }
}

/** Textura de destellos (lentejuelas): puntos brillantes dispersos sobre negro, para sumar como emisión. */
function glitterTexture(scene: Scene): DynamicTexture {
  const size = 256;
  const tex = new DynamicTexture("glitter", { width: size, height: size }, scene, true);
  const ctx = tex.getContext() as CanvasRenderingContext2D;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, size, size);
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 420; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const r = 0.6 + rnd() * 1.4;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 2.5);
    g.addColorStop(0, "rgba(255,240,200,1)");
    g.addColorStop(0.4, "rgba(255,200,110,0.6)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r * 3, y - r * 3, r * 6, r * 6);
  }
  tex.update();
  tex.wrapU = Texture.WRAP_ADDRESSMODE;
  tex.wrapV = Texture.WRAP_ADDRESSMODE;
  return tex;
}

/** Articulaciones de la pose de referencia (pose A del modelo), con los ejes del tronco sin girar. */
function bindJoints(asset: SkinnedAsset): Joints {
  const p = (k: string): V3 => {
    const a = asset.joints[k];
    return { x: a[0], y: a[1], z: a[2] };
  };
  const I: [V3, V3, V3] = [{ x: 1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: 1 }];
  return {
    pelvis: p("pelvis"), chest: p("chest"), neck: p("neck"), head: p("head"),
    shoulderL: p("shoulderL"), shoulderR: p("shoulderR"), elbowL: p("elbowL"), elbowR: p("elbowR"), handL: p("handL"), handR: p("handR"),
    hipL: p("hipL"), hipR: p("hipR"), kneeL: p("kneeL"), kneeR: p("kneeR"), ankleL: p("ankleL"), ankleR: p("ankleR"), toeL: p("toeL"), toeR: p("toeR"),
    chestFrame: I, pelvisFrame: I, headFrame: I,
  };
}

// ------------------------------------------------------------------ Rig

export class SkinnedRig {
  readonly root: TransformNode;
  readonly allMeshes: Mesh[] = [];
  readonly ends: Record<"handL" | "handR" | "footL" | "footR", TransformNode>;
  joints: Joints | null = null;
  private readonly skeleton: Skeleton;
  private readonly bones: Bone[];
  private readonly bindMatrices: Matrix[];
  private readonly scene: Scene;
  /** Imágenes residuales (ecos de luz / estelas de velocidad) que se desvanecen. */
  private readonly ghosts: { root: TransformNode; meshes: Mesh[]; skel: Skeleton; mat: StandardMaterial; life: number; maxLife: number; alpha: number }[] = [];
  /** Estado potenciado (Pala ardiente / Eco dorado) y especial EX en curso: suben el brillo de arma y manos. */
  private burst = false;
  private ex = false;
  private readonly mats: StandardMaterial[] = [];
  private readonly baseEmissive: Color3[] = [];
  private readonly matrices: Matrix[];
  private readonly bend: BendState = { armL: null, armR: null, legL: null, legR: null };
  /** Mallas que pueden brillar con la capa de brillo (gemas, orbes de energía). */
  readonly glowMeshes: Mesh[] = [];
  private readonly skirt: SkirtState | null;
  private skirtVel = { flare: 0, tiltX: 0, tiltZ: 0 };
  private motion = { vx: 0, vz: 0, dt: 1 / 60 };
  private lastYaw: number | null = null;
  private yawSpeed = 0;
  private readonly glitterTex: DynamicTexture[] = [];
  private readonly gemMats: StandardMaterial[] = [];
  /** Orbes de energía en las manos (personajes con magia). */
  private readonly orbs: { L: Mesh; R: Mesh; mat: StandardMaterial } | null = null;
  private magicState: { L: number; R: number } = { L: 0, R: 0 };
  private magicTarget: { L: number; R: number } = { L: 0, R: 0 };
  private time = 0;
  /** Raqueta (si el personaje lleva arma). */
  readonly paddle: Paddle | null = null;
  private lastPose: Pose | null = null;
  private weaponState: "idle" | "windup" | "strike" = "idle";

  constructor(scene: Scene, readonly body: CharacterBody, parent: TransformNode, shadows: ShadowGenerator | null, alt = false) {
    const asset = cache.get(body.skinned ?? "");
    if (!asset) throw new Error(`Modelo con piel no cargado: ${body.skinned}`);
    this.root = new TransformNode("skinnedRig", scene);
    this.root.parent = parent;

    this.skeleton = new Skeleton(`${body.skinned}_skel`, `${body.skinned}_skel`, scene);
    const names = BONE_ORDER.slice(0, asset.bones.length);
    this.matrices = names.map(() => new Matrix());
    this.skirt = asset.bones.includes("skirt") ? { flare: 0, tiltX: 0, tiltZ: 0 } : null;
    const bind = names.map(() => new Matrix());
    // En la pose de referencia los miembros están casi rectos: se usa el plano de flexión natural.
    boneMatrices(bindJoints(asset), { armL: null, armR: null, legL: null, legR: null }, bind, true);
    this.bones = names.map((n, i) => new Bone(n, this.skeleton, null, bind[i], null, bind[i], i));
    this.bindMatrices = bind;
    this.scene = scene;

    for (const md of asset.meshes) {
      const mesh = new Mesh(md.name, scene);
      const vd = new VertexData();
      vd.positions = md.positions;
      vd.normals = md.normals;
      vd.uvs = md.uvs;
      vd.indices = md.indices;
      vd.applyToMesh(mesh, false);
      mesh.setVerticesData(VertexBuffer.MatricesIndicesKind, md.boneIdx, false, 4);
      mesh.setVerticesData(VertexBuffer.MatricesWeightsKind, md.boneW, false, 4);
      mesh.skeleton = this.skeleton;
      mesh.numBoneInfluencers = 4;
      mesh.parent = this.root;
      // La caja de la pose de referencia no sirve con el cuerpo en movimiento.
      mesh.alwaysSelectAsActiveMesh = true;
      const isHead = md.name.endsWith("head");
      const spec: MatSpec = md.mat ?? { tex: md.name, glow: isHead ? 0.32 : 0.2, spec: isHead ? [0.22, 0.2, 0.19] : [0.1, 0.1, 0.12], power: isHead ? 28 : 18 };
      const mat = new StandardMaterial(`${md.name}_mat`, scene);
      if (spec.tex) {
        const tex = new Texture(asset.textures[spec.tex], scene, false, true, Texture.TRILINEAR_SAMPLINGMODE);
        tex.anisotropicFilteringLevel = 8;
        mat.diffuseTexture = tex;
        if (spec.glow) {
          // Relleno de color propio (la textura reaparece un poco en zonas en sombra).
          const glowTex = new Texture(asset.textures[spec.tex], scene, false, true, Texture.TRILINEAR_SAMPLINGMODE);
          glowTex.level = spec.glow;
          mat.emissiveTexture = glowTex;
        }
      } else if (spec.color) {
        mat.diffuseColor = new Color3(...spec.color);
        if (spec.glow) mat.emissiveColor = new Color3(...spec.color).scale(spec.glow);
      }
      if (md.colors) {
        mesh.setVerticesData(VertexBuffer.ColorKind, md.colors, false, 4);
        mesh.useVertexColors = true;
      }
      const sp = spec.spec ?? [0.1, 0.1, 0.12];
      mat.specularColor = new Color3(...sp);
      mat.specularPower = spec.power ?? 18;
      if (spec.twoSided) {
        mat.backFaceCulling = false;
        mat.twoSidedLighting = true;
      }
      if (spec.glitter) {
        // Lentejuelas: destellos sumados como emisión que se desplazan levemente cada fotograma.
        const g = glitterTexture(scene);
        g.uScale = 7;
        g.vScale = 7;
        g.level = 0.55;
        mat.emissiveTexture = g;
        this.glitterTex.push(g);
      }
      if (spec.gem) this.gemMats.push(mat);
      const base = spec.color && spec.glow ? new Color3(...spec.color).scale(spec.glow) : Color3.Black();
      mat.emissiveColor = base.clone();
      if (alt) mat.diffuseColor = spec.tex || md.colors ? new Color3(0.62, 1.0, 0.78) : mat.diffuseColor.multiply(new Color3(0.6, 1.1, 0.85));
      mesh.material = mat;
      // La cabeza es una malla abierta por el cuello: su contorno dibujaría una línea en la mandíbula.
      // Las joyas son demasiado finas para contorno.
      mesh.renderOutline = !isHead && !spec.gem && !md.name.endsWith("gold");
      if (spec.gem) this.glowMeshes.push(mesh);
      mesh.outlineColor = new Color3(0.02, 0.02, 0.04);
      mesh.outlineWidth = 0.008;
      shadows?.addShadowCaster(mesh);
      this.mats.push(mat);
      this.baseEmissive.push(base);
      this.allMeshes.push(mesh);
    }
    const endNode = (n: string) => {
      const t = new TransformNode(n, scene);
      t.parent = this.root;
      return t;
    };
    this.ends = { handL: endNode("endHandL"), handR: endNode("endHandR"), footL: endNode("endFootL"), footR: endNode("endFootR") };
    if (body.weapon) {
      this.paddle = new Paddle(scene, shadows);
      this.paddle.root.parent = this.root;
      // La raqueta brilla (capa de brillo): no se excluye como el cuerpo.
    }
    if (body.magic) {
      // Orbes de luz en las manos: se encienden al preparar y al golpear.
      const mat = new StandardMaterial(`${body.skinned}_orb`, scene);
      mat.disableLighting = true;
      mat.emissiveColor = new Color3(...body.magic);
      mat.alpha = 0.9;
      const mk = (side: "L" | "R") => {
        const m = MeshBuilder.CreateSphere(`orb${side}`, { diameter: 0.11, segments: 12 }, scene);
        m.material = mat;
        m.parent = this.ends[`hand${side}`];
        m.isVisible = false;
        this.glowMeshes.push(m);
        return m;
      };
      this.orbs = { L: mk("L"), R: mk("R"), mat };
    }
  }

  /** Velocidad local del cuerpo (vaivén de la falda). La llama la vista antes de apply(). */
  setMotion(vx: number, vz: number, dt: number): void {
    this.motion = { vx, vz, dt: Math.max(1e-4, dt) };
  }

  /** Falda como un muelle amortiguado: vuela en los giros y se inclina contra el movimiento. */
  private updateSkirt(pose: Pose): void {
    const s = this.skirt;
    if (!s) return;
    const dt = Math.min(0.05, this.motion.dt);
    if (this.lastYaw !== null && dt > 0) {
      const w = (pose.bodyYaw - this.lastYaw) / dt;
      this.yawSpeed += (w - this.yawSpeed) * Math.min(1, dt * 20);
    }
    this.lastYaw = pose.bodyYaw;
    const speed = Math.hypot(this.motion.vx, this.motion.vz);
    const target = {
      flare: Math.min(0.55, Math.abs(this.yawSpeed) * 0.045 + speed * 0.04),
      tiltX: Math.max(-0.22, Math.min(0.22, -this.motion.vz * 0.06)),
      tiltZ: Math.max(-0.22, Math.min(0.22, this.motion.vx * 0.06)),
    };
    for (const k of ["flare", "tiltX", "tiltZ"] as const) {
      const acc = (target[k] - s[k]) * 160 - this.skirtVel[k] * 14;
      this.skirtVel[k] += acc * dt;
      s[k] += this.skirtVel[k] * dt;
    }
    s.flare = Math.max(-0.05, s.flare);
  }

  apply(pose: Pose): Joints {
    const j = solvePose(pose, this.body.dims);
    this.lastPose = pose;
    this.updateSkirt(pose);
    this.applyJoints(j);
    return j;
  }

  /** Coloca los huesos según unas articulaciones (animación o ragdoll). */
  applyJoints(j: Joints): void {
    this.joints = j;
    boneMatrices(j, this.bend, this.matrices, false, this.skirt);
    this.bones.forEach((b, i) => {
      b.getLocalMatrix().copyFrom(this.matrices[i]);
      b.markAsDirty();
    });
    const d = this.body.dims;
    for (const side of ["L", "R"] as const) {
      const e = v(j[`elbow${side}`]);
      const h = v(j[`hand${side}`]);
      this.ends[`hand${side}`].position.copyFrom(h.add(h.subtract(e).normalize().scale(d.handSize * 0.6)));
      this.ends[`foot${side}`].position.copyFrom(Vector3.Lerp(v(j[`ankle${side}`]), v(j[`toe${side}`]), 0.6));
    }
    if (this.paddle && this.body.weapon) {
      const f = weaponFrame(j, this.lastPose, this.body.weapon);
      this.paddle.place(f);
      // La estela de la mano trasera sale del centro de la pala.
      this.ends.handR.position.set(f.center.x, f.center.y, f.center.z);
    }
  }

  /**
   * Sigue a un ragdoll: reconstruye las articulaciones a partir de los extremos de cada pieza
   * (en coordenadas del mundo) para que el cuerpo con piel caiga con la física.
   */
  applyRagdoll(seg: Map<string, { a: Vector3; b: Vector3 }>): void {
    this.lastPose = null;
    const inv = this.root.getWorldMatrix().clone().invert();
    const L = (name: string, end: "a" | "b"): V3 => {
      const p = Vector3.TransformCoordinates(seg.get(name)![end], inv);
      return { x: p.x, y: p.y, z: p.z };
    };
    const sub = (a: V3, b: V3) => new Vector3(a.x - b.x, a.y - b.y, a.z - b.z);
    const pelvis = L("pelvis", "a");
    const chest = L("chest", "a");
    const neck = L("chest", "b");
    const head = L("head", "b");
    const hipL = L("thighL", "a");
    const hipR = L("thighR", "a");
    const shL = L("upperArmL", "a");
    const shR = L("upperArmR", "a");
    const frame = (up: Vector3, rightRaw: Vector3): [V3, V3, V3] => {
      const u = up.normalize();
      const r = rightRaw.subtract(u.scale(Vector3.Dot(rightRaw, u))).normalize();
      const f = Vector3.Cross(r, u).normalize();
      return [r, u, f].map((a) => ({ x: a.x, y: a.y, z: a.z })) as [V3, V3, V3];
    };
    const pelvisFrame = frame(sub(chest, pelvis), sub(hipL, hipR));
    const chestFrame = frame(sub(neck, chest), sub(shL, shR));
    const headFrame = frame(sub(head, neck), sub(shL, shR));
    const toe = (ankle: V3, knee: V3): V3 => {
      const shin = sub(ankle, knee).normalize();
      const fwd = v(pelvisFrame[2]);
      const dir = fwd.subtract(shin.scale(Vector3.Dot(fwd, shin))).normalize();
      const len = this.body.dims.footLength * 0.75;
      return { x: ankle.x + dir.x * len, y: ankle.y + dir.y * len, z: ankle.z + dir.z * len };
    };
    const ankleL = L("shinL", "b");
    const ankleR = L("shinR", "b");
    const kneeL = L("shinL", "a");
    const kneeR = L("shinR", "a");
    this.applyJoints({
      pelvis, chest, neck, head, shoulderL: shL, shoulderR: shR,
      elbowL: L("foreArmL", "a"), elbowR: L("foreArmR", "a"), handL: L("foreArmL", "b"), handR: L("foreArmR", "b"),
      hipL, hipR, kneeL, kneeR, ankleL, ankleR, toeL: toe(ankleL, kneeL), toeR: toe(ankleR, kneeR),
      chestFrame, pelvisFrame, headFrame,
    });
  }

  /** El cuerpo no se resalta (lo hacen las estelas); la raqueta se carga y se enciende al golpear. */
  highlight(windup: Limb | null, strike: Limb | null): void {
    const uses = (l: Limb | null) => l === "handR" || l === "both";
    this.weaponState = uses(strike) ? "strike" : uses(windup) ? "windup" : "idle";
    const lvl = (side: "L" | "R") => {
      const hit = (l: Limb | null) => l === `hand${side}` || l === "both";
      return hit(strike) ? 1 : hit(windup) ? 0.55 : 0;
    };
    this.magicTarget = { L: lvl("L"), R: lvl("R") };
  }

  /** Brillos animados: lentejuelas, gemas de la tiara y orbes de las manos. */
  updateShine(dt: number, resonance: boolean): void {
    this.time += dt;
    for (const g of this.glitterTex) {
      // Saltos pequeños y aleatorios: los destellos "titilan" como lentejuelas al moverse la luz.
      if (Math.random() < 0.5) {
        g.uOffset = Math.random() * 0.02;
        g.vOffset = Math.random() * 0.02;
      }
      g.level = (resonance ? 0.9 : 0.5) + 0.12 * Math.sin(this.time * 9);
    }
    for (const m of this.gemMats) {
      const k = (resonance ? 0.9 : 0.25) + 0.15 * Math.sin(this.time * 6);
      m.emissiveColor = new Color3(1, 0.85, 0.55).scale(k);
    }
    if (this.orbs) {
      for (const side of ["L", "R"] as const) {
        const t = Math.max(this.magicTarget[side], resonance ? 0.35 : 0);
        this.magicState[side] += (t - this.magicState[side]) * Math.min(1, dt * (t > this.magicState[side] ? 30 : 7));
        const e = this.magicState[side];
        const m = this.orbs[side];
        m.isVisible = e > 0.03 && this.allMeshes[0].isEnabled();
        const pulse = 1 + 0.15 * Math.sin(this.time * 30 + (side === "L" ? 0 : 2));
        m.scaling.setAll((0.4 + 0.9 * e) * pulse);
      }
      this.orbs.mat.alpha = 0.55 + 0.4 * Math.max(this.magicState.L, this.magicState.R);
    }
  }

  /** Energía de la raqueta: fuego al golpear, carga en la anticipación, rayo con la Resonancia. */
  updateWeapon(dt: number, resonance: boolean): void {
    this.updateGhosts(dt);
    if (!this.paddle) return;
    const fire = new Color3(1, 0.42, 0.08);
    const bolt = new Color3(0.35, 0.85, 1);
    const flicker = 0.85 + 0.15 * Math.sin(this.time * 31);
    let target = this.weaponState === "strike" ? 1 : this.weaponState === "windup" ? 0.5 : resonance ? 0.45 : 0;
    // Pala ardiente: la raqueta arde todo el rato; en EX, a tope.
    if (this.burst) target = Math.max(target, 0.75 * flicker);
    if (this.ex) target = 1;
    this.paddle.update(dt, target, resonance && !this.burst ? bolt : fire);
  }

  /** Estado potenciado y EX (lo fija la vista desde la simulación). */
  setPowerState(burst: boolean, ex: boolean): void {
    this.burst = burst;
    this.ex = ex;
    if (this.orbs && (burst || ex)) {
      this.magicTarget = { L: Math.max(this.magicTarget.L, ex ? 1 : 0.5), R: Math.max(this.magicTarget.R, ex ? 1 : 0.5) };
    }
  }

  /**
   * Imagen residual: copia translúcida del cuerpo en la pose de este instante (huesos congelados) que se
   * desvanece. Comparte la geometría (no se duplican vértices); solo el esqueleto se copia.
   */
  spawnGhost(color: Color3, life = 0.4, alpha = 0.22): void {
    if (this.ghosts.length >= 4) this.disposeGhost(0);
    const skel = new Skeleton("ghostSkel", "ghostSkel", this.scene);
    this.bones.forEach((b, i) => new Bone(b.name, skel, null, b.getLocalMatrix().clone(), null, this.bindMatrices[i], i));
    const root = new TransformNode("ghost", this.scene);
    this.root.computeWorldMatrix(true);
    const wm = this.root.getWorldMatrix();
    const scale = new Vector3();
    const rot = new Quaternion();
    const pos = new Vector3();
    wm.decompose(scale, rot, pos);
    root.position.copyFrom(pos);
    root.rotationQuaternion = rot;
    root.scaling.copyFrom(scale);
    const mat = new StandardMaterial("ghostMat", this.scene);
    mat.disableLighting = true;
    mat.emissiveColor = color.scale(0.8);
    mat.alpha = alpha;
    mat.backFaceCulling = false;
    mat.alphaMode = 1;
    const meshes: Mesh[] = [];
    const glow = this.scene.effectLayers?.find((l) => l.getClassName() === "GlowLayer") as { addExcludedMesh?: (m: Mesh) => void } | undefined;
    for (const m of this.allMeshes) {
      if (m.getTotalVertices() < 500) continue; // sin joyas ni zapatos
      const g = m.clone(`${m.name}_ghost`, root, true) as Mesh;
      g.skeleton = skel;
      g.material = mat;
      g.renderOutline = false;
      g.isPickable = false;
      g.alwaysSelectAsActiveMesh = true;
      // Sin capa de brillo: el eco es una silueta translúcida, no un foco que tape al personaje.
      glow?.addExcludedMesh?.(g);
      meshes.push(g);
    }
    this.ghosts.push({ root, meshes, skel, mat, life, maxLife: life, alpha });
  }

  private updateGhosts(dt: number): void {
    for (let i = this.ghosts.length - 1; i >= 0; i--) {
      const g = this.ghosts[i];
      g.life -= dt;
      const t = Math.max(0, g.life / g.maxLife);
      g.mat.alpha = g.alpha * t * t;
      if (g.life <= 0) this.disposeGhost(i);
    }
  }

  private disposeGhost(i: number): void {
    const g = this.ghosts[i];
    for (const m of g.meshes) m.dispose();
    g.skel.dispose();
    g.mat.dispose();
    g.root.dispose();
    this.ghosts.splice(i, 1);
  }

  tint(emissive: Color3): void {
    this.mats.forEach((m, i) => (m.emissiveColor = this.baseEmissive[i].add(emissive)));
  }

  setVisibility(vis: number): void {
    for (const m of this.allMeshes) m.visibility = vis;
    this.paddle?.setVisibility(vis);
  }

  /** Estado de la falda (pruebas). */
  get skirtState(): SkirtState | null {
    return this.skirt;
  }

  ragdollSegments(): RagdollSegment[] {
    const j = this.joints;
    if (!j) return [];
    const d = this.body.dims;
    const w = (p: V3): Vector3 => Vector3.TransformCoordinates(v(p), this.root.getWorldMatrix());
    return [
      { name: "pelvis", a: w(j.pelvis), b: w(j.chest), radius: d.waistWidth * 0.45, mass: 14 },
      { name: "chest", a: w(j.chest), b: w(j.neck), radius: d.chestWidth * 0.4, mass: 18 },
      { name: "head", a: w(j.neck), b: w(j.head), radius: d.headRadius, mass: 5 },
      { name: "upperArmL", a: w(j.shoulderL), b: w(j.elbowL), radius: d.armRadius, mass: 2.5 },
      { name: "foreArmL", a: w(j.elbowL), b: w(j.handL), radius: d.foreRadius, mass: 2 },
      { name: "upperArmR", a: w(j.shoulderR), b: w(j.elbowR), radius: d.armRadius, mass: 2.5 },
      { name: "foreArmR", a: w(j.elbowR), b: w(j.handR), radius: d.foreRadius, mass: 2 },
      { name: "thighL", a: w(j.hipL), b: w(j.kneeL), radius: d.thighRadius, mass: 7 },
      { name: "shinL", a: w(j.kneeL), b: w(j.ankleL), radius: d.shinRadius, mass: 4 },
      { name: "thighR", a: w(j.hipR), b: w(j.kneeR), radius: d.thighRadius, mass: 7 },
      { name: "shinR", a: w(j.kneeR), b: w(j.ankleR), radius: d.shinRadius, mass: 4 },
    ];
  }

  capeAnchorWorld(): Vector3 | null {
    const j = this.joints;
    if (!j) return null;
    const local = v(j.neck).add(v(j.chestFrame[2]).scale(-this.body.dims.chestDepth * 0.55));
    return Vector3.TransformCoordinates(local, this.root.getWorldMatrix());
  }

  get materials(): StandardMaterial[] {
    return this.mats;
  }

  dispose(): void {
    while (this.ghosts.length) this.disposeGhost(0);
    this.paddle?.dispose();
    this.orbs?.L.dispose();
    this.orbs?.R.dispose();
    this.orbs?.mat.dispose();
    for (const g of this.glitterTex) g.dispose();
    for (const m of this.allMeshes) m.dispose();
    this.skeleton.dispose();
    this.root.dispose();
    for (const m of this.mats) m.dispose();
  }
}

