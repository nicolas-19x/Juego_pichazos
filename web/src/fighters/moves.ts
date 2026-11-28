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
}

const P = (x: number, y: number, z: number): V3 => v3(x, y, z);

// ----------------------------------------------------------------------------- EJE (equilibrado, 1,80 m)

const ejeDims: BodyDims = {
  height: 1.8, spine: 0.52, neck: 0.07, headRadius: 0.115, shoulderHalf: 0.19, hipHalf: 0.09,
  upperArm: 0.29, foreArm: 0.27, thigh: 0.44, shin: 0.43, footLength: 0.24, ankleHeight: 0.07,
  chestWidth: 0.4, chestDepth: 0.22, waistWidth: 0.27, pelvisWidth: 0.32, armRadius: 0.052, foreRadius: 0.045,
  thighRadius: 0.075, shinRadius: 0.058, handSize: 0.085,
};

const ejeStance: Pose = {
  pelvis: P(0, 0.86, 0), hipYaw: -0.45, spinePitch: 0.1, spineRoll: 0, chestYaw: 0.22, headPitch: 0.05, headYaw: 0,
  bodyPitch: 0, bodyRoll: 0, bodyYaw: 0,
  handL: P(0.1, 1.38, 0.33), handR: P(-0.06, 1.36, 0.16),
  footL: P(0.14, 0, 0.24), footR: P(-0.12, 0, -0.24),
  elbowL: P(1, -1, -0.2), elbowR: P(-1, -1, -0.3), kneeL: P(0.4, 0, 1), kneeR: P(-0.2, 0, 1), fist: 1,
};

