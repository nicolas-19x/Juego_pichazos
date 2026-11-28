/**
 * Orquestador del graybox: bucle de paso fijo (60 ticks/s) con interpolación, eventos de la
 * simulación hacia efectos, física secundaria, sonido, cámara y HUD; teclas de herramientas;
 * y ganchos para las pruebas automáticas (window.__umbral).
 */
import { Color3, Matrix, Vector3, type AbstractEngine, type Mesh, type Scene } from "@babylonjs/core";
import { fadeOccluders } from "../render/occlusion";
import { CAMERA_MODES, type CameraMode } from "../sim/camera";
import { CombatClock, emptyInput, type InputFrame } from "../sim/core";
import { CpuBrain, DIFFICULTIES, DUMMY_MODES, type CpuDifficulty } from "../sim/cpu";
import { HitIntensity } from "../sim/data";
import { MatchSimulation } from "../sim/match";
import { Vec2 } from "../sim/math";
import { CHARACTER_IDS, createCharacter } from "../sim/roster";
import { defaultConfig, type CombatEvent } from "../sim/state";
import { Sfx } from "../audio/sfx";
import { CameraView } from "../camera/view";
import { SkinnedRig } from "../fighters/skinned";
import { FighterView } from "../fighters/view";
import { Effects } from "../fx/effects";
import { InputManager } from "../input/input";
import { PHYSICS_QUALITY, PhysicsWorld } from "../physics/world";
import { buildArenaVisual, setupLighting, type QualityLevel, type SceneBundle } from "../render/scene";
import { Hud } from "../ui/hud";
import { Menu, type MatchMode, type MatchSetup } from "../ui/menu";
import { toWorld, toWorld3 } from "./coords";

const P_COLORS = [new Color3(0.25, 0.55, 1), new Color3(1, 0.5, 0.2)];
const MATCHUPS: [string, string][] = [["nico", "ariana"], ["ariana", "nico"], ["ariana", "ariana"], ["nico", "nico"]];
const CAMERA_LABEL: Record<CameraMode, string> = { Lateral25D: "Cámara A · 2.5D", DioramaEjeDuelo: "Cámara B · diorama", ArenaLibre: "Cámara C · libre" };

export interface GameOptions {
  quality: QualityLevel;
  camera: CameraMode;
  training: boolean;
  /** CPU contra CPU (pruebas automáticas y demostración). */
  autoplay: boolean;
  seed: number;
  renderer: string;
  /** Mostrar el menú de inicio (con una demostración CPU contra CPU de fondo). */
  menu: boolean;
}

export class Game {
  readonly sim: { current: MatchSimulation };
  private readonly clock = new CombatClock();
  private readonly input: InputManager;
  private readonly camera: CameraView;
  private readonly bundle: SceneBundle;
  private readonly physics: PhysicsWorld;
  private readonly fx: Effects;
  private readonly sfx = new Sfx();
  private readonly hud: Hud;
  private readonly cpu: [CpuBrain, CpuBrain];
  private views: FighterView[] = [];
  private matchup = 0;
  private chars: [string, string] = ["nico", "ariana"];
  /** Modo actual: "demo" = fondo del menú de inicio; "free" = arranque directo por URL (herramientas). */
  private mode: MatchMode | "demo" | "free" = "free";
  private readonly menu: Menu;
  private matchSerial = 0;
  private training: boolean;
  private p2Cpu = true;
  private p1Cpu: boolean;
  private paused = false;
  private showHitboxes = false;
  private showPanel = true;
  private showHelp = true;
  private quality: QualityLevel;
  private readonly history: { forward: number; lateral: number; held: number; ticks: number }[] = [];
  private lastHitDir = [new Vector3(1, 0, 0), new Vector3(-1, 0, 0)];
  private lastHitStrength = [1, 1];
  /** Contadores para pruebas automáticas. */
  readonly counters = { structureBreaks: 0, remates: 0, perfectDodges: 0, responses: 0, beats: 0, exMoves: 0, bursts: 0, echoes: 0, hits: 0, blocks: 0, parries: 0, guardBreaks: 0, resonances: 0, kos: 0, wallSlams: 0, rounds: 0, matches: 0, ticks: 0 };
  readonly eventLog: string[] = [];

  constructor(private readonly engine: AbstractEngine, private readonly scene: Scene, havok: unknown, private readonly hudRoot: HTMLElement, private readonly opts: GameOptions) {
    this.quality = opts.quality;
    this.training = opts.training;
    this.p1Cpu = opts.autoplay;
    this.camera = new CameraView(scene);
    this.camera.setMode(opts.camera);
    this.bundle = setupLighting(scene, this.camera.camera, opts.quality);
    const radius = defaultConfig().rules.arenaRadius;
    this.occluders = buildArenaVisual(scene, radius, this.bundle.shadows);
    this.physics = new PhysicsWorld(scene, havok, this.bundle.shadows, PHYSICS_QUALITY[opts.quality]);
    this.physics.buildStatic(radius);
    this.physics.buildProps(radius);
    this.physics.addFighterProxy(0.4, 1.8);
    this.physics.addFighterProxy(0.5, 2.0);
    this.physics.addCape(0, new Color3(0.15, 0.3, 0.75), 0.5);
    this.physics.addCape(1, new Color3(0.75, 0.3, 0.1), 0.65);
    this.fx = new Effects(scene);
    this.hud = new Hud(hudRoot);
    this.cpu = [new CpuBrain("Normal", opts.seed * 2 + 1), new CpuBrain("Normal", opts.seed * 2 + 2)];
    this.input = new InputManager(window);
    this.input.onFirstInteraction = () => this.sfx.unlock();
    this.input.onHotkey = (code) => this.hotkey(code);
    this.input.onDevicesChanged = ({ connected, id }) => {
      const name = id.replace(/\(.*?\)/g, "").trim() || "mando";
      if (connected !== null) this.hud.showToast(connected ? `Mando conectado: ${name}` : "Mando desconectado", 2);
      this.updateHelp();
      this.menu.refresh();
    };
    this.input.assign("single");
    const BLURBS: Record<string, string> = {
      nico: "Tenis de mesa con poderes: revés, drive, smash y saque de fuego con su raqueta.",
      ariana: "Danza de Oro: palmas de luz, piruetas y un cristal de la tiara. Rápida y elegante.",
    };
    const chars = CHARACTER_IDS.map((id) => ({ id, name: createCharacter(id).displayName, blurb: BLURBS[id] }));
    this.menu = new Menu(document.body, this.input, {
      start: (setup) => this.startMatch(setup),
      resume: () => this.resume(),
      rematch: () => this.rematch(),
      toTitle: () => this.toTitle(),
    }, chars);
    this.sim = { current: this.newSim() };
    this.spawnViews();
    this.updateHelp();
    if (opts.menu) this.toTitle();
  }

