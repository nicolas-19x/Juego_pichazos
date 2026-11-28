import { describe, expect, it } from "vitest";
import { DuelCameraSolver } from "../../src/sim/camera";
import { Btn, emptyInput, type InputFrame } from "../../src/sim/core";
import { CpuBrain, type CpuDifficulty } from "../../src/sim/cpu";
import { getAction, route } from "../../src/sim/data";
import { MatchSimulation, roundEven } from "../../src/sim/match";
import { Rng, Vec2 } from "../../src/sim/math";
import { createBastion, createEje } from "../../src/sim/roster";
import { defaultConfig } from "../../src/sim/state";
import { count, has, newFight, place, press, run } from "./util";

describe("Combos", () => {
  it("cadena Rápida → Rápida → Fuerte conecta", () => {
    const sim = newFight();
    place(sim, 1.1);
    const ev = run(sim, 8, press(Btn.Rapida));
    ev.push(...run(sim, 2, press(Btn.Rapida)));
    ev.push(...run(sim, 9));
    ev.push(...run(sim, 2, press(Btn.Fuerte)));
    ev.push(...run(sim, 20));
    expect(count(ev, "HitResolved", "Hit")).toBe(3);
    expect(sim.fighters[1].health).toBeLessThan(sim.fighters[1].def.maxHealth - 40 - 45);
  });

  it("el escalado reduce el daño de cada golpe extra", () => {
    const sim = newFight();
    place(sim, 1.1);
    const d = sim.fighters[1];
    d.comboHits = 5;
    d.state = "Hitstun";
    d.stateDuration = 100;
    const r = getAction(sim.fighters[0].def, "eje_rapida")!;
    run(sim, r.startup + 1, press(Btn.Rapida));
    const expected = roundEven(r.damage * Math.max(sim.rules.minComboScaling, 1 - sim.rules.comboScalingStep * 5));
    expect(d.health).toBe(d.def.maxHealth - expected);
  });

  it("el escalado tiene mínimo", () => {
    const sim = newFight();
    place(sim, 1.1);
    const d = sim.fighters[1];
    d.comboHits = 50;
    d.state = "Hitstun";
    d.stateDuration = 100;
    const r = getAction(sim.fighters[0].def, "eje_rapida")!;
    run(sim, r.startup + 1, press(Btn.Rapida));
    expect(d.health).toBe(d.def.maxHealth - roundEven(r.damage * sim.rules.minComboScaling));
  });

  it("la misma acción no se repite en una cadena", () => {
    const eje = createEje();
    // Ruta que intentaría volver a la primera acción de la cadena.
    getAction(eje, "eje_rapida3")!.cancelInto.unshift(route(Btn.Rapida, "eje_rapida"));
    const sim = newFight(eje);
    place(sim, 1.1);
    run(sim, 8, press(Btn.Rapida));
    run(sim, 2, press(Btn.Rapida));
    run(sim, 9);
    run(sim, 1, press(Btn.Rapida));
    expect(sim.fighters[0].action?.id).toBe("eje_rapida3");
    run(sim, 10);
    run(sim, 1, press(Btn.Rapida));
    expect(sim.fighters[0].action?.id, "no puede volver a eje_rapida dentro de la cadena").not.toBe("eje_rapida");
  });

  it("cadena de tres golpes: Rápida → Rápida → Rápida", () => {
    const sim = newFight();
    place(sim, 1.0);
    const ev = run(sim, 8, press(Btn.Rapida));
    ev.push(...run(sim, 2, press(Btn.Rapida)));
    ev.push(...run(sim, 9));
    ev.push(...run(sim, 1, press(Btn.Rapida)));
    ev.push(...run(sim, 14));
    const ids = ev.filter((e) => e.type === "HitResolved" && e.outcome === "Hit").map((e) => e.actionId);
    expect(ids).toEqual(["eje_rapida", "eje_rapida2", "eje_rapida3"]);
  });

  it("el lanzador solo lanza una vez por combo", () => {
    const sim = newFight();
    place(sim, 1.1);
    const d = sim.fighters[1];
    d.comboLaunches = sim.rules.maxLaunchesPerCombo;
    d.comboHits = 1;
    d.state = "Hitstun";
    d.stateDuration = 100;
    const l = getAction(sim.fighters[0].def, "eje_lanzador")!;
    run(sim, l.startup + 1, press(Btn.Fuerte, -1));
    expect(d.state).not.toBe("Airborne");
  });

  it("el lanzador levanta al rival y este cae", () => {
    const sim = newFight();
    place(sim, 1.1);
    const l = getAction(sim.fighters[0].def, "eje_lanzador")!;
    run(sim, l.startup + 1, press(Btn.Fuerte, -1));
    expect(sim.fighters[1].state).toBe("Airborne");
    const ev = run(sim, 120);
    expect(has(ev, "Knockdown")).toBe(true);
    expect(sim.fighters[1].height).toBe(0);
  });

  it("el tope de combo devuelve el control al defensor", () => {
    const sim = newFight();
    place(sim, 1.1);
    const d = sim.fighters[1];
    d.comboHits = 3;
    d.comboTicks = sim.rules.maxComboTicks;
    d.state = "Hitstun";
    d.stateDuration = 500;
    const ev = run(sim, 2);
    expect(has(ev, "ComboCapReached")).toBe(true);
    expect(d.state).toBe("Neutral");
    expect(d.invulnTicks).toBeGreaterThan(0);
  });
});

