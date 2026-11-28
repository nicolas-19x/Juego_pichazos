/**
 * Definiciones de acciones y personajes. Todos los tiempos en ticks de 1/60 s.
 * Port de ActionDefinition.cs y CharacterDefinition.cs.
 */
import { Btn, type Buttons } from "./core";

export type ActionFamily =
  | "Rapida" | "Comprometida" | "Impacto" | "Energia" | "Movilidad"
  | "Area" | "Quiebre" | "Aerea" | "Sistema" | "Definitiva";

/** Intensidad ficticia del contacto (escala hit stop, reacción, cámara y sonido). */
export enum HitIntensity {
  Leve = 0,
  Media = 1,
  Fuerte = 2,
  Definitiva = 3,
}

export type DirectionSlot = "Neutral" | "Adelante" | "Atras";

export type SystemRole = "Ninguno" | "ResonanciaSegura" | "Descarga" | "Definitiva" | "Impulso";

export interface ProjectileSpec {
  speed: number;
  lifetimeTicks: number;
  radius: number;
  height: number;
  spawnForward: number;
}

/**
 * Condición de situación de una ruta de combo (v2): la misma entrada da otra continuación según
 * el momento o el estado del rival. Sin condición, la ruta vale siempre (como antes).
 * - pausa: el botón llega tras una breve espera al final del golpe.
 * - aire: el rival está en el aire.  - muro: el rival está contra el muro.  - roto: Estructura rota.
 */
export type RouteWhen = "pausa" | "aire" | "muro" | "roto";

export interface CancelRoute {
  button: Buttons;
  actionId: string;
  direction: DirectionSlot;
  anyDirection: boolean;
  when?: RouteWhen;
}

export const route = (button: Buttons, actionId: string, direction: DirectionSlot = "Neutral", anyDirection = true): CancelRoute =>
  ({ button, actionId, direction, anyDirection });

/** Ruta que solo vale en una situación concreta (cualquier dirección). */
export const routeWhen = (button: Buttons, actionId: string, when: RouteWhen): CancelRoute =>
  ({ button, actionId, direction: "Neutral", anyDirection: true, when });

/** Reacción del rival al recibir el golpe (presentación). "auto" la deduce de la intensidad y la altura. */
export type ReactionKind = "auto" | "leve" | "media" | "fuerte" | "giro" | "bajo";

export interface ActionDefinition {
  id: string;
  displayName: string;
  family: ActionFamily;
  intensity: HitIntensity;
  role: SystemRole;
  startup: number;
  active: number;
  recovery: number;
  reach: number;
  hitHeight: number;
  hitRadius: number;
  hits: number;
  hitInterval: number;
  damage: number;
  guardDamage: number;
  hitstun: number;
  blockstun: number;
  pushbackHit: number;
  pushbackBlock: number;
  launchVelocity: number;
  causesKnockdown: boolean;
  hitStop: number;
  tracking: boolean;
  isBreak: boolean;
  armorHits: number;
  lungeDistance: number;
  moveDistance: number;
  activatesResonanceOnHit: boolean;
  energyCost: number;
  energyGainOnHit: number;
  energyGainOnBlock: number;
  cancelGrace: number;
  cancelInto: CancelRoute[];
  projectile: ProjectileSpec | null;
  /** Daño a la Estructura del rival al golpear limpio (v2). -1 = 70 % del daño a la guardia. */
  structureDamage: number;
  reaction: ReactionKind;
  /** Velocidad vertical que aplica el ÚLTIMO impacto de una acción multi-impacto (Remates). */
  finalLaunch: number;
  /** Invulnerable mientras dura (Remates). */
  invulnerable: boolean;
}

const ACTION_DEFAULTS: Omit<ActionDefinition, "id" | "displayName" | "family"> = {
  intensity: HitIntensity.Leve,
  role: "Ninguno",
  startup: 6, active: 3, recovery: 10,
  reach: 1.0, hitHeight: 1.2, hitRadius: 0.4, hits: 1, hitInterval: 0,
  damage: 40, guardDamage: 8, hitstun: 16, blockstun: 12,
  pushbackHit: 0.6, pushbackBlock: 0.5, launchVelocity: 0, causesKnockdown: false, hitStop: 4,
  tracking: false, isBreak: false, armorHits: 0, lungeDistance: 0, moveDistance: 0, activatesResonanceOnHit: false,
  energyCost: 0, energyGainOnHit: 20, energyGainOnBlock: 8,
  cancelGrace: 8, cancelInto: [], projectile: null,
  structureDamage: -1, reaction: "auto", finalLaunch: 0, invulnerable: false,
};

type ActionInit = Pick<ActionDefinition, "id" | "displayName" | "family"> &
  Partial<Omit<ActionDefinition, "projectile">> & { projectile?: Partial<ProjectileSpec> | null };

export function action(init: ActionInit): ActionDefinition {
  const projectile = init.projectile
    ? { speed: 9, lifetimeTicks: 70, radius: 0.35, height: 1.1, spawnForward: 0.6, ...init.projectile }
    : null;
  return { ...ACTION_DEFAULTS, ...init, cancelInto: init.cancelInto ?? [], projectile };
}

export const totalTicks = (a: ActionDefinition): number => a.startup + a.active + a.recovery;
export const firstActiveTick = (a: ActionDefinition): number => a.startup + 1;
export const lastActiveTick = (a: ActionDefinition): number => a.startup + a.active;
export const isProjectile = (a: ActionDefinition): boolean => a.projectile !== null;
export const hasHitbox = (a: ActionDefinition): boolean => !isProjectile(a) && a.active > 0 && a.damage > 0;
export const isActiveAt = (a: ActionDefinition, t: number): boolean => t >= firstActiveTick(a) && t <= lastActiveTick(a);

