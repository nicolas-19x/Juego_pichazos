/**
 * Animador procedural: convierte el estado de la simulación en una pose del cuerpo en cada frame.
 * La simulación manda: los ataques se muestrean por su tick (frame data), y durante la fase activa
 * el miembro que golpea se coloca en el hitbox. La animación nunca decide el combate.
 * TypeScript puro (sin Babylon): se prueba con Vitest.
 */
import { hasHitbox, lastActiveTick, type ActionDefinition } from "../sim/data";
import type { Fighter } from "../sim/state";
import { BODIES, type AnimKey, type CharacterBody, type Ease, type Limb } from "./moves";
import { add, applyDelta, clonePose, easeIn, easeInOut, easeOut, len, lerpPose, solvePose, sub, v3, type Pose, type V3 } from "./pose";
import { weaponFrame } from "./weapon";

const ease = (e: Ease | undefined, t: number): number =>
  e === "in" ? easeIn(t) : e === "out" ? easeOut(t) : e === "linear" ? t : easeInOut(t);
/** Por defecto, la anticipación (antes del golpe) sale rápido y se asienta: más viva que un inout. */
const defaultEase = (at: number): Ease => (at <= 1 ? "out" : "inout");

/** Tiempo normalizado de la acción: 0→1 preparación, 1→2 activa, 2→3 recuperación. */
export function actionTime(a: ActionDefinition, tick: number): number {
  if (tick <= a.startup) return a.startup > 0 ? tick / a.startup : 1;
  const t2 = tick - a.startup;
  if (t2 <= a.active) return 1 + (a.active > 0 ? t2 / a.active : 1);
  return 2 + Math.min(1, (t2 - a.active) / Math.max(1, a.recovery));
}

/** Centro del hitbox en el espacio local del luchador. */
export const hitboxLocal = (a: ActionDefinition): V3 => v3(0, a.hitHeight, a.reach);

function strikeTarget(a: ActionDefinition, limb: Limb, side: "L" | "R"): V3 {
  const c = hitboxLocal(a);
  if (limb === "both") return v3(c.x + (side === "L" ? 0.08 : -0.08), c.y, c.z);
  const lat = limb === "handL" || limb === "footL" ? 0.04 : -0.04;
  return v3(c.x + lat, c.y, c.z);
}

/**
 * Con arma, lo que debe llegar al hitbox es el centro de la pala: se corrige el objetivo de la mano
 * resolviendo el IK un par de veces (la muñeca y el antebrazo deciden hacia dónde apunta la pala).
 */
function placeWeapon(body: CharacterBody, pose: Pose, target: V3): void {
  const w = body.weapon;
  if (!w || pose.bodyYaw !== 0 || pose.bodyPitch !== 0 || pose.bodyRoll !== 0) return;
  for (let it = 0; it < 3; it++) {
    const c = weaponFrame(solvePose(pose, body.dims), pose, w).center;
    const d = sub(target, c);
    if (len(d) < 0.01) break;
    pose.handR = add(pose.handR, d);
  }
}

/** Evalúa la animación de una acción en el tiempo `u`, partiendo de la pose `entry`. */
export function evalMove(body: CharacterBody, a: ActionDefinition, u: number, entry: Pose): { pose: Pose; strike: Limb | null } {
  const anim = body.moves[a.id];
  const stance = body.stance;
  if (!anim) return { pose: stance, strike: null };

  // Construye las poses absolutas de cada clave (con el miembro colocado en el hitbox si golpea).
  const keys: { at: number; pose: Pose; ease?: Ease; strike?: Limb }[] = [{ at: 0, pose: entry }];
  // Las claves son acumulativas: cada una parte de la anterior (sin la colocación en el hitbox).
  let prev = stance;
  for (const k of anim.keys as AnimKey[]) {
    const base = applyDelta(k.at >= 3 ? stance : prev, k.pose); // la clave final parte de la guardia
    let pose = base;
    if (k.strike) {
      pose = clonePose(base);
      if (k.strike === "both") {
        pose.handL = strikeTarget(a, "both", "L");
        pose.handR = strikeTarget(a, "both", "R");
      } else {
        pose[k.strike] = strikeTarget(a, k.strike, "L");
      }
      if (body.weapon && (k.strike === body.weapon.hand || k.strike === "both")) placeWeapon(body, pose, hitboxLocal(a));
    }
    keys.push({ at: k.at, pose, ease: k.ease ?? defaultEase(k.at), strike: k.strike });
    prev = base;
  }
  if (keys[keys.length - 1].at < 3) keys.push({ at: 3, pose: stance, ease: "out" }); // vuelta a la guardia sin arrastrar

  let i = 1;
  while (i < keys.length - 1 && keys[i].at < u) i++;
  const k0 = keys[i - 1];
  const k1 = keys[i];
  const span = Math.max(1e-6, k1.at - k0.at);
  const t = Math.min(1, Math.max(0, (u - k0.at) / span));
  const pose = lerpPose(k0.pose, k1.pose, ease(k1.ease, t));
  // Miembro "activo" para el resaltado visual.
  const activeKey = u >= 1 && u <= 2 ? (k1.strike ?? k0.strike ?? anim.limb ?? null) : null;
  return { pose, strike: activeKey };
}

