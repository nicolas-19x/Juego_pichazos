/**
 * Arma en la mano trasera (la raqueta de NICO). TypeScript puro: la usan el animador (para que la
 * PALA, no la mano, llegue al hitbox), las pruebas y la vista (para colocar el modelo 3D).
 *
 * Marco de la raqueta: el mango sigue al antebrazo, inclinado `wristPitch` dentro del plano de la pala;
 * la cara (goma roja) mira hacia el lado del pecho y gira `wristRoll` alrededor del mango.
 */
import { add, dot, norm, rotateAxis, scale, sub, type Joints, type Pose, type V3 } from "./pose";

export interface WeaponDef {
  kind: "raqueta";
  hand: "handR";
  /** Del centro de la mano al punto de agarre del mango (m). */
  grip: number;
  /** Del agarre al centro de la pala (m). */
  reach: number;
  /** Radio aproximado de la pala (para estelas y pruebas). */
  bladeRadius: number;
}

/** La raqueta es más grande que una real (×1,5) para que se lea en la cámara de combate. */
export const PADDLE_SCALE = 1.5;

export const RAQUETA: WeaponDef = { kind: "raqueta", hand: "handR", grip: 0.05, reach: 0.15 * PADDLE_SCALE, bladeRadius: 0.078 * PADDLE_SCALE };

export interface WeaponFrame {
  grip: V3;
  /** Dirección del mango hacia la pala. */
  dir: V3;
  /** Normal de la cara roja. */
  normal: V3;
  /** Centro de la pala. */
  center: V3;
}

export function weaponFrame(j: Joints, pose: Pose | null, w: WeaponDef): WeaponFrame {
  const elbow = j.elbowR;
  const hand = j.handR;
  const f = norm(sub(hand, elbow));
  // Normal de referencia: el eje lateral del pecho, perpendicular al antebrazo.
  const right = j.chestFrame[0];
  let n0 = sub(right, scale(f, dot(right, f)));
  if (dot(n0, n0) < 1e-6) n0 = sub(j.chestFrame[2], scale(f, dot(j.chestFrame[2], f)));
  n0 = norm(n0);
  const pitch = pose?.wristPitch ?? 0;
  const roll = pose?.wristRoll ?? 0;
  const dir = norm(rotateAxis(f, n0, pitch));
  const normal = norm(rotateAxis(n0, dir, roll));
  const grip = add(hand, scale(f, w.grip));
  const center = add(grip, scale(dir, w.reach));
  return { grip, dir, normal, center };
}