/** Índice de impacto (0..hits-1) para este tick, o -1 si no toca. */
export function hitIndexAt(a: ActionDefinition, t: number): number {
  if (!isActiveAt(a, t)) return -1;
  if (a.hits <= 1) return 0;
  const interval = a.hitInterval <= 0 ? 1 : a.hitInterval;
  const index = Math.floor((t - firstActiveTick(a)) / interval);
  return index < a.hits ? index : a.hits - 1;
}

/** Rasgo propio que se potencia durante la Resonancia. */
export type ResonanceTrait = "ContrasAmplias" | "ArmaduraPesada";

/**
 * Firma de estilo de un personaje (v2). La mecánica es una estrategia de la simulación:
 * - ritmo (NICO): encadenar justo al final del golpe anterior da un golpe a tiempo; carga Calor.
 * - eco (ARIANA): la defensa perfecta carga Gracia; con Gracia llena, cada golpe se repite en eco.
 */
export interface StyleKit {
  kind: "ritmo" | "eco";
  gaugeName: string;
  burstName: string;
  /** Duración del estado potenciado al llenar el recurso. */
  burstTicks: number;
  /** Acción de respuesta tras una contra o una esquiva perfecta. */
  responseId: string;
  /** Remate con la Estructura del rival rota. */
  remateId: string;
  /** Ventana de esquiva perfecta (ticks desde el inicio de la esquiva) y aturdimiento que provoca. */
  perfectDodgeWindow: number;
  perfectDodgeStun: number;
}

export interface MoveBinding {
  button: Buttons;
  direction: DirectionSlot;
  actionId: string;
}

export interface CharacterDefinition {
  id: string;
  displayName: string;
  maxHealth: number;
  bodyRadius: number;
  bodyHeight: number;
  weight: number;
  walkForward: number;
  walkBack: number;
  sideWalk: number;
  dodgeTicks: number;
  dodgeInvulnStart: number;
  dodgeInvulnEnd: number;
  dodgeDistance: number;
  backstepTicks: number;
  backstepDistance: number;
  maxFirmeza: number;
  parryWindow: number;
  parryWhiffRecovery: number;
  parryStunOnAttacker: number;
  trait: ResonanceTrait;
  resonanceSafeTicks: number;
  resonanceRiskyTicks: number;
  actions: ActionDefinition[];
  moves: MoveBinding[];
  resonanceActivationId: string;
  descargaId: string;
  definitivaId: string;
  impulsoId: string;
  style: StyleKit | null;
}

const CHARACTER_DEFAULTS = {
  maxHealth: 1000, bodyRadius: 0.4, bodyHeight: 1.8, weight: 1,
  walkForward: 2.6, walkBack: 2.0, sideWalk: 1.6,
  dodgeTicks: 22, dodgeInvulnStart: 3, dodgeInvulnEnd: 14, dodgeDistance: 1.3,
  backstepTicks: 20, backstepDistance: 1.6,
  maxFirmeza: 100, parryWindow: 5, parryWhiffRecovery: 16, parryStunOnAttacker: 28,
  resonanceSafeTicks: 300, resonanceRiskyTicks: 600,
  style: null,
};

type CharacterInit = Pick<CharacterDefinition, "id" | "displayName" | "trait" | "resonanceActivationId" | "descargaId" | "definitivaId" | "impulsoId"> &
  Partial<CharacterDefinition>;

export function character(init: CharacterInit): CharacterDefinition {
  return { ...CHARACTER_DEFAULTS, actions: [], moves: [], ...init };
}

export function getAction(c: CharacterDefinition, id: string | undefined | null): ActionDefinition | undefined {
  if (!id) return undefined;
  return c.actions.find((a) => a.id === id);
}

/** Acción asignada a un botón y dirección; si no hay variante direccional, la neutral. */
export function resolveMove(c: CharacterDefinition, button: Buttons, direction: DirectionSlot): ActionDefinition | undefined {
  let neutral: MoveBinding | undefined;
  for (const m of c.moves) {
    if (m.button !== button) continue;
    if (m.direction === direction) return getAction(c, m.actionId);
    if (m.direction === "Neutral") neutral = m;
  }
  return neutral ? getAction(c, neutral.actionId) : undefined;
}

/** Comprueba la coherencia de la definición. Devuelve la lista de problemas. */
export function validateCharacter(c: CharacterDefinition): string[] {
  const problems: string[] = [];
  const ids = new Set<string>();
  for (const a of c.actions) {
    if (!a.id) problems.push("Acción sin id");
    else if (ids.has(a.id)) problems.push(`Id duplicado: ${a.id}`);
    else ids.add(a.id);
    if (a.startup < 1) problems.push(`${a.id}: startup debe ser >= 1`);
    if (a.active < 0 || a.recovery < 0) problems.push(`${a.id}: active/recovery negativos`);
    if (a.hits > 1 && a.hitInterval <= 0) problems.push(`${a.id}: multi-impacto sin hitInterval`);
    for (const r of a.cancelInto) if (!getAction(c, r.actionId)) problems.push(`${a.id}: cancelación a acción inexistente ${r.actionId}`);
  }
  for (const m of c.moves) if (!getAction(c, m.actionId)) problems.push(`Movimiento apunta a acción inexistente ${m.actionId}`);
  for (const sys of [c.resonanceActivationId, c.descargaId, c.definitivaId, c.impulsoId]) {
    if (!getAction(c, sys)) problems.push(`Acción de sistema inexistente: ${sys}`);
  }
  return problems;
}

export const bind = (button: Buttons, direction: DirectionSlot, actionId: string): MoveBinding => ({ button, direction, actionId });

export { Btn };
