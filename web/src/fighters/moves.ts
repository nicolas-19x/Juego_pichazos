/**
 * Proporciones, guardias y animaciones de ataque de EJE y BASTIÓN.
 *
 * Línea de tiempo normalizada de cada acción: 0→1 preparación, 1→2 activa, 2→3 recuperación.
 * Así la animación se estira o encoge con el frame data sin reescribirla.
 * Una clave con `strike` lleva la mano o el pie al centro del hitbox de la simulación:
 * lo que se ve golpear es exactamente lo que golpea.
 */
import { v3, type BodyDims, type Pose, type PoseDelta, type V3 } from "./pose";
import { RAQUETA, type WeaponDef } from "./weapon";

export type Limb = "handL" | "handR" | "footL" | "footR" | "both";
export type Ease = "in" | "out" | "inout" | "linear";

export interface AnimKey {
  at: number;
  pose: PoseDelta;
  strike?: Limb;
  ease?: Ease;
}

export interface MoveAnim {
  keys: AnimKey[];
  /** Miembro que se ilumina en la fase activa. */
  limb?: Limb;
}

export interface CharacterBody {
  dims: BodyDims;
  stance: Pose;
  guard: PoseDelta;
  moves: Record<string, MoveAnim>;
  colors: { suit: [number, number, number]; suit2: [number, number, number]; skin: [number, number, number]; glove: [number, number, number]; boot: [number, number, number] };
  /** Si existe, el cuerpo se dibuja con este modelo con piel (assets/<id>) en vez de piezas simples. */
  skinned?: string;
  /** Arma en la mano trasera: con ella golpean las claves de esa mano. */
  weapon?: WeaponDef;
  /** Color de la magia de las manos (orbes y estelas). */
  magic?: [number, number, number];
}

const P = (x: number, y: number, z: number): V3 => v3(x, y, z);

// Guardia base de complexión media (de la antigua EJE, ya no jugable); NICO parte de ella.
const baseStance: Pose = {
  pelvis: P(0, 0.86, 0), hipYaw: -0.45, spinePitch: 0.1, spineRoll: 0, chestYaw: 0.22, headPitch: 0.05, headYaw: 0,
  bodyPitch: 0, bodyRoll: 0, bodyYaw: 0,
  handL: P(0.1, 1.38, 0.33), handR: P(-0.06, 1.36, 0.16),
  footL: P(0.14, 0, 0.24), footR: P(-0.12, 0, -0.24),
  elbowL: P(1, -1, -0.2), elbowR: P(-1, -1, -0.3), kneeL: P(0.4, 0, 1), kneeR: P(-0.2, 0, 1), fist: 1,
};

// ----------------------------------------------------------------------------- NICO (cuerpo escaneado, 1,78 m)
// Medidas tomadas del modelo (tools/nico/step3_skin.py usa las mismas): el esqueleto con piel coincide
// con el IK, así que los golpes de EJE se reutilizan con una guardia algo más alta y suelta.
const nicoDims: BodyDims = {
  height: 1.78, spine: 0.55, neck: 0.07, headRadius: 0.12, shoulderHalf: 0.19, hipHalf: 0.1,
  upperArm: 0.28, foreArm: 0.25, thigh: 0.42, shin: 0.415, footLength: 0.27, ankleHeight: 0.085,
  chestWidth: 0.42, chestDepth: 0.26, waistWidth: 0.36, pelvisWidth: 0.38, armRadius: 0.065, foreRadius: 0.055,
  thighRadius: 0.08, shinRadius: 0.07, handSize: 0.09,
};
// Guardia con raqueta: mano delantera alta y abierta (apunta), pala en la mano trasera a la altura del
// pecho con la cabeza hacia arriba y la goma roja hacia el rival.
const nicoStance: Pose = {
  ...baseStance, pelvis: P(0, 0.85, 0), headPitch: 0.08, chestYaw: 0.3,
  handL: P(0.14, 1.4, 0.32), handR: P(-0.16, 1.22, 0.2), elbowR: P(-1, -1, -0.4), fist: 0.6,
  wristPitch: 0.25, wristRoll: 0.9,
};

/**
 * Golpes de NICO con la raqueta: técnica real de tenis de mesa (revés, drive, smash, cortado, topspin,
 * saque) exagerada con poderes. La mano trasera lleva la pala: las claves con `strike: "handR"` colocan
 * el CENTRO DE LA PALA en el hitbox (ver placeWeapon en animator.ts).
 */
