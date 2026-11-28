/**
 * Simulación de una partida 1 contra 1. TypeScript puro: avanza por ticks fijos y es la única
 * autoridad sobre ventanas, impactos, recursos y rondas. La presentación (animación, VFX, física
 * secundaria, sonido, cámara) solo lee el estado y los eventos.
 * Port de MatchSimulation.cs (misma lógica, mismos números).
 */
import { Btn, TICK_SECONDS, isHeld, type Buttons, type InputFrame } from "./core";
import {
  HitIntensity, firstActiveTick, getAction, hasHitbox, hitIndexAt, isActiveAt, isProjectile, lastActiveTick,
  resolveMove, totalTicks, type ActionDefinition, type CancelRoute, type CharacterDefinition, type DirectionSlot,
} from "./data";
import { Vec2, clamp, vec3FromGround, type Vec3 } from "./math";
import { CombatTelemetry } from "./telemetry";
import {
  Fighter, defaultConfig, makeEvent, type CombatEvent, type CombatRules, type FighterState, type HitOutcome,
  type MatchConfig, type Projectile,
} from "./state";

export type MatchPhase = "RoundIntro" | "Fighting" | "RoundOver" | "MatchOver";

const DT = TICK_SECONDS;
const ATTACK_PRIORITY: Buttons[] = [Btn.Poder, Btn.Fuerte, Btn.Rapida];

/** Redondeo al par en los empates (igual que Math.Round de C#), para resultados idénticos al prototipo. */
export function roundEven(v: number): number {
  const r = Math.round(v);
  return Math.abs(v % 1) === 0.5 && r % 2 !== 0 ? r - 1 : r;
}

interface PendingHit {
  attacker: number;
  action: ActionDefinition;
  outcome: HitOutcome;
  point: Vec3;
  hitIndex: number;
  projectile: Projectile | null;
}

export class MatchSimulation {
  readonly config: MatchConfig;
  readonly fighters: [Fighter, Fighter];
  readonly projectiles: Projectile[] = [];
  readonly events: CombatEvent[] = [];
  readonly telemetry = new CombatTelemetry();

  /** Ticks totales (incluye hit stop e intermedios). */
  tick = 0;
  /** Ticks de combate efectivos (no avanza en hit stop): base del buffer de entradas. */
  simTick = 0;
  phase: MatchPhase = "RoundIntro";
  roundNumber = 0;
  roundTicksLeft = 0;
  roundElapsedTicks = 0;
  hitStop = 0;
  matchWinner = -1;

  lastAdvantage: number | null = null;
  lastAdvantageAction: string | null = null;
  lastAdvantageAttacker = -1;

  private phaseTimer = 0;
  private nextProjectileId = 0;
  private advTracking = false;
  private advAttacker = 0;
  private advAttackerFree: number | null = null;
  private advDefenderFree: number | null = null;
  private advAction: string | null = null;
  private readonly pending: PendingHit[] = [];

  constructor(p1: CharacterDefinition, p2: CharacterDefinition, config?: MatchConfig) {
    this.config = config ?? defaultConfig();
    this.fighters = [new Fighter(0, p1), new Fighter(1, p2)];
    this.startRound();
  }

  get rules(): CombatRules {
    return this.config.rules;
  }

  opponent(f: Fighter): Fighter {
    return this.fighters[1 - f.index];
  }

  get distance(): number {
    return Vec2.distance(this.fighters[0].position, this.fighters[1].position);
  }

  // ------------------------------------------------------------------ Ciclo principal

  step(input0: InputFrame, input1: InputFrame): void {
    this.events.length = 0;
    this.tick++;

    const [f0, f1] = this.fighters;
    f0.buffer.register(input0.pressed, this.simTick + 1);
    f1.buffer.register(input1.pressed, this.simTick + 1);
    f0.lastInput = input0;
    f1.lastInput = input1;

    switch (this.phase) {
      case "MatchOver":
        return;
      case "RoundIntro":
        if (--this.phaseTimer <= 0) {
          this.phase = "Fighting";
          f0.buffer.clear();
          f1.buffer.clear();
          this.emit(makeEvent({ type: "FightStarted" }));
        }
        return;
      case "RoundOver":
        this.advanceFighter(f0);
        this.advanceFighter(f1);
        this.clampToArena(f0);
        this.clampToArena(f1);
        if (--this.phaseTimer <= 0) {
          if (this.matchWinner >= 0 || this.roundNumber >= this.rules.maxRounds) {
            this.phase = "MatchOver";
            this.emit(makeEvent({ type: "MatchEnded", winner: this.matchWinner }));
          } else {
            this.startRound();
          }
        }
        return;
      default:
        break;
    }

    if (this.hitStop > 0) {
      this.hitStop--;
      return;
    }

    this.simTick++;
    if (!this.config.trainingMode) this.roundTicksLeft--;
    this.roundElapsedTicks++;

    this.updateFacing(f0);
    this.updateFacing(f1);
    this.decide(f0, input0);
    this.decide(f1, input1);
    this.advanceFighter(f0);
    this.advanceFighter(f1);
    this.advanceProjectiles();
    this.resolveCombat();
    this.resolveEchoes();
    this.separateBodies();
    this.clampToArena(f0);
    this.clampToArena(f1);
    this.updateResources(f0);
    this.updateResources(f1);
    this.updateComboCap(f0);
    this.updateComboCap(f1);
    this.updateAdvantage();
    this.updateTraining();
    this.checkRoundEnd();
  }

  // ------------------------------------------------------------------ Ronda

  private startRound(): void {
    this.roundNumber++;
    this.roundTicksLeft = this.rules.roundTicks;
    this.roundElapsedTicks = 0;
    this.hitStop = 0;
    this.projectiles.length = 0;
    this.advTracking = false;
    const half = this.rules.startSeparation * 0.5;
    this.resetFighter(this.fighters[0], new Vec2(-half, 0));
    this.resetFighter(this.fighters[1], new Vec2(half, 0));
    this.phase = "RoundIntro";
    this.phaseTimer = this.rules.roundIntroTicks;
    this.emit(makeEvent({ type: "RoundStarted" }));
  }

  private resetFighter(f: Fighter, position: Vec2): void {
    f.position = position;
    f.height = 0;
    f.verticalVelocity = 0;
    f.facing = new Vec2(position.x < 0 ? 1 : -1, 0);
    f.health = f.def.maxHealth;
    f.grieta = 0;
    f.firmeza = f.def.maxFirmeza;
    // La energía se conserva entre rondas (decisión de graybox).
    f.resonanceActive = false;
    f.resonanceTicksLeft = 0;
    f.resonanceUsed = false;
    f.liberationUsed = false;
    f.pushTicks = 0;
    f.invulnTicks = 0;
    f.gauge = 0;
    f.burstTicks = 0;
    f.responseTicks = 0;
    f.echoes.length = 0;
    f.styleScore = 0;
    f.styleRank = 0;
    f.buffer.clear();
    this.toNeutral(f);
  }

