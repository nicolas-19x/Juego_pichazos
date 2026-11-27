/**
 * Vista de un luchador en el graybox. Solo LEE el estado de la simulación.
 * Cápsula con colores por fase (preparación amarillo, activa rojo, recuperación azul),
 * brazo que se recoge (anticipación) y se extiende (activa), escudo de guardia que se agrieta
 * con la Firmeza, aura de Resonancia y visualización de hitboxes.
 */
import { Color3, MeshBuilder, PointLight, Scene, StandardMaterial, TransformNode, Vector3, type Mesh, type ShadowGenerator } from "@babylonjs/core";
import { HitIntensity, isActiveAt, lastActiveTick, hasHitbox, isProjectile } from "../sim/data";
import type { Fighter } from "../sim/state";
import { toWorld } from "../game/coords";

const lerpColor = (a: Color3, b: Color3, t: number): Color3 => Color3.Lerp(a, b, t);

export class FighterView {
  readonly root: TransformNode;
  private readonly body: Mesh;
  private readonly bodyMat: StandardMaterial;
  private readonly nose: Mesh;
  private readonly arm: Mesh;
  private readonly armMat: StandardMaterial;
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
  private flash = 0;
  private shake = 0;
  /** Ocultar la cápsula (cuando el ragdoll la sustituye). */
  hidden = false;

  constructor(scene: Scene, fighter: Fighter, readonly baseColor: Color3, shadows: ShadowGenerator | null) {
    this.radius = fighter.def.bodyRadius;
    this.height = fighter.def.bodyHeight;
    this.root = new TransformNode(`P${fighter.index + 1}`, scene);

    this.body = MeshBuilder.CreateCapsule("body", { radius: this.radius, height: this.height, tessellation: 16, subdivisions: 2 }, scene);
    this.body.parent = this.root;
    this.body.position.y = this.height / 2;
    this.bodyMat = new StandardMaterial("bodyMat", scene);
    this.bodyMat.diffuseColor = baseColor.clone();
    this.bodyMat.specularColor = new Color3(0.25, 0.25, 0.25);
    this.body.material = this.bodyMat;
    shadows?.addShadowCaster(this.body);

    this.nose = MeshBuilder.CreateBox("nose", { width: 0.18, height: 0.12, depth: 0.3 }, scene);
    this.nose.parent = this.root;
    this.nose.position.set(0, this.height * 0.82, this.radius + 0.05);
    const noseMat = new StandardMaterial("noseMat", scene);
    noseMat.diffuseColor = baseColor.scale(0.45);
    this.nose.material = noseMat;

    this.arm = MeshBuilder.CreateBox("arm", { size: 1 }, scene);
    this.arm.parent = this.root;
    this.armMat = new StandardMaterial("armMat", scene);
    this.arm.material = this.armMat;
    shadows?.addShadowCaster(this.arm);

    this.guard = MeshBuilder.CreateTorus("guard", { diameter: 1, thickness: 0.06, tessellation: 40 }, scene);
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
    auraMat.alpha = 0.16;
    this.aura.material = auraMat;
    this.auraLight = new PointLight("auraLight", new Vector3(0, this.height / 2, 0), scene);
    this.auraLight.parent = this.root;
    this.auraLight.diffuse = new Color3(1, 0.8, 0.35);
    this.auraLight.range = 5;
    this.auraLight.intensity = 0;

    this.hitbox = MeshBuilder.CreateSphere("hitbox", { diameter: 1, segments: 12 }, scene);
    this.hitboxMat = new StandardMaterial("hitboxMat", scene);
    this.hitboxMat.disableLighting = true;
    this.hitbox.material = this.hitboxMat;

    this.snap(fighter);
  }

  snap(f: Fighter): void {
    this.prev = toWorld(f.position, f.height);
    this.curr = this.prev.clone();
  }

