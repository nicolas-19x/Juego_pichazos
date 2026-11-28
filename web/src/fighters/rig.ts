/**
 * Cuerpo humanoide del graybox (sin texturas): piezas simples colocadas entre las articulaciones
 * que calcula solvePose. Como los huesos tienen longitud fija y el IK la respeta, cada pieza se crea
 * una vez y solo se mueve y orienta en cada frame.
 */
import { Color3, Mesh, MeshBuilder, Quaternion, Scene, StandardMaterial, TransformNode, Vector3, type ShadowGenerator } from "@babylonjs/core";
import type { CharacterBody, Limb } from "./moves";
import { solvePose, type Joints, type Pose, type V3 } from "./pose";

const toV = (p: V3): Vector3 => new Vector3(p.x, p.y, p.z);
const Y = Vector3.Up();

type MatKey = "suit" | "suit2" | "skin" | "glove" | "boot" | "face";

interface Segment {
  mesh: Mesh;
  from: keyof Joints;
  to: keyof Joints;
  limb?: Limb;
}

export interface RagdollSegment {
  name: string;
  a: Vector3;
  b: Vector3;
  radius: number;
  mass: number;
}

export class HumanoidRig {
  readonly root: TransformNode;
  private readonly mats: Record<MatKey, StandardMaterial>;
  private readonly segments: Segment[] = [];
  private readonly pelvis: Mesh;
  private readonly chest: Mesh;
  private readonly head: Mesh;
  private readonly face: Mesh;
  private readonly hands: [Mesh, Mesh];
  private readonly feet: [Mesh, Mesh];
  private readonly shoulders: [Mesh, Mesh];
  private readonly limbMeshes: Record<"handL" | "handR" | "footL" | "footR", Mesh[]>;
  readonly allMeshes: Mesh[] = [];
  joints: Joints | null = null;
  /** Puntos que siguen a puños y pies (generadores de estelas). */
  readonly ends: Record<"handL" | "handR" | "footL" | "footR", TransformNode>;

  constructor(scene: Scene, readonly body: CharacterBody, parent: TransformNode, shadows: ShadowGenerator | null) {
    this.root = new TransformNode("rig", scene);
    this.root.parent = parent;
    const d = body.dims;
    const c = body.colors;
    // (La luz de borde la da una luz trasera opuesta a la cámara, ver render/scene.ts.)
    const rim = body.dims.height > 1.9 ? new Color3(1, 0.62, 0.35) : new Color3(0.55, 0.8, 1);
    const mk = (name: string, rgb: [number, number, number], spec = 0.2): StandardMaterial => {
      const m = new StandardMaterial(name, scene);
      m.diffuseColor = new Color3(...rgb);
      m.specularColor = new Color3(spec, spec, spec);
      m.specularPower = 32;
      void rim;
      return m;
    };
    this.mats = {
      suit: mk("suit", c.suit, 0.3), suit2: mk("suit2", c.suit2), skin: mk("skin", c.skin, 0.15),
      glove: mk("glove", c.glove, 0.35), boot: mk("boot", c.boot, 0.25), face: mk("face", [0.08, 0.09, 0.12], 0.6),
    };

    const add = (m: Mesh, mat: MatKey): Mesh => {
      m.parent = this.root;
      m.material = this.mats[mat];
      shadows?.addShadowCaster(m);
      // Contorno fino oscuro: silueta legible a cualquier distancia.
      m.renderOutline = true;
      m.outlineColor = new Color3(0.02, 0.02, 0.04);
      m.outlineWidth = 0.012;
      this.allMeshes.push(m);
      return m;
    };
    const capsule = (name: string, length: number, radius: number, mat: MatKey, from: keyof Joints, to: keyof Joints, limb?: Limb): Mesh => {
      const m = add(MeshBuilder.CreateCapsule(name, { height: length + radius * 2, radius, tessellation: 12, subdivisions: 1 }, scene), mat);
      this.segments.push({ mesh: m, from, to, limb });
      return m;
    };

    this.pelvis = add(MeshBuilder.CreateSphere("pelvis", { diameter: 1, segments: 12 }, scene), "suit2");
    this.pelvis.scaling.set(d.pelvisWidth, 0.2 * (d.height / 1.8), d.chestDepth * 0.85);
    capsule("abdomen", d.spine * 0.5, d.waistWidth * 0.42, "suit", "pelvis", "chest");
    this.chest = add(MeshBuilder.CreateSphere("chest", { diameter: 1, segments: 16 }, scene), "suit");
    this.chest.scaling.set(d.chestWidth, d.spine * 0.62, d.chestDepth);
    capsule("neck", d.neck + d.headRadius * 0.6, d.headRadius * 0.45, "skin", "neck", "head");
    this.head = add(MeshBuilder.CreateSphere("head", { diameter: 1, segments: 16 }, scene), "skin");
    this.head.scaling.set(d.headRadius * 1.8, d.headRadius * 2.15, d.headRadius * 2.0);
    // Visor/cara: indica hacia dónde mira la cabeza.
    this.face = add(MeshBuilder.CreateBox("face", { width: d.headRadius * 1.35, height: d.headRadius * 0.55, depth: d.headRadius * 0.5 }, scene), "face");

    this.shoulders = [
      add(MeshBuilder.CreateSphere("shoulderL", { diameter: d.armRadius * 2.9, segments: 10 }, scene), "suit"),
      add(MeshBuilder.CreateSphere("shoulderR", { diameter: d.armRadius * 2.9, segments: 10 }, scene), "suit"),
    ];
    const upperL = capsule("upperArmL", d.upperArm, d.armRadius, "suit", "shoulderL", "elbowL");
    const upperR = capsule("upperArmR", d.upperArm, d.armRadius, "suit", "shoulderR", "elbowR");
    const foreL = capsule("foreArmL", d.foreArm, d.foreRadius, "skin", "elbowL", "handL", "handL");
    const foreR = capsule("foreArmR", d.foreArm, d.foreRadius, "skin", "elbowR", "handR", "handR");
    this.hands = [
      add(MeshBuilder.CreateBox("handL", { size: 1 }, scene), "glove"),
      add(MeshBuilder.CreateBox("handR", { size: 1 }, scene), "glove"),
    ];
    capsule("thighL", d.thigh, d.thighRadius, "suit2", "hipL", "kneeL");
    capsule("thighR", d.thigh, d.thighRadius, "suit2", "hipR", "kneeR");
    const shinL = capsule("shinL", d.shin, d.shinRadius, "suit2", "kneeL", "ankleL", "footL");
    const shinR = capsule("shinR", d.shin, d.shinRadius, "suit2", "kneeR", "ankleR", "footR");
    this.feet = [
      add(MeshBuilder.CreateBox("footL", { width: d.shinRadius * 1.7, height: d.ankleHeight * 1.1, depth: d.footLength }, scene), "boot"),
      add(MeshBuilder.CreateBox("footR", { width: d.shinRadius * 1.7, height: d.ankleHeight * 1.1, depth: d.footLength }, scene), "boot"),
    ];
    this.limbMeshes = { handL: [foreL, this.hands[0]], handR: [foreR, this.hands[1]], footL: [shinL, this.feet[0]], footR: [shinR, this.feet[1]] };
    const endNode = (n: string) => {
      const t = new TransformNode(n, scene);
      t.parent = this.root;
      return t;
    };
    this.ends = { handL: endNode("endHandL"), handR: endNode("endHandR"), footL: endNode("endFootL"), footR: endNode("endFootR") };
    void upperL;
    void upperR;
  }

