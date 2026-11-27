/**
 * Oclusión de cámara: lo que queda entre la cámara y los luchadores (o pegado a la cámara)
 * se vuelve translúcido con una transición suave, para no perder nunca la lectura del combate.
 */
import { Vector3, type AbstractMesh } from "@babylonjs/core";

export function fadeOccluders(meshes: readonly AbstractMesh[], camera: Vector3, focus: Vector3, clearance = 0.9, minAlpha = 0.18, nearDistance = 4): void {
  const seg = focus.subtract(camera);
  const len2 = Math.max(1e-6, seg.lengthSquared());
  for (const m of meshes) {
    if (m.isDisposed()) continue;
    const pos = m.getBoundingInfo().boundingSphere.centerWorld;
    const radius = m.getBoundingInfo().boundingSphere.radiusWorld;
    const t = Math.max(0, Math.min(1, Vector3.Dot(pos.subtract(camera), seg) / len2));
    const closest = camera.add(seg.scale(t));
    const occludes = Vector3.Distance(pos, closest) < clearance + radius * 0.7 && t < 0.92;
    const near = Vector3.Distance(pos, camera) < nearDistance + radius;
    const target = occludes || near ? minAlpha : 1;
    m.visibility += (target - m.visibility) * 0.25;
  }
}
