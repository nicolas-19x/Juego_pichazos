/**
 * Datos de graybox de EJE (equilibrado) y BASTIÓN (pesado).
 * Todos los números son HIPÓTESIS de prototipo (ver docs/COMBAT_DESIGN.md).
 * Port exacto de GrayboxRoster.cs.
 */
import { Btn } from "./core";
import { action, bind, character, HitIntensity, route, routeWhen, type CharacterDefinition } from "./data";


/**
 * Pase de ritmo (28-nov-2026): el creador notó el combate lento. Se acortan las recuperaciones,
 * se acelera el arranque de los ataques pesados y se reducen las pausas de impacto, manteniendo
 * hitstun y blockstun: así hay más ventaja, más enlaces y más fluidez. También se acelera el
 * movimiento. Todos los valores siguen siendo hipótesis de prototipo.
 */
export const PACE = { recovery: 0.78, heavyStartup: 0.88, heavyStartupFrom: 12, hitStop: 0.75, walk: 1.3, dodge: 0.82 };

function applyPace(c: CharacterDefinition): void {
  for (const a of c.actions) {
    if (a.role === "Impulso") continue;
    a.recovery = Math.max(6, Math.round(a.recovery * PACE.recovery));
    if (a.startup >= PACE.heavyStartupFrom) a.startup = Math.round(a.startup * PACE.heavyStartup);
    a.hitStop = Math.max(2, Math.round(a.hitStop * PACE.hitStop));
  }
  c.walkForward *= PACE.walk;
  c.walkBack *= PACE.walk;
  c.sideWalk *= PACE.walk;
  c.dodgeTicks = Math.round(c.dodgeTicks * PACE.dodge);
  c.dodgeInvulnEnd = Math.round(c.dodgeInvulnEnd * PACE.dodge);
  c.backstepTicks = Math.round(c.backstepTicks * PACE.dodge);
}

/** Rutas de combo: sustituye las cancelaciones de cada acción. */
function setRoutes(c: CharacterDefinition, routes: Record<string, ReturnType<typeof route>[]>): void {
  for (const [id, list] of Object.entries(routes)) {
    const a = c.actions.find((x) => x.id === id);
    if (a) a.cancelInto = list;
  }
}

function addSystemActions(c: CharacterDefinition, p: string, resonar: number, descarga: number, definitiva: number, impulso: number): void {
  c.actions.push(
    action({
      id: `${p}_resonar`, displayName: "Resonar", family: "Sistema", intensity: HitIntensity.Media, role: "ResonanciaSegura",
      startup: 10, active: 3, recovery: 14, reach: 0.2, hitHeight: 1.0, hitRadius: 1.4,
      damage: resonar, guardDamage: 10, hitstun: 18, blockstun: 14, pushbackHit: 1.6, pushbackBlock: 1.6, hitStop: 6,
      armorHits: 99, tracking: true, energyGainOnHit: 0, energyGainOnBlock: 0,
    }),
    action({
      id: `${p}_descarga`, displayName: "Descarga", family: "Impacto", intensity: HitIntensity.Fuerte, role: "Descarga",
      startup: 12, active: 4, recovery: 26, reach: 1.5, hitHeight: 1.2, hitRadius: 0.7, lungeDistance: 0.6,
      damage: descarga, guardDamage: 50, hitstun: 30, blockstun: 18, pushbackHit: 2.0, pushbackBlock: 1.2, hitStop: 10,
      causesKnockdown: true, tracking: true, energyGainOnHit: 10,
    }),
    action({
      id: `${p}_definitiva`, displayName: "Definitiva", family: "Definitiva", intensity: HitIntensity.Definitiva, role: "Definitiva",
      startup: 10, active: 6, recovery: 40, reach: 1.8, hitHeight: 1.2, hitRadius: 0.9, lungeDistance: 0.8,
      damage: definitiva, guardDamage: 60, hitstun: 40, blockstun: 20, pushbackHit: 2.5, pushbackBlock: 1.5, hitStop: 14,
      causesKnockdown: true, tracking: true, energyCost: 300, energyGainOnHit: 0, energyGainOnBlock: 0,
    }),
    action({
      id: `${p}_impulso`, displayName: "Impulso", family: "Movilidad", intensity: HitIntensity.Leve, role: "Impulso",
      startup: 2, active: 12, recovery: 2, moveDistance: impulso, damage: 0, tracking: true,
    }),
  );
}

