import { describe, expect, it } from "vitest";
import { actionTime, evalMove, FighterAnimator, hitboxLocal } from "../../src/fighters/animator";
import { BODIES } from "../../src/fighters/moves";
import { weaponFrame } from "../../src/fighters/weapon";
import { dist, solvePose, v3, type Pose } from "../../src/fighters/pose";
import { firstActiveTick, lastActiveTick, totalTicks } from "../../src/sim/data";
import { createBastion, createEje, createNico } from "../../src/sim/roster";
import { Fighter, type FighterState } from "../../src/sim/state";

const CHARS = [createEje(), createBastion(), createNico()];

const finitePose = (p: Pose) => Object.values(p).every((v) => (typeof v === "number" ? Number.isFinite(v) : Object.values(v).every((x) => Number.isFinite(x as number))));

describe("Animación de ataques", () => {
  for (const c of CHARS) {
    const body = BODIES[c.id];
    it(`${c.displayName}: todas las acciones tienen animación propia`, () => {
      for (const a of c.actions) expect(body.moves[a.id], a.id).toBeDefined();
    });

    it(`${c.displayName}: el puño o el pie llega al hitbox en la fase activa`, () => {
      for (const a of c.actions) {
        const anim = body.moves[a.id];
        if (!anim.keys.some((k) => k.strike)) continue;
        // Con alguna clave de golpe, en algún tick activo el efector debe estar dentro del hitbox.
        let best = Infinity;
        for (let t = firstActiveTick(a); t <= lastActiveTick(a); t++) {
          const { pose, strike } = evalMove(body, a, actionTime(a, t), body.stance);
          const j = solvePose(pose, body.dims);
          // Con arma, la mano trasera golpea con el centro de la pala.
          const handR = body.weapon ? weaponFrame(j, pose, body.weapon).center : j.handR;
          const limbs = strike === "both" ? [j.handL, handR] : strike === "handL" ? [j.handL] : strike === "handR" ? [handR] : strike === "footL" ? [j.ankleL] : strike === "footR" ? [j.ankleR] : [];
          for (const p of limbs) best = Math.min(best, dist(p, hitboxLocal(a)));
        }
        expect(best, `${a.id}: distancia del efector al centro del hitbox`).toBeLessThanOrEqual(a.hitRadius + 0.15);
      }
    });

    it(`${c.displayName}: la pose es válida en toda la línea de tiempo y termina en guardia`, () => {
      for (const a of c.actions) {
        for (let t = 0; t <= totalTicks(a); t++) {
          const { pose } = evalMove(body, a, actionTime(a, t), body.stance);
          expect(finitePose(pose), `${a.id}@${t}`).toBe(true);
        }
        const end = evalMove(body, a, 3, body.stance).pose;
        expect(dist(end.handL, body.stance.handL)).toBeLessThan(1e-6);
      }
    });

    it(`${c.displayName}: el IK conserva la longitud de los huesos`, () => {
      const j = solvePose(body.stance, body.dims);
      expect(dist(j.shoulderL, j.elbowL)).toBeCloseTo(body.dims.upperArm, 4);
      expect(dist(j.elbowL, j.handL)).toBeLessThanOrEqual(body.dims.foreArm + 1e-4);
      expect(dist(j.hipR, j.kneeR)).toBeCloseTo(body.dims.thigh, 4);
    });

    it(`${c.displayName}: en guardia la cabeza queda a la altura del personaje`, () => {
      const j = solvePose(body.stance, body.dims);
      const top = j.head.y + body.dims.headRadius;
      expect(top).toBeGreaterThan(body.dims.height * 0.85);
      expect(top).toBeLessThan(body.dims.height * 1.02);
      expect(Math.abs(j.ankleL.y - body.dims.ankleHeight)).toBeLessThan(0.02); // pies en el suelo
    });

    it(`${c.displayName}: todos los estados producen poses válidas`, () => {
      const anim = new FighterAnimator(c.id);
      const f = new Fighter(0, c);
      const states: FighterState[] = ["Neutral", "Guard", "Hitstun", "Blockstun", "ParryRecovery", "Stunned", "GuardBroken", "Airborne", "Knockdown", "GetUp", "Dodge", "Backstep", "KO"];
      for (const s of states) {
        f.state = s;
        f.stateDuration = 20;
        for (let t = 0; t < 20; t++) {
          f.stateTick = t;
          const out = anim.update(f, 0.5, v3(0, 0, t % 2 ? 1.5 : 0), 1 / 60);
          expect(finitePose(out.pose), `${s}@${t}`).toBe(true);
        }
      }
    });
  }
});