  // ------------------------------------------------------------------ Modos y menús

  /** Empieza una partida desde el menú (versus CPU, versus 2 jugadores o entrenamiento). */
  startMatch(setup: MatchSetup): void {
    this.mode = setup.mode;
    this.chars = [setup.p1, setup.p2];
    this.training = setup.mode === "training";
    this.p1Cpu = false;
    this.p2Cpu = setup.mode !== "versus";
    for (const c of this.cpu) {
      c.difficulty = setup.difficulty;
      c.mode = "Cpu";
    }
    if (setup.mode === "training") this.cpu[1].mode = "Quieto";
    this.input.assign(setup.mode === "versus" ? "versus" : "single");
    this.showHelp = setup.mode !== "cpu";
    this.showPanel = setup.mode === "training";
    this.paused = false;
    this.menu.hide();
    this.sfx.setDucked(false);
    this.newMatch();
    this.updateHelp();
    this.hud.showToast(setup.mode === "versus" ? "JUGADOR 1 vs JUGADOR 2" : setup.mode === "training" ? "ENTRENAMIENTO" : `VS CPU · ${setup.difficulty}`);
  }

  /** Menú de inicio con una demostración CPU contra CPU de fondo. */
  toTitle(): void {
    this.mode = "demo";
    this.training = false;
    this.p1Cpu = true;
    this.p2Cpu = true;
    for (const c of this.cpu) {
      c.mode = "Cpu";
      c.difficulty = "Normal";
    }
    this.showHelp = false;
    this.showPanel = false;
    this.paused = false;
    const pick = () => CHARACTER_IDS[Math.floor(Math.random() * CHARACTER_IDS.length)];
    const a = pick();
    let b = pick();
    while (b === a) b = pick();
    this.chars = [a, b];
    this.newMatch();
    this.sfx.setDucked(true);
    this.menu.showTitle();
  }

  private resume(): void {
    this.paused = false;
    this.menu.hide();
    this.input.clearPressed();
  }

  private rematch(): void {
    this.paused = false;
    this.menu.hide();
    this.newMatch();
  }

  private openPause(): void {
    if (this.mode === "demo" || this.menu.visible) return;
    this.paused = true;
    this.menu.showPause();
  }

  /** Ayuda en pantalla según los dispositivos asignados. */
  private updateHelp(): void {
    const p1 = this.input.describe(0).join("<br>");
    const p2 = this.p2Cpu ? "CPU" : this.input.describe(1).join("<br>");
    const tools = this.mode === "versus" || this.mode === "cpu"
      ? "Esc/P/Start pausa · R reiniciar · H ocultar ayuda · Tab panel"
      : "1/2/3 cámara · 4 hitboxes · 5 CPU/humano · 6 dificultad · 7 muñeco · 8 versus/entrenamiento<br>9 telemetría · 0 sacudida · Q calidad · G física · C enfrentamiento · R reiniciar · Esc/P pausa · Tab panel · H ayuda";
    this.hud.setHelp(`<b>Controles</b> (H oculta)<br><b>P1</b> ${p1}<br><b>P2</b> ${p2}<br>
      Adelante/atrás + botón = variante · Fuerte adelante = Quiebre · Fuerte atrás = Lanzador<br>
      Fuerte+Poder: Resonancia (1/ronda); dentro: Descarga, o Definitiva con 3 segmentos<br>
      Guardia+Esquiva recibiendo: Liberación · Poder+Esquiva en Resonancia: Impulso<br>
      <b>Combate v2</b> · Esquiva justo antes del golpe = <b>esquiva perfecta</b> · tras ella o una contra, Rápida = <b>respuesta</b><br>
      Especial (Poder) tras un golpe que conecta = <b>EX</b> (1 segmento) · pausa breve antes del botón = otra continuación<br>
      Estructura del rival a cero → <b>Fuerte cerca = REMATE</b> · NICO: encadena al final del golpe = <b>a tiempo</b> · ARIANA: Gracia llena = <b>eco</b><br>
      <b>Herramientas</b> <span class="dim">(las teclas asignadas a un jugador no las activan)</span><br>${tools}`);
  }

  private newSim(): MatchSimulation {
    const [a, b] = this.chars;
    return new MatchSimulation(createCharacter(a), createCharacter(b), defaultConfig({ allowLateral: this.camera.mode !== "Lateral25D", trainingMode: this.training }));
  }

  private spawnViews(): void {
    for (const v of this.views) v.dispose();
    const sim = this.sim.current;
    const mirror = sim.fighters[0].def.id === sim.fighters[1].def.id;
    this.views = sim.fighters.map((f, i) => new FighterView(this.scene, f, P_COLORS[i], this.bundle.shadows, mirror && i === 1));
  }