export function createEje(): CharacterDefinition {
  const c = character({
    id: "eje", displayName: "EJE", maxHealth: 1000, bodyRadius: 0.4, bodyHeight: 1.8, weight: 1,
    walkForward: 2.6, walkBack: 2.0, sideWalk: 1.6, trait: "ContrasAmplias",
    resonanceActivationId: "eje_resonar", descargaId: "eje_descarga", definitivaId: "eje_definitiva", impulsoId: "eje_impulso",
  });
  c.actions.push(
    action({
      id: "eje_rapida", displayName: "Golpe rápido", family: "Rapida", intensity: HitIntensity.Leve,
      startup: 6, active: 3, recovery: 10, reach: 1.05, hitHeight: 1.3, hitRadius: 0.4,
      damage: 40, guardDamage: 8, hitstun: 17, blockstun: 12, pushbackHit: 0.4, pushbackBlock: 0.5, hitStop: 4,
      energyGainOnHit: 15, energyGainOnBlock: 6,
      cancelInto: [route(Btn.Rapida, "eje_rapida2"), route(Btn.Fuerte, "eje_fuerte"), route(Btn.Poder, "eje_proyectil")],
    }),
    action({
      id: "eje_rapida2", displayName: "Segundo golpe", family: "Rapida", intensity: HitIntensity.Leve,
      startup: 7, active: 3, recovery: 14, reach: 1.1, hitHeight: 1.2, hitRadius: 0.42,
      damage: 45, guardDamage: 9, hitstun: 18, blockstun: 13, pushbackHit: 0.5, pushbackBlock: 0.6, hitStop: 5,
      energyGainOnHit: 15, energyGainOnBlock: 6,
      cancelInto: [route(Btn.Fuerte, "eje_fuerte"), route(Btn.Fuerte, "eje_lanzador", "Atras", false), route(Btn.Poder, "eje_proyectil")],
    }),
    action({
      id: "eje_fuerte", displayName: "Golpe pesado", family: "Impacto", intensity: HitIntensity.Fuerte,
      startup: 13, active: 4, recovery: 20, reach: 1.3, hitHeight: 1.2, hitRadius: 0.5, lungeDistance: 0.3,
      damage: 95, guardDamage: 22, hitstun: 24, blockstun: 16, pushbackHit: 1.1, pushbackBlock: 0.9, hitStop: 7,
      energyGainOnHit: 30, energyGainOnBlock: 10, cancelInto: [route(Btn.Poder, "eje_proyectil")],
    }),
    action({
      id: "eje_quiebre", displayName: "Quiebre", family: "Quiebre", intensity: HitIntensity.Media,
      startup: 18, active: 3, recovery: 26, reach: 1.0, hitHeight: 1.2, hitRadius: 0.45, lungeDistance: 0.4,
      damage: 70, guardDamage: 0, hitstun: 22, blockstun: 0, pushbackHit: 0.6, hitStop: 8, isBreak: true, energyGainOnHit: 25,
    }),
    action({
      id: "eje_lanzador", displayName: "Lanzador", family: "Aerea", intensity: HitIntensity.Media,
      startup: 11, active: 3, recovery: 24, reach: 1.0, hitHeight: 1.0, hitRadius: 0.45,
      damage: 60, guardDamage: 14, hitstun: 20, blockstun: 14, pushbackHit: 0.2, pushbackBlock: 0.7, hitStop: 6,
      launchVelocity: 6.5, energyGainOnHit: 20, energyGainOnBlock: 8,
      cancelInto: [route(Btn.Rapida, "eje_remate")], cancelGrace: 14,
    }),
    action({
      id: "eje_remate", displayName: "Remate aéreo", family: "Aerea", intensity: HitIntensity.Fuerte,
      startup: 8, active: 5, recovery: 16, reach: 1.1, hitHeight: 1.7, hitRadius: 0.7,
      damage: 55, guardDamage: 10, hitstun: 20, blockstun: 12, pushbackHit: 1.2, pushbackBlock: 0.6, hitStop: 7,
      causesKnockdown: true, energyGainOnHit: 20,
    }),
    action({
      id: "eje_proyectil", displayName: "Esfera", family: "Energia", intensity: HitIntensity.Media,
      startup: 14, active: 1, recovery: 22,
      damage: 60, guardDamage: 15, hitstun: 20, blockstun: 14, pushbackHit: 0.8, pushbackBlock: 0.6, hitStop: 5,
      energyGainOnHit: 15, energyGainOnBlock: 5,
      projectile: { speed: 9, lifetimeTicks: 70, radius: 0.35, height: 1.2 },
    }),
    action({
      id: "eje_asalto", displayName: "Asalto resonante", family: "Comprometida", intensity: HitIntensity.Fuerte,
      startup: 15, active: 4, recovery: 22, reach: 1.2, hitHeight: 1.2, hitRadius: 0.5, lungeDistance: 1.8,
      damage: 80, guardDamage: 20, hitstun: 24, blockstun: 12, pushbackHit: 1.0, pushbackBlock: 0.4, hitStop: 7,
      tracking: true, activatesResonanceOnHit: true, energyGainOnHit: 25,
    }),
    action({
      id: "eje_giro", displayName: "Giro de contención", family: "Area", intensity: HitIntensity.Media,
      startup: 9, active: 6, recovery: 18, reach: 0.3, hitHeight: 1.0, hitRadius: 1.25,
      damage: 50, guardDamage: 12, hitstun: 20, blockstun: 12, pushbackHit: 1.0, pushbackBlock: 0.8, hitStop: 5,
      tracking: true, energyGainOnHit: 15,
    }),
  );
  addSystemActions(c, "eje", 30, 140, 300, 2.6);
  c.moves.push(
    bind(Btn.Rapida, "Neutral", "eje_rapida"),
    bind(Btn.Fuerte, "Neutral", "eje_fuerte"),
    bind(Btn.Fuerte, "Adelante", "eje_quiebre"),
    bind(Btn.Fuerte, "Atras", "eje_lanzador"),
    bind(Btn.Poder, "Neutral", "eje_proyectil"),
    bind(Btn.Poder, "Adelante", "eje_asalto"),
    bind(Btn.Poder, "Atras", "eje_giro"),
  );

  // Tercer golpe de la cadena: patada frontal que derriba (remate de la cadena básica).
  c.actions.push(action({
    id: "eje_rapida3", displayName: "Patada frontal", family: "Impacto", intensity: HitIntensity.Media,
    startup: 8, active: 3, recovery: 18, reach: 1.0, hitHeight: 1.05, hitRadius: 0.45, lungeDistance: 0.25,
    damage: 60, guardDamage: 12, hitstun: 22, blockstun: 14, pushbackHit: 1.3, pushbackBlock: 0.8, hitStop: 6,
    causesKnockdown: true, energyGainOnHit: 20, energyGainOnBlock: 8,
  }));
  setRoutes(c, {
    eje_rapida: [route(Btn.Rapida, "eje_rapida2"), route(Btn.Fuerte, "eje_lanzador", "Atras", false), route(Btn.Fuerte, "eje_fuerte"), route(Btn.Poder, "eje_asalto", "Adelante", false), route(Btn.Poder, "eje_proyectil")],
    eje_rapida2: [route(Btn.Rapida, "eje_rapida3"), route(Btn.Fuerte, "eje_lanzador", "Atras", false), route(Btn.Fuerte, "eje_fuerte"), route(Btn.Poder, "eje_giro", "Atras", false), route(Btn.Poder, "eje_asalto", "Adelante", false), route(Btn.Poder, "eje_proyectil")],
    eje_rapida3: [route(Btn.Poder, "eje_asalto", "Adelante", false), route(Btn.Poder, "eje_proyectil")],
    eje_fuerte: [route(Btn.Poder, "eje_giro", "Atras", false), route(Btn.Poder, "eje_asalto", "Adelante", false), route(Btn.Poder, "eje_proyectil")],
    eje_lanzador: [route(Btn.Rapida, "eje_remate"), route(Btn.Fuerte, "eje_remate"), route(Btn.Poder, "eje_proyectil")],
    eje_quiebre: [route(Btn.Rapida, "eje_rapida"), route(Btn.Fuerte, "eje_lanzador", "Atras", false)],
    eje_giro: [route(Btn.Poder, "eje_asalto", "Adelante", false)],
  });
  applyPace(c);
  return c;
}

