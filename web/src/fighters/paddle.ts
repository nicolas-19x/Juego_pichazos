/**
 * Modelo 3D de la raqueta de tenis de mesa de NICO (procedural, sin archivos externos):
 * pala de madera con canto de capas, goma roja y goma negra con poro fino, cinta de canto, mango
 * acampanado con veta y virola, y una capa de energía (fantasía) que se enciende al cargar y golpear.
 *
 * Marco local: origen en el punto de agarre, +Y del mango hacia la pala, +Z = normal de la goma roja.
 */
import { Color3, DynamicTexture, Mesh, MeshBuilder, Quaternion, Scene, StandardMaterial, TransformNode, Vector3, type ShadowGenerator } from "@babylonjs/core";
import { PADDLE_SCALE, type WeaponFrame } from "./weapon";
import { FireEmitter } from "../fx/fire";

const BLADE_W = 0.15;
const BLADE_H = 0.158;
const BLADE_Y = 0.15; // centro de la pala desde el agarre (coincide con RAQUETA.reach)
const WOOD_T = 0.0058;
const RUBBER_T = 0.0021;

function rubberTexture(scene: Scene, name: string, base: [number, number, number], logo: string): DynamicTexture {
  const size = 256;
  const tex = new DynamicTexture(name, { width: size, height: size }, scene, true);
  const ctx = tex.getContext() as CanvasRenderingContext2D;
  const [r, g, b] = base;
  ctx.fillStyle = `rgb(${r},${g},${b})`;
  ctx.fillRect(0, 0, size, size);
  // Poro fino de la goma (ruido determinista).
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 9000; i++) {
    const k = 0.75 + rnd() * 0.45;
    ctx.fillStyle = `rgba(${Math.round(r * k)},${Math.round(g * k)},${Math.round(b * k)},0.55)`;
    ctx.fillRect(rnd() * size, rnd() * size, 1.4, 1.4);
  }
  // Logotipo de la goma, cerca del mango (marca ficticia).
  ctx.save();
  ctx.translate(size / 2, size * 0.86);
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.font = "bold 22px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(logo, 0, 0);
  ctx.fillRect(-46, 6, 92, 2);
  ctx.restore();
  tex.update();
  return tex;
}