  newMatch(): void {
    this.matchSerial++;
    this.sim.current = this.newSim();
    this.clock.reset();
    for (const c of this.cpu) c.reset();
    this.input.clearPressed();
    this.history.length = 0;
    this.spawnViews();
    this.physics.resetProps();
    this.camera.snap();
  }

  // ------------------------------------------------------------------ Bucle

  frame(realDt: number): void {
    const sim = this.sim.current;
    // Cámara lenta del K.O.: la simulación, la animación y la física van más despacio un instante.
    let dt = realDt;
    if (this.slowmo > 0) {
      this.slowmo -= realDt;
      dt = realDt * this.slowScale;
      if (this.slowmo <= 0) {
        this.physics.setTimeScale(1);
        this.slowScale = 0.3;
      }
    }
    this.updateCinematics(realDt);
    this.adaptQuality(realDt);
    // La demostración de fondo del menú no muestra el HUD (avisos, combos...).
    this.hudRoot.style.visibility = this.mode === "demo" ? "hidden" : "";
    for (const code of this.input.pollMenuPads()) {
      if (this.menu.visible) this.menu.handle(code);
      else if (code.endsWith(":start")) this.openPause();
    }
    this.updateImpactFx(realDt);
    if (!this.paused) {
      const ticks = this.clock.advance(dt);
      for (let i = 0; i < ticks; i++) this.tick();
    }
    const alpha = this.paused ? 1 : this.clock.alpha;
    const p1 = this.views[0].interpolated(alpha);
    const p2 = this.views[1].interpolated(alpha);
    this.camera.update(p1, p2, dt);
    const focus = Vector3.Center(p1, p2).add(new Vector3(0, 1, 0));
    fadeOccluders(this.occluders, this.camera.camera.position, focus);
    fadeOccluders(this.physics.propMeshes, this.camera.camera.position, focus);

    sim.fighters.forEach((f, i) => {
      const v = this.views[i];
      const ragdolled = f.state === "KO" && this.physics.hasRagdoll && this.ragdollOwner === i;
      // El cuerpo con piel sigue al ragdoll; los cuerpos de piezas se sustituyen por él.
      v.ragdollDrive = ragdolled && v.rig instanceof SkinnedRig ? this.physics.ragdollSegmentEnds() : null;
      v.hidden = ragdolled && !v.ragdollDrive;
      v.render(f, alpha, this.showHitboxes, dt, (this.paused && !this.debugAnimate) || sim.hitStop > 0);
      const visible = !v.hidden;
      this.physics.setFighterTarget(i, v.interpolated(alpha), f.def.bodyHeight, visible && f.state !== "Knockdown" && f.state !== "KO");
      this.physics.setCapeAnchor(i, v.capeAnchor(f, alpha), v.yaw(f), visible);
    });

    const projs = sim.projectiles.map((p) => ({
      id: p.id, owner: p.owner, position: toWorld(p.position, p.height), radius: p.radius,
      kind: sim.fighters[p.owner].def.id === "nico" ? ("pelota" as const) : sim.fighters[p.owner].def.id === "ariana" ? ("diamante" as const) : undefined,
    }));
    this.fx.syncProjectiles(projs);
    this.physics.syncProjectiles(projs);
    this.fx.update(dt);
    this.physics.update(dt);

    this.hud.update(sim, {
      cameraLabel: CAMERA_LABEL[this.camera.mode],
      matchup: `${sim.fighters[0].def.displayName} vs ${sim.fighters[1].def.displayName}`,
      training: this.training,
      p1Label: this.p1Cpu ? "CPU" : "P1",
      p2Label: this.p2Cpu ? `CPU ${this.cpu[1].mode === "Cpu" ? this.cpu[1].difficulty : this.cpu[1].mode}` : "P2",
      showPanel: this.showPanel, showHelp: this.showHelp, paused: this.paused,
      fps: this.engine.getFps(),
      physics: { bodies: this.physics.stats.bodies, debris: this.physics.activeDebris, impulses: this.physics.stats.impulses, ragdolls: this.physics.stats.ragdolls, propSpeed: this.physics.stats.propMaxSpeed },
      history: this.history, hitboxes: this.showHitboxes, shake: this.camera.shakeEnabled, quality: this.quality, renderer: this.opts.renderer,
    });
  }

  private ragdollOwner = -1;
  private occluders: Mesh[] = [];
  private debugAnimate = false;
  private slowmo = 0;
  private slowScale = 0.3;
  private cinematic = 0;
  private ghostTimer = [0, 0];
  private echoGhostCd = [0, 0];

  /** Cámara lenta breve (esquiva perfecta, golpe final del Remate). No acorta una más larga en curso. */
  private timeWarp(scale: number, seconds: number): void {
    if (this.slowmo > seconds && this.slowScale <= scale) return;
    this.slowScale = scale;
    this.slowmo = seconds;
    this.physics.setTimeScale(scale);
  }

  private static readonly GOLD = new Color3(1, 0.82, 0.4);
  private static readonly FIRE = new Color3(1, 0.5, 0.15);
  private colorOf(i: number): Color3 {
    return this.sim.current.fighters[i].def.style?.kind === "eco" ? Game.GOLD : Game.FIRE;
  }

