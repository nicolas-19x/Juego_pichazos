/**
 * Reglas, eventos y estado de los luchadores.
 * Port de CombatRules.cs, CombatEvents.cs y Fighter.cs.
 */
import { InputBuffer, emptyInput, type InputFrame } from "./core";
import { HitIntensity, lastActiveTick, type ActionDefinition, type CharacterDefinition } from "./data";
import { Vec2, type Vec3 } from "./math";

/** Reglas globales. Todos los valores son HIPÓTESIS del graybox (docs/COMBAT_DESIGN.md). */
export function defaultRules() {
  return {
    maxEnergy: 300, energySegment: 100, energyPerActionStart: 4, energyOnParry: 40, liberationCost: 200,
    comboScalingStep: 0.1, minComboScaling: 0.35, maxLaunchesPerCombo: 1, maxJuggleHits: 6,
    hitstunDecayPerHit: 2, minHitstun: 8, maxComboTicks: 180,
    gravity: 20, gravityPerComboHit: 0.12, juggleBump: 2.5, knockdownPop: 3.5, knockdownTicks: 36, getUpTicks: 18,
    guardBrokenTicks: 40, firmezaRegenDelay: 60, firmezaRegenPerTick: 0.5, parryTapThreshold: 15, armorDamageRatio: 0.5,
    resonanceChipRatio: 0.25, definitivaChipRatio: 0.2, parryWindowResonanceBonus: 4,
    liberationInvuln: 20, liberationPushDistance: 2.5, liberationStun: 16,
    pushbackTicks: 6, chordLeniencyTicks: 2,
    counterHitDamage: 1.15, counterHitStun: 6,
    roundTicks: 99 * 60, roundsToWin: 2, maxRounds: 5, roundIntroTicks: 60, intermissionTicks: 120,
    arenaRadius: 8, startSeparation: 4,
  };
}
export type CombatRules = ReturnType<typeof defaultRules>;

export interface MatchConfig {
  rules: CombatRules;
  /** false = combate en línea (prueba 2.5D): sin movimiento ni esquiva lateral. */
  allowLateral: boolean;
  hitStopEnabled: boolean;
  /** Entrenamiento: sin fin de ronda; la vida se recupera al volver a neutral. */
  trainingMode: boolean;
  trainingInfiniteEnergy: boolean;
}

export const defaultConfig = (over: Partial<MatchConfig> = {}): MatchConfig => ({
  rules: defaultRules(), allowLateral: true, hitStopEnabled: true, trainingMode: false, trainingInfiniteEnergy: false, ...over,
});

export type CombatEventType =
  | "ActionStarted" | "HitResolved" | "ProjectileSpawned" | "ProjectileClash" | "ResonanceStarted" | "ResonanceEnded"
  | "Liberation" | "GuardBroken" | "Knockdown" | "ComboCapReached" | "RoundStarted" | "FightStarted" | "RoundEnded" | "MatchEnded";

export type HitOutcome = "None" | "Hit" | "Blocked" | "Parried" | "Armored" | "Dodged" | "GuardBreak";

/** Evento común que consumen animación, VFX, física, sonido, cámara, HUD y telemetría. */
export interface CombatEvent {
  type: CombatEventType;
  tick: number;
  attacker: number;
  defender: number;
  actionId?: string;
  outcome: HitOutcome;
  intensity: HitIntensity;
  damage: number;
  comboHits: number;
  fromProjectile: boolean;
  /** Golpe de contra: el defensor estaba preparando o ejecutando una acción. */
  counterHit: boolean;
  point: Vec3;
  direction: Vec2;
  winner: number;
}

export function makeEvent(partial: Partial<CombatEvent> & { type: CombatEventType }): CombatEvent {
  return {
    tick: 0, attacker: -1, defender: -1, outcome: "None", intensity: HitIntensity.Leve, damage: 0, comboHits: 0,
    fromProjectile: false, counterHit: false, point: { x: 0, y: 0, z: 0 }, direction: Vec2.zero, winner: -1, ...partial,
  };
}

export type FighterState =
  | "Neutral" | "Guard" | "Action" | "Hitstun" | "Blockstun" | "ParryRecovery" | "Stunned"
  | "GuardBroken" | "Airborne" | "Knockdown" | "GetUp" | "Dodge" | "Backstep" | "KO";

/** Estado completo de un luchador dentro de la simulación. */
export class Fighter {
  position = Vec2.zero;
  height = 0;
  verticalVelocity = 0;
  facing = new Vec2(1, 0);

  health = 0;
  grieta = 0;
  firmeza = 0;
  energy = 0;

  state: FighterState = "Neutral";
  stateTick = 0;
  stateDuration = 0;

  action: ActionDefinition | null = null;
  actionTick = 0;
  actionInstance = 0;
  actionConnected = false;
  hitMask = 0;
  dodgeEventSent = false;
  armorLeft = 0;
  readonly chainUsed: string[] = [];

  pushVelocity = Vec2.zero;
  pushTicks = 0;
  dodgeDirection = 0;

  resonanceActive = false;
  resonanceTicksLeft = 0;
  resonanceUsed = false;
  liberationUsed = false;

  parryWindowLeft = 0;
  guardPressTick = -1e15;
  guardInteracted = false;
  ticksSinceBlock = 1000;

  invulnTicks = 0;

  comboHits = 0;
  comboLaunches = 0;
  comboTicks = 0;
  comboDamage = 0;
  comboCapped = false;

  readonly buffer = new InputBuffer();
  lastInput: InputFrame = emptyInput();

  wins = 0;
  neutralTicks = 0;

  constructor(public readonly index: number, public def: CharacterDefinition) {}

  get isActionable(): boolean {
    return this.state === "Neutral" || this.state === "Guard";
  }

  get isDown(): boolean {
    return this.state === "Knockdown" || this.state === "GetUp";
  }

  /** Recibiendo presión o un combo (permite Liberación). */
  get isUnderPressure(): boolean {
    return this.state === "Hitstun" || this.state === "Blockstun" || this.state === "Airborne" || this.state === "GuardBroken";
  }

  get isInComboState(): boolean {
    return this.state === "Hitstun" || this.state === "Airborne" || this.state === "GuardBroken";
  }

  get healthRatio(): number {
    return this.def.maxHealth > 0 ? this.health / this.def.maxHealth : 0;
  }

  /** Fase de la acción en curso. */
  get phase(): string {
    const a = this.action;
    if (!a) return "-";
    if (this.actionTick <= a.startup) return "preparación";
    if (this.actionTick <= lastActiveTick(a)) return "activa";
    return "recuperación";
  }
}

export interface Projectile {
  id: number;
  owner: number;
  action: ActionDefinition;
  position: Vec2;
  velocity: Vec2;
  height: number;
  radius: number;
  ticksLeft: number;
  dodgeEventSent: boolean;
  dead: boolean;
}
