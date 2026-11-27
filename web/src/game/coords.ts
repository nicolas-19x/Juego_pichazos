/**
 * Conversión entre el plano de la simulación y el mundo de Babylon.
 * La simulación usa la convención del prototipo (X derecha, Z al fondo, Y arriba).
 * La escena de Babylon es diestra (useRightHandedSystem, necesario para ragdolls con glTF):
 * en ella el fondo es -Z, así que se invierte Z en la conversión. Así la "derecha" de la cámara
 * coincide con la de la simulación y todo el código de cámara y entrada se mantiene igual.
 */
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Vec2, type Vec3 } from "../sim/math";

export const toWorld = (p: Vec2, y = 0): Vector3 => new Vector3(p.x, y, -p.z);
export const toWorld3 = (p: Vec3): Vector3 => new Vector3(p.x, p.y, -p.z);
export const toSim = (v: Vector3): Vec2 => new Vec2(v.x, -v.z);
