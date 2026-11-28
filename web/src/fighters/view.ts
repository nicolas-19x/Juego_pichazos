/**
 * Vista de un luchador: cuerpo humanoide animado (rig + animador procedural) que solo LEE
 * el estado de la simulación. Se conservan el escudo de guardia (Firmeza), el aura de Resonancia,
 * la visualización de hitboxes y el parpadeo de invulnerabilidad.
 */
import { Color3, MeshBuilder, PointLight, Scene, StandardMaterial, TrailMesh, TransformNode, Vector3, type Mesh, type ShadowGenerator } from "@babylonjs/core";
import { hasHitbox, isActiveAt, lastActiveTick } from "../sim/data";
import type { Fighter } from "../sim/state";
import { toWorld } from "../game/coords";
import { FighterAnimator } from "./animator";
import { ALT_COLORS } from "./moves";
import { v3 } from "./pose";
import { HumanoidRig, type RagdollSegment } from "./rig";
import { SkinnedRig } from "./skinned";

export class FighterView {
  readonly root: TransformNode;
  readonly rig: HumanoidRig | SkinnedRig;
  /** Extremos de las piezas del ragdoll (mundo): el cuerpo con piel los sigue tras el K.O. */
  ragdollDrive: Map<string, { a: Vector3; b: Vector3 }> | null = null;
  readonly animator: FighterAnimator;
  private readonly guard: Mesh;
  private readonly guardMat: StandardMaterial;
  private readonly aura: Mesh;
  private readonly auraLight: PointLight;
  private readonly hitbox: Mesh;
  private readonly hitboxMat: StandardMaterial;
  private readonly radius: number;
  private readonly height: number;
  private prev = Vector3.Zero();
  private curr = Vector3.Zero();
  private velocity = Vector3.Zero();
  private flash = 0;
  private shake = 0;
  /** Ocultar el cuerpo (cuando el ragdoll lo sustituye). */
  hidden = false;
  /** Estelas de puños y pies: aparecen solo en el golpe (y al final de la anticipación). */
  private readonly trails: { key: "handL" | "handR" | "footL" | "footR"; mesh: TrailMesh; mat: StandardMaterial; alpha: number }[] = [];

  constructor(scene: Scene, fighter: Fighter, readonly baseColor: Color3, shadows: ShadowGenerator | null, altPalette = false) {
    this.radius = fighter.def.bodyRadius;
    this.height = fighter.def.bodyHeight;
    this.root = new TransformNode(`P${fighter.index + 1}`, scene);
    this.animator = new FighterAnimator(fighter.def.id);
    const alt = altPalette ? ALT_COLORS[fighter.def.id] : undefined;
    this.rig = this.animator.body.skinned
      ? new SkinnedRig(scene, this.animator.body, this.root, shadows, altPalette)
      : new HumanoidRig(scene, alt ? { ...this.animator.body, colors: alt } : this.animator.body, this.root, shadows);
    // Los cuerpos no brillan: la capa de brillo queda para energía, estelas y chispas.
    const glow = scene.effectLayers?.find((l) => l.getClassName() === "GlowLayer") as { addExcludedMesh?: (m: Mesh) => void } | undefined;
    for (const m of this.rig.allMeshes) glow?.addExcludedMesh?.(m);

    this.guard = MeshBuilder.CreateTorus("guard", { diameter: 1, thickness: 0.05, tessellation: 40 }, scene);
    this.guard.parent = this.root;
    this.guardMat = new StandardMaterial("guardMat", scene);
    this.guardMat.disableLighting = true;
    this.guard.material = this.guardMat;

    this.aura = MeshBuilder.CreateSphere("aura", { diameter: 1, segments: 16 }, scene);
    this.aura.parent = this.root;
    this.aura.position.y = this.height / 2;
    const auraMat = new StandardMaterial("auraMat", scene);
    auraMat.emissiveColor = new Color3(1, 0.75, 0.25);
    auraMat.disableLighting = true;
    auraMat.alpha = 0.12;
    this.aura.material = auraMat;
    this.auraLight = new PointLight("auraLight", new Vector3(0, this.height / 2, 0), scene);
    this.auraLight.parent = this.root;
    this.auraLight.diffuse = new Color3(1, 0.8, 0.35);
    this.auraLight.range = 5;
    this.auraLight.intensity = 0;

    const trailColor = this.height > 1.9 ? new Color3(1, 0.55, 0.2) : new Color3(0.45, 0.8, 1);
    const weapon = this.rig.body.weapon;
    for (const key of ["handL", "handR", "footL", "footR"] as const) {
      const d = this.rig.body.dims;
      const isWeapon = !!weapon && key === weapon.hand;
      // Con raqueta, la estela de la mano trasera tiene el ancho de la pala y color de fuego.
      const diameter = isWeapon ? weapon.bladeRadius * 2 : key.startsWith("hand") ? d.handSize * 1.3 : d.shinRadius * 2.2;
      const mesh = new TrailMesh(`trail_${key}`, this.rig.ends[key], scene, diameter, isWeapon ? 14 : 10, true);
      const mat = new StandardMaterial(`trailMat_${key}`, scene);
      mat.emissiveColor = isWeapon ? new Color3(1, 0.5, 0.15) : trailColor;
      mat.diffuseColor = Color3.Black();
      mat.disableLighting = true;
      mat.alpha = 0;
      mat.backFaceCulling = false;
      mesh.material = mat;
      this.trails.push({ key, mesh, mat, alpha: 0 });
    }

    this.hitbox = MeshBuilder.CreateSphere("hitbox", { diameter: 1, segments: 12 }, scene);
    this.hitboxMat = new StandardMaterial("hitboxMat", scene);
    this.hitboxMat.disableLighting = true;
    this.hitbox.material = this.hitboxMat;
    this.snap(fighter);
  }