  /**
   * Presentación de las mecánicas v2 que dependen del estado (no de un evento): aviso de Remate sobre
   * el rival roto, bandas de cine, estado potenciado en el cuerpo y estelas de eco de ARIANA.
   */
  private updateCinematics(dt: number): void {
    const sim = this.sim.current;
    if (this.cinematic > 0) {
      this.cinematic -= dt;
      if (this.cinematic <= 0) this.hud.setCinematic(false);
    }
    // ¡REMATE! sobre el luchador con la Estructura rota.
    const broken = sim.fighters.find((f) => f.state === "GuardBroken" && this.sim.current.opponent(f).def.style);
    if (broken && this.mode !== "demo" && this.views[broken.index]) {
      const p = this.views[broken.index].interpolated(1).add(new Vector3(0, broken.def.bodyHeight + 0.35, 0));
      const eng = this.engine;
      const s = Vector3.Project(p, Matrix.Identity(), this.scene.getTransformMatrix(), this.camera.camera.viewport.toGlobal(eng.getRenderWidth(), eng.getRenderHeight()));
      const k = (this.engine.getRenderingCanvas()?.clientWidth ?? eng.getRenderWidth()) / eng.getRenderWidth();
      this.hud.setPrompt("¡REMATE! (Fuerte)", s.x * k, s.y * k);
    } else {
      this.hud.setPrompt(null);
    }
    sim.fighters.forEach((f, i) => {
      const v = this.views[i];
      if (!v || !(v.rig instanceof SkinnedRig)) return;
      const ex = f.exAction && f.state === "Action";
      v.rig.setPowerState(f.burstTicks > 0, ex);
      this.echoGhostCd[i] = Math.max(0, this.echoGhostCd[i] - dt);
      // Eco dorado / EX: estela de imágenes residuales mientras ataca.
      const trailing = f.state === "Action" && ((f.burstTicks > 0 && f.def.style?.kind === "eco") || ex);
      if (trailing) {
        this.ghostTimer[i] -= dt;
        if (this.ghostTimer[i] <= 0) {
          this.ghostTimer[i] = 0.07;
          v.rig.spawnGhost(this.colorOf(i), 0.3, 0.16);
        }
      } else {
        this.ghostTimer[i] = 0;
      }
    });
  }
  private aberration = 0;
  private fpsLow = 0;
  private adaptiveStep = 0;

  private tick(): void {
    const sim = this.sim.current;
    const [f0, f1] = sim.fighters;
    const right = this.camera.flatRight;
    const forward = this.camera.flatForward;
    const human0 = this.input.buildFrame(0, right, forward, f1.position.sub(f0.position));
    const human1 = this.input.buildFrame(1, right, forward, f0.position.sub(f1.position));
    const in0: InputFrame = this.p1Cpu ? this.cpu[0].think(sim, 0) : human0;
    const in1: InputFrame = this.p2Cpu ? this.cpu[1].think(sim, 1) : human1;
    this.recordHistory(in0);
    sim.step(in0, in1);
    this.counters.ticks++;
    this.views[0].onTick(f0);
    this.views[1].onTick(f1);
    for (const e of sim.events) this.onEvent(e);
  }

  private recordHistory(i: InputFrame): void {
    const last = this.history[this.history.length - 1];
    if (last && last.forward === i.forward && last.lateral === i.lateral && last.held === i.held && i.pressed === 0) {
      last.ticks++;
      return;
    }
    this.history.push({ forward: i.forward, lateral: i.lateral, held: i.held | i.pressed, ticks: 1 });
    if (this.history.length > 18) this.history.shift();
  }

  // ------------------------------------------------------------------ Eventos de la simulación

