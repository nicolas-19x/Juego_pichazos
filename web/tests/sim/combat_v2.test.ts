/**
 * Combate v2 (docs/COMBATE_V2.md): Estructura, esquiva perfecta, respuesta, rutas por situación,
 * golpe a tiempo, EX, recurso de firma, eco y rango de estilo. Con NICO y ARIANA.
 */
import { describe, expect, it } from "vitest";
import { Btn, emptyInput } from "../../src/sim/core";
import { getAction, lastActiveTick, totalTicks } from "../../src/sim/data";
import { Vec2 } from "../../src/sim/math";
import { createAriana, createNico } from "../../src/sim/roster";
import { defaultConfig } from "../../src/sim/state";
import { count, has, hold, newFight, place, press, run } from "./util";

const fight = () => newFight(createNico(), createAriana());
const act = (sim: ReturnType<typeof fight>, i: number, id: string) => getAction(sim.fighters[i].def, id)!;

describe("Combate v2", () => {
  it("los golpes limpios bajan la Estructura y a cero queda rota", () => {
    const sim = fight();
    place(sim, 1.2);
    const d = sim.fighters[1];
    const before = d.firmeza;
    run(sim, act(sim, 0, "nico_fuerte").startup + 2, press(Btn.Fuerte));
    expect(d.firmeza).toBeLessThan(before);
    d.firmeza = 1;
    d.state = "Neutral";
    run(sim, 30);
    sim.fighters[0].position = new Vec2(-0.6, 0);
    d.position = new Vec2(0.6, 0);
    const ev = run(sim, act(sim, 0, "nico_rapida").startup + 2, press(Btn.Rapida));
    expect(has(ev, "StructureBroken")).toBe(true);
    expect(d.state).toBe("GuardBroken");
  });

  it("con la Estructura rota, Fuerte cerca hace el Remate (invulnerable, multi-impacto, lanza)", () => {
    const sim = fight();
    place(sim, 1.2);
    const d = sim.fighters[1];
    d.state = "GuardBroken";
    d.stateDuration = 60;
    const rem = act(sim, 0, "nico_punto");
    const ev = run(sim, totalTicks(rem), press(Btn.Fuerte));
    expect(has(ev, "RemateStarted")).toBe(true);
    expect(count(ev, "HitResolved", "Hit")).toBe(rem.hits);
    expect(d.health).toBeLessThan(d.def.maxHealth - rem.damage * 2);
    expect(["Airborne", "Knockdown", "GetUp"]).toContain(d.state);
    expect(d.firmeza).toBe(d.def.maxFirmeza);
  });

  it("esquiva perfecta: aturde al atacante, baja su Estructura y abre la respuesta", () => {
    const sim = fight();
    place(sim, 1.2);
    const a = sim.fighters[0];
    const d = sim.fighters[1];
    const fuerte = act(sim, 0, "nico_fuerte");
    run(sim, fuerte.startup - 2, press(Btn.Fuerte));
    const ev = run(sim, 4, emptyInput(), press(Btn.Esquiva));
    expect(has(ev, "PerfectDodge")).toBe(true);
    expect(a.state).toBe("Stunned");
    expect(a.firmeza).toBeLessThan(a.def.maxFirmeza);
    expect(d.responseTicks).toBeGreaterThan(0);
    expect(d.gauge).toBeGreaterThan(0);
    // La respuesta de ARIANA (Reverencia) sale con Rápida y lanza.
    const ev2 = run(sim, 14, emptyInput(), press(Btn.Rapida));
    expect(has(ev2, "Response")).toBe(true);
    expect(ev2.some((e) => e.type === "ActionStarted" && e.actionId === "ariana_reverencia")).toBe(true);
  });

  it("la contra castiga la Estructura del atacante y abre la respuesta", () => {
    const sim = fight();
    place(sim, 1.2);
    const rapida = act(sim, 0, "nico_rapida");
    run(sim, rapida.startup - 2, press(Btn.Rapida));
    const ev = run(sim, 4, emptyInput(), press(Btn.Guardia));
    expect(has(ev, "HitResolved", "Parried")).toBe(true);
    expect(sim.fighters[0].firmeza).toBeLessThan(sim.fighters[0].def.maxFirmeza);
    expect(sim.fighters[1].responseTicks).toBeGreaterThan(0);
  });

  it("ruta de pausa: esperar un instante tras el golpe da otra continuación", () => {
    const sim = fight();
    place(sim, 1.2);
    const r = act(sim, 0, "nico_rapida");
    // Sin pausa: Rápida → Cruzado/Drive.
    run(sim, lastActiveTick(r) - 1, press(Btn.Rapida));
    let ev = run(sim, 2, press(Btn.Rapida));
    expect(ev.some((e) => e.type === "ActionStarted" && e.actionId === "nico_rapida2")).toBe(true);
    // Con pausa: Rápida → Cortado.
    run(sim, 80);
    place(sim, 1.2);
    run(sim, lastActiveTick(r) + 7, press(Btn.Rapida));
    ev = run(sim, 2, press(Btn.Rapida));
    expect(ev.some((e) => e.type === "ActionStarted" && e.actionId === "nico_quiebre")).toBe(true);
  });

  it("golpe a tiempo (NICO): encadenar justo al final del activo da el bonus de ritmo", () => {
    const sim = fight();
    place(sim, 1.2);
    const r = act(sim, 0, "nico_rapida");
    run(sim, lastActiveTick(r), press(Btn.Rapida));
    const ev = run(sim, 12, press(Btn.Rapida));
    expect(has(ev, "Beat")).toBe(true);
    const hit = ev.find((e) => e.type === "HitResolved" && e.actionId === "nico_rapida2");
    expect(hit?.beat).toBe(true);
    // Pulsar pronto (con buffer) no es golpe a tiempo: la cadena sigue igual, sin bonus.
    run(sim, 90);
    place(sim, 1.2);
    run(sim, 2, press(Btn.Rapida));
    const ev2 = run(sim, 20, press(Btn.Rapida));
    expect(ev2.some((e) => e.type === "ActionStarted" && e.actionId === "nico_rapida2")).toBe(true);
    expect(has(ev2, "Beat")).toBe(false);
  });

  it("EX: cancelar en un especial tras conectar gasta un segmento y potencia el golpe", () => {
    const sim = fight();
    place(sim, 1.2);
    const a = sim.fighters[0];
    a.energy = 150;
    const r = act(sim, 0, "nico_rapida");
    run(sim, r.startup + 1, press(Btn.Rapida));
    const ev = run(sim, 4, press(Btn.Poder));
    expect(has(ev, "ExStarted")).toBe(true);
    expect(a.exAction).toBe(true);
    expect(a.energy).toBeLessThan(150 - 60);
  });

  it("recurso de firma: al llenarse activa el estado potenciado y ARIANA repite sus golpes en eco", () => {
    const sim = newFight(createAriana(), createNico(), defaultConfig({ trainingMode: true }));
    place(sim, 1.2);
    const a = sim.fighters[0];
    a.gauge = 99;
    // Una contra le da Gracia: se llena.
    const r = act(sim, 1, "nico_rapida");
    run(sim, r.startup - 2, emptyInput(), press(Btn.Rapida));
    const ev = run(sim, 4, press(Btn.Guardia));
    expect(has(ev, "BurstStarted")).toBe(true);
    expect(a.burstTicks).toBeGreaterThan(0);
    run(sim, 40);
    place(sim, 1.2);
    const ev2 = run(sim, 30, press(Btn.Rapida));
    expect(has(ev2, "EchoHit")).toBe(true);
  });

  it("rango de estilo: la variedad sube el rango y repetir el mismo golpe suma menos", () => {
    const sim = newFight(createNico(), createAriana(), defaultConfig({ trainingMode: true }));
    const a = sim.fighters[0];
    const once = () => { place(sim, 1.2); run(sim, 40, press(Btn.Rapida)); run(sim, 30); };
    once();
    const first = a.styleScore;
    once();
    const second = a.styleScore - first;
    expect(second).toBeLessThan(first);
    // Cruzar un umbral sube el rango y lo anuncia.
    a.styleScore = 79;
    run(sim, 40);
    place(sim, 1.2);
    const ev = run(sim, 30, press(Btn.Fuerte));
    expect(has(ev, "StyleRank")).toBe(true);
    expect(a.styleRank).toBeGreaterThanOrEqual(1);
  });

  it("recibir un golpe baja el rango de estilo", () => {
    const sim = fight();
    place(sim, 1.2);
    const d = sim.fighters[1];
    d.styleScore = 500;
    run(sim, act(sim, 0, "nico_rapida").startup + 2, press(Btn.Rapida));
    expect(d.styleScore).toBeLessThan(500);
  });

  it("los personajes sin kit de estilo (datos de prueba) conservan las reglas clásicas", () => {
    const sim = newFight();
    place(sim, 1.2);
    const d = sim.fighters[1];
    run(sim, 30, press(Btn.Fuerte));
    expect(d.firmeza).toBe(d.def.maxFirmeza);
    expect(sim.fighters[0].styleScore).toBe(0);
  });

  it("la simulación v2 sigue siendo determinista", () => {
    const play = () => {
      const sim = newFight(createNico(), createAriana());
      for (let t = 0; t < 600; t++) {
        const b = [Btn.Rapida, Btn.Fuerte, Btn.Poder, 0, Btn.Rapida][t % 5];
        sim.step({ pressed: t % 7 === 0 ? b : 0, held: 0, forward: t % 40 < 20 ? 1 : 0, lateral: 0 }, { pressed: t % 11 === 0 ? Btn.Esquiva : t % 13 === 0 ? Btn.Rapida : 0, held: 0, forward: 1, lateral: 0 });
      }
      return sim.stateHash();
    };
    expect(play()).toBe(play());
  });
});

void hold;