  /** Recoloca a los luchadores sin cambiar de ronda (entrenamiento o cambio de cámara). */
  resetPositions(): void {
    const half = this.rules.startSeparation * 0.5;
    for (const f of this.fighters) {
      const hp = f.health;
      const energy = f.energy;
      this.resetFighter(f, new Vec2(f.index === 0 ? -half : half, 0));
      f.health = this.config.trainingMode ? f.def.maxHealth : hp;
      f.energy = energy;
    }
    this.projectiles.length = 0;
    this.hitStop = 0;
    if (this.phase !== "RoundIntro") this.phase = "Fighting";
  }

  restartMatch(): void {
    for (const f of this.fighters) {
      f.wins = 0;
      f.energy = 0;
    }
    this.matchWinner = -1;
    this.roundNumber = 0;
    this.startRound();
  }

  private checkRoundEnd(): void {
    if (this.phase !== "Fighting") return;
    const [a, b] = this.fighters;
    const ko = a.health <= 0 || b.health <= 0;
    const timeout = this.roundTicksLeft <= 0;
    if (!ko && !timeout) return;

    let winner: number;
    if (ko) {
      winner = a.health <= 0 && b.health <= 0 ? -1 : a.health <= 0 ? 1 : 0;
      if (a.health <= 0) this.setKO(a);
      if (b.health <= 0) this.setKO(b);
    } else {
      const ra = a.healthRatio;
      const rb = b.healthRatio;
      winner = Math.abs(ra - rb) < 1e-4 ? -1 : ra > rb ? 0 : 1;
    }
    if (winner >= 0) {
      this.fighters[winner].wins++;
      if (this.fighters[winner].wins >= this.rules.roundsToWin) this.matchWinner = winner;
    }
    this.phase = "RoundOver";
    this.phaseTimer = this.rules.intermissionTicks;
    this.emit(makeEvent({ type: "RoundEnded", winner }));
  }

  private setKO(f: Fighter): void {
    f.health = 0;
    f.action = null;
    if (f.state !== "Airborne") {
      f.state = "KO";
      f.stateTick = 0;
    }
  }

  // ------------------------------------------------------------------ Decisión (entrada → estado)

  private static directionOf(input: InputFrame): DirectionSlot {
    return input.forward > 0 ? "Adelante" : input.forward < 0 ? "Atras" : "Neutral";
  }

  private decide(f: Fighter, input: InputFrame): void {
    const t = this.simTick;
    const dir = MatchSimulation.directionOf(input);
    const R = this.rules;

    // Liberación: escape de presión, una vez por ronda y con coste.
    if (f.isUnderPressure && !f.liberationUsed && f.energy >= R.liberationCost && f.buffer.hasChord(Btn.Guardia, Btn.Esquiva, t)) {
      f.buffer.consume(Btn.Guardia | Btn.Esquiva);
      this.doLiberation(f);
      return;
    }

    if (f.state === "Action") {
      if (this.tryChordUpgrade(f)) return;
      if (f.actionConnected && this.tryRemate(f)) return;
      this.tryCancel(f, dir);
      return;
    }

    // v2: la respuesta cancela también la propia esquiva o paso atrás (contraataque inmediato).
    const canRespond = f.isActionable || f.state === "Dodge" || f.state === "Backstep";
    if (!canRespond) return;
    if (f.responseTicks > 0 && f.def.style) {
      const b = f.buffer.has(Btn.Rapida, t) ? Btn.Rapida : f.buffer.has(Btn.Fuerte, t) ? Btn.Fuerte : 0;
      const resp = b ? getAction(f.def, f.def.style.responseId) : undefined;
      if (resp) {
        f.buffer.consume(b);
        f.responseTicks = 0;
        if (f.state === "Guard") this.toNeutral(f);
        this.startAction(f, resp, false);
        this.emit(makeEvent({ type: "Response", attacker: f.index, defender: 1 - f.index, actionId: resp.id, point: vec3FromGround(f.position, 1.2) }));
        return;
      }
    }
    if (!f.isActionable) return;
    // Remate con la Estructura del rival rota (Fuerte cerca).
    if (this.tryRemate(f)) return;

    // 1) Acordes de sistema.
    if (f.buffer.hasChord(Btn.Fuerte, Btn.Poder, t)) {
      const chord = this.chordAction(f);
      if (chord) {
        f.buffer.consume(Btn.Fuerte | Btn.Poder);
        this.startAction(f, chord, false);
        return;
      }
    }
    if (f.resonanceActive && f.buffer.hasChord(Btn.Poder, Btn.Esquiva, t)) {
      const impulso = getAction(f.def, f.def.impulsoId);
      if (impulso) {
        f.buffer.consume(Btn.Poder | Btn.Esquiva);
        this.startAction(f, impulso, false);
        return;
      }
    }

    // 2) Ataques por prioridad: Poder > Fuerte > Rápida.
    for (const b of ATTACK_PRIORITY) {
      if (!f.buffer.has(b, t)) continue;
      const a = resolveMove(f.def, b, dir);
      if (!a || f.energy < a.energyCost) continue;
      f.buffer.consume(b);
      this.startAction(f, a, false);
      return;
    }

    // 3) Esquiva.
    if (f.buffer.has(Btn.Esquiva, t)) {
      f.buffer.consume(Btn.Esquiva);
      if (this.config.allowLateral && input.lateral !== 0) this.startDodge(f, input.lateral);
      else this.setTimedState(f, "Backstep", f.def.backstepTicks);
      return;
    }

    // 4) Guardia (mantener) y contra (pulsar justo antes del impacto).
    const guardPressed = f.buffer.has(Btn.Guardia, t);
    if (isHeld(input, Btn.Guardia) || guardPressed) {
      if (f.state !== "Guard") {
        f.state = "Guard";
        f.stateTick = 0;
      }
      if (guardPressed) {
        f.buffer.consume(Btn.Guardia);
        f.parryWindowLeft = this.parryWindow(f);
        f.guardPressTick = t;
        f.guardInteracted = false;
      }
      return;
    }

    if (f.state === "Guard") this.exitGuard(f);
  }

  private parryWindow(f: Fighter): number {
    return f.def.parryWindow + (f.resonanceActive && f.def.trait === "ContrasAmplias" ? this.rules.parryWindowResonanceBonus : 0);
  }

  private exitGuard(f: Fighter): void {
    f.parryWindowLeft = 0;
    const tapped = this.simTick - f.guardPressTick < this.rules.parryTapThreshold;
    if (tapped && !f.guardInteracted) this.setTimedState(f, "ParryRecovery", f.def.parryWhiffRecovery);
    else this.toNeutral(f);
  }

  private chordAction(f: Fighter): ActionDefinition | undefined {
    if (f.resonanceActive) {
      const definitiva = getAction(f.def, f.def.definitivaId);
      if (definitiva && f.energy >= definitiva.energyCost) return definitiva;
      return getAction(f.def, f.def.descargaId);
    }
    if (!f.resonanceUsed) return getAction(f.def, f.def.resonanceActivationId);
    return undefined;
  }