const ejeMoves: Record<string, MoveAnim> = {
  // Directo de la mano delantera: rápido, poco recorrido.
  eje_rapida: {
    limb: "handL",
    keys: [
      { at: 0.6, pose: { handL: P(0.1, 1.4, 0.2), chestYaw: 0.32 }, ease: "inout" },
      { at: 1.0, strike: "handL", pose: { chestYaw: -0.1, spinePitch: 0.2, pelvis: P(0, 0.85, 0.06), handR: P(-0.05, 1.4, 0.18), elbowL: P(1, -0.6, 0) }, ease: "in" },
      { at: 2.0, strike: "handL", pose: { chestYaw: -0.12, spinePitch: 0.2, pelvis: P(0, 0.85, 0.06), handR: P(-0.05, 1.4, 0.18) } },
      { at: 2.45, pose: { handL: P(0.1, 1.42, 0.42) }, ease: "out" },
    ],
  },
  // Patada frontal: tercer golpe de la cadena, empuja con la pierna delantera.
  eje_rapida3: {
    limb: "footL",
    keys: [
      { at: 0.55, pose: { footL: P(0.1, 0.62, 0.3), kneeL: P(0, 0.5, 1), pelvis: P(0, 0.88, -0.02), spinePitch: -0.05, footR: P(-0.1, 0, -0.18) }, ease: "out" },
      { at: 1.0, strike: "footL", pose: { spinePitch: -0.3, pelvis: P(0, 0.9, 0.05), kneeL: P(0, 1, 0.2), handL: P(0.15, 1.45, 0.2), handR: P(-0.12, 1.4, 0.05) }, ease: "in" },
      { at: 2.0, strike: "footL", pose: { spinePitch: -0.3, pelvis: P(0, 0.9, 0.05), kneeL: P(0, 1, 0.2) } },
      { at: 2.35, pose: { footL: P(0.12, 0.45, 0.45), kneeL: P(0, 0.5, 1), spinePitch: -0.1 }, ease: "out" },
    ],
  },
  // Cruzado de la mano trasera: gira cadera y hombros.
  eje_rapida2: {
    limb: "handR",
    keys: [
      { at: 0.5, pose: { chestYaw: 0.5, handR: P(-0.08, 1.38, 0.1) } },
      { at: 1.0, strike: "handR", pose: { chestYaw: -0.6, hipYaw: -0.05, spinePitch: 0.22, pelvis: P(0, 0.84, 0.08), handL: P(0.14, 1.42, 0.14), footR: P(-0.1, 0, -0.18), elbowR: P(-1, -0.5, 0) }, ease: "in" },
      { at: 2.0, strike: "handR", pose: { chestYaw: -0.62, hipYaw: -0.05, spinePitch: 0.22, pelvis: P(0, 0.84, 0.08), handL: P(0.14, 1.42, 0.14), footR: P(-0.1, 0, -0.18) } },
      { at: 2.5, pose: { handR: P(-0.05, 1.4, 0.32), chestYaw: -0.2 }, ease: "out" },
    ],
  },
  // Patada alta con la pierna trasera: recoge la rodilla y extiende.
  eje_fuerte: {
    limb: "footR",
    keys: [
      { at: 0.55, pose: { footR: P(-0.04, 0.68, 0.12), kneeR: P(0, 0.4, 1), spinePitch: -0.08, chestYaw: 0.1, pelvis: P(0, 0.9, 0), footL: P(0.08, 0, 0.08) }, ease: "out" },
      { at: 1.0, strike: "footR", pose: { spinePitch: -0.45, hipYaw: 0.35, chestYaw: -0.35, pelvis: P(0, 0.92, 0.02), footL: P(0.06, 0, 0.0), kneeR: P(0, 1, 0.3), handL: P(0.16, 1.45, 0.18), handR: P(-0.2, 1.25, -0.05) }, ease: "in" },
      { at: 2.0, strike: "footR", pose: { spinePitch: -0.45, hipYaw: 0.35, chestYaw: -0.35, pelvis: P(0, 0.92, 0.02), footL: P(0.06, 0, 0.0), kneeR: P(0, 1, 0.3), handL: P(0.16, 1.45, 0.18), handR: P(-0.2, 1.25, -0.05) } },
      { at: 2.35, pose: { footR: P(-0.05, 0.6, 0.22), kneeR: P(0, 0.5, 1), spinePitch: -0.15, pelvis: P(0, 0.9, 0.02), footL: P(0.08, 0, 0.06) }, ease: "out" },
    ],
  },
  // Quiebre: golpe descendente con ambas manos tras levantarlas por encima de la cabeza.
  eje_quiebre: {
    limb: "both",
    keys: [
      { at: 0.7, pose: { handL: P(0.13, 2.0, -0.05), handR: P(-0.13, 2.0, -0.05), elbowL: P(1, 0.2, -1), elbowR: P(-1, 0.2, -1), spinePitch: -0.25, chestYaw: 0, hipYaw: -0.15, pelvis: P(0, 0.9, -0.05), headPitch: -0.2 }, ease: "inout" },
      { at: 1.0, strike: "both", pose: { spinePitch: 0.55, pelvis: P(0, 0.75, 0.12), hipYaw: -0.1, chestYaw: 0, footL: P(0.16, 0, 0.36), headPitch: 0.2, elbowL: P(1, -0.3, 0), elbowR: P(-1, -0.3, 0) }, ease: "in" },
      { at: 2.0, strike: "both", pose: { spinePitch: 0.6, pelvis: P(0, 0.74, 0.12), hipYaw: -0.1, chestYaw: 0, footL: P(0.16, 0, 0.36), headPitch: 0.2 } },
      { at: 2.4, pose: { handL: P(0.1, 0.95, 0.5), handR: P(-0.1, 0.95, 0.5), spinePitch: 0.62, pelvis: P(0, 0.72, 0.1), hipYaw: -0.1, chestYaw: 0, footL: P(0.16, 0, 0.36) } },
    ],
  },
  // Lanzador: gancho ascendente desde abajo.
  eje_lanzador: {
    limb: "handR",
    keys: [
      { at: 0.6, pose: { pelvis: P(0, 0.7, 0), spinePitch: 0.38, chestYaw: 0.4, handR: P(-0.1, 0.92, 0.1), elbowR: P(-1, -0.4, -0.6), handL: P(0.12, 1.25, 0.22) } },
      { at: 1.0, strike: "handR", pose: { pelvis: P(0, 0.84, 0.05), spinePitch: 0.12, chestYaw: -0.45, elbowR: P(-0.3, -1, 0.2), handL: P(0.14, 1.35, 0.15) }, ease: "in" },
      { at: 2.0, strike: "handR", pose: { pelvis: P(0, 0.86, 0.05), spinePitch: 0.08, chestYaw: -0.45, handL: P(0.14, 1.35, 0.15) } },
      { at: 2.3, pose: { handR: P(-0.05, 1.95, 0.35), elbowR: P(-1, 0, 0), pelvis: P(0, 0.95, 0.04), spinePitch: -0.12, headPitch: -0.25, chestYaw: -0.35 }, ease: "out" },
    ],
  },
  // Remate: salto corto y patada alta descendente con la pierna delantera.
  eje_remate: {
    limb: "footL",
    keys: [
      { at: 0.6, pose: { pelvis: P(0, 1.08, 0), footL: P(0.12, 0.8, 0.2), footR: P(-0.12, 0.35, -0.12), kneeL: P(0, 1, 1), kneeR: P(0, -0.5, 1), spinePitch: -0.2, handL: P(0.28, 1.6, 0.1), handR: P(-0.28, 1.6, 0) } },
      { at: 1.0, strike: "footL", pose: { pelvis: P(0, 1.18, 0), spinePitch: -0.5, footR: P(-0.1, 0.42, -0.18), kneeR: P(0, -0.3, 1), kneeL: P(0, 1, 0.2), handL: P(0.3, 1.5, -0.1), handR: P(-0.3, 1.5, -0.1) }, ease: "in" },
      { at: 2.0, strike: "footL", pose: { pelvis: P(0, 1.1, 0), spinePitch: -0.3, footR: P(-0.1, 0.3, -0.18), kneeL: P(0, 1, 0.2) } },
      { at: 2.5, pose: { pelvis: P(0, 0.86, 0.02), footL: P(0.14, 0.15, 0.38), spinePitch: 0.12 }, ease: "out" },
    ],
  },
  // Esfera: carga a la cadera y empuje con ambas palmas.
  eje_proyectil: {
    limb: "both",
    keys: [
      { at: 0.7, pose: { handL: P(-0.14, 1.05, -0.02), handR: P(-0.28, 1.0, -0.06), elbowL: P(0.5, -1, 0), chestYaw: 0.75, hipYaw: -0.2, spinePitch: 0.05, pelvis: P(0, 0.8, -0.05), fist: 0 } },
      { at: 1.0, pose: { handL: P(0.06, 1.25, 0.62), handR: P(-0.06, 1.22, 0.62), elbowL: P(1, -0.5, 0), elbowR: P(-1, -0.5, 0), chestYaw: -0.15, hipYaw: -0.3, spinePitch: 0.2, pelvis: P(0, 0.82, 0.08), footL: P(0.16, 0, 0.36), fist: 0 }, ease: "in" },
      { at: 2.6, pose: { handL: P(0.06, 1.25, 0.56), handR: P(-0.06, 1.22, 0.56), chestYaw: -0.1, hipYaw: -0.3, spinePitch: 0.18, pelvis: P(0, 0.82, 0.08), footL: P(0.16, 0, 0.36), fist: 0 } },
    ],
  },
  // Asalto: carrera y golpe en plancha con la mano delantera.
  eje_asalto: {
    limb: "handL",
    keys: [
      { at: 0.6, pose: { pelvis: P(0, 0.72, -0.05), spinePitch: 0.5, handL: P(0.1, 1.15, 0.12), handR: P(-0.15, 1.05, -0.12), footR: P(-0.1, 0, -0.38) } },
      { at: 1.0, strike: "handL", pose: { pelvis: P(0, 1.0, 0.1), spinePitch: 0.6, chestYaw: -0.3, footR: P(-0.1, 0.5, -0.55), kneeR: P(0, -0.4, -1), footL: P(0.14, 0.08, 0.1), kneeL: P(0, -0.2, 1), handR: P(-0.22, 1.0, -0.3) }, ease: "in" },
      { at: 2.0, strike: "handL", pose: { pelvis: P(0, 0.95, 0.1), spinePitch: 0.55, chestYaw: -0.3, footR: P(-0.1, 0.35, -0.5), footL: P(0.14, 0.02, 0.12), handR: P(-0.22, 1.0, -0.3) } },
      { at: 2.4, pose: { pelvis: P(0, 0.82, 0.1), footR: P(-0.12, 0, -0.22), spinePitch: 0.3 } },
    ],
  },
  // Giro de contención: patada giratoria de 360 grados (barrido circular con rastreo).
  eje_giro: {
    limb: "footR",
    keys: [
      { at: 0.5, pose: { bodyYaw: -1.0, pelvis: P(0, 0.84, 0), footR: P(-0.15, 0.15, -0.12), spinePitch: 0.15 } },
      { at: 1.0, pose: { bodyYaw: -2.6, pelvis: P(0, 0.9, 0), footR: P(-0.95, 1.0, 0.05), kneeR: P(0, 1, 0), spineRoll: 0.55, spinePitch: 0, footL: P(0.06, 0, 0.04), handL: P(0.3, 1.45, 0.15), handR: P(-0.1, 1.3, 0.25) }, ease: "in" },
      { at: 2.0, pose: { bodyYaw: -5.4, pelvis: P(0, 0.9, 0), footR: P(-0.95, 1.0, 0.05), kneeR: P(0, 1, 0), spineRoll: 0.55, footL: P(0.06, 0, 0.04), handL: P(0.3, 1.45, 0.15), handR: P(-0.1, 1.3, 0.25) }, ease: "linear" },
      { at: 2.6, pose: { bodyYaw: -6.2, footR: P(-0.12, 0.05, -0.22), spineRoll: 0 }, ease: "out" },
      { at: 3.0, pose: { bodyYaw: -2 * Math.PI } },
    ],
  },
  eje_resonar: {
    keys: [
      { at: 0.8, pose: { pelvis: P(0, 0.74, 0), spinePitch: 0.35, handL: P(0.12, 1.15, 0.2), handR: P(-0.12, 1.15, 0.2), hipYaw: -0.1, chestYaw: 0, headPitch: 0.3 } },
      { at: 1.0, pose: { pelvis: P(0, 0.9, 0), spinePitch: -0.25, headPitch: -0.35, handL: P(0.62, 1.72, 0.12), handR: P(-0.62, 1.72, 0.12), hipYaw: -0.05, chestYaw: 0, fist: 0, footL: P(0.22, 0, 0.12), footR: P(-0.2, 0, -0.12) }, ease: "out" },
      { at: 2.2, pose: { pelvis: P(0, 0.88, 0), spinePitch: -0.2, headPitch: -0.3, handL: P(0.6, 1.65, 0.12), handR: P(-0.6, 1.65, 0.12), hipYaw: -0.05, chestYaw: 0, fist: 0, footL: P(0.22, 0, 0.12), footR: P(-0.2, 0, -0.12) } },
    ],
  },
  eje_descarga: {
    limb: "both",
    keys: [
      { at: 0.7, pose: { handL: P(-0.1, 1.1, -0.1), handR: P(-0.3, 1.05, -0.15), chestYaw: 0.85, hipYaw: -0.1, pelvis: P(0, 0.76, -0.05), spinePitch: 0.1, fist: 0 } },
      { at: 1.0, strike: "both", pose: { chestYaw: -0.2, hipYaw: -0.4, spinePitch: 0.3, pelvis: P(0, 0.8, 0.15), footL: P(0.18, 0, 0.45), footR: P(-0.14, 0, -0.3), fist: 0 }, ease: "in" },
      { at: 2.0, strike: "both", pose: { chestYaw: -0.2, hipYaw: -0.4, spinePitch: 0.3, pelvis: P(0, 0.8, 0.15), footL: P(0.18, 0, 0.45), footR: P(-0.14, 0, -0.3), fist: 0 } },
      { at: 2.5, pose: { handL: P(0.08, 1.2, 0.5), handR: P(-0.08, 1.2, 0.5), spinePitch: 0.25, pelvis: P(0, 0.8, 0.12), footL: P(0.18, 0, 0.45), fist: 0 } },
    ],
  },
  // Definitiva: ráfaga alterna y golpe final con ambas manos.
  eje_definitiva: {
    limb: "both",
    keys: [
      { at: 0.8, pose: { pelvis: P(0, 0.76, -0.04), spinePitch: 0.3, chestYaw: 0.5, handL: P(0.1, 1.3, 0.1), handR: P(-0.12, 1.25, 0.05) } },
      { at: 1.0, strike: "handL", pose: { chestYaw: -0.2, spinePitch: 0.25, pelvis: P(0, 0.82, 0.1) }, ease: "in" },
      { at: 1.25, strike: "handR", pose: { chestYaw: -0.6, spinePitch: 0.28, pelvis: P(0, 0.82, 0.12), handL: P(0.12, 1.38, 0.2) }, ease: "in" },
      { at: 1.5, strike: "handL", pose: { chestYaw: -0.1, spinePitch: 0.28, pelvis: P(0, 0.82, 0.14), handR: P(-0.08, 1.35, 0.15) }, ease: "in" },
      { at: 1.75, strike: "footR", pose: { spinePitch: -0.4, hipYaw: 0.35, chestYaw: -0.35, pelvis: P(0, 0.92, 0.1), footL: P(0.06, 0, 0.08), kneeR: P(0, 1, 0.3) }, ease: "in" },
      { at: 2.0, strike: "both", pose: { chestYaw: -0.2, hipYaw: -0.4, spinePitch: 0.35, pelvis: P(0, 0.78, 0.16), footL: P(0.18, 0, 0.45), footR: P(-0.14, 0, -0.3), fist: 0 }, ease: "in" },
      { at: 2.5, pose: { handL: P(0.08, 1.2, 0.52), handR: P(-0.08, 1.2, 0.52), spinePitch: 0.3, pelvis: P(0, 0.78, 0.14), footL: P(0.18, 0, 0.45), fist: 0 } },
    ],
  },
  eje_impulso: {
    keys: [
      { at: 0.5, pose: { pelvis: P(0, 0.72, 0), spinePitch: 0.6, handL: P(0.25, 1.0, -0.3), handR: P(-0.25, 1.0, -0.35), footR: P(-0.12, 0.2, -0.45), elbowL: P(1, 0, 1), elbowR: P(-1, 0, 1) } },
      { at: 2.0, pose: { pelvis: P(0, 0.74, 0.1), spinePitch: 0.6, handL: P(0.25, 1.0, -0.3), handR: P(-0.25, 1.0, -0.35), footR: P(-0.12, 0.25, -0.5), footL: P(0.14, 0, 0.3) } },
    ],
  },
};