const nicoMoves: Record<string, MoveAnim> = {
  // Revés rápido: la pala cruza el cuerpo y sale con un golpe de muñeca, corto y seco.
  nico_rapida: {
    limb: "handR",
    keys: [
      { at: 0.6, pose: { handR: P(0.12, 1.22, 0.12), elbowR: P(-0.6, -1, 0.6), chestYaw: 0.55, wristPitch: -0.5, wristRoll: 1.5 }, ease: "out" },
      { at: 1.0, strike: "handR", pose: { chestYaw: -0.15, spinePitch: 0.2, pelvis: P(0, 0.84, 0.07), elbowR: P(-0.4, -1, 0.3), wristPitch: 0.35, wristRoll: 1.3, handL: P(0.18, 1.42, 0.22) }, ease: "in" },
      { at: 2.0, strike: "handR", pose: { chestYaw: -0.2, spinePitch: 0.2, pelvis: P(0, 0.84, 0.07), wristPitch: 0.45, wristRoll: 1.3, handL: P(0.18, 1.42, 0.22) } },
      { at: 2.45, pose: { handR: P(-0.2, 1.45, 0.38), wristPitch: 0.6, wristRoll: 1.1 }, ease: "out" },
    ],
  },
  // Drive de derecha: la pala baja atrás con la cadera cargada y sale hacia arriba y adelante,
  // terminando por encima del hombro contrario.
  nico_rapida2: {
    limb: "handR",
    keys: [
      { at: 0.55, pose: { handR: P(-0.45, 1.0, -0.2), elbowR: P(-1, -0.6, -0.6), chestYaw: 0.8, hipYaw: -0.6, spinePitch: 0.18, pelvis: P(0, 0.8, -0.03), wristPitch: -0.45, wristRoll: -0.2 } },
      { at: 1.0, strike: "handR", pose: { chestYaw: -0.55, hipYaw: -0.05, spinePitch: 0.22, pelvis: P(0, 0.84, 0.08), footR: P(-0.1, 0, -0.18), elbowR: P(-1, -0.5, 0), wristPitch: 0.1, wristRoll: -0.1, handL: P(0.22, 1.35, 0.1) }, ease: "in" },
      { at: 2.0, strike: "handR", pose: { chestYaw: -0.65, hipYaw: -0.05, spinePitch: 0.2, pelvis: P(0, 0.84, 0.08), footR: P(-0.1, 0, -0.18), wristPitch: 0.25, wristRoll: -0.1, handL: P(0.22, 1.35, 0.1) } },
      { at: 2.5, pose: { handR: P(0.22, 1.68, 0.22), elbowR: P(-0.3, -0.4, 1), chestYaw: -0.85, wristPitch: 0.5, wristRoll: 0.2 }, ease: "out" },
    ],
  },
  // Patada frontal (la cadena se remata con la pierna): la pala queda armada para el siguiente golpe.
  nico_rapida3: {
    limb: "footL",
    keys: [
      { at: 0.55, pose: { footL: P(0.1, 0.62, 0.3), kneeL: P(0, 0.5, 1), pelvis: P(0, 0.88, -0.02), spinePitch: -0.05, footR: P(-0.1, 0, -0.18), handR: P(-0.3, 1.35, -0.05), wristPitch: 0.5 }, ease: "out" },
      { at: 1.0, strike: "footL", pose: { spinePitch: -0.3, pelvis: P(0, 0.9, 0.05), kneeL: P(0, 1, 0.2), handL: P(0.18, 1.45, 0.2), handR: P(-0.32, 1.42, -0.1) }, ease: "in" },
      { at: 2.0, strike: "footL", pose: { spinePitch: -0.3, pelvis: P(0, 0.9, 0.05), kneeL: P(0, 1, 0.2) } },
      { at: 2.35, pose: { footL: P(0.12, 0.45, 0.45), kneeL: P(0, 0.5, 1), spinePitch: -0.1 }, ease: "out" },
    ],
  },
  // Smash: la mano delantera apunta arriba, la pala se arma detrás de la cabeza y cae con todo el cuerpo.
  nico_fuerte: {
    limb: "handR",
    keys: [
      { at: 0.65, pose: { handR: P(-0.28, 1.98, -0.22), elbowR: P(-1, 0.4, -1), handL: P(0.25, 1.88, 0.3), elbowL: P(1, -0.5, 0.3), spinePitch: -0.32, chestYaw: 0.65, hipYaw: -0.5, pelvis: P(0, 0.92, -0.04), headPitch: -0.35, wristPitch: 0.9, wristRoll: 0.1, fist: 0 }, ease: "out" },
      { at: 1.0, strike: "handR", pose: { spinePitch: 0.5, chestYaw: -0.5, hipYaw: -0.1, pelvis: P(0, 0.8, 0.16), footL: P(0.16, 0, 0.44), footR: P(-0.12, 0.05, -0.3), headPitch: 0.25, elbowR: P(-1, 0.3, 0.2), handL: P(0.3, 1.2, 0.0), wristPitch: -0.25, wristRoll: 0 }, ease: "in" },
      { at: 2.0, strike: "handR", pose: { spinePitch: 0.55, chestYaw: -0.55, hipYaw: -0.1, pelvis: P(0, 0.79, 0.17), footL: P(0.16, 0, 0.44), headPitch: 0.25, handL: P(0.3, 1.2, 0.0), wristPitch: -0.4, wristRoll: 0 } },
      { at: 2.45, pose: { handR: P(0.2, 0.9, 0.38), elbowR: P(-0.5, 0, 1), spinePitch: 0.55, pelvis: P(0, 0.78, 0.15), wristPitch: -0.6 }, ease: "out" },
    ],
  },
  // Cortado: golpe de canto descendente con la pala (rompe la guardia).
  nico_quiebre: {
    limb: "handR",
    keys: [
      { at: 0.7, pose: { handR: P(-0.18, 2.05, -0.02), elbowR: P(-1, 0.3, -1), handL: P(0.2, 1.7, 0.25), spinePitch: -0.25, chestYaw: 0.4, hipYaw: -0.3, pelvis: P(0, 0.92, -0.05), headPitch: -0.2, wristPitch: 0.8, wristRoll: 1.57, fist: 0 }, ease: "inout" },
      { at: 1.0, strike: "handR", pose: { spinePitch: 0.6, pelvis: P(0, 0.75, 0.12), hipYaw: -0.1, chestYaw: -0.25, footL: P(0.16, 0, 0.36), headPitch: 0.2, elbowR: P(-1, -0.3, 0), wristPitch: -0.3, wristRoll: 1.57, handL: P(0.25, 1.15, 0.05) }, ease: "in" },
      { at: 2.0, strike: "handR", pose: { spinePitch: 0.62, pelvis: P(0, 0.74, 0.12), hipYaw: -0.1, chestYaw: -0.25, footL: P(0.16, 0, 0.36), headPitch: 0.2, wristPitch: -0.45, wristRoll: 1.57, handL: P(0.25, 1.15, 0.05) } },
      { at: 2.4, pose: { handR: P(0.02, 0.85, 0.5), spinePitch: 0.62, pelvis: P(0, 0.72, 0.1), footL: P(0.16, 0, 0.36), wristPitch: -0.6, wristRoll: 1.57 } },
    ],
  },
  // Topspin: pala muy baja y cerrada, cepilla hacia arriba con las piernas y lanza al rival al aire.
  nico_lanzador: {
    limb: "handR",
    keys: [
      { at: 0.6, pose: { pelvis: P(0, 0.68, -0.02), spinePitch: 0.4, chestYaw: 0.7, hipYaw: -0.65, handR: P(-0.38, 0.62, -0.12), elbowR: P(-1, -0.3, -0.6), handL: P(0.2, 1.2, 0.25), wristPitch: -1.1, wristRoll: -0.8 } },
      { at: 1.0, strike: "handR", pose: { pelvis: P(0, 0.86, 0.06), spinePitch: 0.1, chestYaw: -0.4, hipYaw: -0.1, elbowR: P(-0.5, -1, 0.3), handL: P(0.22, 1.35, 0.12), wristPitch: -0.35, wristRoll: -0.6 }, ease: "in" },
      { at: 2.0, strike: "handR", pose: { pelvis: P(0, 0.88, 0.06), spinePitch: 0.05, chestYaw: -0.45, handL: P(0.22, 1.35, 0.12), wristPitch: -0.1, wristRoll: -0.6 } },
      { at: 2.3, pose: { handR: P(-0.02, 2.02, 0.3), elbowR: P(-1, 0, 0), pelvis: P(0, 0.96, 0.04), spinePitch: -0.15, headPitch: -0.3, chestYaw: -0.4, wristPitch: 0.4, wristRoll: -0.3 }, ease: "out" },
    ],
  },
  // Remate aéreo: salto con la pala armada y smash descendente en el aire.
  nico_remate: {
    limb: "handR",
    keys: [
      { at: 0.6, pose: { pelvis: P(0, 1.1, -0.02), footL: P(0.12, 0.6, 0.12), footR: P(-0.12, 0.4, -0.2), kneeL: P(0, 1, 1), kneeR: P(0, -0.5, 1), spinePitch: -0.3, handR: P(-0.22, 2.2, -0.28), elbowR: P(-1, 0.4, -1), handL: P(0.28, 1.95, 0.25), wristPitch: 0.9, fist: 0 } },
      { at: 1.0, strike: "handR", pose: { pelvis: P(0, 1.16, 0.05), spinePitch: 0.35, chestYaw: -0.4, footR: P(-0.1, 0.42, -0.25), kneeR: P(0, -0.3, 1), handL: P(0.3, 1.5, -0.05), wristPitch: -0.2 }, ease: "in" },
      { at: 2.0, strike: "handR", pose: { pelvis: P(0, 1.08, 0.05), spinePitch: 0.4, chestYaw: -0.45, footR: P(-0.1, 0.3, -0.2), handL: P(0.3, 1.5, -0.05), wristPitch: -0.4 } },
      { at: 2.5, pose: { pelvis: P(0, 0.84, 0.05), handR: P(0.15, 0.95, 0.45), spinePitch: 0.4, footL: P(0.14, 0, 0.3), wristPitch: -0.6 }, ease: "out" },
    ],
  },
  // Saque de fuego: lanza la pelota con la mano libre y la golpea; la pelota sale ardiendo (proyectil).
  nico_proyectil: {
    limb: "handR",
    keys: [
      { at: 0.35, pose: { handL: P(0.12, 1.02, 0.28), fist: 0, handR: P(-0.38, 1.05, -0.18), elbowR: P(-1, -0.5, -0.5), chestYaw: 0.7, hipYaw: -0.55, pelvis: P(0, 0.82, -0.04), wristPitch: -0.5, wristRoll: -0.3 } },
      { at: 0.8, pose: { handL: P(0.18, 1.82, 0.32), elbowL: P(1, -0.5, 0.4), handR: P(-0.34, 1.55, -0.24), elbowR: P(-1, 0.2, -1), chestYaw: 0.8, spinePitch: -0.12, pelvis: P(0, 0.86, -0.04), headPitch: -0.3, wristPitch: 0.8, wristRoll: -0.2, fist: 0 }, ease: "out" },
      { at: 1.0, pose: { handR: P(-0.02, 1.3, 0.55), elbowR: P(-1, -0.4, 0.2), handL: P(0.25, 1.3, 0.05), chestYaw: -0.55, hipYaw: -0.1, spinePitch: 0.22, pelvis: P(0, 0.83, 0.1), footL: P(0.16, 0, 0.38), headPitch: 0.1, wristPitch: 0.15, wristRoll: -0.15 }, ease: "in" },
      { at: 2.6, pose: { handR: P(0.15, 1.55, 0.4), chestYaw: -0.75, spinePitch: 0.2, pelvis: P(0, 0.83, 0.1), footL: P(0.16, 0, 0.38), wristPitch: 0.5 } },
    ],
  },
  // Embestida: carrera agachada y revés en barrido al llegar.
  nico_asalto: {
    limb: "handR",
    keys: [
      { at: 0.6, pose: { pelvis: P(0, 0.72, -0.05), spinePitch: 0.5, chestYaw: 0.6, handR: P(0.18, 1.12, 0.05), elbowR: P(-0.5, -1, 0.6), handL: P(0.2, 1.05, -0.15), footR: P(-0.1, 0, -0.38), wristPitch: -0.6, wristRoll: 1.5 } },
      { at: 1.0, strike: "handR", pose: { pelvis: P(0, 0.95, 0.1), spinePitch: 0.5, chestYaw: -0.3, footR: P(-0.1, 0.45, -0.5), kneeR: P(0, -0.4, -1), footL: P(0.14, 0.06, 0.1), kneeL: P(0, -0.2, 1), handL: P(0.3, 1.1, -0.25), wristPitch: 0.3, wristRoll: 1.3 }, ease: "in" },
      { at: 2.0, strike: "handR", pose: { pelvis: P(0, 0.92, 0.1), spinePitch: 0.45, chestYaw: -0.4, footR: P(-0.1, 0.3, -0.48), footL: P(0.14, 0.02, 0.12), handL: P(0.3, 1.1, -0.25), wristPitch: 0.45, wristRoll: 1.3 } },
      { at: 2.4, pose: { pelvis: P(0, 0.82, 0.1), footR: P(-0.12, 0, -0.22), spinePitch: 0.3, handR: P(-0.38, 1.35, 0.3), wristPitch: 0.6 } },
    ],
  },
  // Giro de raqueta: vuelta completa con el brazo extendido; la pala barre el círculo.
  nico_giro: {
    limb: "handR",
    keys: [
      { at: 0.5, pose: { bodyYaw: -1.0, pelvis: P(0, 0.8, 0), handR: P(-0.45, 1.15, -0.1), spinePitch: 0.2, wristPitch: -0.3 } },
      { at: 1.0, pose: { bodyYaw: -2.6, pelvis: P(0, 0.84, 0), handR: P(-0.72, 1.2, 0.12), elbowR: P(-1, -0.2, 0), spineRoll: -0.25, spinePitch: 0.1, handL: P(0.3, 1.4, 0.1), footL: P(0.16, 0, 0.1), footR: P(-0.14, 0, -0.14), wristPitch: 0, wristRoll: 0.2 }, ease: "in" },
      { at: 2.0, pose: { bodyYaw: -5.4, pelvis: P(0, 0.84, 0), handR: P(-0.72, 1.2, 0.12), elbowR: P(-1, -0.2, 0), spineRoll: -0.25, handL: P(0.3, 1.4, 0.1), footL: P(0.16, 0, 0.1), footR: P(-0.14, 0, -0.14), wristPitch: 0, wristRoll: 0.2 }, ease: "linear" },
      { at: 2.6, pose: { bodyYaw: -6.2, handR: P(-0.3, 1.25, 0.15), spineRoll: 0 }, ease: "out" },
      { at: 3.0, pose: { bodyYaw: -2 * Math.PI } },
    ],
  },
  // Resonancia: alza la raqueta al cielo y la carga de energía.
  nico_resonar: {
    keys: [
      { at: 0.8, pose: { pelvis: P(0, 0.74, 0), spinePitch: 0.35, handR: P(-0.15, 1.1, 0.25), handL: P(0.12, 1.15, 0.25), hipYaw: -0.1, chestYaw: 0, headPitch: 0.3, wristPitch: -0.4 } },
      { at: 1.0, pose: { pelvis: P(0, 0.9, 0), spinePitch: -0.2, headPitch: -0.45, handR: P(-0.22, 2.18, 0.08), elbowR: P(-1, 0, 0), handL: P(0.55, 1.55, 0.25), hipYaw: -0.05, chestYaw: 0.1, fist: 0, footL: P(0.22, 0, 0.12), footR: P(-0.2, 0, -0.12), wristPitch: 0, wristRoll: 0 }, ease: "out" },
      { at: 2.2, pose: { pelvis: P(0, 0.88, 0), spinePitch: -0.18, headPitch: -0.4, handR: P(-0.2, 2.12, 0.08), handL: P(0.52, 1.5, 0.25), hipYaw: -0.05, chestYaw: 0.1, fist: 0, footL: P(0.22, 0, 0.12), footR: P(-0.2, 0, -0.12), wristPitch: 0, wristRoll: 0 } },
    ],
  },
  // Smash relámpago: salto corto, pala cargada de energía y golpe descendente enorme.
  nico_descarga: {
    limb: "handR",
    keys: [
      { at: 0.7, pose: { pelvis: P(0, 0.98, -0.06), handR: P(-0.3, 2.15, -0.3), elbowR: P(-1, 0.5, -1), handL: P(0.3, 1.9, 0.3), spinePitch: -0.4, chestYaw: 0.75, hipYaw: -0.45, headPitch: -0.35, footR: P(-0.12, 0.1, -0.24), wristPitch: 1.0, fist: 0 } },
      { at: 1.0, strike: "handR", pose: { pelvis: P(0, 0.78, 0.18), spinePitch: 0.6, chestYaw: -0.55, hipYaw: -0.1, footL: P(0.18, 0, 0.46), footR: P(-0.14, 0, -0.32), headPitch: 0.25, handL: P(0.35, 1.1, -0.05), wristPitch: -0.3 }, ease: "in" },
      { at: 2.0, strike: "handR", pose: { pelvis: P(0, 0.77, 0.18), spinePitch: 0.62, chestYaw: -0.55, hipYaw: -0.1, footL: P(0.18, 0, 0.46), footR: P(-0.14, 0, -0.32), headPitch: 0.25, handL: P(0.35, 1.1, -0.05), wristPitch: -0.45 } },
      { at: 2.5, pose: { handR: P(0.18, 0.85, 0.45), spinePitch: 0.6, pelvis: P(0, 0.76, 0.16), footL: P(0.18, 0, 0.46), wristPitch: -0.6 } },
    ],
  },
  // Definitiva "Supernova": drive, revés, drive y smash final encadenados a toda velocidad.
  nico_definitiva: {
    limb: "handR",
    keys: [
      { at: 0.8, pose: { pelvis: P(0, 0.76, -0.04), spinePitch: 0.3, chestYaw: 0.8, hipYaw: -0.5, handR: P(-0.42, 1.0, -0.2), handL: P(0.2, 1.3, 0.2), wristPitch: -0.5 } },
      { at: 1.0, strike: "handR", pose: { chestYaw: -0.5, spinePitch: 0.25, pelvis: P(0, 0.82, 0.1), wristPitch: 0.1, wristRoll: -0.1 }, ease: "in" },
      { at: 1.25, strike: "handR", pose: { chestYaw: 0.45, spinePitch: 0.28, pelvis: P(0, 0.82, 0.12), wristPitch: 0.3, wristRoll: 1.4 }, ease: "in" },
      { at: 1.5, strike: "handR", pose: { chestYaw: -0.55, spinePitch: 0.28, pelvis: P(0, 0.82, 0.14), wristPitch: 0.1, wristRoll: -0.1 }, ease: "in" },
      { at: 1.72, pose: { handR: P(-0.28, 2.1, -0.2), elbowR: P(-1, 0.4, -1), spinePitch: -0.3, chestYaw: 0.6, pelvis: P(0, 0.95, 0.1), handL: P(0.3, 1.9, 0.3), wristPitch: 1.0 }, ease: "out" },
      { at: 2.0, strike: "handR", pose: { chestYaw: -0.55, hipYaw: -0.1, spinePitch: 0.62, pelvis: P(0, 0.76, 0.18), footL: P(0.18, 0, 0.46), footR: P(-0.14, 0, -0.32), handL: P(0.35, 1.1, -0.05), wristPitch: -0.35 }, ease: "in" },
      { at: 2.5, pose: { handR: P(0.18, 0.85, 0.45), spinePitch: 0.6, pelvis: P(0, 0.76, 0.16), footL: P(0.18, 0, 0.46), wristPitch: -0.6 } },
    ],
  },
  // Devolución (respuesta tras contra o esquiva perfecta): revés de contragolpe, seco y rapidísimo.
  nico_devolucion: {
    limb: "handR",
    keys: [
      { at: 0.5, pose: { handR: P(0.15, 1.25, 0.1), elbowR: P(-0.6, -1, 0.6), chestYaw: 0.6, wristPitch: -0.5, wristRoll: 1.5, pelvis: P(0, 0.82, -0.02) }, ease: "out" },
      { at: 1.0, strike: "handR", pose: { chestYaw: -0.35, spinePitch: 0.25, pelvis: P(0, 0.82, 0.12), footL: P(0.14, 0, 0.4), wristPitch: 0.4, wristRoll: 1.3, handL: P(0.25, 1.3, 0.0), elbowR: P(-0.4, -1, 0.3) }, ease: "in" },
      { at: 2.0, strike: "handR", pose: { chestYaw: -0.4, spinePitch: 0.25, pelvis: P(0, 0.82, 0.12), footL: P(0.14, 0, 0.4), wristPitch: 0.5, wristRoll: 1.3, handL: P(0.25, 1.3, 0.0) } },
      { at: 2.45, pose: { handR: P(-0.25, 1.5, 0.4), wristPitch: 0.6, wristRoll: 1.0 }, ease: "out" },
    ],
  },
  // Punto de partido (Remate): drive, revés, drive y smash final que lanza al rival.
  nico_punto: {
    limb: "handR",
    keys: [
      { at: 0.7, pose: { handR: P(-0.45, 1.0, -0.2), elbowR: P(-1, -0.6, -0.6), chestYaw: 0.8, hipYaw: -0.6, spinePitch: 0.18, pelvis: P(0, 0.8, -0.03), wristPitch: -0.45, wristRoll: -0.2 }, ease: "out" },
      { at: 1.03, strike: "handR", pose: { chestYaw: -0.55, hipYaw: -0.05, spinePitch: 0.22, pelvis: P(0, 0.83, 0.08), elbowR: P(-1, -0.5, 0), wristPitch: 0.1, wristRoll: -0.1, handL: P(0.22, 1.35, 0.1) }, ease: "in" },
      { at: 1.17, pose: { handR: P(0.15, 1.25, 0.12), elbowR: P(-0.6, -1, 0.6), chestYaw: 0.5, wristPitch: -0.5, wristRoll: 1.5 }, ease: "out" },
      { at: 1.31, strike: "handR", pose: { chestYaw: -0.2, spinePitch: 0.22, elbowR: P(-0.4, -1, 0.3), wristPitch: 0.35, wristRoll: 1.3 }, ease: "in" },
      { at: 1.45, pose: { handR: P(-0.45, 1.0, -0.2), elbowR: P(-1, -0.6, -0.6), chestYaw: 0.8, wristPitch: -0.45, wristRoll: -0.2 }, ease: "out" },
      { at: 1.59, strike: "handR", pose: { chestYaw: -0.55, elbowR: P(-1, -0.5, 0), wristPitch: 0.1, wristRoll: -0.1 }, ease: "in" },
      { at: 1.73, pose: { handR: P(-0.28, 1.98, -0.22), elbowR: P(-1, 0.4, -1), spinePitch: -0.3, chestYaw: 0.6, handL: P(0.25, 1.88, 0.3), elbowL: P(1, -0.5, 0.3), wristPitch: 0.9, wristRoll: 0.1, headPitch: -0.3, fist: 0 }, ease: "out" },
      { at: 1.875, strike: "handR", pose: { spinePitch: 0.5, chestYaw: -0.5, hipYaw: -0.1, pelvis: P(0, 0.8, 0.16), footL: P(0.16, 0, 0.44), footR: P(-0.12, 0.05, -0.3), headPitch: 0.25, elbowR: P(-1, 0.3, 0.2), handL: P(0.3, 1.2, 0.0), wristPitch: -0.25, wristRoll: 0 }, ease: "in" },
      { at: 2.0, strike: "handR", pose: { spinePitch: 0.55, chestYaw: -0.55, hipYaw: -0.1, pelvis: P(0, 0.79, 0.17), footL: P(0.16, 0, 0.44), headPitch: 0.25, handL: P(0.3, 1.2, 0.0), wristPitch: -0.4, wristRoll: 0 } },
      { at: 2.45, pose: { handR: P(0.2, 0.9, 0.38), elbowR: P(-0.5, 0, 1), spinePitch: 0.55, pelvis: P(0, 0.78, 0.15), wristPitch: -0.6 }, ease: "out" },
    ],
  },
  nico_impulso: {
    keys: [
      { at: 0.5, pose: { pelvis: P(0, 0.72, 0), spinePitch: 0.6, handL: P(0.25, 1.0, -0.3), handR: P(-0.28, 1.05, -0.35), footR: P(-0.12, 0.2, -0.45), elbowL: P(1, 0, 1), elbowR: P(-1, 0, 1), wristPitch: 0.6 } },
      { at: 2.0, pose: { pelvis: P(0, 0.74, 0.1), spinePitch: 0.6, handL: P(0.25, 1.0, -0.3), handR: P(-0.28, 1.05, -0.35), footR: P(-0.12, 0.25, -0.5), footL: P(0.14, 0, 0.3), wristPitch: 0.6 } },
    ],
  },
};