  private onEvent(e: CombatEvent): void {
    const sim = this.sim.current;
    if (this.eventLog.length > 400) this.eventLog.shift();
    this.eventLog.push(`${e.type}:${e.outcome}:${e.actionId ?? ""}`);
    const point = toWorld3(e.point);
    switch (e.type) {
      case "HitResolved": {
        this.fx.hit(e.outcome, e.intensity, point);
        this.sfx.hit(e.outcome, e.intensity);
        const k = e.intensity as number;
        const dir = toWorld(e.direction, 0);
        // Acabado de impacto: chispas estiradas, golpe de cámara, aberración cromática y destello.
        if (e.outcome === "Hit" || e.outcome === "GuardBreak") {
          if (k >= 1) this.fx.streaks(point, dir, k >= 2 ? new Color3(1, 0.65, 0.25) : new Color3(0.9, 0.9, 1), 10 + k * 8, k);
          if (k >= 2 || e.counterHit) {
            this.camera.kick(-0.05 - 0.03 * (k - 2) - (e.counterHit ? 0.03 : 0), 0.22);
            this.aberration = Math.max(this.aberration, 25 + 20 * (k - 2));
          }
          if (k >= 3) this.hud.flashScreen(0.35, 140);
          if (e.counterHit) {
            this.hud.showCallout("¡CONTRA!");
            this.hud.flashScreen(0.12, 80);
            this.fx.shockwave(point, new Color3(1, 0.85, 0.3), 2.2, 0.25);
          }
          if (e.outcome === "GuardBreak") this.hud.showCallout("¡GUARDIA ROTA!", "break");
        }
        // Golpes de raqueta de NICO: "toc" de pelota y llamarada; los especiales sueltan rayos.
        const att = sim.fighters[e.attacker];
        if (att?.def.id === "nico" && e.actionId && e.actionId !== "nico_rapida3" && e.outcome !== "Parried") {
          this.sfx.play("toc", 0.9, 0.9 + 0.08 * k + Math.random() * 0.1);
          this.fx.burst(point, new Color3(1, 0.48, 0.1), 16 + 8 * k, 1.4 + 0.5 * k, 0.09);
          if (e.actionId === "nico_descarga" || e.actionId === "nico_definitiva" || att.resonanceActive) {
            this.fx.streaks(point, dir, new Color3(0.4, 0.85, 1), 24, 3);
            this.fx.shockwave(point, new Color3(0.4, 0.85, 1), 3, 0.3);
          }
        }
        // ARIANA: estallido de luz dorada con pétalos de luz; los especiales, anillo y rayos.
        if (att?.def.id === "ariana" && e.outcome !== "Parried") {
          const gold = new Color3(1, 0.8, 0.38);
          this.sfx.play("cristal", 0.75, 0.95 + 0.1 * k + Math.random() * 0.08);
          this.fx.burst(point, gold, 18 + 10 * k, 1.2 + 0.6 * k, 0.08);
          if (k >= 2 || e.actionId === "ariana_rapida3" || e.actionId === "ariana_quiebre") this.fx.shockwave(point, gold, 2 + k, 0.3);
          if (e.actionId === "ariana_descarga" || e.actionId === "ariana_definitiva" || att.resonanceActive) {
            this.fx.streaks(point, dir, new Color3(1, 0.92, 0.6), 26, 3);
            this.fx.shockwave(point, new Color3(1, 0.95, 0.7), 3.4, 0.35);
          }
        }
        // Destello de impacto para todos: estrella y pulso de luz proporcionales al golpe.
        if (e.outcome === "Hit" || e.outcome === "GuardBreak") {
          const c = att?.def.id === "ariana" ? new Color3(1, 0.85, 0.5) : att?.def.id === "nico" ? new Color3(1, 0.6, 0.25) : new Color3(1, 0.9, 0.7);
          this.fx.impactFlash(point, c, 0.5 + 0.25 * k + (e.counterHit ? 0.3 : 0), 0.6 + 0.3 * k);
        } else if (e.outcome === "Blocked") {
          this.fx.impactFlash(point, new Color3(0.45, 0.85, 1), 0.45, 0.4);
        } else if (e.outcome === "Parried") {
          this.fx.impactFlash(point, new Color3(1, 0.95, 0.5), 0.9, 1);
        }
        // v2: golpes potenciados (EX), a tiempo y último golpe del Remate.
        if (e.outcome === "Hit") {
          const st = att?.def.style;
          if (e.ex) {
            this.fx.shockwave(point, this.colorOf(e.attacker), 2.6, 0.3);
            this.fx.streaks(point, dir, this.colorOf(e.attacker), 22, 2.6);
            this.aberration = Math.max(this.aberration, 35);
          }
          if (e.beat) this.fx.impactFlash(point, new Color3(1, 1, 1), 0.9, 0.5);
          if (st && e.actionId === st.remateId && sim.fighters[e.defender].state === "Airborne") {
            // Golpe final del Remate: cámara lenta, destello y onda grande.
            this.timeWarp(0.22, 0.55);
            this.hud.flashScreen(0.55, 220);
            this.fx.shockwave(point, this.colorOf(e.attacker), 6, 0.5);
            this.fx.burst(point, this.colorOf(e.attacker), 70, 3.5, 0.16);
            this.camera.addShake(0.14, 0.35);
            this.aberration = Math.max(this.aberration, 70);
            this.sfx.play("remate", 1, 1);
            this.physics.radialImpulse(point, 6, 18, 0.6);
          }
        }
        if (e.outcome === "Hit" || e.outcome === "GuardBreak") {
          this.counters.hits += e.outcome === "Hit" ? 1 : 0;
          this.counters.guardBreaks += e.outcome === "GuardBreak" ? 1 : 0;
          this.views[e.defender].hitFlash(3);
          this.views[e.defender].hitShake(0.08 + 0.04 * k);
          this.views[e.defender].animator.onHit(k, false, e.reaction);
          if (e.intensity >= HitIntensity.Fuerte) this.camera.addShake(0.05 + 0.05 * (k - 2), 0.18);
          this.lastHitDir[e.defender] = dir;
          this.lastHitStrength[e.defender] = 1 + k;
          // Física: los golpes fuertes empujan objetos cercanos y sueltan escombros.
          if (e.intensity >= HitIntensity.Media) {
            this.physics.radialImpulse(point, 3.5 + 1.5 * k, 4 + 5 * k);
            this.physics.spawnDebris(point, dir, 3 + k * 4, k >= 2 ? new Color3(1, 0.6, 0.25) : new Color3(0.8, 0.8, 0.85), 3 + k * 1.5);
          }
          // Choque contra el muro: si el golpe deja al defensor junto a la pared, la pared "responde".
          const d = sim.fighters[e.defender];
          const R = sim.rules.arenaRadius;
          if (d.position.length > R - 1.6 && e.intensity >= HitIntensity.Media) {
            const wall = toWorld(d.position.normalized.scale(R), 0.9);
            this.counters.wallSlams++;
            this.physics.radialImpulse(wall, 4, 10 + 6 * k, 0.5);
            this.physics.spawnDebris(wall, toWorld(d.position.normalized.neg(), 0).add(new Vector3(0, 0.6, 0)), 6 + 3 * k, new Color3(0.55, 0.58, 0.68), 4);
            this.fx.burst(wall, new Color3(0.7, 0.75, 0.85), 30, 2, 0.14);
            this.camera.addShake(0.08, 0.2);
            this.sfx.play("golpeSeco", 0.9, 0.8);
          }
        } else if (e.outcome === "Blocked") {
          this.counters.blocks++;
          this.physics.spawnDebris(point, dir, 2, new Color3(0.3, 0.85, 1), 2.5);
        } else if (e.outcome === "Parried") {
          this.counters.parries++;
          this.views[e.attacker].hitFlash(4);
          this.hud.showCallout("¡CONTRAATAQUE!");
          this.camera.kick(-0.04, 0.2);
          this.physics.radialImpulse(point, 3, 6);
        }
        break;
      }
      case "ActionStarted": {
        this.sfx.play("accion", 0.5, 0.9 + Math.random() * 0.25);
        // Remolino dorado de ARIANA: anillo de luz a ras de suelo al empezar a girar.
        if (e.actionId === "ariana_giro" || e.actionId === "ariana_resonar") {
          const f = sim.fighters[e.attacker];
          this.fx.shockwave(toWorld(f.position, 0.05), new Color3(1, 0.82, 0.4), e.actionId === "ariana_giro" ? 3 : 4.5, 0.5);
          this.sfx.play("cristal", 0.5, 0.7);
        }
        break;
      }
      case "ResonanceStarted":
        this.counters.resonances++;
        this.sfx.play("resonancia", 0.8);
        this.fx.shockwave(point, new Color3(1, 0.8, 0.3), 5, 0.5);
        this.fx.burst(point, new Color3(1, 0.85, 0.35), 60, 3, 0.15);
        this.physics.radialImpulse(point, 6, 14, 0.6);
        break;
      case "Liberation":
        this.sfx.play("resonancia", 0.7, 1.5);
        this.fx.shockwave(point, new Color3(0.5, 1, 1), 6, 0.45);
        this.physics.radialImpulse(point, 6, 16, 0.5);
        break;
      case "GuardBroken":
        this.sfx.play("quiebre");
        break;
      // ---------------------------------------------------------------- Combate v2
      case "StructureBroken":
        this.hud.showCallout("¡ESTRUCTURA ROTA!", "break");
        this.fx.shockwave(point, new Color3(1, 0.3, 0.3), 2.4, 0.3);
        this.camera.kick(-0.05, 0.2);
        this.hud.flashScreen(0.18, 120);
        this.counters.structureBreaks++;
        break;
      case "RemateStarted": {
        const f = sim.fighters[e.attacker];
        const name = f.action?.displayName ?? "REMATE";
        this.hud.showCallout(name.toUpperCase(), `big ${f.def.style?.kind === "eco" ? "gold" : "fire"}`);
        this.hud.setCinematic(true);
        this.cinematic = (f.action ? (f.action.startup + f.action.active + f.action.recovery) / 60 : 1) + 0.25;
        this.camera.zoomHold(-0.16, this.cinematic);
        this.sfx.play("ex", 0.9, 0.8);
        this.views[e.attacker]?.rig instanceof SkinnedRig && (this.views[e.attacker].rig as SkinnedRig).spawnGhost(this.colorOf(e.attacker), 0.5);
        this.counters.remates++;
        break;
      }
      case "PerfectDodge": {
        // attacker = quien esquiva.
        this.timeWarp(0.35, 0.35);
        this.aberration = Math.max(this.aberration, 40);
        this.hud.showCallout("¡PERFECTO!", "perfect");
        this.sfx.play("whoosh", 0.9, 1.2);
        const v = this.views[e.attacker];
        if (v?.rig instanceof SkinnedRig) v.rig.spawnGhost(this.colorOf(e.attacker), 0.55, 0.3);
        this.counters.perfectDodges++;
        break;
      }
      case "Response": {
        const f = sim.fighters[e.attacker];
        this.hud.showCallout(`¡${(f.action?.displayName ?? "RESPUESTA").toUpperCase()}!`, f.def.style?.kind === "eco" ? "gold" : "fire");
        this.sfx.play("ex", 0.6, 1.3);
        const v = this.views[e.attacker];
        if (v?.rig instanceof SkinnedRig) v.rig.spawnGhost(this.colorOf(e.attacker), 0.35, 0.25);
        this.counters.responses++;
        break;
      }
      case "Beat": {
        // Golpe a tiempo: "toc" brillante y destello en la pala.
        this.sfx.play("beat", 0.8, 1);
        const v = this.views[e.attacker];
        if (v) this.fx.impactFlash(v.rig.ends.handR.getAbsolutePosition(), new Color3(1, 0.95, 0.8), 0.45, 0.25);
        this.counters.beats++;
        break;
      }
      case "ExStarted": {
        this.sfx.play("ex", 0.8, 1.1);
        const f = sim.fighters[e.attacker];
        this.fx.shockwave(toWorld(f.position, 0.05), this.colorOf(e.attacker), 2.4, 0.3);
        this.hud.showCallout("EX", f.def.style?.kind === "eco" ? "gold" : "fire");
        this.counters.exMoves++;
        break;
      }
      case "BurstStarted": {
        const f = sim.fighters[e.attacker];
        this.hud.showCallout((f.def.style?.burstName ?? "").toUpperCase(), `big ${f.def.style?.kind === "eco" ? "gold" : "fire"}`);
        this.fx.shockwave(toWorld(f.position, 0.05), this.colorOf(e.attacker), 4.5, 0.5);
        this.fx.burst(point, this.colorOf(e.attacker), 60, 2.5, 0.14);
        this.sfx.play("resonancia", 0.8, 1.3);
        this.counters.bursts++;
        break;
      }
      case "EchoHit": {
        this.fx.impactFlash(point, Game.GOLD, 0.55, 0.4);
        this.fx.burst(point, Game.GOLD, 14, 1.2, 0.07);
        this.sfx.play("cristal", 0.45, 1.4);
        this.views[e.defender]?.animator.onHit(0, false, "leve");
        this.views[e.defender]?.hitFlash(2);
        if (this.echoGhostCd[e.attacker] <= 0) {
          this.echoGhostCd[e.attacker] = 0.15;
          const v = this.views[e.attacker];
          if (v?.rig instanceof SkinnedRig) v.rig.spawnGhost(Game.GOLD, 0.3, 0.2);
        }
        this.counters.echoes++;
        break;
      }
      case "WallSplat":
        this.camera.addShake(0.1, 0.25);
        this.hud.showCallout("¡CONTRA EL MURO!");
        break;
      case "StyleRank":
        if (e.rank >= 4) this.sfx.play("contra", 0.5, 1 + 0.1 * (e.rank - 4));
        break;
      case "Knockdown":
        this.sfx.play("golpeSeco", 0.8);
        this.fx.burst(point, new Color3(0.75, 0.72, 0.7), 20, 1, 0.12);
        this.physics.radialImpulse(point, 2.5, 5, 0.8);
        break;
      case "ProjectileClash":
        this.sfx.play("bloqueo", 0.8, 0.7);
        this.fx.burst(point, new Color3(1, 1, 1), 30, 2, 0.12);
        this.physics.radialImpulse(point, 3, 8);
        break;
      case "RoundStarted":
        this.views.forEach((v, i) => v.snap(sim.fighters[i]));
        this.physics.resetProps();
        this.ragdollOwner = -1;
        this.hud.showToast(`RONDA ${sim.roundNumber}`);
        break;
      case "FightStarted":
        this.sfx.play("ronda", 0.7);
        this.hud.showToast("¡COMBATE!");
        break;
      case "RoundEnded": {
        this.counters.rounds++;
        this.sfx.play("ronda", 0.7, 0.8);
        const ko = sim.fighters.find((f) => f.health <= 0);
        this.hud.showToast(e.winner < 0 ? "EMPATE" : ko ? "K.O." : "TIEMPO");
        if (ko) {
          this.counters.kos++;
          // Ragdoll al K.O.: la cápsula se sustituye por un cuerpo articulado con física.
          const v = this.views[ko.index];
          const p = v.interpolated(1);
          const segs = v.ragdollSegments();
          if (segs.length > 0) this.physics.spawnRagdollFromSegments(segs, v.rig.materials, this.lastHitDir[ko.index], this.lastHitStrength[ko.index], v.rig instanceof SkinnedRig);
          else this.physics.spawnRagdoll(new Vector3(p.x, Math.max(0, p.y), p.z), v.yaw(ko), ko.def.bodyHeight, P_COLORS[ko.index].scale(0.8), this.lastHitDir[ko.index], this.lastHitStrength[ko.index]);
          this.ragdollOwner = ko.index;
          this.camera.addShake(0.12, 0.3);
          this.camera.zoomHold(-0.12, 1.2);
          this.hud.flashScreen(0.45, 200);
          this.slowmo = 1.0;
          this.physics.setTimeScale(0.3);
        }
        break;
      }
      case "MatchEnded": {
        this.counters.matches++;
        const serial = this.matchSerial;
        const winner = e.winner < 0 ? "EMPATE" : `GANA ${this.mode === "versus" ? `JUGADOR ${e.winner + 1}` : `P${e.winner + 1}`} · ${sim.fighters[e.winner].def.displayName}`;
        if (this.mode === "demo") {
          // Fondo del menú: otra demostración tras una pausa.
          setTimeout(() => { if (serial === this.matchSerial && this.mode === "demo") { this.chars = [this.chars[1], this.chars[0]]; this.newMatch(); } }, 3000);
        } else if (this.mode === "free") {
          this.hud.showToast(`${winner} — R para repetir`, 999);
        } else {
          this.hud.showToast(winner, 2.2);
          setTimeout(() => { if (serial === this.matchSerial && !this.menu.visible) this.menu.showEnd(winner); }, 2200);
        }
        break;
      }
      default:
        break;
    }
  }

