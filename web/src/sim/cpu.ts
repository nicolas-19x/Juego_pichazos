/**
 * Oponente CPU con retardo de reacción humano y modos de dummy de entrenamiento.
 * Solo ve lo que vería un jugador (posición, estado y fase de la acción del rival).
 * La dificultad cambia la calidad de las decisiones, nunca da ventajas ocultas.
 * Port de CpuBrain.cs (con PRNG propio con semilla).
 */
import { Btn, emptyInput, type Buttons, type InputFrame } from "./core";
import { lastActiveTick, resolveMove, totalTicks, hasHitbox, type CharacterDefinition } from "./data";
import { Rng } from "./math";
import type { MatchSimulation } from "./match";
import type { Fighter } from "./state";

export type CpuDifficulty = "Facil" | "Normal" | "Dificil";
export const DIFFICULTIES: CpuDifficulty[] = ["Facil", "Normal", "Dificil"];

export type DummyMode = "Cpu" | "Quieto" | "GuardiaSiempre" | "GuardiaAleatoria" | "EsquivaAleatoria";
export const DUMMY_MODES: DummyMode[] = ["Cpu", "Quieto", "GuardiaSiempre", "GuardiaAleatoria", "EsquivaAleatoria"];

interface Profile {
  reactionTicks: number;
  blockChance: number;
  punishChance: number;
  comboChance: number;
  sidestepChance: number;
  resourceChance: number;
  /** v2: esquiva perfecta / contra a tiempo y golpe a tiempo. En Fácil nunca. */
  perfectChance: number;
  beatChance: number;
}

const PROFILES: Record<CpuDifficulty, Profile> = {
  Facil: { reactionTicks: 24, blockChance: 0.25, punishChance: 0.2, comboChance: 0.3, sidestepChance: 0.05, resourceChance: 0.2, perfectChance: 0, beatChance: 0.1 },
  Normal: { reactionTicks: 16, blockChance: 0.5, punishChance: 0.5, comboChance: 0.6, sidestepChance: 0.12, resourceChance: 0.45, perfectChance: 0.22, beatChance: 0.4 },
  Dificil: { reactionTicks: 10, blockChance: 0.75, punishChance: 0.85, comboChance: 0.9, sidestepChance: 0.25, resourceChance: 0.7, perfectChance: 0.5, beatChance: 0.75 },
};

interface Scheduled {
  atTick: number;
  press: Buttons;
  forward: -1 | 0 | 1;
  holdGuard: number;
}

export class CpuBrain {
  mode: DummyMode = "Cpu";
  private rng: Rng;
  private p: Profile;
  private diff: CpuDifficulty;
  private queue: Scheduled[] = [];
  private lastTick = -1;
  private holdGuard = 0;
  private moveForward: -1 | 0 | 1 = 0;
  private moveLateral: -1 | 0 | 1 = 0;
  private moveTicks = 0;
  private seenOpponentAction = -1;
  private nextThink = 0;

  constructor(difficulty: CpuDifficulty = "Normal", seed = 12345) {
    this.rng = new Rng(seed);
    this.diff = difficulty;
    this.p = PROFILES[difficulty];
  }

  get difficulty(): CpuDifficulty {
    return this.diff;
  }

  set difficulty(v: CpuDifficulty) {
    this.diff = v;
    this.p = PROFILES[v];
  }

  reset(): void {
    this.queue = [];
    this.holdGuard = 0;
    this.moveTicks = 0;
    this.seenOpponentAction = -1;
    this.lastTick = -1;
  }

  think(sim: MatchSimulation, selfIndex: number): InputFrame {
    const self = sim.fighters[selfIndex];
    const opp = sim.opponent(self);
    const frame = emptyInput();

    if (sim.phase !== "Fighting") {
      this.reset();
      return frame;
    }

    const newTick = sim.simTick !== this.lastTick;
    this.lastTick = sim.simTick;

    switch (this.mode) {
      case "Quieto":
        return frame;
      case "GuardiaSiempre":
        frame.held = Btn.Guardia;
        return frame;
      case "GuardiaAleatoria":
        if (newTick && this.rng.next() < 0.02) this.holdGuard = this.holdGuard > 0 ? 0 : 60 + this.rng.int(0, 90);
        if (this.holdGuard > 0) {
          frame.held = Btn.Guardia;
          if (newTick) this.holdGuard--;
        }
        return frame;
      case "EsquivaAleatoria":
        if (newTick && opp.state === "Action" && opp.actionTick === 2 && this.rng.next() < 0.5) {
          frame.pressed = Btn.Esquiva;
          frame.lateral = this.rng.int(0, 2) === 0 ? 1 : -1;
        }
        return frame;
      default:
        break;
    }

    if (newTick) {
      this.plan(sim, self, opp);
      for (let i = this.queue.length - 1; i >= 0; i--) {
        const s = this.queue[i];
        if (s.atTick > sim.simTick) continue;
        frame.pressed |= s.press;
        if (s.forward !== 0) frame.forward = s.forward;
        if (s.holdGuard > 0) this.holdGuard = Math.max(this.holdGuard, s.holdGuard);
        this.queue.splice(i, 1);
      }
    }

    if (this.holdGuard > 0) {
      frame.held |= Btn.Guardia;
      if (newTick) this.holdGuard--;
    } else if (this.moveTicks > 0) {
      if (frame.forward === 0) frame.forward = this.moveForward;
      frame.lateral = this.moveLateral;
      if (newTick) this.moveTicks--;
    }
    return frame;
  }

