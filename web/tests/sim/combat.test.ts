import { describe, expect, it } from "vitest";
import { Btn } from "../../src/sim/core";
import { getAction } from "../../src/sim/data";
import { createBastion, createEje } from "../../src/sim/roster";
import { defaultConfig } from "../../src/sim/state";
import { count, has, hold, move, newFight, place, press, run } from "./util";

const act = (sim: ReturnType<typeof newFight>, i: number, id: string) => getAction(sim.fighters[i].def, id)!;

describe("Combate", () => {
  it("la rápida conecta exactamente tras su preparación", () => {
    const sim = newFight();
    place(sim, 1.2);
    const rapida = act(sim, 0, "eje_rapida");
    const before = run(sim, rapida.startup, press(Btn.Rapida));
    expect(has(before, "HitResolved")).toBe(false);
    const at = run(sim, 1);
    expect(has(at, "HitResolved", "Hit")).toBe(true);
    expect(sim.fighters[1].health).toBe(sim.fighters[1].def.maxHealth - rapida.damage);
  });

  it("fuera de alcance falla y tiene recuperación", () => {
    const sim = newFight();
    place(sim, 4);
    const rapida = act(sim, 0, "eje_rapida");
    const ev = run(sim, rapida.startup + rapida.active + rapida.recovery - 1, press(Btn.Rapida));
    expect(has(ev, "HitResolved")).toBe(false);
    expect(sim.fighters[0].state).toBe("Action");
    run(sim, 1);
    expect(sim.fighters[0].state).toBe("Neutral");
  });

  it("la pulsación durante la recuperación sale en el primer tick libre", () => {
    const sim = newFight();
    place(sim, 4);
    const r = getAction(sim.fighters[0].def, "eje_rapida")!;
    const total = r.startup + r.active + r.recovery;
    run(sim, total - 3, press(Btn.Rapida));
    run(sim, 1, press(Btn.Rapida));
    run(sim, 2);
    expect(sim.fighters[0].state).toBe("Neutral");
    run(sim, 1);
    expect(sim.fighters[0].state).toBe("Action");
    expect(sim.fighters[0].action!.id).toBe("eje_rapida");
    expect(sim.fighters[0].actionTick).toBe(1);
  });

  it("la guardia bloquea sin daño y gasta Firmeza", () => {
    const sim = newFight();
    place(sim, 1.2);
    const d = sim.fighters[1];
    d.state = "Guard";
    const fuerte = act(sim, 0, "eje_fuerte");
    const ev = run(sim, fuerte.startup + 1, press(Btn.Fuerte), hold(Btn.Guardia));
    expect(has(ev, "HitResolved", "Blocked")).toBe(true);
    expect(d.health).toBe(d.def.maxHealth);
    expect(d.firmeza).toBeLessThan(d.def.maxFirmeza);
  });

  it("el quiebre vence a la guardia", () => {
    const sim = newFight();
    place(sim, 1.2);
    sim.fighters[1].state = "Guard";
    const q = act(sim, 0, "eje_quiebre");
    const ev = run(sim, q.startup + 2, press(Btn.Fuerte, 1), hold(Btn.Guardia));
    expect(has(ev, "HitResolved", "GuardBreak")).toBe(true);
    expect(sim.fighters[1].state).toBe("GuardBroken");
  });

  it("golpe de contra: interrumpir una acción hace más daño y aturde más", () => {
    const sim = newFight();
    place(sim, 1.2);
    const rapida = act(sim, 0, "eje_rapida");
    const ev = run(sim, 10, press(Btn.Rapida), press(Btn.Fuerte, 1)); // el rival prepara su quiebre
    const hit = ev.find((e) => e.type === "HitResolved" && e.outcome === "Hit")!;
    expect(hit.counterHit).toBe(true);
    expect(hit.damage).toBe(Math.round(rapida.damage * sim.rules.counterHitDamage));
    // Un golpe normal (sin acción del rival) no es de contra.
    const sim2 = newFight();
    place(sim2, 1.2);
    const ev2 = run(sim2, 10, press(Btn.Rapida));
    expect(ev2.find((e) => e.type === "HitResolved")!.counterHit).toBe(false);
  });

  it("la rápida interrumpe al quiebre", () => {
    const sim = newFight();
    place(sim, 1.2);
    const ev = run(sim, 10, press(Btn.Fuerte, 1), press(Btn.Rapida));
    expect(has(ev, "HitResolved", "Hit")).toBe(true);
    expect(sim.fighters[0].state).toBe("Hitstun");
    expect(sim.fighters[1].health).toBe(sim.fighters[1].def.maxHealth);
  });

  it("contra con guardia justo antes del impacto", () => {
    const sim = newFight();
    place(sim, 1.2);
    const fuerte = act(sim, 0, "eje_fuerte");
    run(sim, fuerte.startup - 2, press(Btn.Fuerte));
    const ev = run(sim, 4, undefined, press(Btn.Guardia));
    expect(has(ev, "HitResolved", "Parried")).toBe(true);
    expect(sim.fighters[0].state).toBe("Stunned");
  });

  it("contra fallida deja recuperación punible", () => {
    const sim = newFight();
    place(sim, 3);
    run(sim, 1, undefined, press(Btn.Guardia));
    run(sim, 3);
    expect(sim.fighters[1].state).toBe("ParryRecovery");
  });

  it("guardia mantenida sin penalización", () => {
    const sim = newFight();
    place(sim, 3);
    run(sim, 30, undefined, press(Btn.Guardia));
    run(sim, 1);
    expect(sim.fighters[1].state).toBe("Neutral");
  });

  it("Firmeza agotada rompe la guardia", () => {
    const sim = newFight();
    place(sim, 1.2);
    const d = sim.fighters[1];
    d.state = "Guard";
    d.firmeza = 5;
    const ev = run(sim, 15, press(Btn.Fuerte), hold(Btn.Guardia));
    expect(has(ev, "GuardBroken")).toBe(true);
    expect(d.state).toBe("GuardBroken");
  });

  it("la esquiva lateral evita acciones sin rastreo", () => {
    const sim = newFight();
    place(sim, 1.6);
    const fuerte = act(sim, 0, "eje_fuerte");
    run(sim, 1, press(Btn.Fuerte));
    const ev = run(sim, fuerte.startup + fuerte.active + 2, undefined, press(Btn.Esquiva, 0, 1));
    expect(has(ev, "HitResolved", "Hit")).toBe(false);
    expect(sim.fighters[1].health).toBe(sim.fighters[1].def.maxHealth);
  });

  it("la esquiva lateral pierde contra el rastreo", () => {
    const sim = newFight();
    place(sim, 1.0);
    const giro = act(sim, 0, "eje_giro");
    expect(giro.tracking).toBe(true);
    run(sim, 1, press(Btn.Poder, -1));
    const ev = run(sim, giro.startup + giro.active, undefined, press(Btn.Esquiva, 0, 1));
    expect(has(ev, "HitResolved", "Hit")).toBe(true);
  });

  it("la armadura absorbe un impacto sin interrumpir", () => {
    const sim = newFight(createEje(), createBastion());
    place(sim, 1.3);
    run(sim, 2, undefined, press(Btn.Fuerte));
    const ev = run(sim, 8, press(Btn.Rapida));
    expect(has(ev, "HitResolved", "Armored")).toBe(true);
    expect(sim.fighters[1].state).toBe("Action");
    expect(sim.fighters[1].action!.id).toBe("bastion_fuerte");
  });

  it("el proyectil viaja y conecta", () => {
    const sim = newFight();
    place(sim, 5);
    const ev = run(sim, 60, press(Btn.Poder));
    expect(has(ev, "ProjectileSpawned")).toBe(true);
    expect(has(ev, "HitResolved", "Hit")).toBe(true);
    expect(sim.projectiles.length).toBe(0);
  });

  it("los proyectiles chocan y se anulan", () => {
    const sim = newFight();
    place(sim, 6);
    const ev = run(sim, 60, press(Btn.Poder), press(Btn.Poder));
    expect(has(ev, "ProjectileClash")).toBe(true);
    expect(sim.fighters[0].health).toBe(sim.fighters[0].def.maxHealth);
    expect(sim.fighters[1].health).toBe(sim.fighters[1].def.maxHealth);
  });

  it("el proyectil no admite contra, solo bloqueo", () => {
    const sim = newFight();
    place(sim, 5);
    sim.fighters[1].state = "Guard";
    sim.fighters[1].parryWindowLeft = 100;
    const ev = run(sim, 60, press(Btn.Poder), hold(Btn.Guardia));
    expect(has(ev, "HitResolved", "Blocked")).toBe(true);
    expect(has(ev, "HitResolved", "Parried")).toBe(false);
  });

  it("el hit stop congela a ambos", () => {
    const sim = newFight();
    place(sim, 1.2);
    const rapida = act(sim, 0, "eje_rapida");
    run(sim, rapida.startup + 1, press(Btn.Rapida));
    expect(sim.hitStop).toBeGreaterThan(0);
    const simTick = sim.simTick;
    const defTick = sim.fighters[1].stateTick;
    sim.step(move(0), move(0));
    expect(sim.simTick).toBe(simTick);
    expect(sim.fighters[1].stateTick).toBe(defTick);
  });

  it("intercambio simultáneo golpea a ambos", () => {
    const sim = newFight();
    place(sim, 1.2);
    const ev = run(sim, 8, press(Btn.Rapida), press(Btn.Rapida));
    expect(count(ev, "HitResolved", "Hit")).toBe(2);
  });

  it("los cuerpos no se solapan ni salen de la arena", () => {
    const sim = newFight();
    place(sim, 1);
    run(sim, 240, move(1), move(1));
    const min = sim.fighters[0].def.bodyRadius + sim.fighters[1].def.bodyRadius;
    expect(sim.distance).toBeGreaterThanOrEqual(min - 1e-3);
    run(sim, 600, move(-1), move(-1));
    for (const f of sim.fighters) expect(f.position.length).toBeLessThanOrEqual(sim.rules.arenaRadius - f.def.bodyRadius + 1e-3);
  });

  it("modo línea sin movimiento lateral", () => {
    const sim = newFight(undefined, undefined, defaultConfig({ allowLateral: false }));
    place(sim, 3);
    run(sim, 60, move(0, 1));
    expect(sim.fighters[0].position.z).toBeCloseTo(0, 4);
    run(sim, 1, press(Btn.Esquiva, 0, 1));
    expect(sim.fighters[0].state).toBe("Backstep");
  });

  it("la ventaja de frames se calcula tras un bloqueo", () => {
    const sim = newFight();
    place(sim, 1.2);
    sim.fighters[1].state = "Guard";
    const r = act(sim, 0, "eje_rapida");
    run(sim, 40, press(Btn.Rapida), hold(Btn.Guardia));
    expect(sim.lastAdvantage).not.toBeNull();
    const expected = r.blockstun - (r.active - 1 + r.recovery);
    expect(Math.abs(sim.lastAdvantage! - expected)).toBeLessThanOrEqual(1);
  });
});