// ----------------------------------------------------------------------------- BASTIÓN (pesado, 2,00 m)

const bastionDims: BodyDims = {
  height: 2.0, spine: 0.6, neck: 0.06, headRadius: 0.12, shoulderHalf: 0.3, hipHalf: 0.13,
  upperArm: 0.34, foreArm: 0.33, thigh: 0.48, shin: 0.47, footLength: 0.3, ankleHeight: 0.08,
  chestWidth: 0.66, chestDepth: 0.38, waistWidth: 0.46, pelvisWidth: 0.44, armRadius: 0.092, foreRadius: 0.082,
  thighRadius: 0.105, shinRadius: 0.085, handSize: 0.13,
};

const bastionStance: Pose = {
  pelvis: P(0, 0.93, 0), hipYaw: -0.3, spinePitch: 0.18, spineRoll: 0, chestYaw: 0.15, headPitch: 0.15, headYaw: 0,
  bodyPitch: 0, bodyRoll: 0, bodyYaw: 0,
  handL: P(0.22, 1.5, 0.4), handR: P(-0.14, 1.46, 0.28),
  footL: P(0.22, 0, 0.28), footR: P(-0.22, 0, -0.26),
  elbowL: P(1, -1, -0.3), elbowR: P(-1, -1, -0.3), kneeL: P(0.6, 0, 1), kneeR: P(-0.5, 0, 1), fist: 1,
};