// ----------------------------------------------------------------------------- ARIANA (vestido de gala, 1,66 m)
// Medidas del modelo (tools/ariana/build_ariana.py usa las mismas). Estilo "Danza de Oro": palmas
// abiertas, giros de vals y luz dorada; los pies se quedan bajo la falda (sin patadas) y los giros
// hacen volar el vestido (hueso de falda en skinned.ts).
const arianaDims: BodyDims = {
  height: 1.66, spine: 0.5, neck: 0.06, headRadius: 0.11, shoulderHalf: 0.15, hipHalf: 0.075,
  upperArm: 0.225, foreArm: 0.195, thigh: 0.42, shin: 0.365, footLength: 0.22, ankleHeight: 0.077,
  chestWidth: 0.32, chestDepth: 0.22, waistWidth: 0.26, pelvisWidth: 0.34, armRadius: 0.045, foreRadius: 0.038,
  thighRadius: 0.075, shinRadius: 0.055, handSize: 0.075,
};

// Guardia de bailarina: erguida, de perfil suave, mano delantera abierta a la altura del pecho y la
// trasera cerca de la barbilla; pies juntos bajo la falda.
const arianaStance: Pose = {
  pelvis: P(0, 0.84, 0), hipYaw: -0.35, spinePitch: 0.06, spineRoll: 0, chestYaw: 0.2, headPitch: 0.02, headYaw: 0,
  bodyPitch: 0, bodyRoll: 0, bodyYaw: 0,
  handL: P(0.12, 1.24, 0.34), handR: P(-0.08, 1.3, 0.14),
  footL: P(0.1, 0, 0.16), footR: P(-0.09, 0, -0.15),
  elbowL: P(1, -1, -0.2), elbowR: P(-1, -1, -0.3), kneeL: P(0.3, 0, 1), kneeR: P(-0.2, 0, 1), fist: 0,
};
const TAU = 2 * Math.PI;