describe("Recursos", () => {
  it("la Resonancia segura se activa una vez por ronda", () => {
    const sim = newFight();
    place(sim, 4);
    const ev = run(sim, 20, press(Btn.Fuerte | Btn.Poder));
    expect(has(ev, "ResonanceStarted")).toBe(true);
    expect(sim.fighters[0].resonanceActive).toBe(true);
    run(sim, sim.fighters[0].def.resonanceSafeTicks + 5);
    expect(sim.fighters[0].resonanceActive).toBe(false);
    const again = run(sim, 30, press(Btn.Fuerte | Btn.Poder));
    expect(has(again, "ResonanceStarted")).toBe(false);
  });

  it("un acorde ligeramente tardío sigue funcionando", () => {
    const sim = newFight();
    place(sim, 4);
    run(sim, 1, press(Btn.Fuerte));
    const ev = run(sim, 20, press(Btn.Poder));
    expect(has(ev, "ResonanceStarted")).toBe(true);
  });

  it("entrada arriesgada a la Resonancia al conectar", () => {
    const sim = newFight();
    place(sim, 2.5);
    const asalto = getAction(sim.fighters[0].def, "eje_asalto")!;
    const ev = run(sim, asalto.startup + asalto.active, press(Btn.Poder, 1));
    expect(has(ev, "HitResolved", "Hit")).toBe(true);
    expect(sim.fighters[0].resonanceActive).toBe(true);
    expect(Math.abs(sim.fighters[0].resonanceTicksLeft - sim.fighters[0].def.resonanceRiskyTicks)).toBeLessThanOrEqual(30);
  });

  it("la Descarga termina la Resonancia", () => {
    const sim = newFight();
    place(sim, 4);
    run(sim, 30, press(Btn.Fuerte | Btn.Poder));
    expect(sim.fighters[0].resonanceActive).toBe(true);
    run(sim, 2, press(Btn.Fuerte | Btn.Poder));
    expect(sim.fighters[0].action?.id).toBe("eje_descarga");
    expect(sim.fighters[0].resonanceActive).toBe(false);
  });

  it("la Definitiva requiere Resonancia y tres segmentos", () => {
    const sim = newFight();
    place(sim, 4);
    sim.fighters[0].energy = sim.rules.maxEnergy;
    run(sim, 30, press(Btn.Fuerte | Btn.Poder));
    expect(sim.fighters[0].resonanceActive).toBe(true);
    sim.fighters[0].energy = sim.rules.maxEnergy;
    run(sim, 2, press(Btn.Fuerte | Btn.Poder));
    expect(sim.fighters[0].action?.id).toBe("eje_definitiva");
    expect(sim.fighters[0].energy).toBeLessThan(100);
  });

  it("bloquear en Resonancia deja grieta que se recupera al golpear", () => {
    const sim = newFight();
    place(sim, 1.2);
    const [att, d] = sim.fighters;
    att.resonanceActive = true;
    att.resonanceUsed = true;
    att.resonanceTicksLeft = 600;
    d.state = "Guard";
    run(sim, 20, press(Btn.Fuerte), { pressed: 0, held: Btn.Guardia, forward: 0, lateral: 0 });
    expect(d.grieta).toBeGreaterThan(0);
    const withCrack = d.health;
    place(sim, 1.2);
    run(sim, 40);
    run(sim, 10, undefined, press(Btn.Rapida));
    expect(d.grieta).toBe(0);
    expect(d.health).toBeGreaterThan(withCrack);
  });

  it("la Liberación cuesta energía y es una vez por ronda", () => {
    const sim = newFight();
    place(sim, 1.1);
    const d = sim.fighters[1];
    d.energy = 300;
    d.state = "Hitstun";
    d.stateDuration = 60;
    d.comboHits = 2;
    const ev = run(sim, 2, undefined, press(Btn.Guardia | Btn.Esquiva));
    expect(has(ev, "Liberation")).toBe(true);
    expect(Math.abs(d.energy - 100)).toBeLessThanOrEqual(10);
    expect(sim.fighters[0].state).toBe("Stunned");
    d.state = "Hitstun";
    d.stateDuration = 60;
    d.energy = 300;
    const again = run(sim, 2, undefined, press(Btn.Guardia | Btn.Esquiva));
    expect(has(again, "Liberation")).toBe(false);
  });

  it("sin energía no hay Liberación", () => {
    const sim = newFight();
    const d = sim.fighters[1];
    d.energy = 100;
    d.state = "Hitstun";
    d.stateDuration = 60;
    const ev = run(sim, 2, undefined, press(Btn.Guardia | Btn.Esquiva));
    expect(has(ev, "Liberation")).toBe(false);
  });
});