const bastionMoves: Record<string, MoveAnim> = {
  // Golpe corto: gancho seco con la mano delantera.
  bastion_rapida: {
    limb: "handL",
    keys: [
      { at: 0.6, pose: { chestYaw: 0.45, handL: P(0.3, 1.45, 0.2), elbowL: P(1, 0, -0.5) } },
      { at: 1.0, strike: "handL", pose: { chestYaw: -0.3, spinePitch: 0.25, pelvis: P(0, 0.9, 0.06), elbowL: P(1, 0.2, 0) }, ease: "in" },
      { at: 2.0, strike: "handL", pose: { chestYaw: -0.32, spinePitch: 0.25, pelvis: P(0, 0.9, 0.06), elbowL: P(1, 0.2, 0) } },
      { at: 2.45, pose: { handL: P(0.12, 1.48, 0.5), chestYaw: -0.15 }, ease: "out" },
    ],
  },
  // Revés: golpe circular con la mano trasera, segundo de la cadena.
  bastion_rapida2: {
    limb: "handR",
    keys: [
      { at: 0.55, pose: { chestYaw: 0.75, handR: P(-0.35, 1.5, 0.05), elbowR: P(-1, 0.2, -0.6), spinePitch: 0.1 } },
      { at: 1.0, strike: "handR", pose: { chestYaw: -0.6, hipYaw: -0.05, spinePitch: 0.25, pelvis: P(0, 0.9, 0.08), elbowR: P(-0.5, 0.5, 0.5), handL: P(0.25, 1.5, 0.25) }, ease: "in" },
      { at: 2.0, strike: "handR", pose: { chestYaw: -0.65, hipYaw: -0.05, spinePitch: 0.25, pelvis: P(0, 0.9, 0.08), handL: P(0.25, 1.5, 0.25) } },
      { at: 2.45, pose: { handR: P(0.1, 1.45, 0.45), chestYaw: -0.7 }, ease: "out" },
    ],
  },
  // Mazazo: ambos puños unidos por encima de la cabeza y golpe descendente muy pesado.
  bastion_fuerte: {
    limb: "both",
    keys: [
      { at: 0.75, pose: { handL: P(0.06, 2.3, -0.28), handR: P(-0.06, 2.3, -0.28), elbowL: P(1, 0.3, -0.5), elbowR: P(-1, 0.3, -0.5), spinePitch: -0.3, chestYaw: 0, hipYaw: -0.1, pelvis: P(0, 0.98, -0.08), headPitch: -0.15, footL: P(0.22, 0, 0.18) }, ease: "inout" },
      { at: 1.0, strike: "both", pose: { spinePitch: 0.55, pelvis: P(0, 0.82, 0.22), chestYaw: 0, hipYaw: -0.1, footL: P(0.24, 0, 0.55), footR: P(-0.22, 0, -0.2), elbowL: P(1, -0.2, 0), elbowR: P(-1, -0.2, 0), headPitch: 0.25 }, ease: "in" },
      { at: 2.0, strike: "both", pose: { spinePitch: 0.6, pelvis: P(0, 0.8, 0.22), chestYaw: 0, hipYaw: -0.1, footL: P(0.24, 0, 0.55), footR: P(-0.22, 0, -0.2), headPitch: 0.25 } },
      { at: 2.45, pose: { handL: P(0.08, 0.85, 0.75), handR: P(-0.08, 0.85, 0.75), spinePitch: 0.75, pelvis: P(0, 0.78, 0.2), hipYaw: -0.1, chestYaw: 0, footL: P(0.24, 0, 0.55), footR: P(-0.22, 0, -0.2) } },
    ],
  },
  // Quiebre pesado: carga con el hombro de perfil.
  bastion_quiebre: {
    keys: [
      { at: 0.7, pose: { pelvis: P(0, 0.8, -0.1), hipYaw: -1.1, chestYaw: -0.15, spinePitch: 0.35, handL: P(0.05, 1.3, 0.25), handR: P(-0.2, 1.25, 0.1), elbowL: P(0.5, -1, 1), headPitch: 0.2 } },
      { at: 1.0, pose: { pelvis: P(0, 0.88, 0.42), hipYaw: -1.25, chestYaw: -0.2, spinePitch: 0.45, footL: P(0.25, 0, 0.7), footR: P(-0.2, 0, -0.1), handL: P(0.08, 1.35, 0.55), handR: P(-0.15, 1.3, 0.35) }, ease: "in" },
      { at: 2.0, pose: { pelvis: P(0, 0.88, 0.42), hipYaw: -1.25, chestYaw: -0.2, spinePitch: 0.45, footL: P(0.25, 0, 0.7), footR: P(-0.2, 0, -0.1), handL: P(0.08, 1.35, 0.55), handR: P(-0.15, 1.3, 0.35) } },
      { at: 2.5, pose: { pelvis: P(0, 0.9, 0.25), hipYaw: -0.6, spinePitch: 0.3, footL: P(0.24, 0, 0.5) } },
    ],
  },
  // Lanzador pesado: gancho ascendente de la mano trasera.
  bastion_lanzador: {
    limb: "handR",
    keys: [
      { at: 0.6, pose: { pelvis: P(0, 0.76, 0), spinePitch: 0.42, chestYaw: 0.5, handR: P(-0.2, 0.95, 0.08), elbowR: P(-1, -0.4, -0.6) } },
      { at: 1.0, strike: "handR", pose: { pelvis: P(0, 0.92, 0.08), spinePitch: 0.12, chestYaw: -0.5, elbowR: P(-0.4, -1, 0.2) }, ease: "in" },
      { at: 2.0, strike: "handR", pose: { pelvis: P(0, 0.94, 0.08), spinePitch: 0.1, chestYaw: -0.5 } },
      { at: 2.3, pose: { handR: P(-0.1, 2.15, 0.45), elbowR: P(-1, 0, 0), pelvis: P(0, 1.0, 0.06), spinePitch: -0.12, headPitch: -0.25, chestYaw: -0.4 }, ease: "out" },
    ],
  },
  // Martillo aéreo: ambos puños desde arriba hacia el rival en el aire.
  bastion_remate: {
    limb: "both",
    keys: [
      { at: 0.7, pose: { handL: P(0.08, 2.35, -0.1), handR: P(-0.08, 2.35, -0.1), elbowL: P(1, 0.3, -0.5), elbowR: P(-1, 0.3, -0.5), spinePitch: -0.25, chestYaw: 0, pelvis: P(0, 1.0, 0), headPitch: -0.3 } },
      { at: 1.0, strike: "both", pose: { spinePitch: 0.1, chestYaw: 0, pelvis: P(0, 0.98, 0.1), headPitch: -0.15 }, ease: "in" },
      { at: 2.0, strike: "both", pose: { spinePitch: 0.15, chestYaw: 0, pelvis: P(0, 0.96, 0.1) } },
      { at: 2.5, pose: { handL: P(0.08, 1.0, 0.7), handR: P(-0.08, 1.0, 0.7), spinePitch: 0.55, pelvis: P(0, 0.85, 0.12), chestYaw: 0 }, ease: "out" },
    ],
  },
  // Onda sísmica: salto corto y puñetazo doble contra el suelo.
  bastion_onda: {
    keys: [
      { at: 0.7, pose: { pelvis: P(0, 1.12, 0), handL: P(0.22, 2.3, 0.05), handR: P(-0.22, 2.3, 0.05), elbowL: P(1, 0, -0.5), elbowR: P(-1, 0, -0.5), spinePitch: -0.2, chestYaw: 0, hipYaw: -0.1, footL: P(0.2, 0.25, 0.2), footR: P(-0.2, 0.25, -0.1), headPitch: -0.2 } },
      { at: 1.0, pose: { pelvis: P(0, 0.62, 0.1), handL: P(0.14, 0.1, 0.88), handR: P(-0.14, 0.1, 0.88), elbowL: P(1, 0.5, 0), elbowR: P(-1, 0.5, 0), spinePitch: 1.0, chestYaw: 0, hipYaw: -0.1, footL: P(0.3, 0, 0.3), footR: P(-0.3, 0, -0.2), headPitch: 0.3 }, ease: "in" },
      { at: 2.3, pose: { pelvis: P(0, 0.64, 0.1), handL: P(0.14, 0.12, 0.86), handR: P(-0.14, 0.12, 0.86), spinePitch: 0.95, chestYaw: 0, hipYaw: -0.1, footL: P(0.3, 0, 0.3), footR: P(-0.3, 0, -0.2) } },
    ],
  },
  // Embestida: carga con el hombro a toda velocidad.
  bastion_embestida: {
    keys: [
      { at: 0.7, pose: { pelvis: P(0, 0.82, -0.08), hipYaw: -0.8, spinePitch: 0.5, chestYaw: -0.1, handL: P(0.1, 1.25, 0.3), handR: P(-0.25, 1.2, 0.0), footR: P(-0.22, 0, -0.45) } },
      { at: 1.0, pose: { pelvis: P(0, 0.9, 0.12), hipYaw: -0.9, spinePitch: 0.6, chestYaw: -0.15, handL: P(0.12, 1.35, 0.6), handR: P(-0.2, 1.25, 0.25), footL: P(0.22, 0.2, 0.45), footR: P(-0.22, 0, -0.35), kneeL: P(0, 0, 1) }, ease: "in" },
      { at: 1.4, pose: { pelvis: P(0, 0.88, 0.12), hipYaw: -0.9, spinePitch: 0.6, chestYaw: -0.15, handL: P(0.12, 1.35, 0.6), handR: P(-0.2, 1.25, 0.25), footL: P(0.22, 0, 0.2), footR: P(-0.2, 0.25, 0.3) } },
      { at: 1.8, pose: { pelvis: P(0, 0.9, 0.12), hipYaw: -0.9, spinePitch: 0.6, chestYaw: -0.15, handL: P(0.12, 1.35, 0.6), handR: P(-0.2, 1.25, 0.25), footL: P(0.22, 0.25, 0.45), footR: P(-0.22, 0, -0.3) } },
      { at: 2.0, pose: { pelvis: P(0, 0.9, 0.12), hipYaw: -0.9, spinePitch: 0.6, chestYaw: -0.15, handL: P(0.12, 1.35, 0.6), handR: P(-0.2, 1.25, 0.25), footL: P(0.22, 0, 0.3), footR: P(-0.22, 0, -0.25) } },
      { at: 2.5, pose: { pelvis: P(0, 0.9, 0.08), hipYaw: -0.5, spinePitch: 0.3, footL: P(0.22, 0, 0.35) } },
    ],
  },
  // Pisotón: levanta la rodilla y golpea el suelo.
  bastion_pisoton: {
    limb: "footL",
    keys: [
      { at: 0.7, pose: { footL: P(0.2, 0.62, 0.22), kneeL: P(0.3, 0.6, 1), pelvis: P(0, 1.0, 0), spinePitch: -0.05, handL: P(0.4, 1.7, 0.2), handR: P(-0.4, 1.7, 0.1), fist: 1 } },
      { at: 1.0, pose: { footL: P(0.22, 0, 0.28), pelvis: P(0, 0.78, 0.02), spinePitch: 0.35, handL: P(0.35, 1.05, 0.35), handR: P(-0.35, 1.05, 0.25), kneeL: P(0.6, 0, 1) }, ease: "in" },
      { at: 2.4, pose: { footL: P(0.22, 0, 0.28), pelvis: P(0, 0.8, 0.02), spinePitch: 0.3, handL: P(0.32, 1.1, 0.35), handR: P(-0.32, 1.1, 0.25) } },
    ],
  },
  bastion_resonar: {
    keys: [
      { at: 0.8, pose: { pelvis: P(0, 0.8, 0), spinePitch: 0.4, handL: P(0.2, 1.25, 0.25), handR: P(-0.2, 1.25, 0.25), hipYaw: -0.05, chestYaw: 0, headPitch: 0.35 } },
      { at: 1.0, pose: { pelvis: P(0, 0.96, 0), spinePitch: -0.25, headPitch: -0.4, handL: P(0.75, 1.55, 0.1), handR: P(-0.75, 1.55, 0.1), elbowL: P(0, -1, 0), elbowR: P(0, -1, 0), hipYaw: 0, chestYaw: 0, footL: P(0.3, 0, 0.12), footR: P(-0.3, 0, -0.12) }, ease: "out" },
      { at: 2.2, pose: { pelvis: P(0, 0.94, 0), spinePitch: -0.2, headPitch: -0.35, handL: P(0.72, 1.5, 0.1), handR: P(-0.72, 1.5, 0.1), elbowL: P(0, -1, 0), elbowR: P(0, -1, 0), hipYaw: 0, chestYaw: 0, footL: P(0.3, 0, 0.12), footR: P(-0.3, 0, -0.12) } },
    ],
  },
  bastion_descarga: {
    limb: "both",
    keys: [
      { at: 0.7, pose: { handL: P(0.06, 2.3, -0.25), handR: P(-0.06, 2.3, -0.25), elbowL: P(1, 0.3, -0.5), elbowR: P(-1, 0.3, -0.5), spinePitch: -0.3, chestYaw: 0, hipYaw: -0.1, pelvis: P(0, 0.98, -0.06) } },
      { at: 1.0, strike: "both", pose: { spinePitch: 0.5, pelvis: P(0, 0.82, 0.25), chestYaw: 0, hipYaw: -0.1, footL: P(0.24, 0, 0.6), footR: P(-0.22, 0, -0.2) }, ease: "in" },
      { at: 2.0, strike: "both", pose: { spinePitch: 0.55, pelvis: P(0, 0.8, 0.25), chestYaw: 0, hipYaw: -0.1, footL: P(0.24, 0, 0.6), footR: P(-0.22, 0, -0.2) } },
      { at: 2.5, pose: { handL: P(0.08, 0.85, 0.8), handR: P(-0.08, 0.85, 0.8), spinePitch: 0.75, pelvis: P(0, 0.78, 0.22), chestYaw: 0, footL: P(0.24, 0, 0.6) } },
    ],
  },
  bastion_definitiva: {
    limb: "both",
    keys: [
      { at: 0.8, pose: { pelvis: P(0, 0.82, -0.04), spinePitch: 0.35, chestYaw: 0.5, handL: P(0.25, 1.4, 0.15), handR: P(-0.2, 1.35, 0.05) } },
      { at: 1.0, strike: "handL", pose: { chestYaw: -0.3, spinePitch: 0.3, pelvis: P(0, 0.88, 0.12) }, ease: "in" },
      { at: 1.3, strike: "handR", pose: { chestYaw: -0.7, spinePitch: 0.32, pelvis: P(0, 0.88, 0.14), handL: P(0.22, 1.45, 0.25) }, ease: "in" },
      { at: 1.6, pose: { handL: P(0.06, 2.3, -0.2), handR: P(-0.06, 2.3, -0.2), spinePitch: -0.25, chestYaw: 0, pelvis: P(0, 0.98, 0.05) }, ease: "out" },
      { at: 2.0, strike: "both", pose: { spinePitch: 0.6, pelvis: P(0, 0.8, 0.25), chestYaw: 0, hipYaw: -0.1, footL: P(0.24, 0, 0.6), footR: P(-0.22, 0, -0.2) }, ease: "in" },
      { at: 2.5, pose: { handL: P(0.08, 0.85, 0.8), handR: P(-0.08, 0.85, 0.8), spinePitch: 0.75, pelvis: P(0, 0.78, 0.22), chestYaw: 0, footL: P(0.24, 0, 0.6) } },
    ],
  },
  bastion_impulso: {
    keys: [
      { at: 0.5, pose: { pelvis: P(0, 0.8, 0), spinePitch: 0.55, hipYaw: -0.7, handL: P(0.12, 1.3, 0.4), handR: P(-0.25, 1.2, 0.1), footR: P(-0.22, 0.2, -0.45) } },
      { at: 2.0, pose: { pelvis: P(0, 0.82, 0.1), spinePitch: 0.55, hipYaw: -0.7, handL: P(0.12, 1.3, 0.4), handR: P(-0.25, 1.2, 0.1), footR: P(-0.22, 0.25, -0.5), footL: P(0.22, 0, 0.35) } },
    ],
  },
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
  ...ejeStance, pelvis: P(0, 0.85, 0), headPitch: 0.08, chestYaw: 0.3,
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
  nico_impulso: {
    keys: [
      { at: 0.5, pose: { pelvis: P(0, 0.72, 0), spinePitch: 0.6, handL: P(0.25, 1.0, -0.3), handR: P(-0.28, 1.05, -0.35), footR: P(-0.12, 0.2, -0.45), elbowL: P(1, 0, 1), elbowR: P(-1, 0, 1), wristPitch: 0.6 } },
      { at: 2.0, pose: { pelvis: P(0, 0.74, 0.1), spinePitch: 0.6, handL: P(0.25, 1.0, -0.3), handR: P(-0.28, 1.05, -0.35), footR: P(-0.12, 0.25, -0.5), footL: P(0.14, 0, 0.3), wristPitch: 0.6 } },
    ],
  },
};

