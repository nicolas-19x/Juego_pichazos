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
    // ---- Combate v2 (docs/COMBATE_V2.md). Hipótesis de prototipo.
    // Estructura (Sifu): los golpes limpios, las contras y las esquivas perfectas también la bajan.
    hitStructureRatio: 0.7, parryStructureDamage: 30, perfectDodgeStructure: 20, structureRegenLowHealth: 0.35,
    // Remate con la Estructura rota.
    remateRange: 2.0,
    // Respuesta tras una contra o esquiva perfecta.
    responseWindow: 24,
    // Golpe a tiempo (NICO): ticks alrededor del final del activo del golpe anterior.
    beatEarly: 1, beatLate: 5, beatPressFresh: 4, beatDamage: 1.2, beatStructure: 1.5,
    // Especial potenciado (EX) al cancelar tras conectar.
    exCost: 100, exDamage: 1.35, exStructure: 1.6,
    // Rutas por situación.
    pauseMin: 5, pauseExtra: 10, wallDistance: 1.3, wallHitstun: 10,
    // Recurso de firma (Calor / Gracia) y estado potenciado.
    gaugeMax: 100, burnDamage: 1.15, burnStructure: 1.3, echoDelay: 10, echoRatio: 0.4,
    // Rango de estilo (D, C, B, A, S, SS, SSS).
    styleRanks: [0, 80, 180, 320, 480, 660, 860], styleMax: 1000, styleIdleTicks: 120, styleDecay: 1.5, styleHitPenalty: 0.65,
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
  | "Liberation" | "GuardBroken" | "Knockdown" | "ComboCapReached" | "RoundStarted" | "FightStarted" | "RoundEnded" | "MatchEnded"
  // v2
  | "PerfectDodge" | "Response" | "Beat" | "ExStarted" | "StructureBroken" | "RemateStarted" | "BurstStarted" | "BurstEnded"
  | "EchoHit" | "StyleRank" | "WallSplat";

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
  /** v2: golpe potenciado (EX), golpe a tiempo, reacción del rival y rango de estilo. */
  ex: boolean;
  beat: boolean;
  reaction: string;
  rank: number;
}

export function makeEvent(partial: Partial<CombatEvent> & { type: CombatEventType }): CombatEvent {
  return {
    tick: 0, attacker: -1, defender: -1, outcome: "None", intensity: HitIntensity.Leve, damage: 0, comboHits: 0,
    fromProjectile: false, counterHit: false, point: { x: 0, y: 0, z: 0 }, direction: Vec2.zero, winner: -1,
    ex: false, beat: false, reaction: "", rank: 0, ...partial,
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

  // ---- v2
  /** Recurso de firma (Calor / Gracia) y estado potenciado (Pala ardiente / Eco dorado). */
  gauge = 0;
  burstTicks = 0;
  /** Ventana para la respuesta tras contra o esquiva perfecta. */
  responseTicks = 0;
  /** La acción en curso es un golpe a tiempo / un especial potenciado. */
  beatAction = false;
  exAction = false;
  /** Rango de estilo. */
  styleScore = 0;
  styleRank = 0;
  styleIdle = 0;
  readonly recentActions: string[] = [];
  /** Golpes de eco pendientes (ARIANA con Eco dorado). */
  readonly echoes: { tick: number; damage: number; structure: number; point: Vec3 }[] = [];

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
  ex: boolean;
}