  /** Si el segundo botón del acorde llega un par de ticks tarde, la acción se convierte en el acorde. */
  private tryChordUpgrade(f: Fighter): boolean {
    const a = f.action;
    if (!a || a.role !== "Ninguno") return false;
    if (f.actionTick > this.rules.chordLeniencyTicks || f.chainUsed.length > 1) return false;
    const t = this.simTick;
    if (
      f.buffer.hasChord(Btn.Fuerte, Btn.Poder, t) ||
      (this.isFromButton(f, Btn.Fuerte) && f.buffer.has(Btn.Poder, t)) ||
      (this.isFromButton(f, Btn.Poder) && f.buffer.has(Btn.Fuerte, t))
    ) {
      const chord = this.chordAction(f);
      if (chord) {
        f.buffer.consume(Btn.Fuerte | Btn.Poder);
        f.energy = Math.min(this.rules.maxEnergy, f.energy + a.energyCost);
        this.startAction(f, chord, false);
        return true;
      }
    }
    return false;
  }

  private isFromButton(f: Fighter, button: Buttons): boolean {
    return f.def.moves.some((m) => m.button === button && m.actionId === f.action?.id);
  }

  private tryCancel(f: Fighter, dir: DirectionSlot): void {
    const a = f.action;
    if (!a || !f.actionConnected) return;
    const pauseRoutes = a.cancelInto.some((r) => r.when === "pausa");
    if (f.actionTick < firstActiveTick(a) || f.actionTick > lastActiveTick(a) + a.cancelGrace + (pauseRoutes ? this.rules.pauseExtra : 0)) return;
    const t = this.simTick;

    // En Resonancia, cualquier acción que conecte puede cancelarse en Descarga/Definitiva.
    if (f.resonanceActive && a.role === "Ninguno" && f.buffer.hasChord(Btn.Fuerte, Btn.Poder, t)) {
      const chord = this.chordAction(f);
      if (chord) {
        f.buffer.consume(Btn.Fuerte | Btn.Poder);
        this.startAction(f, chord, true);
        return;
      }
    }

    for (const b of ATTACK_PRIORITY) {
      if (!f.buffer.has(b, t)) continue;
      const target = this.findRoute(f, a, b, dir, true) ?? this.findRoute(f, a, b, dir, false);
      if (!target) continue;
      // Golpe a tiempo (ritmo): la cadena sigue justo al final del activo y el botón es reciente.
      const R = this.rules;
      const last = lastActiveTick(a);
      const beat = f.def.style?.kind === "ritmo" && f.actionTick >= last - R.beatEarly && f.actionTick <= last + R.beatLate && t - f.buffer.pressedAt(b) <= R.beatPressFresh;
      f.buffer.consume(b);
      // Especial potenciado (EX): cancelar en un especial tras conectar, con un segmento de energía.
      const ex = b === Btn.Poder && target.role === "Ninguno" && f.energy >= R.exCost + target.energyCost;
      this.startAction(f, target, true);
      if (ex) {
        if (!this.config.trainingInfiniteEnergy) f.energy -= R.exCost;
        f.exAction = true;
        this.addStyle(f, 25);
        this.emit(makeEvent({ type: "ExStarted", attacker: f.index, defender: 1 - f.index, actionId: target.id, point: vec3FromGround(f.position, 1.2), ex: true }));
      }
      if (beat) {
        f.beatAction = true;
        this.emit(makeEvent({ type: "Beat", attacker: f.index, defender: 1 - f.index, actionId: target.id, point: vec3FromGround(f.position, 1.2), beat: true }));
      }
      return;
    }
  }

  /** Remate: Fuerte cerca de un rival con la Estructura rota (desde neutral o cancelando un golpe que conectó). */
  private tryRemate(f: Fighter): boolean {
    const st = f.def.style;
    const o = this.opponent(f);
    if (!st || o.state !== "GuardBroken" || Vec2.distance(f.position, o.position) > this.rules.remateRange) return false;
    if (!f.buffer.has(Btn.Fuerte, this.simTick)) return false;
    const rem = getAction(f.def, st.remateId);
    if (!rem) return false;
    f.buffer.consume(Btn.Fuerte);
    this.startAction(f, rem, false);
    f.invulnTicks = Math.max(f.invulnTicks, totalTicks(rem));
    this.addStyle(f, 60);
    this.emit(makeEvent({ type: "RemateStarted", attacker: f.index, defender: o.index, actionId: rem.id, point: vec3FromGround(o.position, 1.2), intensity: HitIntensity.Definitiva }));
    return true;
  }

  /** ¿Se cumple la condición de situación de una ruta? */
  private routeAllowed(f: Fighter, from: ActionDefinition, r: CancelRoute): boolean {
    const o = this.opponent(f);
    switch (r.when) {
      case undefined:
        return true;
      case "pausa":
        return f.actionTick > lastActiveTick(from) + this.rules.pauseMin;
      case "aire":
        return o.state === "Airborne";
      case "muro":
        return o.position.length > this.rules.arenaRadius - this.rules.wallDistance;
      case "roto":
        return o.state === "GuardBroken";
    }
  }

  private findRoute(f: Fighter, from: ActionDefinition, b: Buttons, dir: DirectionSlot, specificOnly: boolean): ActionDefinition | undefined {
    // Las rutas de situación (pausa, aire, muro, roto) tienen prioridad sobre las normales.
    const routes = [...from.cancelInto.filter((r) => r.when), ...from.cancelInto.filter((r) => !r.when)];
    // Sin pausa, solo valen las rutas normales dentro de su ventana habitual.
    const late = f.actionTick > lastActiveTick(from) + from.cancelGrace;
    for (const r of routes) {
      if (r.button !== b) continue;
      if (!this.routeAllowed(f, from, r)) continue;
      if (late && r.when !== "pausa") continue;
      if (specificOnly ? r.anyDirection || r.direction !== dir : !r.anyDirection) continue;
      const target = getAction(f.def, r.actionId);
      if (!target) continue;
      if (f.chainUsed.includes(target.id)) continue; // la misma acción no se repite en una cadena
      if (f.energy < target.energyCost) continue;
      return target;
    }
    return undefined;
  }