export function createBastion(): CharacterDefinition {
  const c = character({
    id: "bastion", displayName: "BASTIÓN", maxHealth: 1150, bodyRadius: 0.5, bodyHeight: 2.0, weight: 1.3,
    walkForward: 2.0, walkBack: 1.5, sideWalk: 1.2,
    dodgeTicks: 26, dodgeInvulnStart: 4, dodgeInvulnEnd: 14, dodgeDistance: 1.1,
    backstepTicks: 24, backstepDistance: 1.3, maxFirmeza: 130, parryWindow: 4, trait: "ArmaduraPesada",
    resonanceActivationId: "bastion_resonar", descargaId: "bastion_descarga", definitivaId: "bastion_definitiva", impulsoId: "bastion_impulso",
  });
  c.actions.push(
    action({
      id: "bastion_rapida", displayName: "Golpe corto", family: "Rapida", intensity: HitIntensity.Leve,
      startup: 8, active: 3, recovery: 13, reach: 1.15, hitHeight: 1.4, hitRadius: 0.45,
      damage: 50, guardDamage: 10, hitstun: 18, blockstun: 13, pushbackHit: 0.5, pushbackBlock: 0.6, hitStop: 5,
      energyGainOnHit: 15, energyGainOnBlock: 6,
      cancelInto: [route(Btn.Fuerte, "bastion_fuerte"), route(Btn.Fuerte, "bastion_lanzador", "Atras", false), route(Btn.Poder, "bastion_onda")],
    }),
    action({
      id: "bastion_fuerte", displayName: "Mazazo", family: "Impacto", intensity: HitIntensity.Fuerte,
      startup: 17, active: 5, recovery: 24, reach: 1.5, hitHeight: 1.3, hitRadius: 0.6, lungeDistance: 0.3,
      damage: 130, guardDamage: 32, hitstun: 26, blockstun: 18, pushbackHit: 1.4, pushbackBlock: 1.1, hitStop: 9,
      armorHits: 1, energyGainOnHit: 35, energyGainOnBlock: 12,
    }),
    action({
      id: "bastion_quiebre", displayName: "Quiebre pesado", family: "Quiebre", intensity: HitIntensity.Fuerte,
      startup: 20, active: 4, recovery: 28, reach: 1.15, hitHeight: 1.2, hitRadius: 0.5, lungeDistance: 0.5,
      damage: 90, guardDamage: 0, hitstun: 24, pushbackHit: 0.8, hitStop: 10, isBreak: true, causesKnockdown: true, energyGainOnHit: 30,
    }),
    action({
      id: "bastion_lanzador", displayName: "Lanzador pesado", family: "Aerea", intensity: HitIntensity.Fuerte,
      startup: 14, active: 4, recovery: 28, reach: 1.1, hitHeight: 1.1, hitRadius: 0.5,
      damage: 75, guardDamage: 18, hitstun: 22, blockstun: 16, pushbackHit: 0.2, pushbackBlock: 0.9, hitStop: 8,
      launchVelocity: 7, energyGainOnHit: 25, energyGainOnBlock: 8,
      cancelInto: [route(Btn.Fuerte, "bastion_remate")], cancelGrace: 14,
    }),
    action({
      id: "bastion_remate", displayName: "Martillo aéreo", family: "Aerea", intensity: HitIntensity.Fuerte,
      startup: 12, active: 5, recovery: 22, reach: 1.2, hitHeight: 1.9, hitRadius: 0.75,
      damage: 75, guardDamage: 14, hitstun: 22, blockstun: 14, pushbackHit: 1.4, pushbackBlock: 0.7, hitStop: 9,
      causesKnockdown: true, energyGainOnHit: 25,
    }),
    action({
      id: "bastion_onda", displayName: "Onda sísmica", family: "Area", intensity: HitIntensity.Media,
      startup: 16, active: 5, recovery: 26, reach: 1.7, hitHeight: 0.4, hitRadius: 1.1,
      damage: 70, guardDamage: 18, hitstun: 22, blockstun: 14, pushbackHit: 1.0, pushbackBlock: 0.8, hitStop: 6,
      tracking: true, energyGainOnHit: 20, energyGainOnBlock: 8,
    }),
    action({
      id: "bastion_embestida", displayName: "Embestida resonante", family: "Comprometida", intensity: HitIntensity.Fuerte,
      startup: 16, active: 8, recovery: 26, reach: 1.0, hitHeight: 1.2, hitRadius: 0.6, lungeDistance: 3.0,
      damage: 90, guardDamage: 25, hitstun: 26, blockstun: 12, pushbackHit: 1.3, pushbackBlock: 0.4, hitStop: 8,
      armorHits: 1, activatesResonanceOnHit: true, energyGainOnHit: 30,
    }),
    action({
      id: "bastion_pisoton", displayName: "Pisotón", family: "Area", intensity: HitIntensity.Media,
      startup: 10, active: 3, recovery: 20, reach: 0.2, hitHeight: 0.5, hitRadius: 1.15,
      damage: 45, guardDamage: 12, hitstun: 18, blockstun: 12, pushbackHit: 1.8, pushbackBlock: 1.5, hitStop: 6,
      tracking: true, energyGainOnHit: 15,
    }),
  );
  addSystemActions(c, "bastion", 40, 160, 320, 2.2);
  c.moves.push(
    bind(Btn.Rapida, "Neutral", "bastion_rapida"),
    bind(Btn.Fuerte, "Neutral", "bastion_fuerte"),
    bind(Btn.Fuerte, "Adelante", "bastion_quiebre"),
    bind(Btn.Fuerte, "Atras", "bastion_lanzador"),
    bind(Btn.Poder, "Neutral", "bastion_onda"),
    bind(Btn.Poder, "Adelante", "bastion_embestida"),
    bind(Btn.Poder, "Atras", "bastion_pisoton"),
  );

  // Segundo golpe de la cadena: revés con la mano trasera.
  c.actions.push(action({
    id: "bastion_rapida2", displayName: "Revés", family: "Rapida", intensity: HitIntensity.Media,
    startup: 9, active: 3, recovery: 16, reach: 1.2, hitHeight: 1.4, hitRadius: 0.5,
    damage: 55, guardDamage: 12, hitstun: 19, blockstun: 14, pushbackHit: 0.6, pushbackBlock: 0.7, hitStop: 6,
    energyGainOnHit: 18, energyGainOnBlock: 7,
  }));
  setRoutes(c, {
    bastion_rapida: [route(Btn.Rapida, "bastion_rapida2"), route(Btn.Fuerte, "bastion_lanzador", "Atras", false), route(Btn.Fuerte, "bastion_fuerte"), route(Btn.Poder, "bastion_embestida", "Adelante", false), route(Btn.Poder, "bastion_onda")],
    bastion_rapida2: [route(Btn.Fuerte, "bastion_lanzador", "Atras", false), route(Btn.Fuerte, "bastion_fuerte"), route(Btn.Poder, "bastion_pisoton", "Atras", false), route(Btn.Poder, "bastion_embestida", "Adelante", false), route(Btn.Poder, "bastion_onda")],
    bastion_fuerte: [route(Btn.Poder, "bastion_embestida", "Adelante", false), route(Btn.Poder, "bastion_onda")],
    bastion_lanzador: [route(Btn.Fuerte, "bastion_remate"), route(Btn.Rapida, "bastion_remate")],
    bastion_quiebre: [route(Btn.Rapida, "bastion_rapida"), route(Btn.Fuerte, "bastion_fuerte")],
    bastion_pisoton: [route(Btn.Rapida, "bastion_rapida")],
  });
  applyPace(c);
  return c;
}

