/**
 * Solver de cámara puro para la prueba A/B/C (2.5D lateral, diorama con eje de duelo, arena libre).
 * Mantiene el lado de la cámara de forma continua: si los luchadores se cruzan, no salta.
 * La suavización temporal la aplica la vista. Port de DuelCameraSolver.cs.
 * Convención del plano: X derecha, Z al fondo, Y arriba (escena diestra en Babylon con conversión en la vista).
 */
import { Vec2, clamp, quantize, rotateY, vec3FromGround, type Vec3 } from "./math";

export type CameraMode = "Lateral25D" | "DioramaEjeDuelo" | "ArenaLibre";
export const CAMERA_MODES: CameraMode[] = ["Lateral25D", "DioramaEjeDuelo", "ArenaLibre"];

export interface CameraPose {
  position: Vec3;
  lookAt: Vec3;
  fov: number; // grados (vertical)
}

export const defaultCameraSettings = () => ({
  lateralHeight: 1.5, lateralLookHeight: 1.1, lateralBaseDistance: 4.5, lateralDistancePerMeter: 0.9, lateralMinDistance: 6, lateralFov: 40,
  dioramaHeight: 3.4, dioramaLookHeight: 0.9, dioramaBaseDistance: 6.5, dioramaDistancePerMeter: 0.65,
  dioramaMinDistance: 7, dioramaMaxDistance: 13, dioramaYawOffset: 12, dioramaFov: 38,
  freeBack: 4.5, freeSide: 1.2, freeHeight: 2.4, freeFov: 55,
});

export class DuelCameraSolver {
  settings = defaultCameraSettings();
  private lastLook = new Vec2(0, 1);
  private lastAxis = new Vec2(1, 0);

  reset(lookDirection: Vec2): void {
    this.lastLook = lookDirection.normalized;
    this.lastAxis = new Vec2(this.lastLook.z, -this.lastLook.x);
  }

  solve(mode: CameraMode, p1: Vec2, h1: number, p2: Vec2, h2: number): CameraPose {
    let axis = p2.sub(p1);
    const separation = axis.length;
    axis = separation > 1e-4 ? axis.scale(1 / separation) : this.lastAxis;
    this.lastAxis = axis;
    const center = p1.add(p2).scale(0.5);
    const airLift = Math.max(h1, h2) * 0.35;
    const s = this.settings;

    if (mode === "Lateral25D") {
      const look = this.continuousLook(axis.perpLeft);
      const dist = Math.max(s.lateralMinDistance, s.lateralBaseDistance + separation * s.lateralDistancePerMeter);
      return {
        position: vec3FromGround(center.sub(look.scale(dist)), s.lateralHeight + airLift),
        lookAt: vec3FromGround(center, s.lateralLookHeight + airLift),
        fov: s.lateralFov,
      };
    }
    if (mode === "DioramaEjeDuelo") {
      const look = this.continuousLook(axis.perpLeft);
      const oblique = rotateY(look, s.dioramaYawOffset);
      const dist = clamp(s.dioramaBaseDistance + separation * s.dioramaDistancePerMeter, s.dioramaMinDistance, s.dioramaMaxDistance);
      return {
        position: vec3FromGround(center.sub(oblique.scale(dist)), s.dioramaHeight + airLift),
        lookAt: vec3FromGround(center, s.dioramaLookHeight + airLift),
        fov: s.dioramaFov,
      };
    }
    // Arena libre: detrás del jugador 1 mirando al rival.
    this.lastLook = axis;
    const pos = p1.sub(axis.scale(s.freeBack)).add(axis.perpLeft.scale(-s.freeSide));
    const target = p1.add(axis.scale(2)).add(p2).scale(0.5);
    return {
      position: vec3FromGround(pos, s.freeHeight + h1 * 0.5),
      lookAt: vec3FromGround(target, 1 + airLift),
      fov: s.freeFov,
    };
  }

  /** Elige entre la perpendicular y su opuesta la más cercana a la dirección anterior. */
  private continuousLook(perpendicular: Vec2): Vec2 {
    const look = Vec2.dot(perpendicular, this.lastLook) >= 0 ? perpendicular : perpendicular.neg();
    this.lastLook = look;
    return look;
  }

  /** Convierte la entrada de pantalla (stick o teclas) en entrada relativa al rival. */
  static screenToDuel(x: number, y: number, cameraRight: Vec2, cameraForward: Vec2, toOpponent: Vec2, deadZone: number): { forward: -1 | 0 | 1; lateral: -1 | 0 | 1 } {
    const world = cameraRight.normalized.scale(x).add(cameraForward.normalized.scale(y));
    const axis = toOpponent.normalized;
    return { forward: quantize(Vec2.dot(world, axis), deadZone), lateral: quantize(Vec2.dot(world, axis.perpLeft), deadZone) };
  }
}