  private startAction(f: Fighter, a: ActionDefinition, chain: boolean): void {
    if (!chain) f.chainUsed.length = 0;
    f.chainUsed.push(a.id);

    f.state = "Action";
    f.stateTick = 0;
    f.action = a;
    f.actionTick = 0;
    f.actionInstance++;
    f.actionConnected = false;
    f.hitMask = 0;
    f.dodgeEventSent = false;
    f.parryWindowLeft = 0;
    f.beatAction = false;
    f.exAction = false;
    f.recentActions.push(a.id);
    if (f.recentActions.length > 6) f.recentActions.shift();

    let armor = a.armorHits;
    if (f.resonanceActive && f.def.trait === "ArmaduraPesada" && (a.family === "Impacto" || a.family === "Comprometida")) armor += 1;
    f.armorLeft = armor;

    if (!this.config.trainingInfiniteEnergy) f.energy -= a.energyCost;
    f.energy = clamp(f.energy + this.rules.energyPerActionStart, 0, this.rules.maxEnergy);

    if (a.role === "ResonanciaSegura") f.resonanceUsed = true;
    else if (a.role === "Descarga" || a.role === "Definitiva" || a.role === "Impulso") this.endResonance(f);

    this.emit(makeEvent({ type: "ActionStarted", attacker: f.index, defender: 1 - f.index, actionId: a.id, intensity: a.intensity }));
  }

  private startDodge(f: Fighter, lateral: number): void {
    this.setTimedState(f, "Dodge", f.def.dodgeTicks);
    f.dodgeDirection = lateral;
  }

  private doLiberation(f: Fighter): void {
    const o = this.opponent(f);
    if (!this.config.trainingInfiniteEnergy) f.energy -= this.rules.liberationCost;
    f.liberationUsed = true;
    f.height = 0;
    f.verticalVelocity = 0;
    this.toNeutral(f);
    f.invulnTicks = this.rules.liberationInvuln;

    o.action = null;
    this.setTimedState(o, "Stunned", this.rules.liberationStun);
    let away = o.position.sub(f.position).normalized;
    if (away.sqrLength < 1e-6) away = f.facing;
    this.applyPush(o, away, this.rules.liberationPushDistance);

    this.emit(makeEvent({ type: "Liberation", attacker: f.index, defender: o.index, point: vec3FromGround(f.position, 1), direction: away }));
  }

  // ------------------------------------------------------------------ Avance de estados

  private updateFacing(f: Fighter): void {
    if (f.state === "Action" && f.action && (!f.action.tracking || f.actionTick > lastActiveTick(f.action))) return;
    if (f.state === "Dodge" || f.state === "KO") return;
    const to = this.opponent(f).position.sub(f.position);
    if (to.sqrLength > 1e-6) f.facing = to.normalized;
  }

  private advanceFighter(f: Fighter): void {
    const R = this.rules;
    if (f.invulnTicks > 0 && !f.comboCapped) f.invulnTicks--;
    if (f.parryWindowLeft > 0) f.parryWindowLeft--;

    switch (f.state) {
      case "Neutral":
        this.walk(f, f.lastInput);
        break;
      case "Guard":
        f.stateTick++;
        break;
      case "Action":
        this.advanceAction(f);
        break;
      case "Hitstun":
      case "ParryRecovery":
      case "Stunned":
      case "GuardBroken":
        if (++f.stateTick >= f.stateDuration) this.toNeutral(f);
        break;
      case "Blockstun":
        if (++f.stateTick >= f.stateDuration) {
          if (isHeld(f.lastInput, Btn.Guardia)) {
            f.state = "Guard";
            f.stateTick = 0;
          } else {
            this.toNeutral(f);
          }
        }
        break;
      case "Airborne": {
        const g = R.gravity * f.def.weight * (1 + R.gravityPerComboHit * f.comboHits);
        f.verticalVelocity -= g * DT;
        f.height += f.verticalVelocity * DT;
        if (f.height <= 0 && f.verticalVelocity < 0) {
          f.height = 0;
          f.verticalVelocity = 0;
          if (f.health <= 0) {
            f.state = "KO";
            f.stateTick = 0;
          } else {
            this.setTimedState(f, "Knockdown", R.knockdownTicks);
            this.emit(makeEvent({ type: "Knockdown", attacker: 1 - f.index, defender: f.index, point: vec3FromGround(f.position, 0), comboHits: f.comboHits }));
          }
        }
        break;
      }
      case "Knockdown":
        if (++f.stateTick >= f.stateDuration) this.setTimedState(f, "GetUp", R.getUpTicks);
        break;
      case "GetUp":
        if (++f.stateTick >= f.stateDuration) this.toNeutral(f);
        break;
      case "Dodge": {
        f.stateTick++;
        const moveTicks = Math.max(1, f.def.dodgeTicks - 6);
        if (f.stateTick <= moveTicks) f.position = f.position.add(f.facing.perpLeft.scale(f.dodgeDirection * (f.def.dodgeDistance / moveTicks)));
        if (f.stateTick >= f.stateDuration) this.toNeutral(f);
        break;
      }
      case "Backstep": {
        f.stateTick++;
        const moveTicks = Math.max(1, f.def.backstepTicks - 6);
        if (f.stateTick <= moveTicks) f.position = f.position.add(f.facing.scale(-f.def.backstepDistance / moveTicks));
        if (f.stateTick >= f.stateDuration) this.toNeutral(f);
        break;
      }
      case "KO":
        f.stateTick++;
        break;
    }

    if (f.pushTicks > 0) {
      f.position = f.position.add(f.pushVelocity.scale(DT));
      f.pushTicks--;
    }
  }

  private walk(f: Fighter, input: InputFrame): void {
    let move = Vec2.zero;
    if (input.forward > 0) move = move.add(f.facing.scale(f.def.walkForward * DT));
    else if (input.forward < 0) move = move.add(f.facing.scale(-f.def.walkBack * DT));
    if (this.config.allowLateral && input.lateral !== 0) move = move.add(f.facing.perpLeft.scale(f.def.sideWalk * DT * input.lateral));
    f.position = f.position.add(move);
  }

  private advanceAction(f: Fighter): void {
    const a = f.action!;
    f.actionTick++;
    f.stateTick++;
    if (a.lungeDistance > 0 && f.actionTick <= lastActiveTick(a)) {
      f.position = f.position.add(f.facing.scale(a.lungeDistance / Math.max(1, a.startup + a.active)));
    }
    if (a.moveDistance > 0 && isActiveAt(a, f.actionTick)) {
      f.position = f.position.add(f.facing.scale(a.moveDistance / Math.max(1, a.active)));
    }
    if (f.actionTick === firstActiveTick(a)) {
      if (a.role === "ResonanciaSegura") this.startResonance(f, false);
      if (isProjectile(a)) this.spawnProjectile(f, a);
    }
    if (f.actionTick >= totalTicks(a)) this.toNeutral(f);
  }

  private setTimedState(f: Fighter, state: FighterState, duration: number): void {
    f.state = state;
    f.stateTick = 0;
    f.stateDuration = Math.max(1, duration);
    f.action = null;
  }

  private toNeutral(f: Fighter): void {
    f.state = "Neutral";
    f.stateTick = 0;
    f.stateDuration = 0;
    f.action = null;
    f.actionTick = 0;
    f.armorLeft = 0;
    f.parryWindowLeft = 0;
    if (f.comboCapped) f.invulnTicks = Math.min(f.invulnTicks, 12);
    f.comboHits = 0;
    f.comboLaunches = 0;
    f.comboTicks = 0;
    f.comboDamage = 0;
    f.comboCapped = false;
  }