  /** Pulso de aberración cromática que decae (impactos fuertes). */
  private updateImpactFx(dt: number): void {
    const p = this.bundle.pipeline;
    if (!p) return;
    if (this.aberration > 0.5) {
      p.chromaticAberrationEnabled = true;
      p.chromaticAberration.aberrationAmount = this.aberration;
      this.aberration *= Math.exp(-dt * 12);
    } else if (p.chromaticAberrationEnabled) {
      p.chromaticAberrationEnabled = false;
      this.aberration = 0;
    }
  }

  /**
   * Calidad adaptativa: si los FPS se mantienen bajos, se quitan primero la oclusión ambiental (SSAO)
   * y luego se reduce la resolución interna. Se avisa con un mensaje.
   */
  private adaptQuality(dt: number): void {
    if (this.paused || this.opts.renderer === "test") return;
    const fps = this.engine.getFps();
    this.fpsLow = fps < 40 ? this.fpsLow + dt : Math.max(0, this.fpsLow - dt);
    if (this.fpsLow < 3 || this.adaptiveStep >= 2) return;
    this.fpsLow = 0;
    this.adaptiveStep++;
    if (this.adaptiveStep === 1 && this.bundle.ssao) {
      this.scene.postProcessRenderPipelineManager.detachCamerasFromRenderPipeline("ssao", this.camera.camera);
      this.hud.showToast("Calidad ajustada: sin oclusión ambiental", 2);
    } else {
      this.engine.setHardwareScalingLevel(1.35);
      this.hud.showToast("Calidad ajustada: resolución interna reducida", 2);
      this.adaptiveStep = 2;
    }
  }