export interface AnimOutput {
  pose: Pose;
  /** Miembro que golpea en este momento (para el brillo). */
  strike: Limb | null;
  /** Miembro que se prepara (anticipación). */
  windup: Limb | null;
}

export class FighterAnimator {
  readonly body: CharacterBody;
  private walkPhase = 0;
  private walkAmount = 0;
  private sideAmount = 0;
  private last: Pose;
  private blendFrom: Pose | null = null;
  private blendT = 1;
  private blendDur = 0.08;
  private sourceKey = "";
  private entry: Pose;
  private hitIntensity = 1;
  private hitFromBehind = false;
  private hitKind = "media";
  /** Alterna el lado del latigazo: dos golpes seguidos nunca se ven iguales. */
  private hitSide = 1;
  private time = 0;

  constructor(characterId: string) {
    this.body = BODIES[characterId] ?? BODIES.nico;
    this.last = clonePose(this.body.stance);
    this.entry = this.last;
  }

  /** Lo llama la vista cuando el luchador recibe un golpe (intensidad 0..3). */
  onHit(intensity: number, fromBehind = false, kind = ""): void {
    this.hitIntensity = intensity;
    this.hitFromBehind = fromBehind;
    this.hitKind = kind || (intensity >= 2 ? "fuerte" : intensity >= 1 ? "media" : "leve");
    this.hitSide = -this.hitSide;
    // Un golpe nuevo reinicia la reacción aunque el estado no cambie (combos).
    this.sourceKey = "";
  }

  /**
   * @param f estado de la simulación
   * @param fraction fracción [0,1) del siguiente tick (interpolación suave entre ticks)
   * @param localVelocity velocidad del luchador en su espacio local (m/s): z hacia el rival, x lateral
   * @param dt segundos desde el frame anterior
   */
  update(f: Fighter, fraction: number, localVelocity: V3, dt: number): AnimOutput {
    this.time += dt;
    const key = this.keyFor(f);
    if (key !== this.sourceKey) {
      // Transición: mezcla desde la última pose mostrada.
      this.blendFrom = clonePose(this.last);
      this.blendFrom.bodyYaw = wrapAngle(this.blendFrom.bodyYaw);
      this.entry = this.blendFrom;
      this.blendT = 0;
      this.blendDur = f.state === "Action" ? 0.0 : f.state === "Hitstun" || f.state === "GuardBroken" || f.state === "Blockstun" ? 0.016 : 0.06;
      this.sourceKey = key;
    }

    let out: AnimOutput;
    if (f.state === "Action" && f.action) {
      const u = actionTime(f.action, f.actionTick + fraction);
      const r = evalMove(this.body, f.action, Math.min(3, u), this.entry);
      const windup = u < 1 && hasHitbox(f.action) ? (this.body.moves[f.action.id]?.limb ?? null) : null;
      out = { pose: r.pose, strike: f.actionTick <= lastActiveTick(f.action) ? r.strike : null, windup };
    } else {
      out = { pose: this.statePose(f, fraction, localVelocity, dt), strike: null, windup: null };
    }

    if (this.blendFrom && this.blendT < 1) {
      this.blendT = this.blendDur <= 0 ? 1 : Math.min(1, this.blendT + dt / this.blendDur);
      out.pose = lerpPose(this.blendFrom, out.pose, easeInOut(this.blendT));
    }
    this.last = out.pose;
    return out;
  }

  private keyFor(f: Fighter): string {
    if (f.state === "Action" && f.action) return `A:${f.actionInstance}`;
    if (f.state === "Neutral") return "N";
    return `${f.state}`;
  }