  // ------------------------------------------------------------------ Proyectiles

  private spawnProjectile(f: Fighter, a: ActionDefinition): void {
    const spec = a.projectile!;
    const p: Projectile = {
      id: ++this.nextProjectileId, owner: f.index, action: a,
      position: f.position.add(f.facing.scale(f.def.bodyRadius + spec.spawnForward)),
      velocity: f.facing.scale(spec.speed * (f.exAction ? 1.2 : 1)), height: spec.height, radius: spec.radius * (f.exAction ? 1.3 : 1),
      ticksLeft: spec.lifetimeTicks, dodgeEventSent: false, dead: false, ex: f.exAction,
    };
    this.projectiles.push(p);
    this.emit(makeEvent({
      type: "ProjectileSpawned", attacker: f.index, defender: 1 - f.index, actionId: a.id,
      point: vec3FromGround(p.position, p.height), direction: f.facing, fromProjectile: true, ex: p.ex,
    }));
  }

  private advanceProjectiles(): void {
    const limit = this.rules.arenaRadius + 1;
    for (const p of this.projectiles) {
      p.position = p.position.add(p.velocity.scale(DT));
      if (--p.ticksLeft <= 0 || p.position.length > limit) p.dead = true;
    }
    for (let i = 0; i < this.projectiles.length; i++) {
      const a = this.projectiles[i];
      if (a.dead) continue;
      for (let j = i + 1; j < this.projectiles.length; j++) {
        const b = this.projectiles[j];
        if (b.dead || b.owner === a.owner) continue;
        if (Vec2.distance(a.position, b.position) <= a.radius + b.radius) {
          a.dead = true;
          b.dead = true;
          const mid = a.position.add(b.position).scale(0.5);
          this.emit(makeEvent({ type: "ProjectileClash", attacker: a.owner, defender: b.owner, point: vec3FromGround(mid, (a.height + b.height) / 2), fromProjectile: true }));
          break;
        }
      }
    }
    this.removeDeadProjectiles();
  }