  snap(f: Fighter): void {
    this.prev = toWorld(f.position, f.height);
    this.curr = this.prev.clone();
    this.velocity.setAll(0);
  }

  onTick(f: Fighter): void {
    this.prev.copyFrom(this.curr);
    this.curr = toWorld(f.position, f.height);
    this.velocity = this.curr.subtract(this.prev).scale(60);
  }

  interpolated(alpha: number): Vector3 {
    return Vector3.Lerp(this.prev, this.curr, alpha);
  }

  hitFlash(frames: number): void {
    this.flash = Math.max(this.flash, frames);
  }

  hitShake(seconds: number): void {
    this.shake = Math.max(this.shake, seconds);
  }

  /** Ángulo de orientación en el mundo. */
  yaw(f: Fighter): number {
    return Math.atan2(f.facing.x, -f.facing.z);
  }

  capeAnchor(_f: Fighter, alpha: number): Vector3 {
    const a = this.rig.capeAnchorWorld();
    if (a) return a;
    const p = this.interpolated(alpha);
    return p.add(new Vector3(0, this.height * 0.78, 0));
  }

  ragdollSegments(): RagdollSegment[] {
    return this.rig.ragdollSegments();
  }

  render(f: Fighter, alpha: number, showHitboxes: boolean, dt: number, frozen: boolean): void {
    const pos = this.interpolated(alpha);
    if (this.shake > 0) {
      this.shake -= dt;
      pos.x += (Math.random() - 0.5) * 0.06;
      pos.z += (Math.random() - 0.5) * 0.06;
    }
    // El cuerpo se apoya en el suelo; la altura de la simulación (aire) eleva la pelvis.
    this.root.position.set(pos.x, Math.max(0, pos.y), pos.z);
    const yaw = this.yaw(f);
    this.root.rotation.y = yaw;
    this.root.setEnabled(!this.hidden);

    // Velocidad en el espacio local (z hacia el rival, x lateral).
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const local = v3(this.velocity.x * c - this.velocity.z * s, 0, this.velocity.x * s + this.velocity.z * c);
    const out = this.animator.update(f, frozen ? 0 : Math.min(0.999, alpha), local, frozen ? 0 : dt);
    if (this.ragdollDrive && this.rig instanceof SkinnedRig) {
      this.root.computeWorldMatrix(true);
      this.rig.root.computeWorldMatrix(true);
      this.rig.applyRagdoll(this.ragdollDrive);
    } else {
      this.rig.apply(out.pose);
    }
    this.rig.highlight(out.windup, out.strike);
    if (this.rig instanceof SkinnedRig) this.rig.updateWeapon(frozen ? 0 : dt, f.resonanceActive);
    // Estelas: visibles en el golpe; se desvanecen rápido en la recuperación.
    for (const t of this.trails) {
      const striking = out.strike === t.key || (out.strike === "both" && t.key.startsWith("hand"));
      const target = striking ? 0.7 : 0;
      t.alpha += (target - t.alpha) * Math.min(1, (striking ? 40 : 10) * Math.max(dt, 1 / 120));
      t.mat.alpha = t.alpha;
      t.mesh.isVisible = t.alpha > 0.02 && !this.hidden;
    }

    let tint = Color3.Black();
    if (this.flash > 0) tint = new Color3(0.8, 0.8, 0.8);
    else if (f.state === "Action" && f.armorLeft > 0) tint = new Color3(0.35, 0.25, 0.02);
    else if (f.state === "GuardBroken") tint = new Color3(0.35, 0.02, 0.3);
    else if (f.state === "Stunned" || f.state === "ParryRecovery") tint = new Color3(0.18, 0.05, 0.28);
    this.rig.tint(tint);
    if (this.flash > 0) this.flash--;

    const invulnBlink = f.invulnTicks > 0 && f.invulnTicks < 900 && Math.floor(performance.now() / 50) % 2 === 0;
    this.rig.setVisibility(invulnBlink ? 0.35 : 1);

    this.updateGuard(f);
    const res = f.resonanceActive;
    this.aura.setEnabled(res);
    this.auraLight.intensity = res ? 1.4 + 0.4 * Math.sin(performance.now() / 90) : 0;
    if (res) {
      const pulse = 1 + 0.06 * Math.sin(performance.now() / 100);
      this.aura.scaling.set(this.radius * 3.4 * pulse, this.height * 0.8 * pulse, this.radius * 3.4 * pulse);
    }
    this.updateHitbox(f, showHitboxes);
  }