  private statePose(f: Fighter, fraction: number, vel: V3, dt: number): Pose {
    const s = this.body.stance;
    const g = applyDelta(s, this.body.guard);
    const prog = f.stateDuration > 0 ? Math.min(1, (f.stateTick + fraction) / f.stateDuration) : 0;
    const breathe = Math.sin(this.time * 2.4) * 0.012;

    switch (f.state) {
      case "Neutral":
        return this.locomotion(s, vel, dt, breathe);
      case "Guard":
        return this.locomotion(g, vel, dt, breathe * 0.5);
      case "Blockstun": {
        // Impacto en la guardia: compresión rápida hacia atrás.
        const k = Math.sin(Math.min(1, prog * 1.4) * Math.PI) * 0.8;
        return applyDelta(g, { pelvis: v3(g.pelvis.x, g.pelvis.y - 0.05 * k, g.pelvis.z - 0.1 * k), spinePitch: g.spinePitch - 0.25 * k, headPitch: g.headPitch + 0.2 * k });
      }
      case "Hitstun":
        return this.hitReaction(s, prog);
      case "GuardBroken": {
        // Guardia rota: brazos abiertos, tambaleo hacia atrás.
        const wob = Math.sin(this.time * 9) * 0.05;
        return applyDelta(s, {
          pelvis: v3(0, s.pelvis.y - 0.04, -0.12), spinePitch: -0.45 + wob, headPitch: -0.4, chestYaw: 0, hipYaw: -0.2,
          handL: v3(0.55, 1.45, -0.05), handR: v3(-0.55, 1.4, -0.1), elbowL: v3(0, -1, 0), elbowR: v3(0, -1, 0), fist: 0,
          footR: v3(s.footR.x, 0, s.footR.z - 0.1),
        });
      }
      case "Stunned":
      case "ParryRecovery": {
        // Aturdido: tambaleo, brazos caídos.
        const wob = Math.sin(this.time * 7) * 0.12;
        return applyDelta(s, {
          pelvis: v3(0, s.pelvis.y - 0.05, -0.05), spinePitch: 0.35 + wob * 0.5, spineRoll: wob, headPitch: 0.5, chestYaw: 0,
          handL: v3(0.25, 0.95, 0.1), handR: v3(-0.25, 0.92, 0.05), elbowL: v3(1, 0, 0), elbowR: v3(-1, 0, 0), fist: 0,
        });
      }
      case "Airborne": {
        // En el aire: cuerpo arqueado hacia atrás que gira según la velocidad vertical.
        const tilt = f.verticalVelocity > 0 ? -0.6 : -0.6 - Math.min(1, -f.verticalVelocity / 6) * 0.9;
        return applyDelta(s, {
          bodyPitch: tilt, spinePitch: -0.3, headPitch: -0.3, hipYaw: 0, chestYaw: 0,
          handL: v3(0.45, 1.6, -0.15), handR: v3(-0.45, 1.6, -0.2), elbowL: v3(1, 0, 0), elbowR: v3(-1, 0, 0),
          footL: v3(0.15, 0.25, 0.3), footR: v3(-0.15, 0.1, 0.1), kneeL: v3(0, 0, 1), kneeR: v3(0, 0, 1), fist: 0,
        });
      }
      case "Knockdown":
      case "KO":
        return this.lying(s);
      case "GetUp": {
        // Levantarse: de tumbado a agachado y a la guardia.
        const lie = this.lying(s);
        const crouch = applyDelta(s, { pelvis: v3(0, s.pelvis.y * 0.62, -0.05), spinePitch: 0.7, handL: v3(0.2, 0.35, 0.35), handR: v3(-0.2, 0.4, 0.2), footL: v3(s.footL.x, 0, 0.18), footR: v3(s.footR.x, 0, -0.15), headPitch: -0.3 });
        return prog < 0.5 ? lerpPose(lie, crouch, easeInOut(prog * 2)) : lerpPose(crouch, s, easeInOut((prog - 0.5) * 2));
      }
      case "Dodge": {
        // Paso lateral: se agacha y se inclina hacia el lado del paso.
        const side = f.dodgeDirection >= 0 ? 1 : -1;
        const k = Math.sin(prog * Math.PI);
        return applyDelta(g, { pelvis: v3(0, g.pelvis.y - 0.14 * k, g.pelvis.z), spineRoll: -0.4 * side * k, spinePitch: g.spinePitch + 0.15 * k, bodyRoll: 0.12 * side * k });
      }
      case "Backstep": {
        const k = Math.sin(prog * Math.PI);
        return applyDelta(g, { pelvis: v3(0, g.pelvis.y + 0.06 * k, g.pelvis.z - 0.08 * k), spinePitch: g.spinePitch - 0.25 * k, footL: v3(s.footL.x, 0.12 * k, s.footL.z) });
      }
      default:
        return s;
    }
  }