const arianaMoves: Record<string, MoveAnim> = {
  // Palma de seda: la mano delantera sale abierta, rápida y recta.
  ariana_rapida: {
    limb: "handL",
    keys: [
      { at: 0.55, pose: { handL: P(0.1, 1.2, 0.18), chestYaw: 0.35, pelvis: P(0, 0.83, -0.02) } },
      { at: 1.0, strike: "handL", pose: { chestYaw: -0.15, spinePitch: 0.18, pelvis: P(0, 0.82, 0.08), handR: P(-0.06, 1.32, 0.1), elbowL: P(1, -0.5, 0) }, ease: "in" },
      { at: 2.0, strike: "handL", pose: { chestYaw: -0.18, spinePitch: 0.18, pelvis: P(0, 0.82, 0.08), handR: P(-0.06, 1.32, 0.1) } },
      { at: 2.45, pose: { handL: P(0.12, 1.26, 0.4) }, ease: "out" },
    ],
  },
  // Abanico: revés horizontal de la mano trasera, como quien abre un abanico.
  ariana_rapida2: {
    limb: "handR",
    keys: [
      { at: 0.5, pose: { chestYaw: 0.75, handR: P(0.18, 1.32, 0.18), elbowR: P(-0.3, -1, 0.6), handL: P(0.16, 1.22, 0.1) } },
      { at: 1.0, strike: "handR", pose: { chestYaw: -0.5, hipYaw: -0.05, spinePitch: 0.16, pelvis: P(0, 0.82, 0.08), elbowR: P(-1, -0.3, 0.2), handL: P(0.22, 1.18, -0.05) }, ease: "in" },
      { at: 2.0, strike: "handR", pose: { chestYaw: -0.6, hipYaw: -0.05, spinePitch: 0.16, pelvis: P(0, 0.82, 0.08), handL: P(0.22, 1.18, -0.05) } },
      { at: 2.5, pose: { handR: P(-0.42, 1.3, 0.25), chestYaw: -0.7 }, ease: "out" },
    ],
  },
  // Pirueta de luz: vuelta completa sobre sí misma (la falda vuela) y empuje con las dos palmas.
  ariana_rapida3: {
    limb: "both",
    keys: [
      { at: 0.45, pose: { bodyYaw: -2.2, pelvis: P(0, 0.9, 0), handL: P(0.42, 1.35, 0.05), handR: P(-0.42, 1.35, 0.05), elbowL: P(0, -1, -1), elbowR: P(0, -1, -1), footL: P(0.03, 0.05, 0.05), footR: P(-0.04, 0, -0.05), headPitch: -0.1 }, ease: "out" },
      { at: 0.85, pose: { bodyYaw: -TAU, pelvis: P(0, 0.84, 0.05), handL: P(0.08, 1.2, 0.12), handR: P(-0.08, 1.2, 0.12), chestYaw: 0, hipYaw: -0.15, footL: P(0.08, 0, 0.12), footR: P(-0.08, 0, -0.12) } },
      { at: 1.0, strike: "both", pose: { bodyYaw: -TAU, pelvis: P(0, 0.82, 0.14), spinePitch: 0.25, chestYaw: 0, hipYaw: -0.15, footL: P(0.12, 0, 0.34), elbowL: P(1, -0.5, 0), elbowR: P(-1, -0.5, 0) }, ease: "in" },
      { at: 2.0, strike: "both", pose: { bodyYaw: -TAU, pelvis: P(0, 0.82, 0.14), spinePitch: 0.25, chestYaw: 0, hipYaw: -0.15, footL: P(0.12, 0, 0.34) } },
      { at: 2.5, pose: { bodyYaw: -TAU, handL: P(0.08, 1.2, 0.46), handR: P(-0.08, 1.2, 0.46), spinePitch: 0.2, pelvis: P(0, 0.82, 0.12) } },
      { at: 3.0, pose: { bodyYaw: -TAU } },
    ],
  },
  // Lanza de luz: zancada profunda y estocada con los dedos de la mano trasera; la luz alarga el golpe.
  ariana_fuerte: {
    limb: "handR",
    keys: [
      { at: 0.6, pose: { pelvis: P(0, 0.8, -0.06), hipYaw: -0.6, chestYaw: 0.8, spinePitch: 0.05, handR: P(-0.25, 1.28, -0.12), elbowR: P(-1, -0.4, -0.6), handL: P(0.3, 1.3, 0.32), elbowL: P(1, -0.6, 0.2) }, ease: "out" },
      { at: 1.0, strike: "handR", pose: { pelvis: P(0, 0.72, 0.3), hipYaw: -0.15, chestYaw: -0.55, spinePitch: 0.48, footL: P(0.13, 0, 0.52), footR: P(-0.1, 0, -0.3), kneeL: P(0.2, 0, 1), handL: P(0.32, 1.15, -0.1), elbowR: P(-0.6, -0.6, 0.2), headPitch: 0.25 }, ease: "in" },
      { at: 2.0, strike: "handR", pose: { pelvis: P(0, 0.72, 0.3), hipYaw: -0.15, chestYaw: -0.55, spinePitch: 0.5, footL: P(0.13, 0, 0.52), footR: P(-0.1, 0, -0.3), handL: P(0.32, 1.15, -0.1), headPitch: 0.25 } },
      { at: 2.45, pose: { handR: P(-0.12, 1.3, 0.5), pelvis: P(0, 0.76, 0.2), spinePitch: 0.35, footL: P(0.13, 0, 0.5), footR: P(-0.1, 0, -0.28) }, ease: "out" },
    ],
  },
  // Estrella fugaz: las dos manos suben sobre la tiara y caen juntas (rompe la guardia).
  ariana_quiebre: {
    limb: "both",
    keys: [
      { at: 0.7, pose: { handL: P(0.1, 1.92, 0.02), handR: P(-0.1, 1.92, 0.02), elbowL: P(1, 0.2, -1), elbowR: P(-1, 0.2, -1), spinePitch: -0.2, chestYaw: 0, hipYaw: -0.15, pelvis: P(0, 0.92, -0.04), headPitch: -0.25, footR: P(-0.08, 0.06, -0.12) }, ease: "inout" },
      { at: 1.0, strike: "both", pose: { spinePitch: 0.5, pelvis: P(0, 0.74, 0.14), hipYaw: -0.1, chestYaw: 0, footL: P(0.12, 0, 0.36), footR: P(-0.09, 0, -0.15), headPitch: 0.2, elbowL: P(1, -0.3, 0), elbowR: P(-1, -0.3, 0) }, ease: "in" },
      { at: 2.0, strike: "both", pose: { spinePitch: 0.52, pelvis: P(0, 0.74, 0.14), hipYaw: -0.1, chestYaw: 0, footL: P(0.12, 0, 0.36), headPitch: 0.2 } },
      { at: 2.4, pose: { handL: P(0.1, 0.95, 0.48), handR: P(-0.1, 0.95, 0.48), spinePitch: 0.52, pelvis: P(0, 0.72, 0.12), footL: P(0.12, 0, 0.36) } },
    ],
  },
  // Ascensión: palma ascendente desde abajo; se alza de puntillas y lanza al rival.
  ariana_lanzador: {
    limb: "handL",
    keys: [
      { at: 0.6, pose: { pelvis: P(0, 0.7, 0), spinePitch: 0.35, chestYaw: 0.35, handL: P(0.15, 0.85, 0.2), elbowL: P(1, -0.4, -0.4), handR: P(-0.1, 1.2, 0.15) } },
      { at: 1.0, strike: "handL", pose: { pelvis: P(0, 0.86, 0.06), spinePitch: 0.08, chestYaw: -0.15, handR: P(-0.12, 1.3, 0.12), elbowL: P(0.4, -1, 0.3) }, ease: "in" },
      { at: 2.0, strike: "handL", pose: { pelvis: P(0, 0.9, 0.06), spinePitch: 0.02, chestYaw: -0.2, handR: P(-0.12, 1.3, 0.12) } },
      { at: 2.3, pose: { handL: P(0.1, 1.95, 0.3), elbowL: P(1, 0, 0), pelvis: P(0, 0.94, 0.04), spinePitch: -0.12, headPitch: -0.3 }, ease: "out" },
    ],
  },
  // Corona de estrellas: salto con giro y golpe descendente con las dos palmas.
  ariana_remate: {
    limb: "both",
    keys: [
      { at: 0.55, pose: { pelvis: P(0, 1.08, 0), bodyYaw: -2.4, footL: P(0.08, 0.32, 0.05), footR: P(-0.08, 0.28, -0.05), kneeL: P(0, 0, 1), kneeR: P(0, 0, 1), handL: P(0.4, 1.75, 0.05), handR: P(-0.4, 1.75, 0.05), spinePitch: -0.15 } },
      { at: 1.0, strike: "both", pose: { bodyYaw: -TAU, pelvis: P(0, 1.12, 0.05), spinePitch: 0.3, footL: P(0.08, 0.3, 0.05), footR: P(-0.08, 0.26, -0.05), headPitch: 0.1 }, ease: "in" },
      { at: 2.0, strike: "both", pose: { bodyYaw: -TAU, pelvis: P(0, 1.06, 0.05), spinePitch: 0.3, footL: P(0.08, 0.24, 0.05), footR: P(-0.08, 0.2, -0.05) } },
      { at: 2.5, pose: { bodyYaw: -TAU, pelvis: P(0, 0.84, 0.04), footL: P(0.1, 0, 0.16), footR: P(-0.09, 0, -0.15), handL: P(0.15, 1.1, 0.4), handR: P(-0.15, 1.1, 0.4), spinePitch: 0.2 } },
      { at: 3.0, pose: { bodyYaw: -TAU } },
    ],
  },
  // Diamante: toca la tiara, arma el brazo y lanza un cristal de luz.
  ariana_proyectil: {
    limb: "handR",
    keys: [
      { at: 0.4, pose: { handR: P(-0.06, 1.62, 0.08), elbowR: P(-1, 0.3, -0.3), chestYaw: 0.4, headPitch: 0.1, handL: P(0.18, 1.25, 0.3) } },
      { at: 0.8, pose: { handR: P(-0.3, 1.5, -0.15), elbowR: P(-1, 0.2, -0.8), chestYaw: 0.65, hipYaw: -0.5, pelvis: P(0, 0.82, -0.04), handL: P(0.3, 1.32, 0.35) }, ease: "out" },
      { at: 1.0, pose: { handR: P(-0.02, 1.38, 0.58), elbowR: P(-1, -0.4, 0.2), chestYaw: -0.4, hipYaw: -0.15, spinePitch: 0.2, pelvis: P(0, 0.82, 0.09), footL: P(0.12, 0, 0.3), handL: P(0.25, 1.2, -0.05) }, ease: "in" },
      { at: 2.6, pose: { handR: P(0, 1.36, 0.54), chestYaw: -0.4, hipYaw: -0.15, spinePitch: 0.2, pelvis: P(0, 0.82, 0.09), footL: P(0.12, 0, 0.3), handL: P(0.25, 1.2, -0.05) } },
    ],
  },
  // Vals: se desliza girando con los brazos abiertos y llega con la palma delantera.
  ariana_asalto: {
    limb: "handL",
    keys: [
      { at: 0.55, pose: { bodyYaw: -2.6, pelvis: P(0, 0.86, 0), handL: P(0.45, 1.38, 0.1), handR: P(-0.42, 1.38, 0.05), elbowL: P(0, -1, -1), elbowR: P(0, -1, -1), spinePitch: 0.05, footR: P(-0.05, 0.08, -0.1) } },
      { at: 1.0, strike: "handL", pose: { bodyYaw: -TAU, pelvis: P(0, 0.8, 0.14), spinePitch: 0.3, chestYaw: -0.3, hipYaw: -0.25, footL: P(0.12, 0, 0.42), footR: P(-0.09, 0, -0.15), handR: P(-0.35, 1.4, -0.1), elbowL: P(1, -0.5, 0) }, ease: "in" },
      { at: 2.0, strike: "handL", pose: { bodyYaw: -TAU, pelvis: P(0, 0.8, 0.14), spinePitch: 0.3, chestYaw: -0.3, hipYaw: -0.25, footL: P(0.12, 0, 0.42), handR: P(-0.35, 1.4, -0.1) } },
      { at: 2.4, pose: { bodyYaw: -TAU, pelvis: P(0, 0.82, 0.1), spinePitch: 0.2 } },
      { at: 3.0, pose: { bodyYaw: -TAU } },
    ],
  },
  // Remolino dorado: tres vueltas con los brazos abiertos; el vestido se abre y la luz barre el círculo.
  ariana_giro: {
    limb: "both",
    keys: [
      { at: 0.5, pose: { bodyYaw: -1.2, pelvis: P(0, 0.86, 0), handL: P(0.55, 1.3, 0.08), handR: P(-0.55, 1.3, 0.05), elbowL: P(0, -1, -1), elbowR: P(0, -1, -1), spinePitch: 0, chestYaw: 0, hipYaw: -0.1, footL: P(0.05, 0, 0.06), footR: P(-0.05, 0.04, -0.06), headPitch: -0.1 } },
      { at: 1.0, pose: { bodyYaw: -3.4 }, ease: "in" },
      { at: 2.0, pose: { bodyYaw: -5.2 * Math.PI }, ease: "linear" },
      { at: 2.6, pose: { bodyYaw: -5.85 * Math.PI, handL: P(0.2, 1.25, 0.2), handR: P(-0.2, 1.25, 0.1) }, ease: "out" },
      { at: 3.0, pose: { bodyYaw: -6 * Math.PI } },
    ],
  },
  // Coronación (Resonancia): toca la tiara y abre los brazos al cielo.
  ariana_resonar: {
    keys: [
      { at: 0.8, pose: { pelvis: P(0, 0.8, 0), spinePitch: 0.1, handL: P(0.08, 1.62, 0.08), handR: P(-0.08, 1.62, 0.08), elbowL: P(1, 0, 0), elbowR: P(-1, 0, 0), headPitch: 0.15, chestYaw: 0, hipYaw: -0.1 } },
      { at: 1.0, pose: { pelvis: P(0, 0.9, 0), spinePitch: -0.2, headPitch: -0.4, handL: P(0.55, 1.75, 0.1), handR: P(-0.55, 1.75, 0.1), chestYaw: 0, hipYaw: -0.05, footL: P(0.1, 0, 0.08), footR: P(-0.1, 0, -0.06) }, ease: "out" },
      { at: 2.2, pose: { pelvis: P(0, 0.89, 0), spinePitch: -0.18, headPitch: -0.38, handL: P(0.53, 1.72, 0.1), handR: P(-0.53, 1.72, 0.1), chestYaw: 0, hipYaw: -0.05, footL: P(0.1, 0, 0.08), footR: P(-0.1, 0, -0.06) } },
    ],
  },
  // Rayo dorado: carga en la cadera y empuje con las dos palmas.
  ariana_descarga: {
    limb: "both",
    keys: [
      { at: 0.7, pose: { handL: P(-0.12, 1.12, -0.05), handR: P(-0.28, 1.08, -0.1), chestYaw: 0.8, hipYaw: -0.15, pelvis: P(0, 0.78, -0.05), spinePitch: 0.05 } },
      { at: 1.0, strike: "both", pose: { chestYaw: -0.15, hipYaw: -0.35, spinePitch: 0.28, pelvis: P(0, 0.78, 0.16), footL: P(0.14, 0, 0.42), footR: P(-0.12, 0, -0.28) }, ease: "in" },
      { at: 2.0, strike: "both", pose: { chestYaw: -0.15, hipYaw: -0.35, spinePitch: 0.28, pelvis: P(0, 0.78, 0.16), footL: P(0.14, 0, 0.42), footR: P(-0.12, 0, -0.28) } },
      { at: 2.5, pose: { handL: P(0.08, 1.22, 0.5), handR: P(-0.08, 1.22, 0.5), spinePitch: 0.25, pelvis: P(0, 0.78, 0.13), footL: P(0.14, 0, 0.42) } },
    ],
  },
  // Gran vals (Definitiva): palma, palma, pirueta, palma y empuje final de luz.
  ariana_definitiva: {
    limb: "both",
    keys: [
      { at: 0.8, pose: { pelvis: P(0, 0.78, -0.04), spinePitch: 0.25, chestYaw: 0.5, handL: P(0.12, 1.25, 0.12), handR: P(-0.12, 1.2, 0.05) } },
      { at: 1.0, strike: "handL", pose: { chestYaw: -0.2, spinePitch: 0.22, pelvis: P(0, 0.8, 0.1) }, ease: "in" },
      { at: 1.2, strike: "handR", pose: { chestYaw: -0.6, spinePitch: 0.24, pelvis: P(0, 0.8, 0.12), handL: P(0.14, 1.3, 0.18) }, ease: "in" },
      { at: 1.55, pose: { bodyYaw: -TAU, pelvis: P(0, 0.86, 0.1), handL: P(0.45, 1.38, 0.1), handR: P(-0.45, 1.38, 0.1), elbowL: P(0, -1, -1), elbowR: P(0, -1, -1), spinePitch: 0.05, chestYaw: 0 } },
      { at: 1.75, strike: "handL", pose: { bodyYaw: -TAU, chestYaw: -0.1, spinePitch: 0.25, pelvis: P(0, 0.8, 0.14), elbowL: P(1, -0.5, 0) }, ease: "in" },
      { at: 2.0, strike: "both", pose: { bodyYaw: -TAU, chestYaw: -0.15, hipYaw: -0.35, spinePitch: 0.32, pelvis: P(0, 0.77, 0.17), footL: P(0.14, 0, 0.44), footR: P(-0.12, 0, -0.28), elbowR: P(-1, -0.5, 0) }, ease: "in" },
      { at: 2.5, pose: { bodyYaw: -TAU, handL: P(0.08, 1.22, 0.5), handR: P(-0.08, 1.22, 0.5), spinePitch: 0.3, pelvis: P(0, 0.77, 0.15) } },
      { at: 3.0, pose: { bodyYaw: -TAU } },
    ],
  },
  // Reverencia (respuesta tras contra o esquiva perfecta): pirueta y palma ascendente que lanza.
  ariana_reverencia: {
    limb: "handL",
    keys: [
      { at: 0.5, pose: { bodyYaw: -2.4, pelvis: P(0, 0.88, 0), handL: P(0.42, 1.35, 0.05), handR: P(-0.42, 1.35, 0.05), elbowL: P(0, -1, -1), elbowR: P(0, -1, -1), footR: P(-0.05, 0.06, -0.08) }, ease: "out" },
      { at: 1.0, strike: "handL", pose: { bodyYaw: -TAU, pelvis: P(0, 0.86, 0.08), spinePitch: 0.1, chestYaw: -0.15, handR: P(-0.15, 1.3, 0.1), elbowL: P(0.4, -1, 0.3), headPitch: -0.1, footR: P(-0.09, 0, -0.15) }, ease: "in" },
      { at: 2.0, strike: "handL", pose: { bodyYaw: -TAU, pelvis: P(0, 0.9, 0.08), spinePitch: 0.02, chestYaw: -0.2, handR: P(-0.15, 1.3, 0.1) } },
      { at: 2.4, pose: { bodyYaw: -TAU, handL: P(0.1, 1.9, 0.3), elbowL: P(1, 0, 0), pelvis: P(0, 0.92, 0.05), headPitch: -0.25 }, ease: "out" },
      { at: 3.0, pose: { bodyYaw: -TAU } },
    ],
  },
  // Último vals (Remate): palma, palma, pirueta, palma y estallido de luz con las dos manos.
  ariana_ultimo_vals: {
    limb: "both",
    keys: [
      { at: 0.7, pose: { pelvis: P(0, 0.8, -0.04), spinePitch: 0.25, chestYaw: 0.5, handL: P(0.12, 1.25, 0.12), handR: P(-0.12, 1.2, 0.05) } },
      { at: 1.03, strike: "handL", pose: { chestYaw: -0.2, spinePitch: 0.22, pelvis: P(0, 0.8, 0.1) }, ease: "in" },
      { at: 1.3, strike: "handR", pose: { chestYaw: -0.6, spinePitch: 0.24, pelvis: P(0, 0.8, 0.12), handL: P(0.14, 1.3, 0.18) }, ease: "in" },
      { at: 1.45, pose: { bodyYaw: -TAU, pelvis: P(0, 0.88, 0.1), handL: P(0.45, 1.38, 0.1), handR: P(-0.45, 1.38, 0.1), elbowL: P(0, -1, -1), elbowR: P(0, -1, -1), spinePitch: 0.05, chestYaw: 0 } },
      { at: 1.567, strike: "handL", pose: { bodyYaw: -TAU, chestYaw: -0.1, spinePitch: 0.25, pelvis: P(0, 0.8, 0.14), elbowL: P(1, -0.5, 0) }, ease: "in" },
      { at: 1.7, pose: { bodyYaw: -TAU, handL: P(0.1, 1.15, 0.0), handR: P(-0.25, 1.1, -0.1), chestYaw: 0.7, pelvis: P(0, 0.78, 0.05) } },
      { at: 1.833, strike: "both", pose: { bodyYaw: -TAU, chestYaw: -0.15, hipYaw: -0.35, spinePitch: 0.32, pelvis: P(0, 0.77, 0.17), footL: P(0.14, 0, 0.44), footR: P(-0.12, 0, -0.28), elbowR: P(-1, -0.5, 0) }, ease: "in" },
      { at: 2.0, strike: "both", pose: { bodyYaw: -TAU, chestYaw: -0.15, hipYaw: -0.35, spinePitch: 0.32, pelvis: P(0, 0.77, 0.17), footL: P(0.14, 0, 0.44), footR: P(-0.12, 0, -0.28) } },
      { at: 2.5, pose: { bodyYaw: -TAU, handL: P(0.08, 1.22, 0.5), handR: P(-0.08, 1.22, 0.5), spinePitch: 0.3, pelvis: P(0, 0.77, 0.15) } },
      { at: 3.0, pose: { bodyYaw: -TAU } },
    ],
  },
  // Deslizamiento (Impulso): se desliza baja con los brazos hacia atrás, como en un ballet.
  ariana_impulso: {
    keys: [
      { at: 0.5, pose: { pelvis: P(0, 0.78, 0.02), spinePitch: 0.35, handL: P(0.35, 1.2, -0.3), handR: P(-0.35, 1.2, -0.35), elbowL: P(1, 0, 1), elbowR: P(-1, 0, 1), footR: P(-0.08, 0.12, -0.3) } },
      { at: 2.0, pose: { pelvis: P(0, 0.78, 0.08), spinePitch: 0.35, handL: P(0.35, 1.2, -0.3), handR: P(-0.35, 1.2, -0.35), footR: P(-0.08, 0.12, -0.3), footL: P(0.1, 0, 0.2) } },
    ],
  },
};

