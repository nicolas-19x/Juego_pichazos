/**
 * Telemetría de pruebas: uso de acciones, resultados, rondas y recursos. Exporta a CSV.
 * Port de CombatTelemetry.cs.
 */
import { TICKS_PER_SECOND } from "./core";
import type { CombatEvent } from "./state";

export interface ActionStats {
  characterId: string;
  actionId: string;
  uses: number;
  hits: number;
  blocked: number;
  parried: number;
  armored: number;
  dodged: number;
  guardBreaks: number;
  damageDealt: number;
}

export interface RoundRecord {
  round: number;
  durationTicks: number;
  winner: number;
  character0: string;
  character1: string;
}

/** Vista mínima de la simulación que necesita la telemetría (evita dependencia circular). */
export interface TelemetrySource {
  fighters: { def: { id: string } }[];
  roundNumber: number;
  roundElapsedTicks: number;
}

export class CombatTelemetry {
  private readonly actionMap = new Map<string, ActionStats>();
  readonly rounds: RoundRecord[] = [];
  readonly liberations = [0, 0];
  readonly resonances = [0, 0];
  readonly comboCaps = [0, 0];

  get actions(): ActionStats[] {
    return [...this.actionMap.values()];
  }

  record(e: CombatEvent, sim: TelemetrySource): void {
    switch (e.type) {
      case "ActionStarted":
        this.get(sim.fighters[e.attacker].def.id, e.actionId!).uses++;
        break;
      case "HitResolved": {
        const s = this.get(sim.fighters[e.attacker].def.id, e.actionId!);
        if (e.outcome === "Hit") s.hits++;
        else if (e.outcome === "Blocked") s.blocked++;
        else if (e.outcome === "Parried") s.parried++;
        else if (e.outcome === "Armored") s.armored++;
        else if (e.outcome === "Dodged") s.dodged++;
        else if (e.outcome === "GuardBreak") s.guardBreaks++;
        s.damageDealt += e.damage;
        break;
      }
      case "Liberation":
        this.liberations[e.attacker]++;
        break;
      case "ResonanceStarted":
        this.resonances[e.attacker]++;
        break;
      case "ComboCapReached":
        this.comboCaps[e.defender]++;
        break;
      case "RoundEnded":
        this.rounds.push({
          round: sim.roundNumber, durationTicks: sim.roundElapsedTicks, winner: e.winner,
          character0: sim.fighters[0].def.id, character1: sim.fighters[1].def.id,
        });
        break;
      default:
        break;
    }
  }

  private get(characterId: string, actionId: string): ActionStats {
    const key = `${characterId}/${actionId}`;
    let s = this.actionMap.get(key);
    if (!s) {
      s = { characterId, actionId, uses: 0, hits: 0, blocked: 0, parried: 0, armored: 0, dodged: 0, guardBreaks: 0, damageDealt: 0 };
      this.actionMap.set(key, s);
    }
    return s;
  }

  toCsv(): string {
    const lines = ["section,character,action,uses,hits,blocked,parried,armored,dodged,guard_breaks,damage"];
    const sorted = this.actions.sort((a, b) => a.characterId.localeCompare(b.characterId) || b.uses - a.uses);
    for (const a of sorted) {
      lines.push(["action", a.characterId, a.actionId, a.uses, a.hits, a.blocked, a.parried, a.armored, a.dodged, a.guardBreaks, a.damageDealt].join(","));
    }
    lines.push("", "section,round,duration_s,winner,p1,p2");
    for (const r of this.rounds) {
      lines.push(["round", r.round, (r.durationTicks / TICKS_PER_SECOND).toFixed(2), r.winner, r.character0, r.character1].join(","));
    }
    lines.push("", "section,player,liberations,resonances,combo_caps_received");
    for (let i = 0; i < 2; i++) lines.push(["player", i + 1, this.liberations[i], this.resonances[i], this.comboCaps[i]].join(","));
    return lines.join("\n") + "\n";
  }
}