  private lying(s: Pose): Pose {
    return applyDelta(s, {
      pelvis: v3(0, 0.13, -0.5), bodyPitch: -Math.PI / 2 + 0.05, spinePitch: -0.05, spineRoll: 0, hipYaw: 0, chestYaw: 0,
      headPitch: 0.3, handL: v3(0.42, 1.2, -0.05), handR: v3(-0.42, 1.15, 0.05), elbowL: v3(1, 0, 0), elbowR: v3(-1, 0, 0),
      footL: v3(0.18, 0, 0.15), footR: v3(-0.2, 0, 0.05), kneeL: v3(0.2, 0, 1), kneeR: v3(-0.2, 0, 1), fist: 0,
    });
  }

  /**
   * Reacción al golpe por niveles (docs/COMBATE_V2.md §8.2): leve (latigazo corto), media (dobla el
   * tronco), fuerte (torsión y paso atrás), giro (media vuelta) y bajo (se dobla hacia delante).
   * El lado alterna en cada golpe para que un combo no repita la misma reacción.
   */
  private hitReaction(s: Pose, prog: number): Pose {
    const k = this.hitIntensity;
    const side = this.hitSide;
    const curveFast = prog < 0.07 ? easeOut(prog / 0.07) : prog < 0.3 ? 1 - 0.25 * easeInOut((prog - 0.07) / 0.23) : 0.75 * (1 - easeInOut((prog - 0.3) / 0.7));
    if (this.hitKind === "bajo") {
      // Golpe al cuerpo bajo: se dobla hacia delante, manos al vientre.
      const c = curveFast;
      return applyDelta(s, {
        pelvis: v3(0, s.pelvis.y - 0.08 * c, s.pelvis.z - 0.14 * c), spinePitch: s.spinePitch + 0.65 * c, headPitch: s.headPitch + 0.35 * c,
        chestYaw: s.chestYaw * (1 - c), handL: v3(0.1, s.handL.y - 0.32 * c, 0.2 + (s.handL.z - 0.2) * (1 - c)), handR: v3(-0.08, s.handR.y - 0.3 * c, 0.15 + (s.handR.z - 0.15) * (1 - c)),
        fist: 1 - 0.7 * c, footR: v3(s.footR.x, 0, s.footR.z - 0.08 * c),
      });
    }
    if (this.hitKind === "giro") {
      // Golpe de contra fuerte: media vuelta del cuerpo y brazos que se abren.
      const c = prog < 0.12 ? easeOut(prog / 0.12) : 1 - easeInOut((prog - 0.12) / 0.88);
      return applyDelta(s, {
        bodyYaw: -0.95 * side * c, spineRoll: 0.3 * side * c, spinePitch: s.spinePitch - 0.35 * c, headPitch: s.headPitch - 0.45 * c,
        pelvis: v3(0, s.pelvis.y - 0.06 * c, s.pelvis.z - 0.16 * c),
        handL: v3(s.handL.x + 0.3 * c, s.handL.y + 0.05 * c, s.handL.z - 0.25 * c), handR: v3(s.handR.x - 0.3 * c, s.handR.y, s.handR.z - 0.2 * c),
        fist: 1 - 0.8 * c, footL: v3(s.footL.x, 0.08 * c, s.footL.z - 0.1 * c),
      });
    }
    const heavy = this.hitKind === "fuerte";
    const light = this.hitKind === "leve";
    const amp = (0.45 + 0.28 * Math.min(3, k)) * (light ? 0.7 : 1);
    // Latigazo casi instantáneo (pico al 7 %), pequeño rebote y vuelta firme a la guardia.
    const curve = prog < 0.07 ? easeOut(prog / 0.07) : prog < 0.3 ? 1 - 0.25 * easeInOut((prog - 0.07) / 0.23) : 0.75 * (1 - easeInOut((prog - 0.3) / 0.7));
    const dir = this.hitFromBehind ? -1 : 1;
    return applyDelta(s, {
      pelvis: v3(0, s.pelvis.y - 0.05 * curve, s.pelvis.z - (heavy ? 0.2 : 0.12) * curve * dir),
      spinePitch: s.spinePitch - amp * curve * dir, headPitch: s.headPitch - (amp + 0.2) * curve * dir,
      chestYaw: s.chestYaw + (heavy ? 0.75 : 0.4) * curve * side, spineRoll: 0.15 * curve * side,
      handL: v3(s.handL.x + 0.15 * curve, s.handL.y - 0.1 * curve, s.handL.z - 0.2 * curve),
      handR: v3(s.handR.x - 0.12 * curve, s.handR.y - 0.12 * curve, s.handR.z - 0.15 * curve),
      footL: v3(s.footL.x, 0.06 * curve * (k >= 2 ? 1 : 0), s.footL.z - 0.05 * curve),
      fist: 1 - 0.6 * curve,
    });
  }