export const BODIES: Record<string, CharacterBody> = {
  eje: {
    dims: ejeDims, stance: ejeStance, moves: ejeMoves,
    guard: { handL: P(0.09, 1.5, 0.24), handR: P(-0.04, 1.48, 0.2), elbowL: P(0.6, -1, 0.3), elbowR: P(-0.6, -1, 0.3), spinePitch: 0.2, pelvis: P(0, 0.82, -0.02), headPitch: 0.2, chestYaw: 0.1 },
    colors: { suit: [0.2, 0.42, 0.88], suit2: [0.1, 0.17, 0.38], skin: [0.78, 0.62, 0.52], glove: [0.92, 0.94, 0.98], boot: [0.12, 0.13, 0.18] },
  },
  bastion: {
    dims: bastionDims, stance: bastionStance, moves: bastionMoves,
    guard: { handL: P(0.16, 1.66, 0.32), handR: P(-0.08, 1.62, 0.28), elbowL: P(0.6, -1, 0.3), elbowR: P(-0.6, -1, 0.3), spinePitch: 0.26, pelvis: P(0, 0.88, -0.02), headPitch: 0.25, chestYaw: 0.05 },
    colors: { suit: [0.85, 0.42, 0.15], suit2: [0.3, 0.17, 0.1], skin: [0.6, 0.44, 0.34], glove: [0.25, 0.22, 0.22], boot: [0.16, 0.12, 0.1] },
  },
  nico: {
    dims: nicoDims,
    stance: nicoStance,
    moves: nicoMoves,
    // Guardia: la pala delante de la cara como escudo.
    guard: { handL: P(0.12, 1.45, 0.2), handR: P(-0.02, 1.42, 0.24), elbowL: P(0.6, -1, 0.3), elbowR: P(-0.6, -1, 0.3), spinePitch: 0.2, pelvis: P(0, 0.81, -0.02), headPitch: 0.2, chestYaw: 0.1, wristPitch: 0.1, wristRoll: 1.57 },
    weapon: RAQUETA,
    colors: { suit: [0.11, 0.14, 0.3], suit2: [0.1, 0.12, 0.25], skin: [0.8, 0.62, 0.52], glove: [0.8, 0.62, 0.52], boot: [0.92, 0.92, 0.94] },
    skinned: "nico",
  },
};

/** Paleta alternativa para los duelos espejo (mismo personaje en ambos lados). */
export const ALT_COLORS: Record<string, CharacterBody["colors"]> = {
  eje: { suit: [0.16, 0.7, 0.5], suit2: [0.06, 0.26, 0.2], skin: [0.78, 0.62, 0.52], glove: [0.2, 0.2, 0.24], boot: [0.9, 0.9, 0.92] },
  bastion: { suit: [0.62, 0.16, 0.5], suit2: [0.22, 0.06, 0.2], skin: [0.6, 0.44, 0.34], glove: [0.9, 0.82, 0.4], boot: [0.12, 0.1, 0.14] },
  nico: { suit: [0.12, 0.35, 0.22], suit2: [0.1, 0.25, 0.16], skin: [0.8, 0.62, 0.52], glove: [0.8, 0.62, 0.52], boot: [0.92, 0.92, 0.94] },
};