  private orientFrame(m: Mesh, frame: [V3, V3, V3]): void {
    m.rotationQuaternion = Quaternion.RotationQuaternionFromAxis(toV(frame[0]), toV(frame[1]), toV(frame[2]));
  }

  private place(m: Mesh, a: V3, b: V3): void {
    const va = toV(a);
    const vb = toV(b);
    const dir = vb.subtract(va);
    const l = dir.length();
    m.position.copyFrom(va.add(vb).scale(0.5));
    m.rotationQuaternion ??= new Quaternion();
    if (l > 1e-6) Quaternion.FromUnitVectorsToRef(Y, dir.scale(1 / l), m.rotationQuaternion);
  }

  apply(pose: Pose): Joints {
    const d = this.body.dims;
    const j = solvePose(pose, d);
    this.joints = j;
    for (const s of this.segments) this.place(s.mesh, j[s.from] as V3, j[s.to] as V3);

    this.pelvis.position.copyFrom(toV(j.pelvis));
    this.orientFrame(this.pelvis, j.pelvisFrame);
    const up = j.chestFrame[1];
    this.chest.position.copyFrom(toV(j.chest).add(toV(up).scale(d.spine * 0.08)));
    this.orientFrame(this.chest, j.chestFrame);
    this.head.position.copyFrom(toV(j.head));
    this.orientFrame(this.head, j.headFrame);
    const hf = j.headFrame;
    this.face.position.copyFrom(toV(j.head).add(toV(hf[2]).scale(d.headRadius * 0.82)).add(toV(hf[1]).scale(d.headRadius * 0.15)));
    this.orientFrame(this.face, hf);
    this.shoulders[0].position.copyFrom(toV(j.shoulderL));
    this.shoulders[1].position.copyFrom(toV(j.shoulderR));

    // Manos: puño (cubo) o palma (plana), orientadas con el antebrazo.
    const s = d.handSize;
    const fist = pose.fist;
    for (const [i, hand, elbow] of [[0, j.handL, j.elbowL], [1, j.handR, j.elbowR]] as const) {
      const m = this.hands[i];
      const dir = toV(hand).subtract(toV(elbow)).normalize();
      m.position.copyFrom(toV(hand).add(dir.scale(s * 0.45)));
      m.rotationQuaternion ??= new Quaternion();
      Quaternion.FromUnitVectorsToRef(Y, dir, m.rotationQuaternion);
      m.scaling.set(s * (1.05 - 0.15 * fist), s * (1.25 - 0.25 * fist), s * (0.55 + 0.45 * fist));
    }
    this.ends.handL.position.copyFrom(this.hands[0].position);
    this.ends.handR.position.copyFrom(this.hands[1].position);
    // Pies: del tobillo a la punta.
    for (const [i, ankle, toe] of [[0, j.ankleL, j.toeL], [1, j.ankleR, j.toeR]] as const) {
      const m = this.feet[i];
      const a = toV(ankle);
      const t = toV(toe);
      const fwd = t.subtract(a);
      fwd.y = Math.min(fwd.y, 0);
      const f = fwd.length() > 1e-4 ? fwd.normalize() : Vector3.Forward();
      m.position.copyFrom(a.add(f.scale(d.footLength * 0.3)).add(new Vector3(0, -d.ankleHeight * 0.45, 0)));
      const right = Vector3.Cross(Y, f).normalize();
      const upv = Vector3.Cross(f, right).normalize();
      m.rotationQuaternion = Quaternion.RotationQuaternionFromAxis(right, upv, f);
    }
    this.ends.footL.position.copyFrom(this.feet[0].position);
    this.ends.footR.position.copyFrom(this.feet[1].position);
    return j;
  }