function woodTexture(scene: Scene): DynamicTexture {
  const w = 128;
  const h = 256;
  const tex = new DynamicTexture("paddleWood", { width: w, height: h }, scene, true);
  const ctx = tex.getContext() as CanvasRenderingContext2D;
  ctx.fillStyle = "rgb(196,146,92)";
  ctx.fillRect(0, 0, w, h);
  // Veta: franjas onduladas.
  for (let i = 0; i < 26; i++) {
    const x0 = (i / 26) * w;
    ctx.strokeStyle = i % 3 === 0 ? "rgba(120,72,36,0.55)" : "rgba(150,98,52,0.35)";
    ctx.lineWidth = i % 3 === 0 ? 2 : 1;
    ctx.beginPath();
    for (let y = 0; y <= h; y += 8) {
      const x = x0 + Math.sin(y * 0.045 + i) * 3 + Math.sin(y * 0.11 + i * 2) * 1.2;
      if (y === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // Placas laterales oscuras del mango (madera noble) en la mitad del lienzo.
  ctx.fillStyle = "rgba(70,38,22,0.85)";
  ctx.fillRect(0, h * 0.18, w * 0.12, h * 0.55);
  ctx.fillRect(w * 0.5, h * 0.18, w * 0.12, h * 0.55);
  tex.update();
  return tex;
}

export class Paddle {
  readonly root: TransformNode;
  /** Centro de la pala (para estelas y efectos). */
  readonly tip: TransformNode;
  readonly meshes: Mesh[] = [];
  private readonly redMat: StandardMaterial;
  private readonly blackMat: StandardMaterial;
  private readonly auraMat: StandardMaterial;
  private readonly edgeMat: StandardMaterial;
  private readonly aura: Mesh;
  private energy = 0;
  private color = new Color3(1, 0.45, 0.1);
  private t = 0;
  private readonly fire: FireEmitter;
  private visible = 1;

  constructor(scene: Scene, shadows: ShadowGenerator | null) {
    this.root = new TransformNode("raqueta", scene);
    const add = (m: Mesh, mat: StandardMaterial, cast = true): Mesh => {
      m.parent = this.root;
      m.material = mat;
      if (cast) shadows?.addShadowCaster(m);
      this.meshes.push(m);
      return m;
    };
    // Disco elíptico con el grosor a lo largo de Z.
    const disc = (name: string, w: number, h: number, t: number, z: number): Mesh => {
      const m = MeshBuilder.CreateCylinder(name, { diameter: 1, height: 1, tessellation: 64 }, scene);
      m.scaling.set(w, t, h);
      m.rotation.x = Math.PI / 2;
      m.position.set(0, BLADE_Y, z);
      m.bakeCurrentTransformIntoVertices();
      return m;
    };

    const wood = new StandardMaterial("paddleWoodMat", scene);
    wood.diffuseTexture = woodTexture(scene);
    wood.specularColor = new Color3(0.18, 0.15, 0.12);
    wood.specularPower = 40;
    // Canto de la pala: capas de madera (contrachapado de 5 capas).
    const plyTex = new DynamicTexture("paddlePly", { width: 64, height: 16 }, scene, true);
    const pctx = plyTex.getContext() as CanvasRenderingContext2D;
    ["#c89a62", "#6b4428", "#d8b07a", "#6b4428", "#c89a62"].forEach((c, i) => {
      pctx.fillStyle = c;
      pctx.fillRect(0, (i * 16) / 5, 64, 16 / 5 + 0.5);
    });
    plyTex.update();
    const ply = new StandardMaterial("paddlePlyMat", scene);
    ply.diffuseTexture = plyTex;
    ply.specularColor = new Color3(0.1, 0.1, 0.1);

    this.redMat = new StandardMaterial("paddleRed", scene);
    this.redMat.diffuseTexture = rubberTexture(scene, "rubberRed", [190, 22, 28], "UMBRAL");
    this.redMat.specularColor = new Color3(0.35, 0.3, 0.3);
    this.redMat.specularPower = 24;
    this.blackMat = new StandardMaterial("paddleBlack", scene);
    this.blackMat.diffuseTexture = rubberTexture(scene, "rubberBlack", [22, 22, 26], "UMBRAL");
    this.blackMat.specularColor = new Color3(0.3, 0.3, 0.34);
    this.blackMat.specularPower = 30;

    add(disc("paddleBlade", BLADE_W, BLADE_H, WOOD_T, 0), ply);
    add(disc("paddleRedRubber", BLADE_W - 0.002, BLADE_H - 0.002, RUBBER_T, WOOD_T / 2 + RUBBER_T / 2), this.redMat);
    add(disc("paddleBlackRubber", BLADE_W - 0.002, BLADE_H - 0.002, RUBBER_T, -(WOOD_T / 2 + RUBBER_T / 2)), this.blackMat);

    // Cinta de canto (se ilumina con la energía).
    this.edgeMat = new StandardMaterial("paddleEdge", scene);
    this.edgeMat.diffuseColor = new Color3(0.08, 0.1, 0.2);
    this.edgeMat.specularColor = new Color3(0.5, 0.5, 0.6);
    const edge = MeshBuilder.CreateTorus("paddleEdgeTape", { diameter: 1, thickness: 0.055, tessellation: 64 }, scene);
    edge.scaling.set(BLADE_W + 0.002, 0.15, BLADE_H + 0.002);
    edge.rotation.x = Math.PI / 2;
    edge.position.y = BLADE_Y;
    edge.bakeCurrentTransformIntoVertices();
    add(edge, this.edgeMat, false);

    // Mango acampanado (FL) con sección ovalada, cuello hacia la pala y tapa.
    const handle = MeshBuilder.CreateCylinder("paddleHandle", { diameterTop: 0.028, diameterBottom: 0.036, height: 0.1, tessellation: 28 }, scene);
    handle.scaling.z = 0.78;
    handle.position.y = 0.0;
    handle.bakeCurrentTransformIntoVertices();
    add(handle, wood);
    const neck = MeshBuilder.CreateCylinder("paddleNeck", { diameterTop: 0.05, diameterBottom: 0.028, height: 0.035, tessellation: 28 }, scene);
    neck.scaling.z = 0.22;
    neck.position.y = 0.064;
    neck.bakeCurrentTransformIntoVertices();
    add(neck, wood);
    const capMat = new StandardMaterial("paddleCap", scene);
    capMat.diffuseColor = new Color3(0.1, 0.1, 0.12);
    capMat.specularColor = new Color3(0.6, 0.6, 0.6);
    const ferrule = MeshBuilder.CreateCylinder("paddleFerrule", { diameter: 0.031, height: 0.008, tessellation: 28 }, scene);
    ferrule.scaling.z = 0.8;
    ferrule.position.y = 0.042;
    ferrule.bakeCurrentTransformIntoVertices();
    add(ferrule, capMat);
    const cap = MeshBuilder.CreateCylinder("paddleCapEnd", { diameter: 0.037, height: 0.004, tessellation: 28 }, scene);
    cap.scaling.z = 0.78;
    cap.position.y = -0.051;
    cap.bakeCurrentTransformIntoVertices();
    add(cap, capMat);

    // Aura de energía: disco algo mayor que la pala, aditivo, solo visible con energía.
    this.auraMat = new StandardMaterial("paddleAura", scene);
    this.auraMat.disableLighting = true;
    this.auraMat.emissiveColor = this.color.clone();
    this.auraMat.alpha = 0;
    this.auraMat.backFaceCulling = false;
    this.aura = disc("paddleAuraDisc", BLADE_W * 1.35, BLADE_H * 1.35, 0.03, 0);
    this.aura.parent = this.root;
    this.aura.material = this.auraMat;
    this.aura.isVisible = false;
    this.meshes.push(this.aura);

    // Fuego de la pala (shader de llamas + brasas + humo). Va en el mundo: las llamas siempre suben.
    this.fire = new FireEmitter(scene, 0.5);
    this.root.scaling.setAll(PADDLE_SCALE);
    this.tip = new TransformNode("raquetaCentro", scene);
    this.tip.parent = this.root;
    this.tip.position.y = BLADE_Y;
  }

  /** Coloca la raqueta según el marco de la mano (espacio local del rig). */
  place(f: WeaponFrame): void {
    const y = new Vector3(f.dir.x, f.dir.y, f.dir.z).normalize();
    const zr = new Vector3(f.normal.x, f.normal.y, f.normal.z);
    const z = zr.subtract(y.scale(Vector3.Dot(zr, y))).normalize();
    const x = Vector3.Cross(y, z).normalize();
    this.root.position.set(f.grip.x, f.grip.y, f.grip.z);
    this.root.rotationQuaternion ??= new Quaternion();
    Quaternion.RotationQuaternionFromAxisToRef(x, y, z, this.root.rotationQuaternion);
  }

  /**
   * Energía de la pala (0..1) con su color: la goma y el canto brillan (la capa de brillo los
   * convierte en halo) y aparece el aura. Se suaviza en el tiempo.
   */
  update(dt: number, target: number, color: Color3): void {
    this.t += dt;
    const k = Math.min(1, dt * (target > this.energy ? 30 : 6));
    this.energy += (target - this.energy) * k;
    this.color = Color3.Lerp(this.color, color, Math.min(1, dt * 10));
    const e = this.energy;
    const flicker = 0.85 + 0.15 * Math.sin(this.t * 40) * Math.sin(this.t * 23);
    this.redMat.emissiveColor = this.color.scale(0.55 * e * flicker);
    this.blackMat.emissiveColor = this.color.scale(0.4 * e * flicker);
    this.edgeMat.emissiveColor = this.color.scale(0.06 + 1.3 * e);
    this.auraMat.emissiveColor = this.color;
    this.auraMat.alpha = 0.35 * e * flicker;
    this.aura.isVisible = e > 0.04;
    const s = 1 + 0.12 * Math.sin(this.t * 18) * e;
    this.aura.scaling.set(s, s, 1);
    // Siempre arde un poco (es la raqueta de fuego); al cargar y golpear, llamarada.
    const fireColor = this.color.r > this.color.b;
    this.fire.update(dt, this.tip.getAbsolutePosition(), fireColor ? 0.5 + 0.5 * e : 0.15, this.visible > 0.5 && this.root.isEnabled());
  }

  setVisibility(v: number): void {
    this.visible = v;
    for (const m of this.meshes) if (m !== this.aura) m.visibility = v;
  }

  dispose(): void {
    this.fire.dispose();
    this.root.dispose(false, true);
  }
}