describe("Partida", () => {
  it("el K.O. termina la ronda y suma victoria", () => {
    const sim = newFight();
    place(sim, 1.2);
    sim.fighters[1].health = 10;
    const ev = run(sim, 10, press(Btn.Rapida));
    expect(has(ev, "RoundEnded")).toBe(true);
    expect(sim.fighters[0].wins).toBe(1);
    expect(sim.phase).toBe("RoundOver");
  });

  it("al mejor de tres", () => {
    const sim = newFight();
    for (let round = 0; round < 2; round++) {
      let g = 0;
      while (sim.phase !== "Fighting" && g++ < 1000) sim.step(emptyInput(), emptyInput());
      place(sim, 1.2);
      sim.fighters[1].health = 10;
      run(sim, 10, press(Btn.Rapida));
    }
    let g = 0;
    while (sim.phase !== "MatchOver" && g++ < 1000) sim.step(emptyInput(), emptyInput());
    expect(sim.phase).toBe("MatchOver");
    expect(sim.matchWinner).toBe(0);
  });

  it("con el tiempo agotado gana quien tiene más vida", () => {
    const config = defaultConfig();
    config.rules.roundTicks = 30;
    const sim = newFight(undefined, undefined, config);
    sim.fighters[0].health -= 100;
    const ev = run(sim, 40);
    expect(has(ev, "RoundEnded")).toBe(true);
    expect(sim.fighters[1].wins).toBe(1);
  });

  it("el entrenamiento no termina la ronda", () => {
    const sim = newFight(undefined, undefined, defaultConfig({ trainingMode: true }));
    place(sim, 1.2);
    sim.fighters[1].health = 10;
    run(sim, 20, press(Btn.Rapida));
    expect(sim.phase).toBe("Fighting");
    expect(sim.fighters[1].health).toBeGreaterThan(0);
  });
});

function randomInput(rng: Rng): InputFrame {
  const f: InputFrame = { forward: (rng.int(0, 3) - 1) as -1 | 0 | 1, lateral: (rng.int(0, 3) - 1) as -1 | 0 | 1, held: 0, pressed: 0 };
  if (rng.next() < 0.15) f.pressed = 1 << rng.int(0, 5);
  if (rng.next() < 0.03) f.pressed |= Btn.Fuerte | Btn.Poder;
  if (rng.next() < 0.3) f.held |= Btn.Guardia;
  f.held |= f.pressed;
  return f;
}