  private schedule(tick: number, press: Buttons, forward: -1 | 0 | 1 = 0, holdGuard = 0): void {
    this.queue.push({ atTick: tick, press, forward, holdGuard });
  }

  private chance(p: number): boolean {
    return this.rng.next() < p;
  }

  private randomSide(): -1 | 1 {
    return this.rng.int(0, 2) === 0 ? 1 : -1;
  }

  private static threatRange(def: CharacterDefinition): number {
    let best = 1.5;
    for (const a of def.actions) {
      if (!hasHitbox(a) || a.role !== "Ninguno") continue;
      best = Math.max(best, a.reach + a.hitRadius + a.lungeDistance);
    }
    return best;
  }

  private static preferredDistance(def: CharacterDefinition): number {
    return resolveMove(def, Btn.Poder, "Neutral")?.projectile ? 2.8 : 1.5;
  }

  private plan(sim: MatchSimulation, self: Fighter, opp: Fighter): void {
    const now = sim.simTick;
    const dist = sim.distance;
    const react = this.p.reactionTicks + this.rng.int(0, 5);

    // 1) Reacción a una acción nueva del rival (la "ve" con retardo).
    if (opp.state === "Action" && opp.action && opp.actionInstance !== this.seenOpponentAction) {
      this.seenOpponentAction = opp.actionInstance;
      const a = opp.action;
      const reach = a.reach + a.hitRadius + a.lungeDistance + self.def.bodyRadius + 0.3;
      const remainingStartup = a.startup - opp.actionTick;
      const threatened = a.projectile !== null || dist <= reach;
      // v2: personalidad. ARIANA (técnica) busca la esquiva perfecta o la contra; NICO (agresivo) casi nunca.
      const st = self.def.style;
      const technical = st?.kind === "eco";
      const perfect = this.p.perfectChance * (technical ? 1.6 : 0.6);
      if (threatened && self.isActionable && st && !a.projectile && remainingStartup > react + 2 && this.chance(perfect)) {
        if (technical || this.chance(0.5)) {
          // Esquiva perfecta (paso atrás) para que el golpe llegue en el inicio de la esquiva.
          this.schedule(now + Math.max(react, remainingStartup - Math.floor(st.perfectDodgeWindow / 2)), Btn.Esquiva);
        } else {
          this.schedule(now + Math.max(react, remainingStartup - 2), Btn.Guardia);
        }
      } else if (threatened && self.isActionable) {
        if (a.isBreak && remainingStartup > react && dist < 1.8) {
          this.schedule(now + react, Btn.Rapida); // lectura: el quiebre vence a la guardia
        } else if (a.isBreak) {
          this.schedule(now + react, Btn.Esquiva);
        } else if (this.chance(this.p.sidestepChance) && sim.config.allowLateral && !a.tracking) {
          this.schedule(now + Math.max(1, react - 4), Btn.Esquiva);
          this.moveLateral = this.randomSide();
          this.moveTicks = 4;
          this.moveForward = 0;
        } else if (this.chance(this.p.blockChance * (self.def.style?.kind === "ritmo" ? 0.7 : 1))) {
          this.schedule(now + react, Btn.None, 0, totalTicks(a) + 6);
        }
      }
    }

    if (this.nextThink > 0) {
      this.nextThink--;
      return;
    }
    this.nextThink = 2 + this.rng.int(0, 4);

    // v2: respuesta tras una contra o esquiva perfecta; Remate si el rival tiene la Estructura rota.
    if (self.responseTicks > 0 && this.chance(this.p.punishChance + 0.1)) {
      this.schedule(now + 1, Btn.Rapida);
      return;
    }
    if (self.def.style && opp.state === "GuardBroken" && dist < sim.rules.remateRange && (self.isActionable || self.actionConnected) && this.chance(this.p.punishChance)) {
      this.schedule(now + 1, Btn.Fuerte);
      return;
    }

    // 2) Liberación si recibe un combo largo.
    if (self.isUnderPressure && self.comboHits >= 3 && !self.liberationUsed && self.energy >= sim.rules.liberationCost && this.chance(this.p.resourceChance * 0.5)) {
      this.schedule(now + react, Btn.Guardia | Btn.Esquiva);
      return;
    }

    // 3) Continuar combo propio.
    if (self.state === "Action" && self.actionConnected && this.chance(this.p.comboChance)) {
      const routes = self.action!.cancelInto.filter((r) => r.when !== "pausa" || this.chance(0.3));
      if (routes.length > 0) {
        const next = routes[this.rng.int(0, routes.length)];
        const fwd: -1 | 0 | 1 = next.anyDirection ? 0 : next.direction === "Adelante" ? 1 : -1;
        // NICO pulsa al final del activo (golpe a tiempo) cuando "siente" el ritmo; la pausa, algo más tarde.
        const last = lastActiveTick(self.action!);
        const wait = next.when === "pausa" ? last + sim.rules.pauseMin + 2 - self.actionTick
          : self.def.style?.kind === "ritmo" && this.chance(this.p.beatChance) ? last - self.actionTick : 1;
        this.schedule(now + Math.max(1, wait), next.button, fwd);
      }
      if (self.resonanceActive && this.chance(0.3)) this.schedule(now + 1, Btn.Fuerte | Btn.Poder);
      return;
    }

    if (!self.isActionable || this.holdGuard > 0) return;

    // 4) Castigo: el rival está en recuperación o aturdido.
    const oppPunishable =
      (opp.state === "Action" && opp.action !== null && opp.actionTick > lastActiveTick(opp.action)) ||
      opp.state === "ParryRecovery" || opp.state === "Stunned" || opp.state === "GuardBroken";
    if (oppPunishable && dist < 2 && this.chance(this.p.punishChance)) {
      this.schedule(now + Math.trunc(react / 2), dist < 1.4 ? Btn.Rapida : Btn.Fuerte);
      return;
    }

    // 5) Recursos.
    if (!self.resonanceUsed && self.energy >= 100 && opp.isActionable && this.chance(this.p.resourceChance * 0.15)) {
      this.schedule(now + 1, Btn.Fuerte | Btn.Poder);
      return;
    }
    if (self.resonanceActive && dist < 1.9 && this.chance(this.p.resourceChance * 0.5)) {
      this.schedule(now + 1, Btn.Fuerte | Btn.Poder);
      return;
    }

    // 6) Neutral: espaciado y ofensiva.
    const preferred = CpuBrain.preferredDistance(self.def);
    const threat = CpuBrain.threatRange(opp.def);

    if (dist > preferred + 0.6) {
      if (preferred > 2 && dist > 3 && this.chance(0.25)) this.schedule(now + 1, Btn.Poder);
      else if (dist > 3.5 && this.chance(0.12)) this.schedule(now + 1, Btn.Poder, 1);
      else {
        this.moveForward = 1;
        this.moveLateral = 0;
        this.moveTicks = 8 + this.rng.int(0, 10);
      }
      return;
    }

    if (dist <= 1.7) {
      const roll = this.rng.next();
      if (opp.state === "Guard" && roll < 0.35) this.schedule(now + 1, Btn.Fuerte, 1);
      else if (roll < 0.45) this.schedule(now + 1, Btn.Rapida);
      else if (roll < 0.6) this.schedule(now + 1, Btn.Fuerte);
      else if (roll < 0.7) this.schedule(now + 1, Btn.Fuerte, -1);
      else if (roll < 0.8) this.schedule(now + 1, Btn.Poder, -1);
      else if (roll < 0.9) this.schedule(now + 1, Btn.None, 0, 20 + this.rng.int(0, 20));
      else {
        this.moveForward = -1;
        this.moveTicks = 10;
      }
      return;
    }

    if (dist < threat && this.chance(0.3)) {
      this.schedule(now + 1, Btn.None, 0, 15 + this.rng.int(0, 15));
    } else {
      this.moveForward = this.chance(0.7) ? 1 : -1;
      this.moveLateral = sim.config.allowLateral && this.chance(0.2) ? this.randomSide() : 0;
      this.moveTicks = 6 + this.rng.int(0, 10);
    }
  }
}
