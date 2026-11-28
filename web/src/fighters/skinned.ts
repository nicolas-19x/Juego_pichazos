/**
 * Cuerpo con piel (modelo escaneado con esqueleto): lo usa NICO. Lo mueve exactamente el mismo
 * animador procedural que a los demás (poses → solvePose → articulaciones); aquí cada articulación
 * se convierte en la matriz de un hueso y la GPU deforma la malla (skinning de 4 huesos por vértice).
 *
 * Datos (web/src/assets/nico, generados por web/tools/nico): nico.bin con cabecera JSON
 * (huesos, articulaciones de la pose de referencia, mallas) y dos texturas horneadas (cuerpo y cabeza).
 */
import {
  Bone, Color3, Matrix, Mesh, Scene, Skeleton, StandardMaterial, Texture, TransformNode, Vector3, VertexBuffer, VertexData,
  type ShadowGenerator,
} from "@babylonjs/core";
import binUrl from "../assets/nico/nico.bin?url";
import headTexUrl from "../assets/nico/nico_head.jpg?url";
import bodyTexUrl from "../assets/nico/nico_body.jpg?url";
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
}

interface SkinnedAsset {
  bones: string[];
  joints: Record<string, [number, number, number]>;
  meshes: MeshData[];
  textures: Record<string, string>;
}

const ASSETS: Record<string, { bin: string; textures: Record<string, string> }> = {
  nico: { bin: binUrl, textures: { nico_head: headTexUrl, nico_body: bodyTexUrl } },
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

const BONE_ORDER = ["pelvis", "chest", "head", "upperArmL", "foreArmL", "upperArmR", "foreArmR", "thighL", "shinL", "footL", "thighR", "shinR", "footR"];

/** Matrices de los 13 huesos (en el orden de BONE_ORDER) para unas articulaciones. */
function boneMatrices(j: Joints, st: BendState, out: Matrix[], bind = false): void {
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
  private readonly mats: StandardMaterial[] = [];
  private readonly baseEmissive: Color3[] = [];
  private readonly matrices = BONE_ORDER.map(() => new Matrix());
  private readonly bend: BendState = { armL: null, armR: null, legL: null, legR: null };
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
    const bind = BONE_ORDER.map(() => new Matrix());
    // En la pose de referencia los miembros están casi rectos: se usa el plano de flexión natural.
    boneMatrices(bindJoints(asset), { armL: null, armR: null, legL: null, legR: null }, bind, true);
    this.bones = BONE_ORDER.map((n, i) => new Bone(n, this.skeleton, null, bind[i], null, bind[i], i));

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
      const mat = new StandardMaterial(`${md.name}_mat`, scene);
      const tex = new Texture(asset.textures[md.name], scene, false, true, Texture.TRILINEAR_SAMPLINGMODE);
      tex.anisotropicFilteringLevel = 8;
      mat.diffuseTexture = tex;
      // Relleno de color propio (la textura reaparece un poco en zonas en sombra).
      const glowTex = new Texture(asset.textures[md.name], scene, false, true, Texture.TRILINEAR_SAMPLINGMODE);
      glowTex.level = isHead ? 0.32 : 0.2;
      mat.emissiveTexture = glowTex;
      // Las texturas ya llevan algo de luz horneada: especular suave y un poco de autoiluminación
      // para que la cara no se pierda en la sombra.
      mat.specularColor = isHead ? new Color3(0.22, 0.2, 0.19) : new Color3(0.1, 0.1, 0.12);
      mat.specularPower = isHead ? 28 : 18;
      const base = Color3.Black();
      mat.emissiveColor = base.clone();
      if (alt) mat.diffuseColor = new Color3(0.62, 1.0, 0.78);
      mesh.material = mat;
      // La cabeza es una malla abierta por el cuello: su contorno dibujaría una línea en la mandíbula.
      mesh.renderOutline = !isHead;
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
  }

  apply(pose: Pose): Joints {
    const j = solvePose(pose, this.body.dims);
    this.lastPose = pose;
    this.applyJoints(j);
    return j;
  }

  /** Coloca los huesos según unas articulaciones (animación o ragdoll). */
  applyJoints(j: Joints): void {
    this.joints = j;
    boneMatrices(j, this.bend, this.matrices);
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
  }

  /** Energía de la raqueta: fuego al golpear, carga en la anticipación, rayo con la Resonancia. */
  updateWeapon(dt: number, resonance: boolean): void {
    if (!this.paddle) return;
    const fire = new Color3(1, 0.42, 0.08);
    const bolt = new Color3(0.35, 0.85, 1);
    const target = this.weaponState === "strike" ? 1 : this.weaponState === "windup" ? 0.5 : resonance ? 0.45 : 0;
    this.paddle.update(dt, target, resonance ? bolt : fire);
  }

  tint(emissive: Color3): void {
    this.mats.forEach((m, i) => (m.emissiveColor = this.baseEmissive[i].add(emissive)));
  }

  setVisibility(vis: number): void {
    for (const m of this.allMeshes) m.visibility = vis;
    this.paddle?.setVisibility(vis);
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
    this.paddle?.dispose();
    for (const m of this.allMeshes) m.dispose();
    this.skeleton.dispose();
    this.root.dispose();
    for (const m of this.mats) m.dispose();
  }
}