  /** Resalta el miembro que se prepara (amarillo) o golpea (rojo/naranja). */
  highlight(windup: Limb | null, strike: Limb | null): void {
    for (const key of ["handL", "handR", "footL", "footR"] as const) {
      const isStrike = strike === key || (strike === "both" && (key === "handL" || key === "handR"));
      const isWind = !isStrike && (windup === key || (windup === "both" && (key === "handL" || key === "handR")));
      for (const m of this.limbMeshes[key]) {
        m.renderOverlay = isStrike || isWind;
        m.overlayColor = isStrike ? new Color3(1, 0.25, 0.1) : new Color3(1, 0.85, 0.2);
        m.overlayAlpha = isStrike ? 0.55 : 0.25;
      }
    }
  }

  /** Tinte global: destello al recibir, color de estado (armadura, guardia rota...). */
  tint(emissive: Color3): void {
    for (const k of ["suit", "suit2", "skin", "glove", "boot"] as MatKey[]) this.mats[k].emissiveColor = emissive;
  }

  setVisibility(v: number): void {
    for (const m of this.allMeshes) m.visibility = v;
  }

  /** Piezas del cuerpo en coordenadas del mundo, para construir el ragdoll en la pose actual. */
  ragdollSegments(): RagdollSegment[] {
    const j = this.joints;
    if (!j) return [];
    const d = this.body.dims;
    const w = (p: V3): Vector3 => Vector3.TransformCoordinates(toV(p), this.root.getWorldMatrix());
    const mass = d.height / 1.8;
    return [
      { name: "pelvis", a: w(j.pelvis), b: w(j.chest), radius: d.waistWidth * 0.5, mass: 14 * mass },
      { name: "chest", a: w(j.chest), b: w(j.neck), radius: d.chestWidth * 0.42, mass: 18 * mass },
      { name: "head", a: w(j.neck), b: w(j.head), radius: d.headRadius, mass: 5 * mass },
      { name: "upperArmL", a: w(j.shoulderL), b: w(j.elbowL), radius: d.armRadius, mass: 2.5 * mass },
      { name: "foreArmL", a: w(j.elbowL), b: w(j.handL), radius: d.foreRadius, mass: 2 * mass },
      { name: "upperArmR", a: w(j.shoulderR), b: w(j.elbowR), radius: d.armRadius, mass: 2.5 * mass },
      { name: "foreArmR", a: w(j.elbowR), b: w(j.handR), radius: d.foreRadius, mass: 2 * mass },
      { name: "thighL", a: w(j.hipL), b: w(j.kneeL), radius: d.thighRadius, mass: 7 * mass },
      { name: "shinL", a: w(j.kneeL), b: w(j.ankleL), radius: d.shinRadius, mass: 4 * mass },
      { name: "thighR", a: w(j.hipR), b: w(j.kneeR), radius: d.thighRadius, mass: 7 * mass },
      { name: "shinR", a: w(j.kneeR), b: w(j.ankleR), radius: d.shinRadius, mass: 4 * mass },
    ];
  }

  /** Punto de anclaje de la capa (espalda alta) en el mundo. */
  capeAnchorWorld(): Vector3 | null {
    const j = this.joints;
    if (!j) return null;
    const d = this.body.dims;
    const local = toV(j.neck).add(toV(j.chestFrame[2]).scale(-d.chestDepth * 0.55)).add(toV(j.chestFrame[1]).scale(-0.05));
    return Vector3.TransformCoordinates(local, this.root.getWorldMatrix());
  }

  get materials(): StandardMaterial[] {
    return Object.values(this.mats);
  }

  dispose(): void {
    this.root.dispose();
    for (const m of Object.values(this.mats)) m.dispose();
  }
}