  private removeDeadProjectiles(): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) if (this.projectiles[i].dead) this.projectiles.splice(i, 1);
  }

  // ------------------------------------------------------------------ Resolución de impactos

  private resolveCombat(): void {
    this.pending.length = 0;

    // 1) Se evalúan todos los impactos con el estado previo (intercambios simultáneos posibles).
    for (const att of this.fighters) {
      const a = att.action;
      if (att.state !== "Action" || !a || !hasHitbox(a)) continue;
      const hitIndex = hitIndexAt(a, att.actionTick);
      if (hitIndex < 0 || (att.hitMask & (1 << hitIndex)) !== 0) continue;
      const def = this.opponent(att);
      const center = att.position.add(att.facing.scale(a.reach));
      const outcome = this.evaluate(def, center, a.hitHeight, a.hitRadius, a.tracking, a.isBreak, a.intensity, false);
      if (outcome === "None") continue;
      if (outcome === "Dodged" && att.dodgeEventSent) continue;
      this.pending.push({ attacker: att.index, action: a, outcome, hitIndex, point: { x: center.x, y: a.hitHeight, z: center.z }, projectile: null });
    }

    for (const p of this.projectiles) {
      if (p.dead) continue;
      const def = this.fighters[1 - p.owner];
      const outcome = this.evaluate(def, p.position, p.height, p.radius, false, false, p.action.intensity, true);
      if (outcome === "None") continue;
      if (outcome === "Dodged" && p.dodgeEventSent) continue;
      this.pending.push({ attacker: p.owner, action: p.action, outcome, hitIndex: 0, point: vec3FromGround(p.position, p.height), projectile: p });
    }

    // 2) Se aplican los resultados.
    for (const hit of this.pending) this.apply(hit);
    this.removeDeadProjectiles();
  }

  private evaluate(def: Fighter, center: Vec2, height: number, radius: number, tracking: boolean, isBreak: boolean, intensity: HitIntensity, isProj: boolean): HitOutcome {
    if (def.state === "KO" || def.isDown || def.invulnTicks > 0) return "None";
    // v2: esquiva perfecta con el paso atrás: cuenta si el golpe habría alcanzado al empezar a retroceder
    // (el paso ya la saca del alcance, pero el castigo al atacante se gana igual).
    if (def.state === "Backstep" && def.def.style && !isProj && def.stateTick >= 1 && def.stateTick <= def.def.style.perfectDodgeWindow
      && Vec2.distance(center, def.position) <= radius + def.def.bodyRadius + def.def.backstepDistance) return "Dodged";
    const horizontal = Vec2.distance(center, def.position) <= radius + def.def.bodyRadius;
    const vertical = height + radius >= def.height && height - radius <= def.height + def.def.bodyHeight;
    if (!horizontal || !vertical) return "None";

    if (def.state === "Dodge" && !tracking && def.stateTick >= def.def.dodgeInvulnStart && def.stateTick <= def.def.dodgeInvulnEnd) return "Dodged";

    if (def.state === "Guard" || def.state === "Blockstun") {
      if (isBreak) return "GuardBreak";
      if (def.state === "Guard" && def.parryWindowLeft > 0 && !isProj) return "Parried";
      return "Blocked";
    }

    if (def.state === "Action" && def.armorLeft > 0 && def.action && def.actionTick <= lastActiveTick(def.action) && !isBreak && intensity !== HitIntensity.Definitiva) {
      return "Armored";
    }
    return "Hit";
  }

  private apply(hit: PendingHit): void {
    const att = this.fighters[hit.attacker];
    const def = this.opponent(att);
    const a = hit.action;
    const R = this.rules;

    if (hit.outcome === "Dodged") {
      if (hit.projectile) hit.projectile.dodgeEventSent = true;
      else att.dodgeEventSent = true;
      this.emitHit(att, def, a, hit, 0);
      // v2: esquiva perfecta (en el inicio de la esquiva): aturde al atacante, castiga su Estructura
      // y abre la ventana de respuesta.
      const st = def.def.style;
      if (st && !hit.projectile && def.stateTick <= st.perfectDodgeWindow && att.state === "Action") {
        this.setTimedState(att, "Stunned", st.perfectDodgeStun);
        this.damageStructure(att, R.perfectDodgeStructure, def);
        def.responseTicks = R.responseWindow;
        this.gainGauge(def, st.kind === "eco" ? 35 : 10);
        this.addStyle(def, 40);
        this.emit(makeEvent({ type: "PerfectDodge", attacker: def.index, defender: att.index, actionId: a.id, point: vec3FromGround(def.position, 1.1) }));
      }
      return;
    }

    if (hit.projectile) hit.projectile.dead = true;
    else {
      att.hitMask |= 1 << hit.hitIndex;
      att.actionConnected = true;
    }

    const push = hit.projectile ? hit.projectile.velocity.normalized : att.facing;
    let damage = 0;
    let counterHit = false;

    switch (hit.outcome) {
      case "Hit": {
        const scaling = def.comboHits === 0 ? 1 : Math.max(R.minComboScaling, 1 - R.comboScalingStep * def.comboHits);
        // Golpe de contra: interrumpir al rival mientras prepara o ejecuta su acción premia la lectura.
        counterHit = def.state === "Action" && def.action !== null && def.actionTick <= lastActiveTick(def.action) && def.comboHits === 0;
        // v2: multiplicadores de golpe a tiempo, especial potenciado y Pala ardiente.
        const isEx = hit.projectile ? hit.projectile.ex : att.exAction;
        const beat = !hit.projectile && att.beatAction;
        const burn = att.burstTicks > 0 && att.def.style?.kind === "ritmo";
        const mult = (beat ? R.beatDamage : 1) * (isEx ? R.exDamage : 1) * (burn ? R.burnDamage : 1);
        damage = roundEven(a.damage * scaling * (counterHit ? R.counterHitDamage : 1) * mult);
        def.grieta = 0; // la grieta se vuelve permanente al recibir un golpe
        def.health -= damage;
        def.comboHits++;
        def.comboDamage += damage;

        const wasAirborne = def.state === "Airborne";
        def.action = null;

        if (a.launchVelocity > 0 && def.comboLaunches < R.maxLaunchesPerCombo) {
          def.state = "Airborne";
          def.stateTick = 0;
          def.verticalVelocity = a.launchVelocity;
          def.comboLaunches++;
        } else if (wasAirborne) {
          if (a.causesKnockdown) def.verticalVelocity = Math.min(def.verticalVelocity, -3);
          else if (def.comboHits <= R.maxJuggleHits) def.verticalVelocity = Math.max(def.verticalVelocity, R.juggleBump);
        } else if (a.causesKnockdown || a.intensity === HitIntensity.Definitiva) {
          def.state = "Airborne";
          def.stateTick = 0;
          def.verticalVelocity = R.knockdownPop;
          def.comboLaunches = R.maxLaunchesPerCombo;
        } else {
          const hitstun = Math.max(R.minHitstun, a.hitstun - R.hitstunDecayPerHit * (def.comboHits - 1)) + (counterHit ? R.counterHitStun : 0);
          this.setTimedState(def, "Hitstun", hitstun);
        }

        this.applyPush(def, push, a.pushbackHit / def.def.weight);
        this.gainEnergy(att, a.energyGainOnHit);
        this.gainEnergy(def, Math.trunc(damage / 5));
        this.recoverGrieta(att);
        if (a.activatesResonanceOnHit && !att.resonanceUsed && !att.resonanceActive) this.startResonance(att, true);
        this.addHitStop(a.hitStop + (isEx ? 2 : 0));

        // ---- v2: Estructura, golpe al muro, impulso final de los Remates, recurso y estilo.
        const base = a.structureDamage >= 0 ? a.structureDamage : a.guardDamage * R.hitStructureRatio;
        const sMult = (beat ? R.beatStructure : 1) * (isEx ? R.exStructure : 1) * (burn ? R.burnStructure : 1) * (counterHit ? 1.5 : 1);
        const st = att.def.style;
        const isRemate = !!st && a.id === st.remateId;
        if (st && !isRemate && def.state !== "Airborne") this.damageStructure(def, base * sMult, att);
        if (st && def.state === "Hitstun" && a.intensity >= HitIntensity.Fuerte && def.position.length > R.arenaRadius - R.wallDistance) {
          def.stateDuration += R.wallHitstun;
          this.addHitStop(3);
          this.emit(makeEvent({ type: "WallSplat", attacker: att.index, defender: def.index, actionId: a.id, point: vec3FromGround(def.position, 1.0) }));
        }
        if (a.finalLaunch > 0 && hit.hitIndex === a.hits - 1) {
          def.state = "Airborne";
          def.stateTick = 0;
          def.verticalVelocity = a.finalLaunch;
          def.comboLaunches = R.maxLaunchesPerCombo;
          this.applyPush(def, push, 2.8 / def.def.weight);
          if (isRemate) def.firmeza = def.def.maxFirmeza;
        }
        if (st?.kind === "ritmo") this.gainGauge(att, beat ? 16 : 6);
        else if (st?.kind === "eco") {
          if (!att.recentActions.slice(0, -1).includes(a.id)) this.gainGauge(att, 4);
          if (a.id === st.responseId) this.gainGauge(att, 20);
          if (att.burstTicks > 0 && !hit.projectile) {
            att.echoes.push({ tick: this.simTick + R.echoDelay, damage: Math.max(1, roundEven(damage * R.echoRatio)), structure: base * 0.4, point: hit.point });
          }
        }
        this.scoreHit(att, a, beat, isEx, counterHit);
        def.styleScore *= R.styleHitPenalty;
        def.styleRank = this.rankOf(def.styleScore);
        break;
      }
      case "Blocked": {
        this.setTimedState(def, "Blockstun", a.blockstun);
        def.guardInteracted = true;
        def.ticksSinceBlock = 0;
        def.firmeza -= a.guardDamage;
        const chipRatio = a.intensity === HitIntensity.Definitiva ? R.definitivaChipRatio : att.resonanceActive ? R.resonanceChipRatio : 0;
        if (chipRatio > 0) {
          const chip = Math.min(roundEven(a.damage * chipRatio), Math.max(0, def.health - 1));
          def.health -= chip;
          def.grieta += chip;
          damage = chip;
        }
        this.applyPush(def, push, a.pushbackBlock / def.def.weight);
        this.gainEnergy(att, a.energyGainOnBlock);
        this.gainEnergy(def, Math.trunc(a.energyGainOnBlock / 2));
        this.recoverGrieta(att);
        if (def.firmeza <= 0) this.breakGuard(def, att, a);
        this.addHitStop(Math.max(2, a.hitStop - 2));
        break;
      }
      case "Parried": {
        this.setTimedState(att, "Stunned", def.def.parryStunOnAttacker);
        def.parryWindowLeft = 0;
        def.guardInteracted = true;
        this.gainEnergy(def, R.energyOnParry);
        if (def.resonanceActive && def.def.trait === "ContrasAmplias") def.firmeza = def.def.maxFirmeza;
        this.addHitStop(8);
        // v2: la contra castiga la Estructura del atacante y abre la respuesta.
        if (def.def.style) {
          def.responseTicks = this.rules.responseWindow;
          this.gainGauge(def, def.def.style.kind === "eco" ? 40 : 12);
          this.addStyle(def, 45);
        }
        if (def.def.style) this.damageStructure(att, R.parryStructureDamage, def);
        break;
      }
      case "Armored": {
        def.armorLeft--;
        damage = roundEven(a.damage * R.armorDamageRatio);
        def.health -= damage;
        this.gainEnergy(att, a.energyGainOnBlock);
        this.addHitStop(5);
        break;
      }
      case "GuardBreak": {
        damage = a.damage;
        def.health -= damage;
        def.comboHits++;
        def.comboDamage += damage;
        this.gainEnergy(att, a.energyGainOnHit);
        this.breakGuard(def, att, a);
        this.applyPush(def, push, (a.pushbackHit * 0.5) / def.def.weight);
        this.addHitStop(a.hitStop);
        break;
      }
      default:
        break;
    }

    this.emitHit(att, def, a, hit, damage, counterHit);

    if (hit.outcome === "Hit" || hit.outcome === "Blocked" || hit.outcome === "Parried" || hit.outcome === "GuardBreak") {
      this.startAdvantageTracking(hit.outcome === "Parried" ? def.index : att.index, a.id);
    }
    if (this.config.trainingMode && def.health <= 0) def.health = 1;
  }

  // ------------------------------------------------------------------ v2: Estructura, recurso, ecos y estilo

  /** Baja la Estructura; a cero (fuera del aire y del suelo) queda rota y abierta al Remate. */
  private damageStructure(f: Fighter, amount: number, by: Fighter): void {
    if (amount <= 0 || f.state === "KO") return;
    f.firmeza -= amount;
    f.ticksSinceBlock = 0;
    if (f.firmeza > 0 || f.state === "GuardBroken" || f.state === "Airborne" || f.isDown) return;
    this.setTimedState(f, "GuardBroken", this.rules.guardBrokenTicks);
    f.firmeza = f.def.maxFirmeza * 0.5;
    this.addStyle(by, 50);
    this.emit(makeEvent({ type: "StructureBroken", attacker: by.index, defender: f.index, point: vec3FromGround(f.position, 1.2) }));
    this.emit(makeEvent({ type: "GuardBroken", attacker: by.index, defender: f.index, point: vec3FromGround(f.position, 1.2) }));
  }

  /** Recurso de firma: al llenarse activa el estado potenciado (Pala ardiente / Eco dorado). */
  private gainGauge(f: Fighter, amount: number): void {
    const st = f.def.style;
    if (!st || f.burstTicks > 0) return;
    f.gauge = Math.min(this.rules.gaugeMax, f.gauge + amount);
    if (f.gauge >= this.rules.gaugeMax) {
      f.burstTicks = st.burstTicks;
      this.emit(makeEvent({ type: "BurstStarted", attacker: f.index, defender: 1 - f.index, point: vec3FromGround(f.position, 1.2) }));
    }
  }

  /** Golpes de eco pendientes (ARIANA): repiten el golpe en luz si el rival sigue a tiro. */
  private resolveEchoes(): void {
    for (const att of this.fighters) {
      if (att.echoes.length === 0) continue;
      const def = this.opponent(att);
      for (let i = att.echoes.length - 1; i >= 0; i--) {
        const e = att.echoes[i];
        if (e.tick > this.simTick) continue;
        att.echoes.splice(i, 1);
        if (def.state === "KO" || def.isDown || def.invulnTicks > 0 || att.state === "KO") continue;
        if (def.state === "Guard" || def.state === "Blockstun") {
          this.damageStructure(def, e.structure, att);
        } else {
          def.health -= e.damage;
          def.comboHits++;
          def.comboDamage += e.damage;
          if (def.state === "Hitstun") def.stateDuration = Math.max(def.stateDuration, def.stateTick + 10);
          else if (def.state === "Neutral" || def.state === "Action") this.setTimedState(def, "Hitstun", 10);
          if (def.state !== "Airborne") this.damageStructure(def, e.structure, att);
          if (this.config.trainingMode && def.health <= 0) def.health = 1;
        }
        this.addStyle(att, 6);
        this.emit(makeEvent({ type: "EchoHit", attacker: att.index, defender: def.index, damage: e.damage, point: e.point, direction: att.facing, intensity: HitIntensity.Leve }));
      }
    }
  }

  private rankOf(score: number): number {
    const r = this.rules.styleRanks;
    let k = 0;
    while (k + 1 < r.length && score >= r[k + 1]) k++;
    return k;
  }

  private addStyle(f: Fighter, points: number): void {
    if (!f.def.style) return;
    f.styleScore = Math.min(this.rules.styleMax, f.styleScore + points);
    f.styleIdle = 0;
    const rank = this.rankOf(f.styleScore);
    if (rank > f.styleRank) this.emit(makeEvent({ type: "StyleRank", attacker: f.index, defender: 1 - f.index, rank }));
    f.styleRank = rank;
  }

  /** Puntos de estilo por golpe: más por intensidad y técnica, mucho menos si se repite el mismo golpe. */
  private scoreHit(att: Fighter, a: ActionDefinition, beat: boolean, ex: boolean, counter: boolean): void {
    const base = [12, 20, 30, 45][a.intensity] ?? 12;
    const reps = att.recentActions.slice(0, -1).filter((id) => id === a.id).length;
    const variety = reps === 0 ? 1 : reps === 1 ? 0.5 : 0.25;
    const st = att.def.style;
    const bonus = st && a.id === st.responseId ? 30 : 0;
    this.addStyle(att, base * variety * (beat ? 1.4 : 1) * (ex ? 1.3 : 1) * (counter ? 1.3 : 1) + bonus);
  }

  private breakGuard(def: Fighter, att: Fighter, a: ActionDefinition): void {
    this.setTimedState(def, "GuardBroken", this.rules.guardBrokenTicks);
    def.firmeza = def.def.maxFirmeza * 0.5;
    this.emit(makeEvent({ type: "GuardBroken", attacker: att.index, defender: def.index, actionId: a.id, point: vec3FromGround(def.position, 1.2) }));
  }

  private emitHit(att: Fighter, def: Fighter, a: ActionDefinition, hit: PendingHit, damage: number, counterHit = false): void {
    // Reacción del rival (presentación): por la propia acción o por intensidad, altura y contexto.
    const reaction = a.reaction !== "auto" ? a.reaction
      : counterHit && a.intensity >= HitIntensity.Media ? "giro"
      : a.hitHeight < 1.05 ? "bajo"
      : (["leve", "media", "fuerte", "fuerte"] as const)[a.intensity];
    this.emit(makeEvent({
      type: "HitResolved", attacker: att.index, defender: def.index, actionId: a.id, outcome: hit.outcome, intensity: a.intensity,
      damage, comboHits: def.comboHits, fromProjectile: hit.projectile !== null, counterHit, point: hit.point,
      direction: hit.projectile ? hit.projectile.velocity.normalized : att.facing,
      ex: hit.projectile ? hit.projectile.ex : att.exAction, beat: !hit.projectile && att.beatAction, reaction,
    }));
  }

  private applyPush(f: Fighter, direction: Vec2, distance: number): void {
    const ticks = Math.max(1, this.rules.pushbackTicks);
    f.pushTicks = ticks;
    f.pushVelocity = direction.normalized.scale(distance / (ticks * DT));
  }

  private addHitStop(ticks: number): void {
    if (!this.config.hitStopEnabled) return;
    if (ticks > this.hitStop) this.hitStop = ticks;
  }

  private gainEnergy(f: Fighter, amount: number): void {
    // El rango de estilo multiplica la energía ganada: la variedad alimenta los poderes.
    if (amount > 0 && f.def.style) amount *= 1 + 0.08 * Math.max(0, f.styleRank - 1);
    f.energy = clamp(f.energy + amount, 0, this.rules.maxEnergy);
  }

  private recoverGrieta(f: Fighter): void {
    if (f.grieta <= 0) return;
    f.health = Math.min(f.def.maxHealth, f.health + f.grieta);
    f.grieta = 0;
  }

  // ------------------------------------------------------------------ Resonancia, recursos y límites

  private startResonance(f: Fighter, risky: boolean): void {
    f.resonanceActive = true;
    f.resonanceUsed = true;
    f.resonanceTicksLeft = risky ? f.def.resonanceRiskyTicks : f.def.resonanceSafeTicks;
    this.emit(makeEvent({ type: "ResonanceStarted", attacker: f.index, defender: 1 - f.index, point: vec3FromGround(f.position, 1), damage: f.resonanceTicksLeft }));
  }

  private endResonance(f: Fighter): void {
    if (!f.resonanceActive) return;
    f.resonanceActive = false;
    f.resonanceTicksLeft = 0;
    this.emit(makeEvent({ type: "ResonanceEnded", attacker: f.index, defender: 1 - f.index }));
  }

  private updateResources(f: Fighter): void {
    const R = this.rules;
    if (f.resonanceActive && --f.resonanceTicksLeft <= 0) this.endResonance(f);
    f.ticksSinceBlock++;
    if (f.state !== "GuardBroken" && f.ticksSinceBlock > R.firmezaRegenDelay) {
      // Como en Sifu: con poca vida la Estructura se recupera más despacio.
      const k = f.def.style ? R.structureRegenLowHealth + (1 - R.structureRegenLowHealth) * clamp(f.healthRatio, 0, 1) : 1;
      f.firmeza = Math.min(f.def.maxFirmeza, f.firmeza + R.firmezaRegenPerTick * k);
    }
    if (f.responseTicks > 0) f.responseTicks--;
    if (f.burstTicks > 0) {
      f.burstTicks--;
      f.gauge = f.def.style ? (R.gaugeMax * f.burstTicks) / f.def.style.burstTicks : 0;
      if (f.burstTicks === 0) {
        f.gauge = 0;
        this.emit(makeEvent({ type: "BurstEnded", attacker: f.index, defender: 1 - f.index }));
      }
    }
    if (++f.styleIdle > R.styleIdleTicks && f.styleScore > 0) {
      f.styleScore = Math.max(0, f.styleScore - R.styleDecay);
      f.styleRank = this.rankOf(f.styleScore);
    }
    if (this.config.trainingInfiniteEnergy) f.energy = R.maxEnergy;
  }

  private updateComboCap(f: Fighter): void {
    if (!f.isInComboState || f.comboHits === 0) return;
    f.comboTicks++;
    if (f.comboTicks <= this.rules.maxComboTicks || f.comboCapped) return;
    // Tope sin control: el defensor deja de ser golpeable y recupera el control.
    f.comboCapped = true;
    f.invulnTicks = 999;
    if (f.state === "Hitstun" || f.state === "GuardBroken") this.toNeutral(f);
    this.emit(makeEvent({ type: "ComboCapReached", attacker: 1 - f.index, defender: f.index, comboHits: f.comboHits }));
  }

  private updateTraining(): void {
    if (!this.config.trainingMode) return;
    for (const f of this.fighters) {
      if (f.isActionable) f.neutralTicks++;
      else f.neutralTicks = 0;
      if (f.neutralTicks > 60 && this.opponent(f).isActionable) {
        f.health = f.def.maxHealth;
        f.grieta = 0;
      }
    }
  }

  private separateBodies(): void {
    const [a, b] = this.fighters;
    if (a.height > 1 || b.height > 1) return; // en el aire alto se permite pasar por encima
    const delta = b.position.sub(a.position);
    const dist = delta.length;
    const min = a.def.bodyRadius + b.def.bodyRadius;
    if (dist >= min) return;
    const dir = dist > 1e-5 ? delta.scale(1 / dist) : a.facing;
    const overlap = (min - dist) * 0.5;
    a.position = a.position.sub(dir.scale(overlap));
    b.position = b.position.add(dir.scale(overlap));
  }

  private clampToArena(f: Fighter): void {
    const max = this.rules.arenaRadius - f.def.bodyRadius;
    const len = f.position.length;
    if (len <= max) return;
    const overflow = len - max;
    f.position = f.position.scale(max / len);
    // Contra la pared, el empuje restante se transfiere al atacante (sin sacarlo a él de la arena).
    if (f.pushTicks > 0) {
      const o = this.opponent(f);
      const back = o.position.sub(f.position).normalized;
      o.position = o.position.add(back.scale(overflow));
      const oMax = this.rules.arenaRadius - o.def.bodyRadius;
      const oLen = o.position.length;
      if (oLen > oMax) o.position = o.position.scale(oMax / oLen);
    }
  }

  // ------------------------------------------------------------------ Ventaja de frames (entrenamiento)

  private startAdvantageTracking(attacker: number, actionId: string): void {
    this.advTracking = true;
    this.advAttacker = attacker;
    this.advAttackerFree = null;
    this.advDefenderFree = null;
    this.advAction = actionId;
  }

  private updateAdvantage(): void {
    if (!this.advTracking) return;
    const att = this.fighters[this.advAttacker];
    const def = this.fighters[1 - this.advAttacker];
    if (this.advAttackerFree === null && att.isActionable) this.advAttackerFree = this.simTick;
    if (this.advDefenderFree === null && def.isActionable) this.advDefenderFree = this.simTick;
    if (this.advAttackerFree === null || this.advDefenderFree === null) return;
    this.lastAdvantage = this.advDefenderFree - this.advAttackerFree;
    this.lastAdvantageAction = this.advAction;
    this.lastAdvantageAttacker = this.advAttacker;
    this.advTracking = false;
  }

  // ------------------------------------------------------------------ Utilidades

  private emit(e: CombatEvent): void {
    e.tick = this.simTick;
    this.events.push(e);
    this.telemetry.record(e, this);
  }

  /** Huella del estado para pruebas de determinismo. */
  stateHash(): string {
    const parts: (string | number)[] = [];
    for (const f of this.fighters) {
      parts.push(f.health, f.energy, f.state, f.stateTick, Math.trunc(f.position.x * 1000), Math.trunc(f.position.z * 1000), Math.trunc(f.height * 1000));
    }
    parts.push(this.projectiles.length, this.simTick);
    return parts.join("|");
  }
}
