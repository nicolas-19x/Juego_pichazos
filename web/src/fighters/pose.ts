/**
 * Poses del cuerpo humanoide (TypeScript puro, sin Babylon: se prueba con Vitest).
 *
 * Una pose se describe en el espacio local del luchador: X = lado "delantero" (mano y pie adelantados
 * en la guardia), Y = arriba, Z = hacia el rival. Los brazos y piernas se resuelven con IK de dos huesos:
 * se indica dónde va cada mano y cada pie, y el codo y la rodilla se calculan solos.
 */

export interface V3 {
  x: number;
  y: number;
  z: number;
}

export const v3 = (x: number, y: number, z: number): V3 => ({ x, y, z });
export const add = (a: V3, b: V3): V3 => v3(a.x + b.x, a.y + b.y, a.z + b.z);
export const sub = (a: V3, b: V3): V3 => v3(a.x - b.x, a.y - b.y, a.z - b.z);
export const scale = (a: V3, s: number): V3 => v3(a.x * s, a.y * s, a.z * s);
export const dot = (a: V3, b: V3): number => a.x * b.x + a.y * b.y + a.z * b.z;
export const cross = (a: V3, b: V3): V3 => v3(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
export const len = (a: V3): number => Math.sqrt(dot(a, a));
export const norm = (a: V3): V3 => {
  const l = len(a);
  return l > 1e-9 ? scale(a, 1 / l) : v3(0, 1, 0);
};
export const lerp3 = (a: V3, b: V3, t: number): V3 => v3(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t);
export const dist = (a: V3, b: V3): number => len(sub(a, b));

/** Rotación de un vector alrededor de un eje (Rodrigues). */
export function rotateAxis(v: V3, axis: V3, angle: number): V3 {
  const k = norm(axis);
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return add(add(scale(v, c), scale(cross(k, v), s)), scale(k, dot(k, v) * (1 - c)));
}

export const rotY = (v: V3, a: number): V3 => rotateAxis(v, v3(0, 1, 0), a);
export const rotX = (v: V3, a: number): V3 => rotateAxis(v, v3(1, 0, 0), a);
export const rotZ = (v: V3, a: number): V3 => rotateAxis(v, v3(0, 0, 1), a);

export interface Pose {
  /** Centro de la pelvis. */
  pelvis: V3;
  /** Giro de cadera (Y). Negativo = perfil, el lado delantero hacia el rival. */
  hipYaw: number;
  /** Inclinación del tronco: positivo hacia el rival. */
  spinePitch: number;
  /** Ladeo del tronco hacia el lado delantero (+) o trasero (-). */
  spineRoll: number;
  /** Torsión del pecho respecto a la cadera. */
  chestYaw: number;
  headPitch: number;
  headYaw: number;
  /** Rotación de todo el cuerpo alrededor de la pelvis (caídas, giros, volteretas). */
  bodyPitch: number;
  bodyRoll: number;
  bodyYaw: number;
  /** Objetivos de las manos y pies (L = lado delantero, R = trasero). */
  handL: V3;
  handR: V3;
  footL: V3;
  footR: V3;
  /** Pistas de dirección de codos y rodillas. */
  elbowL: V3;
  elbowR: V3;
  kneeL: V3;
  kneeR: V3;
  /** Mano cerrada (puño) 1 o abierta (palma) 0: solo cambia la forma de la mano. */
  fist: number;
  /** Muñeca de la mano trasera (arma): inclinación de la pala en su plano y giro sobre el mango. */
  wristPitch?: number;
  wristRoll?: number;
}

const ANGLES: (keyof Pose)[] = ["hipYaw", "spinePitch", "spineRoll", "chestYaw", "headPitch", "headYaw", "bodyPitch", "bodyRoll", "bodyYaw", "fist", "wristPitch", "wristRoll"];
const VECTORS: (keyof Pose)[] = ["pelvis", "handL", "handR", "footL", "footR", "elbowL", "elbowR", "kneeL", "kneeR"];

export function clonePose(p: Pose): Pose {
  const out = { ...p };
  for (const k of VECTORS) (out as unknown as Record<string, V3>)[k] = { ...(p[k] as V3) };
  return out;
}

export function lerpPose(a: Pose, b: Pose, t: number): Pose {
  const out = clonePose(a);
  const o = out as unknown as Record<string, number | V3>;
  for (const k of ANGLES) {
    const x = (a[k] as number | undefined) ?? 0;
    o[k] = x + (((b[k] as number | undefined) ?? 0) - x) * t;
  }
  for (const k of VECTORS) o[k] = lerp3(a[k] as V3, b[k] as V3, t);
  return out;
}

/** Cambios parciales sobre una pose: los vectores son absolutos (espacio local del luchador). */
export type PoseDelta = Partial<Pose>;

export function applyDelta(base: Pose, d: PoseDelta | undefined): Pose {
  if (!d) return base;
  const out = clonePose(base);
  Object.assign(out, d);
  return out;
}

/** Proporciones del cuerpo. */
export interface BodyDims {
  height: number;
  spine: number;        // pelvis → base del cuello
  neck: number;
  headRadius: number;
  shoulderHalf: number; // media anchura de hombros
  hipHalf: number;
  upperArm: number;
  foreArm: number;
  thigh: number;
  shin: number;
  footLength: number;
  ankleHeight: number;
  // grosores
  chestWidth: number;
  chestDepth: number;
  waistWidth: number;
  pelvisWidth: number;
  armRadius: number;
  foreRadius: number;
  thighRadius: number;
  shinRadius: number;
  handSize: number;
}

/** Posiciones de las articulaciones calculadas para una pose (espacio local). */
export interface Joints {
  pelvis: V3;
  chest: V3;
  neck: V3;
  head: V3;
  shoulderL: V3;
  shoulderR: V3;
  elbowL: V3;
  elbowR: V3;
  handL: V3;
  handR: V3;
  hipL: V3;
  hipR: V3;
  kneeL: V3;
  kneeR: V3;
  ankleL: V3;
  ankleR: V3;
  toeL: V3;
  toeR: V3;
  /** Ejes del pecho, la pelvis y la cabeza (derecha/arriba/adelante). */
  chestFrame: [V3, V3, V3];
  pelvisFrame: [V3, V3, V3];
  headFrame: [V3, V3, V3];
}

/**
 * IK de dos huesos (ley de los cosenos). Devuelve la articulación intermedia y el extremo final,
 * que coincide con el objetivo si es alcanzable; si no, el miembro queda estirado hacia él.
 */
export function twoBoneIK(root: V3, target: V3, a: number, b: number, hint: V3): { mid: V3; end: V3 } {
  const toT = sub(target, root);
  let d = len(toT);
  const dir = d > 1e-6 ? scale(toT, 1 / d) : v3(0, -1, 0);
  d = Math.min(Math.max(d, Math.abs(a - b) + 1e-3), a + b - 1e-4);
  const cosA = Math.min(1, Math.max(-1, (a * a + d * d - b * b) / (2 * a * d)));
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
  let perp = sub(hint, scale(dir, dot(hint, dir)));
  if (len(perp) < 1e-4) perp = Math.abs(dir.y) < 0.9 ? cross(dir, v3(0, 1, 0)) : cross(dir, v3(1, 0, 0));
  perp = norm(perp);
  const mid = add(root, add(scale(dir, a * cosA), scale(perp, a * sinA)));
  const end = add(root, scale(dir, d));
  return { mid, end };
}

/** Calcula todas las articulaciones de una pose. */
export function solvePose(p: Pose, dims: BodyDims): Joints {
  const up = v3(0, 1, 0);
  // Tronco: dirección de la columna a partir de cadera, inclinación y ladeo.
  let spineDir = rotX(up, p.spinePitch); // pitch positivo inclina hacia +Z (el rival)
  spineDir = rotZ(spineDir, -p.spineRoll);
  spineDir = rotY(spineDir, p.hipYaw);
  spineDir = norm(spineDir);

  const pelvisRight = rotY(v3(1, 0, 0), p.hipYaw);
  const pelvisFwd = norm(cross(pelvisRight, up));
  const pelvisFrame: [V3, V3, V3] = [pelvisRight, up, pelvisFwd];

  const chestRightRaw = rotY(v3(1, 0, 0), p.hipYaw + p.chestYaw);
  const chestRight = norm(sub(chestRightRaw, scale(spineDir, dot(chestRightRaw, spineDir))));
  const chestFwd = norm(cross(chestRight, spineDir));
  const chestFrame: [V3, V3, V3] = [chestRight, spineDir, chestFwd];

  const pelvis = p.pelvis;
  const neck = add(pelvis, scale(spineDir, dims.spine));
  const chest = add(pelvis, scale(spineDir, dims.spine * 0.62));
  const shoulderBase = add(pelvis, scale(spineDir, dims.spine * 0.9));
  const shoulderL = add(shoulderBase, scale(chestRight, dims.shoulderHalf));
  const shoulderR = add(shoulderBase, scale(chestRight, -dims.shoulderHalf));

  // Cabeza: tiende a mantenerse erguida y mirando al rival.
  let headUp = norm(add(scale(spineDir, 0.45), scale(up, 0.55)));
  headUp = rotateAxis(headUp, chestRight, p.headPitch);
  const headFwdRaw = rotY(v3(0, 0, 1), p.headYaw + (p.hipYaw + p.chestYaw) * 0.35);
  const headFwd = norm(sub(headFwdRaw, scale(headUp, dot(headFwdRaw, headUp))));
  const headRight = norm(cross(headUp, headFwd));
  const head = add(neck, scale(headUp, dims.neck + dims.headRadius));
  const headFrame: [V3, V3, V3] = [headRight, headUp, headFwd];

  const hipL = add(pelvis, scale(pelvisRight, dims.hipHalf));
  const hipR = add(pelvis, scale(pelvisRight, -dims.hipHalf));

  const armL = twoBoneIK(shoulderL, p.handL, dims.upperArm, dims.foreArm, p.elbowL);
  const armR = twoBoneIK(shoulderR, p.handR, dims.upperArm, dims.foreArm, p.elbowR);
  const ankleTargetL = add(p.footL, v3(0, dims.ankleHeight, 0));
  const ankleTargetR = add(p.footR, v3(0, dims.ankleHeight, 0));
  const legL = twoBoneIK(hipL, ankleTargetL, dims.thigh, dims.shin, p.kneeL);
  const legR = twoBoneIK(hipR, ankleTargetR, dims.thigh, dims.shin, p.kneeR);

  // Los pies apuntan hacia donde mira la rodilla (proyectado en el plano), con la punta hacia delante.
  const footDir = (knee: V3, hip: V3): V3 => {
    const k = sub(knee, hip);
    const flat = norm(v3(k.x, 0, k.z));
    return len(v3(k.x, 0, k.z)) > 0.05 ? norm(add(flat, scale(pelvisFwd, 1.5))) : pelvisFwd;
  };
  const toeL = add(legL.end, scale(footDir(legL.mid, hipL), dims.footLength * 0.75));
  const toeR = add(legR.end, scale(footDir(legR.mid, hipR), dims.footLength * 0.75));

  const j: Joints = {
    pelvis, chest, neck, head, shoulderL, shoulderR,
    elbowL: armL.mid, elbowR: armR.mid, handL: armL.end, handR: armR.end,
    hipL, hipR, kneeL: legL.mid, kneeR: legR.mid, ankleL: legL.end, ankleR: legR.end,
    toeL: v3(toeL.x, Math.min(toeL.y, legL.end.y), toeL.z), toeR: v3(toeR.x, Math.min(toeR.y, legR.end.y), toeR.z),
    chestFrame, pelvisFrame, headFrame,
  };

  // Rotaciones globales del cuerpo alrededor de la pelvis (caídas, giros).
  if (p.bodyPitch !== 0 || p.bodyRoll !== 0 || p.bodyYaw !== 0) {
    const pivot = pelvis;
    const tf = (v: V3): V3 => add(pivot, rotY(rotZ(rotX(sub(v, pivot), p.bodyPitch), -p.bodyRoll), p.bodyYaw));
    const tr = (v: V3): V3 => rotY(rotZ(rotX(v, p.bodyPitch), -p.bodyRoll), p.bodyYaw);
    for (const k of Object.keys(j) as (keyof Joints)[]) {
      const val = j[k];
      if (Array.isArray(val)) (j as unknown as Record<string, V3[]>)[k] = val.map(tr);
      else if (k !== "pelvis") (j as unknown as Record<string, V3>)[k] = tf(val as V3);
    }
  }
  return j;
}

export const easeInOut = (t: number): number => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
export const easeOut = (t: number): number => 1 - Math.pow(1 - t, 3);
/** Aceleración hacia el contacto (más temprana que una cúbica: el golpe arranca antes y llega con chasquido). */
export const easeIn = (t: number): number => t * t * (1.6 - 0.6 * t);