  /** Locomoción: ciclo de pasos que avanza con la distancia recorrida (los pies no patinan) y rebote vivo en reposo. */
  private locomotion(base: Pose, vel: V3, dt: number, breathe: number): Pose {
    const fwd = vel.z;
    const side = vel.x;
    const speed = Math.hypot(fwd, side);
    const scaleH = this.body.dims.height / 1.8;
    const heavy = this.body.dims.height > 1.9;
    const target = Math.min(1, speed / 1.5);
    this.walkAmount += (target - this.walkAmount) * Math.min(1, dt * 18);
    this.sideAmount += ((speed > 0.05 ? side / speed : 0) - this.sideAmount) * Math.min(1, dt * 18);
    const stride = 0.36 * scaleH;
    this.walkPhase += (speed * dt * Math.PI) / Math.max(0.1, stride);

    const p = clonePose(base);
    // Reposo: rebote de pies (más ligero en EJE, más pesado y lento en BASTIÓN) y respiración.
    const bounceRate = heavy ? 4.2 : 6.5;
    const bounce = (Math.sin(this.time * bounceRate) * 0.5 + 0.5) * (heavy ? 0.018 : 0.03) * (1 - this.walkAmount);
    p.pelvis = v3(p.pelvis.x, p.pelvis.y + breathe - bounce, p.pelvis.z);
    p.handL = v3(p.handL.x, p.handL.y + breathe * 0.6 - bounce * 0.6, p.handL.z + Math.sin(this.time * bounceRate * 0.5) * 0.015);
    p.handR = v3(p.handR.x, p.handR.y + breathe * 0.6 - bounce * 0.6, p.handR.z - Math.sin(this.time * bounceRate * 0.5) * 0.012);
    p.spinePitch += bounce * 0.8;
    if (this.walkAmount < 0.02) return p;

    const w = this.walkAmount;
    const ph = this.walkPhase;
    const dirSign = fwd >= 0 ? 1 : -1;
    const lat = this.sideAmount;
    const swing = (o: number) => Math.sin(ph + o) * stride * 0.55 * w;
    const lift = (o: number) => Math.max(0, Math.cos(ph + o)) * 0.15 * scaleH * w;
    const mvFwd = (1 - Math.abs(lat)) * dirSign;
    p.footL = v3(base.footL.x + swing(0) * lat, lift(0), base.footL.z + swing(0) * mvFwd);
    p.footR = v3(base.footR.x + swing(Math.PI) * lat, lift(Math.PI), base.footR.z + swing(Math.PI) * mvFwd);
    p.kneeL = v3(base.kneeL.x, base.kneeL.y + lift(0) * 2, base.kneeL.z);
    p.kneeR = v3(base.kneeR.x, base.kneeR.y + lift(Math.PI) * 2, base.kneeR.z);
    p.pelvis = v3(p.pelvis.x + Math.sin(ph) * 0.02 * w, p.pelvis.y - Math.abs(Math.cos(ph)) * 0.045 * w, p.pelvis.z + 0.05 * w * dirSign);
    // El tronco se inclina hacia la marcha y contrarrota con los pasos; los puños acompañan.
    p.spinePitch += 0.12 * w * dirSign;
    p.chestYaw += Math.sin(ph) * 0.12 * w;
    p.hipYaw -= Math.sin(ph) * 0.06 * w;
    p.handL = v3(p.handL.x, p.handL.y - Math.abs(Math.sin(ph)) * 0.03 * w, p.handL.z - Math.sin(ph) * 0.06 * w);
    p.handR = v3(p.handR.x, p.handR.y - Math.abs(Math.sin(ph)) * 0.03 * w, p.handR.z + Math.sin(ph) * 0.06 * w);
    return p;
  }
}

function wrapAngle(a: number): number {
  let x = a % (Math.PI * 2);
  if (x > Math.PI) x -= Math.PI * 2;
  if (x < -Math.PI) x += Math.PI * 2;
  return x;
}