  // ------------------------------------------------------------------ Herramientas

  private hotkey(code: string): void {
    const sim = this.sim.current;
    if (this.menu.visible) {
      this.menu.handle(code);
      return;
    }
    if (code === "Escape" || code === "KeyP") {
      if (this.mode === "free") this.paused = !this.paused;
      else this.openPause();
      return;
    }
    // Las teclas asignadas a un jugador nunca disparan herramientas (p. ej., G y H en el teclado compartido).
    if (this.input.isGameplayKey(code)) return;
    // En las partidas del menú solo quedan las herramientas que no alteran la partida.
    if ((this.mode === "versus" || this.mode === "cpu") && !["KeyR", "KeyH", "Tab", "Digit4", "Digit0"].includes(code)) return;
    switch (code) {
      case "Digit1":
      case "Digit2":
      case "Digit3": {
        const mode = CAMERA_MODES[Number(code.slice(5)) - 1];
        this.camera.setMode(mode);
        this.newMatch();
        this.hud.showToast(mode === "Lateral25D" ? "Cámara A: 2.5D lateral (sin movimiento lateral)" : mode === "DioramaEjeDuelo" ? "Cámara B: diorama con eje de duelo" : "Cámara C: arena libre");
        break;
      }
      case "Digit4":
        this.showHitboxes = !this.showHitboxes;
        break;
      case "Digit5":
        this.p2Cpu = !this.p2Cpu;
        this.input.assign(this.p2Cpu ? "single" : "versus");
        this.updateHelp();
        this.hud.showToast(this.p2Cpu ? "P2: CPU" : "P2: humano (controles en la ayuda)");
        break;
      case "Digit6": {
        const next = DIFFICULTIES[(DIFFICULTIES.indexOf(this.cpu[1].difficulty) + 1) % DIFFICULTIES.length] as CpuDifficulty;
        this.cpu.forEach((c) => (c.difficulty = next));
        this.hud.showToast(`Dificultad CPU: ${next}`);
        break;
      }
      case "Digit7":
        this.cpu[1].mode = DUMMY_MODES[(DUMMY_MODES.indexOf(this.cpu[1].mode) + 1) % DUMMY_MODES.length];
        this.p2Cpu = true;
        this.input.assign("single");
        this.updateHelp();
        this.hud.showToast(`Rival: ${this.cpu[1].mode}`);
        break;
      case "Digit8":
        this.training = !this.training;
        this.newMatch();
        this.hud.showToast(this.training ? "Modo ENTRENAMIENTO" : "Modo VERSUS");
        break;
      case "Digit9":
        this.exportTelemetry();
        break;
      case "Digit0":
        this.camera.shakeEnabled = !this.camera.shakeEnabled;
        this.hud.showToast(this.camera.shakeEnabled ? "Sacudida de cámara: SÍ" : "Sacudida de cámara: NO");
        break;
      case "KeyR":
        if (sim.phase === "MatchOver" || !this.training) {
          this.newMatch();
          this.hud.showToast("Partida reiniciada");
        } else {
          sim.resetPositions();
          this.views.forEach((v, i) => v.snap(sim.fighters[i]));
          this.camera.snap();
        }
        break;
      case "Tab":
        this.showPanel = !this.showPanel;
        break;
      case "KeyH":
        this.showHelp = !this.showHelp;
        break;
      case "KeyC":
        this.matchup = (this.matchup + 1) % MATCHUPS.length;
        this.chars = [...MATCHUPS[this.matchup]];
        this.newMatch();
        this.hud.showToast(`${this.sim.current.fighters[0].def.displayName} vs ${this.sim.current.fighters[1].def.displayName}`);
        break;
      case "KeyQ": {
        const order: QualityLevel[] = ["bajo", "medio", "alto"];
        const next = order[(order.indexOf(this.quality) + 1) % 3];
        const url = new URL(window.location.href);
        url.searchParams.set("calidad", next);
        window.location.href = url.toString(); // la calidad reconstruye sombras y post-proceso
        break;
      }
      case "KeyG":
        void this.togglePhysicsDebug();
        break;
      default:
        break;
    }
  }