  private updateGuard(f: Fighter): void {
    const guarding = f.state === "Guard" || f.state === "Blockstun";
    this.guard.setEnabled(guarding);
    if (!guarding) return;
    const ratio = Math.min(1, Math.max(0, f.firmeza / Math.max(1, f.def.maxFirmeza)));
    const size = this.radius * 2 * (1.25 + 0.6 * ratio);
    this.guard.scaling.set(size, size, size);
    this.guard.position.y = this.height * 0.55;
    let col = Color3.Lerp(new Color3(1, 0.2, 0.2), new Color3(0.3, 0.9, 1), ratio);
    if (f.parryWindowLeft > 0) col = new Color3(1, 0.9, 0.3);
    this.guardMat.emissiveColor = col;
    this.guardMat.alpha = 0.45;
  }

  private updateHitbox(f: Fighter, show: boolean): void {
    const a = f.action;
    const visible = show && f.state === "Action" && !!a && hasHitbox(a) && f.actionTick <= lastActiveTick(a);
    this.hitbox.setEnabled(visible);
    if (!visible || !a) return;
    const center = f.position.add(f.facing.scale(a.reach));
    this.hitbox.position = toWorld(center, a.hitHeight);
    this.hitbox.scaling.setAll(a.hitRadius * 2);
    const active = isActiveAt(a, f.actionTick);
    this.hitboxMat.emissiveColor = active ? new Color3(1, 0.1, 0.1) : new Color3(1, 1, 0.2);
    this.hitboxMat.alpha = active ? 0.35 : 0.12;
  }

  dispose(): void {
    for (const t of this.trails) {
      t.mesh.dispose();
      t.mat.dispose();
    }
    this.rig.dispose();
    this.root.dispose();
    this.hitbox.dispose();
  }
}