/**
 * NICO: personaje con cuerpo escaneado que pelea con una raqueta de tenis de mesa cargada de energía.
 * Frame data base de EJE (complexión parecida) con identificadores propios; la pala le da algo más de
 * alcance en los golpes de raqueta. Algo más ágil y con algo menos de vida.
 */
export function createNico(): CharacterDefinition {
  const c = JSON.parse(JSON.stringify(createEje()).replace(/"eje_/g, '"nico_')) as CharacterDefinition;
  c.id = "nico";
  c.displayName = "NICO";
  c.maxHealth = 960;
  c.walkForward *= 1.06;
  c.sideWalk *= 1.06;
  const names: Record<string, string> = {
    nico_rapida: "Revés rápido", nico_rapida2: "Drive", nico_rapida3: "Patada frontal", nico_fuerte: "Smash",
    nico_quiebre: "Cortado", nico_lanzador: "Topspin", nico_remate: "Remate aéreo", nico_proyectil: "Saque de fuego",
    nico_asalto: "Embestida de revés", nico_giro: "Giro de raqueta", nico_resonar: "Raqueta al cielo",
    nico_descarga: "Smash relámpago", nico_definitiva: "Supernova", nico_impulso: "Impulso",
  };
  // Alcance extra de la pala (m) en los golpes de raqueta.
  const paddle: Record<string, number> = { nico_rapida: 0.1, nico_rapida2: 0.1, nico_fuerte: 0.05, nico_quiebre: 0.08, nico_lanzador: 0.08, nico_asalto: 0.06, nico_giro: 0.15 };
  // ---- Combate v2: estilo fijo "Pala de Fuego" (presión ágil con ritmo). docs/COMBATE_V2.md §6.
  c.maxFirmeza = 95;
  c.style = {
    kind: "ritmo", gaugeName: "Calor", burstName: "Pala ardiente", burstTicks: 360,
    responseId: "nico_devolucion", remateId: "nico_punto", perfectDodgeWindow: 6, perfectDodgeStun: 18,
  };
  c.actions.push(
    action({
      id: "nico_devolucion", displayName: "Devolución", family: "Impacto", intensity: HitIntensity.Fuerte,
      startup: 4, active: 3, recovery: 14, reach: 1.1, hitHeight: 1.3, hitRadius: 0.5,
      damage: 70, guardDamage: 16, structureDamage: 30, hitstun: 26, blockstun: 14, pushbackHit: 0.9, pushbackBlock: 0.7, hitStop: 8,
      reaction: "giro", energyGainOnHit: 25, cancelGrace: 12,
      cancelInto: [route(Btn.Rapida, "nico_rapida2"), route(Btn.Poder, "nico_asalto", "Adelante", false), route(Btn.Poder, "nico_proyectil")],
    }),
    action({
      id: "nico_punto", displayName: "Punto de partido", family: "Definitiva", intensity: HitIntensity.Fuerte,
      startup: 6, active: 32, recovery: 22, reach: 1.0, hitHeight: 1.2, hitRadius: 0.75, hits: 4, hitInterval: 9,
      damage: 46, guardDamage: 0, structureDamage: 0, hitstun: 30, blockstun: 10, pushbackHit: 0.15, pushbackBlock: 0.3, hitStop: 6,
      tracking: true, finalLaunch: 7.5, invulnerable: true, energyGainOnHit: 8, reaction: "fuerte",
    }),
  );
  for (const a of c.actions) {
    if (names[a.id]) a.displayName = names[a.id];
    if (paddle[a.id]) a.reach += paddle[a.id];
    if (a.id === "nico_giro") a.hitRadius += paddle[a.id];
    // La pelota del saque: más pequeña y más rápida que la esfera de EJE.
    if (a.projectile) a.projectile = { ...a.projectile, speed: 11, radius: 0.26, height: 1.3 };
  }
  // Rutas por situación: esperar un instante da otra continuación; con el rival en el aire, el smash aéreo.
  const add = (id: string, ...r: ReturnType<typeof route>[]) => c.actions.find((a) => a.id === id)?.cancelInto.push(...r);
  add("nico_rapida", routeWhen(Btn.Rapida, "nico_quiebre", "pausa"), routeWhen(Btn.Fuerte, "nico_remate", "aire"));
  add("nico_rapida2", routeWhen(Btn.Rapida, "nico_lanzador", "pausa"), routeWhen(Btn.Fuerte, "nico_remate", "aire"));
  add("nico_fuerte", routeWhen(Btn.Rapida, "nico_rapida", "pausa"));
  return c;
}

/**
 * ARIANA: "Danza de Oro". Estilo propio, distinto de NICO: palmas abiertas, giros de vals y magia de
 * luz dorada (sin patadas: el vestido de gala las impediría). Golpes rápidos y de largo alcance gracias
 * a la luz, combos que fluyen entre giros, multi-impacto en el remolino, un cristal como proyectil y
 * más movilidad lateral; a cambio, menos vida y menos Firmeza.
 */
export function createAriana(): CharacterDefinition {
  const c = character({
    id: "ariana", displayName: "ARIANA", maxHealth: 930, bodyRadius: 0.38, bodyHeight: 1.66, weight: 0.9,
    walkForward: 2.7, walkBack: 2.25, sideWalk: 2.0,
    dodgeTicks: 20, dodgeInvulnStart: 2, dodgeInvulnEnd: 14, dodgeDistance: 1.5,
    backstepTicks: 19, backstepDistance: 1.8, maxFirmeza: 90, parryWindow: 6, trait: "ContrasAmplias",
    resonanceActivationId: "ariana_resonar", descargaId: "ariana_descarga", definitivaId: "ariana_definitiva", impulsoId: "ariana_impulso",
  });
  c.actions.push(
    action({
      id: "ariana_rapida", displayName: "Palma de seda", family: "Rapida", intensity: HitIntensity.Leve,
      startup: 5, active: 3, recovery: 11, reach: 1.0, hitHeight: 1.3, hitRadius: 0.42,
      damage: 36, guardDamage: 8, hitstun: 17, blockstun: 12, pushbackHit: 0.4, pushbackBlock: 0.5, hitStop: 4,
      energyGainOnHit: 15, energyGainOnBlock: 6,
    }),
    action({
      id: "ariana_rapida2", displayName: "Abanico", family: "Rapida", intensity: HitIntensity.Leve,
      startup: 6, active: 4, recovery: 13, reach: 1.05, hitHeight: 1.25, hitRadius: 0.5,
      damage: 40, guardDamage: 9, hitstun: 18, blockstun: 13, pushbackHit: 0.5, pushbackBlock: 0.6, hitStop: 5,
      energyGainOnHit: 15, energyGainOnBlock: 6,
    }),
    action({
      id: "ariana_rapida3", displayName: "Pirueta de luz", family: "Impacto", intensity: HitIntensity.Media,
      startup: 10, active: 4, recovery: 18, reach: 1.05, hitHeight: 1.2, hitRadius: 0.5, lungeDistance: 0.35,
      damage: 62, guardDamage: 14, hitstun: 22, blockstun: 14, pushbackHit: 1.4, pushbackBlock: 0.8, hitStop: 7,
      causesKnockdown: true, energyGainOnHit: 20, energyGainOnBlock: 8,
    }),
    action({
      id: "ariana_fuerte", displayName: "Lanza de luz", family: "Impacto", intensity: HitIntensity.Fuerte,
      startup: 14, active: 4, recovery: 20, reach: 1.35, hitHeight: 1.25, hitRadius: 0.5, lungeDistance: 0.4,
      damage: 90, guardDamage: 22, hitstun: 24, blockstun: 16, pushbackHit: 1.2, pushbackBlock: 0.9, hitStop: 8,
      energyGainOnHit: 30, energyGainOnBlock: 10,
    }),
    action({
      id: "ariana_quiebre", displayName: "Estrella fugaz", family: "Quiebre", intensity: HitIntensity.Media,
      startup: 17, active: 3, recovery: 25, reach: 1.05, hitHeight: 1.15, hitRadius: 0.5, lungeDistance: 0.45,
      damage: 65, guardDamage: 0, hitstun: 22, blockstun: 0, pushbackHit: 0.7, hitStop: 8, isBreak: true, energyGainOnHit: 25,
    }),
    action({
      id: "ariana_lanzador", displayName: "Ascensión", family: "Aerea", intensity: HitIntensity.Media,
      startup: 11, active: 4, recovery: 23, reach: 0.95, hitHeight: 1.1, hitRadius: 0.5,
      damage: 55, guardDamage: 14, hitstun: 20, blockstun: 14, pushbackHit: 0.2, pushbackBlock: 0.7, hitStop: 6,
      launchVelocity: 6.8, energyGainOnHit: 20, energyGainOnBlock: 8, cancelGrace: 14,
    }),
    action({
      id: "ariana_remate", displayName: "Corona de estrellas", family: "Aerea", intensity: HitIntensity.Fuerte,
      startup: 8, active: 6, recovery: 16, reach: 1.05, hitHeight: 1.6, hitRadius: 0.75,
      damage: 52, guardDamage: 10, hitstun: 20, blockstun: 12, pushbackHit: 1.3, pushbackBlock: 0.6, hitStop: 7,
      causesKnockdown: true, energyGainOnHit: 20,
    }),
    action({
      id: "ariana_proyectil", displayName: "Diamante", family: "Energia", intensity: HitIntensity.Media,
      startup: 12, active: 1, recovery: 20,
      damage: 50, guardDamage: 14, hitstun: 19, blockstun: 13, pushbackHit: 0.7, pushbackBlock: 0.6, hitStop: 5,
      energyGainOnHit: 15, energyGainOnBlock: 5,
      projectile: { speed: 12.5, lifetimeTicks: 60, radius: 0.3, height: 1.35 },
    }),
    action({
      id: "ariana_asalto", displayName: "Vals", family: "Comprometida", intensity: HitIntensity.Fuerte,
      startup: 14, active: 4, recovery: 21, reach: 1.15, hitHeight: 1.25, hitRadius: 0.5, lungeDistance: 2.0,
      damage: 76, guardDamage: 20, hitstun: 24, blockstun: 12, pushbackHit: 1.0, pushbackBlock: 0.4, hitStop: 7,
      tracking: true, activatesResonanceOnHit: true, energyGainOnHit: 25,
    }),
    action({
      id: "ariana_giro", displayName: "Remolino dorado", family: "Area", intensity: HitIntensity.Media,
      startup: 9, active: 12, recovery: 18, reach: 0.25, hitHeight: 1.1, hitRadius: 1.35, hits: 3, hitInterval: 4,
      damage: 22, guardDamage: 6, hitstun: 16, blockstun: 10, pushbackHit: 0.5, pushbackBlock: 0.5, hitStop: 3,
      tracking: true, energyGainOnHit: 8,
    }),
  );
  addSystemActions(c, "ariana", 30, 135, 300, 3.0);
  c.moves.push(
    bind(Btn.Rapida, "Neutral", "ariana_rapida"),
    bind(Btn.Fuerte, "Neutral", "ariana_fuerte"),
    bind(Btn.Fuerte, "Adelante", "ariana_quiebre"),
    bind(Btn.Fuerte, "Atras", "ariana_lanzador"),
    bind(Btn.Poder, "Neutral", "ariana_proyectil"),
    bind(Btn.Poder, "Adelante", "ariana_asalto"),
    bind(Btn.Poder, "Atras", "ariana_giro"),
  );
  // Combos que fluyen: palma → abanico → pirueta; los giros enlazan con el cristal y el vals.
  // ---- Combate v2: estilo fijo "Danza de Oro" (técnica: esquiva, contra y eco). docs/COMBATE_V2.md §6.
  c.style = {
    kind: "eco", gaugeName: "Gracia", burstName: "Eco dorado", burstTicks: 360,
    responseId: "ariana_reverencia", remateId: "ariana_ultimo_vals", perfectDodgeWindow: 10, perfectDodgeStun: 26,
  };
  c.actions.push(
    action({
      id: "ariana_reverencia", displayName: "Reverencia", family: "Aerea", intensity: HitIntensity.Media,
      startup: 6, active: 4, recovery: 18, reach: 1.05, hitHeight: 1.2, hitRadius: 0.5,
      damage: 60, guardDamage: 14, structureDamage: 25, hitstun: 22, blockstun: 14, pushbackHit: 0.3, pushbackBlock: 0.7, hitStop: 7,
      launchVelocity: 6.2, cancelGrace: 16, energyGainOnHit: 25, reaction: "giro",
    }),
    action({
      id: "ariana_ultimo_vals", displayName: "Último vals", family: "Definitiva", intensity: HitIntensity.Fuerte,
      startup: 6, active: 30, recovery: 22, reach: 0.95, hitHeight: 1.2, hitRadius: 0.8, hits: 4, hitInterval: 8,
      damage: 44, guardDamage: 0, structureDamage: 0, hitstun: 30, blockstun: 10, pushbackHit: 0.15, pushbackBlock: 0.3, hitStop: 6,
      tracking: true, finalLaunch: 7.5, invulnerable: true, energyGainOnHit: 8, reaction: "fuerte",
    }),
  );
  setRoutes(c, {
    ariana_reverencia: [route(Btn.Rapida, "ariana_remate"), route(Btn.Fuerte, "ariana_remate"), route(Btn.Poder, "ariana_proyectil")],
    ariana_rapida: [routeWhen(Btn.Rapida, "ariana_lanzador", "pausa"), routeWhen(Btn.Fuerte, "ariana_remate", "aire"), route(Btn.Rapida, "ariana_rapida2"), route(Btn.Fuerte, "ariana_lanzador", "Atras", false), route(Btn.Fuerte, "ariana_fuerte"), route(Btn.Poder, "ariana_giro", "Atras", false), route(Btn.Poder, "ariana_proyectil")],
    ariana_rapida2: [routeWhen(Btn.Rapida, "ariana_quiebre", "pausa"), routeWhen(Btn.Fuerte, "ariana_remate", "aire"), route(Btn.Rapida, "ariana_rapida3"), route(Btn.Fuerte, "ariana_lanzador", "Atras", false), route(Btn.Fuerte, "ariana_fuerte"), route(Btn.Poder, "ariana_asalto", "Adelante", false), route(Btn.Poder, "ariana_proyectil")],
    ariana_rapida3: [route(Btn.Poder, "ariana_proyectil"), route(Btn.Poder, "ariana_asalto", "Adelante", false)],
    ariana_fuerte: [route(Btn.Poder, "ariana_proyectil"), route(Btn.Poder, "ariana_giro", "Atras", false)],
    ariana_lanzador: [route(Btn.Rapida, "ariana_remate"), route(Btn.Fuerte, "ariana_remate"), route(Btn.Poder, "ariana_proyectil")],
    ariana_quiebre: [route(Btn.Rapida, "ariana_rapida"), route(Btn.Fuerte, "ariana_lanzador", "Atras", false)],
    ariana_giro: [route(Btn.Poder, "ariana_proyectil"), route(Btn.Poder, "ariana_asalto", "Adelante", false)],
  });
  applyPace(c);
  for (const a of c.actions) {
    if (a.id === "ariana_resonar") a.displayName = "Coronación";
    if (a.id === "ariana_descarga") a.displayName = "Rayo dorado";
    if (a.id === "ariana_definitiva") a.displayName = "Gran vals";
    if (a.id === "ariana_impulso") a.displayName = "Deslizamiento";
  }
  return c;
}

/** Personajes jugables. EJE y BASTIÓN quedan solo como datos de prueba de la simulación. */
export const CHARACTER_IDS = ["nico", "ariana"] as const;

export const createCharacter = (id: string): CharacterDefinition =>
  id === "ariana" ? createAriana() : id === "bastion" ? createBastion() : id === "eje" ? createEje() : createNico();