  private physicsViewer: { dispose(): void } | null = null;

  private async togglePhysicsDebug(): Promise<void> {
    if (this.physicsViewer) {
      this.physicsViewer.dispose();
      this.physicsViewer = null;
      this.hud.showToast("Depuración de física: NO");
      return;
    }
    const { PhysicsViewer } = await import("@babylonjs/core");
    const viewer = new PhysicsViewer(this.scene);
    for (const mesh of this.scene.meshes) {
      const body = (mesh as unknown as { physicsBody?: Parameters<typeof viewer.showBody>[0] }).physicsBody;
      if (body) viewer.showBody(body);
    }
    this.physicsViewer = viewer;
    this.hud.showToast("Depuración de física: SÍ");
  }

  exportTelemetry(): void {
    const csv = this.sim.current.telemetry.toCsv();
    const blob = new Blob([csv], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `umbral_${new Date().toISOString().replace(/[:.]/g, "-")}_${this.camera.mode}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
    this.hud.showToast("Telemetría descargada");
  }

  // ------------------------------------------------------------------ Ganchos de prueba

  setAutoplay(on: boolean): void {
    this.p1Cpu = on;
    this.p2Cpu = true;
  }

  setPaused(on: boolean): void {
    this.paused = on;
  }

  /**
   * Depuración de animación: congela al luchador i en una acción y tick concretos (o en un estado),
   * con el rival a `distance` metros. Sirve para las hojas de poses automáticas.
   */
  debugPose(i: number, actionId: string | null, tick: number, state: string = "Action", distance = 1.6): void {
    const sim = this.sim.current;
    this.paused = true;
    this.debugAnimate = true;
    this.showHelp = false;
    this.showPanel = false;
    this.camera.solver.settings.lateralMinDistance = 4.2;
    this.camera.solver.settings.lateralBaseDistance = 3.2;
    const [a, b] = sim.fighters;
    a.position = new Vec2(-distance / 2, 0);
    b.position = new Vec2(distance / 2, 0);
    a.facing = new Vec2(1, 0);
    b.facing = new Vec2(-1, 0);
    a.height = 0;
    b.height = 0;
    for (const f of sim.fighters) {
      f.state = "Neutral";
      f.action = null;
    }
    const f = sim.fighters[i];
    if (actionId) {
      const act = f.def.actions.find((x) => x.id === actionId);
      if (!act) return;
      f.state = "Action";
      f.action = act;
      f.actionTick = tick;
      f.actionInstance++;
    } else {
      f.state = state as typeof f.state;
      f.stateTick = tick;
      f.stateDuration = 30;
      if (state === "Airborne") {
        f.height = 1.0;
        f.verticalVelocity = -2;
      }
    }
    this.views.forEach((v, k) => v.snap(sim.fighters[k]));
  }

  /** Avanza la simulación de forma determinista (pruebas): n ticks sin depender del reloj. */
  advanceTicks(n: number): void {
    for (let i = 0; i < n; i++) this.tick();
  }

  static readonly emptyInput = emptyInput;
}