  onTick(f: Fighter): void {
    this.prev.copyFrom(this.curr);
    this.curr = toWorld(f.position, f.height);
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

  /** Ángulo de orientación en el mundo (para la capa). */
  yaw(f: Fighter): number {
    return Math.atan2(f.facing.x, -f.facing.z);
  }

  /** Punto de anclaje de la capa (espalda, a la altura de los hombros). */
  capeAnchor(f: Fighter, alpha: number): Vector3 {
    const p = this.interpolated(alpha);
    const back = new Vector3(-f.facing.x, 0, f.facing.z).scale(this.radius + 0.04);
    return p.add(back).add(new Vector3(0, this.height * 0.78, 0));
  }

  render(f: Fighter, alpha: number, showHitboxes: boolean, dt: number): void {
    const pos = this.interpolated(alpha);
    if (this.shake > 0) {
      this.shake -= dt;
      pos.x += (Math.random() - 0.5) * 0.08;
      pos.z += (Math.random() - 0.5) * 0.08;
    }
    this.root.position.copyFrom(pos);
    this.root.rotation.y = this.yaw(f);
    this.root.setEnabled(!this.hidden);

    // Postura: derribado / levantándose / en el aire / K.O.
    let lie = 0;
    if (f.state === "Knockdown" || f.state === "KO") lie = 1;
    else if (f.state === "GetUp") lie = 1 - Math.min(1, f.stateTick / Math.max(1, f.stateDuration));
    else if (f.state === "Airborne") lie = 0.5;
    this.body.rotation.x = (-Math.PI / 2) * lie;
    this.body.position.y = this.height / 2 + (this.radius - this.height / 2) * lie;
    this.body.position.z = -lie * this.height * 0.3;

    this.bodyMat.diffuseColor = this.bodyColor(f);
    this.bodyMat.emissiveColor = this.flash > 0 ? new Color3(0.9, 0.9, 0.9) : Color3.Black();
    this.updateArm(f);
    this.updateGuard(f);

    const res = f.resonanceActive;
    this.aura.setEnabled(res);
    this.auraLight.intensity = res ? 1.4 + 0.4 * Math.sin(performance.now() / 90) : 0;
    if (res) {
      const pulse = 1 + 0.08 * Math.sin(performance.now() / 100);
      this.aura.scaling.set(this.radius * 3.2 * pulse, this.height * 0.75 * pulse, this.radius * 3.2 * pulse);
    }

    const invulnBlink = f.invulnTicks > 0 && f.invulnTicks < 900 && Math.floor(performance.now() / 50) % 2 === 0;
    this.body.visibility = invulnBlink ? 0.35 : 1;

    this.updateHitbox(f, showHitboxes);
    if (this.flash > 0) this.flash--;
  }

  private bodyColor(f: Fighter): Color3 {
    let c = this.baseColor.clone();
    switch (f.state) {
      case "Action": {
        const a = f.action;
        if (a) {
          if (f.actionTick <= a.startup) c = lerpColor(c, new Color3(1, 0.92, 0.2), 0.35);
          else if (isActiveAt(a, f.actionTick)) c = lerpColor(c, new Color3(1, 0.15, 0.1), 0.55);
          else c = lerpColor(c, new Color3(0.2, 0.3, 0.9), 0.45);
        }
        if (f.armorLeft > 0) c = lerpColor(c, new Color3(1, 0.75, 0.1), 0.5);
        break;
      }
      case "Hitstun":
      case "Airborne":
        c = lerpColor(c, Color3.White(), 0.45);
        break;
      case "Guard":
      case "Blockstun":
        c = lerpColor(c, new Color3(0.3, 0.9, 1), 0.3);
        break;
      case "GuardBroken":
        c = lerpColor(c, Color3.Magenta(), 0.6);
        break;
      case "Stunned":
      case "ParryRecovery":
        c = lerpColor(c, new Color3(0.6, 0.2, 0.9), 0.6);
        break;
      case "KO":
        c = lerpColor(c, Color3.Black(), 0.6);
        break;
      case "Dodge":
      case "Backstep":
        c = lerpColor(c, Color3.Gray(), 0.4);
        break;
      default:
        break;
    }
    return c;
  }

  private updateArm(f: Fighter): void {
    const a = f.action;
    if (f.state !== "Action" || !a || (!hasHitbox(a) && !isProjectile(a))) {
      this.arm.setEnabled(false);
      return;
    }
    this.arm.setEnabled(true);
    const reach = isProjectile(a) ? 0.8 : a.reach;
    let ext: number;
    if (f.actionTick <= a.startup) ext = 0.15 + (0.05 - 0.15) * (f.actionTick / Math.max(1, a.startup));
    else if (isActiveAt(a, f.actionTick)) ext = reach;
    else ext = reach + (0.15 - reach) * ((f.actionTick - lastActiveTick(a)) / Math.max(1, a.recovery));
    const y = Math.min(Math.max(isProjectile(a) ? a.projectile!.height : a.hitHeight, 0.3), this.height * 0.9);
    const thick = a.intensity >= HitIntensity.Fuerte ? 0.24 : 0.16;
    this.arm.scaling.set(thick, thick, Math.max(0.05, ext));
    this.arm.position.set(0.1, y, ext / 2);
    const active = isActiveAt(a, f.actionTick);
    this.armMat.diffuseColor = active ? new Color3(1, 0.3, 0.2) : lerpColor(this.baseColor, Color3.White(), 0.3);
    this.armMat.emissiveColor = active ? new Color3(0.9, 0.25, 0.1) : Color3.Black();
  }

  private updateGuard(f: Fighter): void {
    const guarding = f.state === "Guard" || f.state === "Blockstun";
    this.guard.setEnabled(guarding);
    if (!guarding) return;
    const ratio = Math.min(1, Math.max(0, f.firmeza / Math.max(1, f.def.maxFirmeza)));
    const size = this.radius * 2 * (1.2 + 0.6 * ratio);
    this.guard.scaling.set(size, size, size);
    this.guard.position.y = this.height * 0.55;
    // El escudo se agrieta: de cian a rojo al perder Firmeza; dorado durante la ventana de contra.
    let c = lerpColor(new Color3(1, 0.2, 0.2), new Color3(0.3, 0.9, 1), ratio);
    if (f.parryWindowLeft > 0) c = new Color3(1, 0.9, 0.3);
    this.guardMat.emissiveColor = c;
    this.guardMat.alpha = 0.55;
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
    this.hitboxMat.alpha = active ? 0.45 : 0.15;
  }

  dispose(): void {
    this.root.dispose();
    this.hitbox.dispose();
  }
}
