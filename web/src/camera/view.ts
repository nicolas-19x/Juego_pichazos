/**
 * Aplica la pose del DuelCameraSolver con suavizado acotado y sacudida opcional
 * (sumada sobre la posición base para no contaminar el suavizado).
 */
import { FreeCamera, Scene, Vector3 } from "@babylonjs/core";
import { DuelCameraSolver, type CameraMode } from "../sim/camera";
import { Vec2 } from "../sim/math";
import { toSim, toWorld3 } from "../game/coords";

export class CameraView {
  readonly camera: FreeCamera;
  readonly solver = new DuelCameraSolver();
  mode: CameraMode = "DioramaEjeDuelo";
  shakeEnabled = true;
  private base = new Vector3(0, 5, -10);
  private velocity = Vector3.Zero();
  private look = Vector3.Zero();
  private snapNext = true;
  private shakeTime = 0;
  private shakeAmp = 0;
  private kickFov = 0;
  private appliedFovOffset = 0;
  private kickTime = 0;
  private kickDur = 0;
  private hold = 0;
  private holdFov = 0;

  constructor(scene: Scene) {
    this.camera = new FreeCamera("duelCam", new Vector3(0, 4, 10), scene);
    this.camera.minZ = 0.1;
    this.camera.maxZ = 200;
    this.camera.inputs.clear();
  }

  setMode(mode: CameraMode): void {
    this.mode = mode;
    this.solver.reset(new Vec2(0, 1));
    this.snapNext = true;
  }

  snap(): void {
    this.snapNext = true;
  }

  addShake(amp: number, seconds: number): void {
    if (!this.shakeEnabled) return;
    this.shakeAmp = Math.max(this.shakeAmp, amp);
    this.shakeTime = Math.max(this.shakeTime, seconds);
  }

  /** Golpe de cámara: cambio breve del FOV (negativo = acercar) que vuelve solo. */
  kick(fovDelta: number, seconds: number): void {
    if (!this.shakeEnabled) return;
    if (Math.abs(fovDelta) >= Math.abs(this.kickFov * (this.kickDur > 0 ? this.kickTime / this.kickDur : 0))) {
      this.kickFov = fovDelta;
      this.kickTime = seconds;
      this.kickDur = seconds;
    }
  }

  /** Acercamiento sostenido (cámara lenta del K.O.). */
  zoomHold(fovDelta: number, seconds: number): void {
    this.holdFov = fovDelta;
    this.hold = seconds;
  }

  /** Dirección "derecha" de la cámara en el plano de la simulación. */
  get flatRight(): Vec2 {
    const r = this.camera.getDirection(Vector3.Right());
    const v = toSim(new Vector3(r.x, 0, r.z));
    return v.sqrLength > 1e-6 ? v.normalized : new Vec2(1, 0);
  }

  /** Dirección "al fondo" de la cámara en el plano de la simulación. */
  get flatForward(): Vec2 {
    const f = this.camera.getForwardRay(1).direction;
    const v = toSim(new Vector3(f.x, 0, f.z));
    return v.sqrLength > 1e-6 ? v.normalized : new Vec2(0, 1);
  }

  update(p1: Vector3, p2: Vector3, dt: number): void {
    const s1 = toSim(p1);
    const s2 = toSim(p2);
    const pose = this.solver.solve(this.mode, s1, p1.y, s2, p2.y);
    const targetPos = toWorld3(pose.position);
    const targetLook = toWorld3(pose.lookAt);
    const fov = (pose.fov * Math.PI) / 180;

    if (this.snapNext) {
      this.base.copyFrom(targetPos);
      this.look.copyFrom(targetLook);
      this.velocity.setAll(0);
      this.camera.fov = fov;
      this.appliedFovOffset = 0;
      this.snapNext = false;
    } else {
      // Suavizado crítico amortiguado (equivalente a SmoothDamp, tiempo 0,12 s).
      const smooth = 0.12;
      const omega = 2 / smooth;
      const x = omega * dt;
      const exp = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
      const change = this.base.subtract(targetPos);
      const temp = this.velocity.add(change.scale(omega)).scale(dt);
      this.velocity = this.velocity.subtract(temp.scale(omega)).scale(exp);
      this.base = targetPos.add(change.add(temp).scale(exp));
      this.look = Vector3.Lerp(this.look, targetLook, 1 - Math.exp(-12 * dt));
      const baseFov = this.camera.fov - this.appliedFovOffset;
      this.camera.fov = baseFov + (fov - baseFov) * (1 - Math.exp(-6 * dt)) + this.appliedFovOffset;
    }

    // Golpe de FOV y acercamiento sostenido (independientes del suavizado).
    let fovOffset = 0;
    if (this.kickTime > 0) {
      this.kickTime -= dt;
      const k = Math.max(0, this.kickTime / Math.max(1e-3, this.kickDur));
      fovOffset += this.kickFov * k * k;
    }
    if (this.hold > 0) {
      this.hold -= dt;
      fovOffset += this.holdFov * Math.min(1, this.hold * 3);
    }
    this.camera.fov = Math.max(0.2, this.camera.fov + fovOffset - this.appliedFovOffset);
    this.appliedFovOffset = fovOffset;

    let offset = Vector3.Zero();
    if (this.shakeTime > 0) {
      this.shakeTime -= dt;
      const k = Math.min(1, this.shakeTime * 8);
      offset = new Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).scale(2 * this.shakeAmp * k);
      if (this.shakeTime <= 0) this.shakeAmp = 0;
    }
    this.camera.position.copyFrom(this.base.add(offset));
    this.camera.setTarget(this.look.add(offset.scale(0.5)));
  }
}