export const BODIES: Record<string, CharacterBody> = {
  nico: {
    dims: nicoDims,
    stance: nicoStance,
    moves: nicoMoves,
    // Guardia: la pala delante de la cara como escudo.
    guard: { handL: P(0.12, 1.45, 0.2), handR: P(-0.02, 1.42, 0.24), elbowL: P(0.6, -1, 0.3), elbowR: P(-0.6, -1, 0.3), spinePitch: 0.2, pelvis: P(0, 0.81, -0.02), headPitch: 0.2, chestYaw: 0.1, wristPitch: 0.1, wristRoll: 1.57 },
    colors: { suit: [0.11, 0.14, 0.3], suit2: [0.1, 0.12, 0.25], skin: [0.8, 0.62, 0.52], glove: [0.8, 0.62, 0.52], boot: [0.92, 0.92, 0.94] },
    skinned: "nico",
    weapon: RAQUETA,
  },
  ariana: {
    dims: arianaDims,
    stance: arianaStance,
    moves: arianaMoves,
    // Guardia: manos cruzadas delante como un escudo de luz.
    guard: { handL: P(0.06, 1.38, 0.24), handR: P(-0.04, 1.34, 0.2), elbowL: P(0.6, -1, 0.3), elbowR: P(-0.6, -1, 0.3), spinePitch: 0.15, pelvis: P(0, 0.8, -0.02), headPitch: 0.15, chestYaw: 0.1, fist: 0 },
    colors: { suit: [0.42, 0.24, 0.12], suit2: [0.93, 0.8, 0.64], skin: [0.86, 0.68, 0.58], glove: [0.86, 0.68, 0.58], boot: [0.52, 0.36, 0.22] },
    skinned: "ariana",
    magic: [1, 0.78, 0.35],
  },
};

/** Paleta alternativa para los duelos espejo (mismo personaje en ambos lados). */
export const ALT_COLORS: Record<string, CharacterBody["colors"]> = {
  nico: { suit: [0.12, 0.35, 0.22], suit2: [0.1, 0.25, 0.16], skin: [0.8, 0.62, 0.52], glove: [0.8, 0.62, 0.52], boot: [0.92, 0.92, 0.94] },
  ariana: { suit: [0.3, 0.2, 0.45], suit2: [0.7, 0.75, 0.95], skin: [0.86, 0.68, 0.58], glove: [0.86, 0.68, 0.58], boot: [0.4, 0.4, 0.5] },
};
