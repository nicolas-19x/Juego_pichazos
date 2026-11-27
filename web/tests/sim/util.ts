import { emptyInput, type Buttons, type InputFrame } from "../../src/sim/core";
import type { CharacterDefinition } from "../../src/sim/data";
import { MatchSimulation } from "../../src/sim/match";
import { Vec2 } from "../../src/sim/math";
import { createEje } from "../../src/sim/roster";
import type { CombatEvent, CombatEventType, HitOutcome, MatchConfig } from "../../src/sim/state";

export function newFight(p1?: CharacterDefinition, p2?: CharacterDefinition, config?: MatchConfig): MatchSimulation {
  const sim = new MatchSimulation(p1 ?? createEje(), p2 ?? createEje(), config);
  let guard = 0;
  while (sim.phase !== "Fighting" && guard++ < 1000) sim.step(emptyInput(), emptyInput());
  return sim;
}

export function place(sim: MatchSimulation, separation: number): void {
  sim.fighters[0].position = new Vec2(-separation / 2, 0);
  sim.fighters[1].position = new Vec2(separation / 2, 0);
  sim.fighters[0].facing = new Vec2(1, 0);
  sim.fighters[1].facing = new Vec2(-1, 0);
}

export const press = (b: Buttons, forward: -1 | 0 | 1 = 0, lateral: -1 | 0 | 1 = 0): InputFrame => ({ pressed: b, held: b, forward, lateral });
export const hold = (b: Buttons, forward: -1 | 0 | 1 = 0): InputFrame => ({ pressed: 0, held: b, forward, lateral: 0 });
export const move = (forward: -1 | 0 | 1, lateral: -1 | 0 | 1 = 0): InputFrame => ({ pressed: 0, held: 0, forward, lateral });

/**
 * Avanza n ticks efectivos (el hit stop no cuenta). Las pulsaciones solo van en el primer paso;
 * lo mantenido, en todos. Devuelve todos los eventos emitidos.
 */
export function run(sim: MatchSimulation, ticks: number, p1: InputFrame = emptyInput(), p2: InputFrame = emptyInput()): CombatEvent[] {
  const events: CombatEvent[] = [];
  const target = sim.simTick + ticks;
  let guard = 0;
  let first = true;
  while (sim.simTick < target && guard++ < ticks * 50 + 1000) {
    const a = first ? p1 : { ...p1, pressed: 0 };
    const b = first ? p2 : { ...p2, pressed: 0 };
    first = false;
    sim.step(a, b);
    events.push(...sim.events);
    if (sim.phase !== "Fighting") break;
  }
  return events;
}

export const has = (events: CombatEvent[], type: CombatEventType, outcome?: HitOutcome): boolean =>
  events.some((e) => e.type === type && (outcome === undefined || e.outcome === outcome));

export const count = (events: CombatEvent[], type: CombatEventType, outcome?: HitOutcome): number =>
  events.filter((e) => e.type === type && (outcome === undefined || e.outcome === outcome)).length;