describe("Robustez", () => {
  it("entradas aleatorias mantienen los invariantes", () => {
    const rng = new Rng(7);
    const sim = new MatchSimulation(createEje(), createBastion());
    for (let i = 0; i < 30000 && sim.phase !== "MatchOver"; i++) {
      sim.step(randomInput(rng), randomInput(rng));
      for (const f of sim.fighters) {
        expect(f.health).toBeGreaterThanOrEqual(0);
        expect(f.health).toBeLessThanOrEqual(f.def.maxHealth);
        expect(f.energy).toBeGreaterThanOrEqual(0);
        expect(f.energy).toBeLessThanOrEqual(sim.rules.maxEnergy);
        expect(Number.isNaN(f.position.x) || Number.isNaN(f.position.z) || Number.isNaN(f.height)).toBe(false);
        expect(f.position.length).toBeLessThanOrEqual(sim.rules.arenaRadius + 0.01);
        expect(f.height).toBeGreaterThanOrEqual(0);
        expect(f.comboTicks).toBeLessThanOrEqual(sim.rules.maxComboTicks + 1);
      }
    }
  });

  it("determinismo: mismas entradas, mismo resultado", () => {
    const play = () => {
      const rng = new Rng(99);
      const sim = new MatchSimulation(createEje(), createBastion());
      for (let i = 0; i < 5000; i++) sim.step(randomInput(rng), randomInput(rng));
      return sim.stateHash();
    };
    expect(play()).toBe(play());
  });

  it("CPU contra CPU: la partida termina en las tres dificultades", () => {
    for (const d of ["Facil", "Normal", "Dificil"] as CpuDifficulty[]) {
      const sim = new MatchSimulation(createEje(), createBastion());
      const a = new CpuBrain(d, 1);
      const b = new CpuBrain(d, 2);
      let ticks = 0;
      while (sim.phase !== "MatchOver" && ticks++ < 60 * 60 * 12) sim.step(a.think(sim, 0), b.think(sim, 1));
      expect(sim.phase).toBe("MatchOver");
      expect(sim.telemetry.rounds.length).toBeGreaterThanOrEqual(2);
    }
  });

  it("la CPU varía acciones y defiende", () => {
    const sim = new MatchSimulation(createEje(), createEje());
    const a = new CpuBrain("Normal", 3);
    const b = new CpuBrain("Normal", 4);
    for (let i = 0; i < 60 * 60 * 3 && sim.phase !== "MatchOver"; i++) sim.step(a.think(sim, 0), b.think(sim, 1));
    const used = sim.telemetry.actions.filter((s) => s.uses > 0).length;
    const blocked = sim.telemetry.actions.reduce((n, s) => n + s.blocked, 0);
    expect(used).toBeGreaterThanOrEqual(5);
    expect(blocked).toBeGreaterThan(0);
  });

  it("la telemetría exporta CSV", () => {
    const sim = newFight();
    place(sim, 1.2);
    run(sim, 20, press(Btn.Rapida));
    const csv = sim.telemetry.toCsv();
    expect(csv).toContain("eje_rapida");
    expect(csv.startsWith("section,")).toBe(true);
  });
});

describe("Cámara", () => {
  it("2.5D coloca al jugador 1 a la izquierda", () => {
    const solver = new DuelCameraSolver();
    const pose = solver.solve("Lateral25D", new Vec2(-2, 0), 0, new Vec2(2, 0), 0);
    const look = new Vec2(pose.lookAt.x - pose.position.x, pose.lookAt.z - pose.position.z).normalized;
    const right = new Vec2(look.z, -look.x);
    expect(Vec2.dot(new Vec2(4, 0), right)).toBeGreaterThan(0);
  });

  it("el diorama no salta de lado cuando se cruzan", () => {
    const solver = new DuelCameraSolver();
    const before = solver.solve("DioramaEjeDuelo", new Vec2(-1, 0), 0, new Vec2(1, 0), 0);
    const after = solver.solve("DioramaEjeDuelo", new Vec2(1, 0), 0, new Vec2(-1, 0), 0);
    expect(after.position.z).toBeCloseTo(before.position.z, 3);
    expect(after.position.x).toBeCloseTo(before.position.x, 3);
  });

  it("el diorama se aleja con la separación dentro de límites", () => {
    const solver = new DuelCameraSolver();
    const near = solver.solve("DioramaEjeDuelo", new Vec2(-0.5, 0), 0, new Vec2(0.5, 0), 0);
    const far = solver.solve("DioramaEjeDuelo", new Vec2(-7, 0), 0, new Vec2(7, 0), 0);
    expect(Math.abs(far.position.z)).toBeGreaterThan(Math.abs(near.position.z));
    expect(new Vec2(far.position.x, far.position.z).length).toBeLessThanOrEqual(solver.settings.dioramaMaxDistance + 0.01);
  });

  it("entrada de pantalla: derecha es adelante si el rival está a la derecha", () => {
    let r = DuelCameraSolver.screenToDuel(1, 0, new Vec2(1, 0), new Vec2(0, 1), new Vec2(1, 0), 0.35);
    expect(r.forward).toBe(1);
    expect(r.lateral).toBe(0);
    r = DuelCameraSolver.screenToDuel(1, 0, new Vec2(1, 0), new Vec2(0, 1), new Vec2(-1, 0), 0.35);
    expect(r.forward).toBe(-1);
    r = DuelCameraSolver.screenToDuel(0, 1, new Vec2(1, 0), new Vec2(0, 1), new Vec2(1, 0), 0.35);
    expect(r.forward).toBe(0);
    expect(r.lateral).not.toBe(0);
  });
});
