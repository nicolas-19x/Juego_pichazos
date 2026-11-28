/**
 * Menús en HTML sobre el juego: inicio (modos), selección de personaje por jugador, pantalla de
 * controles (se actualiza al conectar o desconectar mandos), pausa y fin de partida.
 * No escucha el teclado por su cuenta: el juego le reenvía las teclas y los botones de mando
 * (códigos virtuales "padN:accion") mientras está visible, para no procesar dos veces la misma tecla.
 */
import { DIFFICULTIES, type CpuDifficulty } from "../sim/cpu";
import { CLASSIC, LEFT, PAD_LABEL, RIGHT, type InputManager } from "../input/input";

export type MatchMode = "cpu" | "versus" | "training";

export interface MatchSetup {
  mode: MatchMode;
  p1: string;
  p2: string;
  difficulty: CpuDifficulty;
}

export interface MenuCallbacks {
  start(setup: MatchSetup): void;
  resume(): void;
  rematch(): void;
  toTitle(): void;
}

export interface CharacterInfo {
  id: string;
  name: string;
  blurb: string;
}

type Screen = "title" | "select" | "controls" | "pause" | "end" | null;

const DIFF_LABEL: Record<CpuDifficulty, string> = { Facil: "Fácil", Normal: "Normal", Dificil: "Difícil" };
const MODE_LABEL: Record<MatchMode, string> = { cpu: "Versus CPU", versus: "Versus 2 jugadores", training: "Entrenamiento" };

interface Item {
  label: string;
  action: () => void;
}

export class Menu {
  private readonly root: HTMLDivElement;
  private screen: Screen = null;
  private cursor = 0;
  private items: Item[] = [];
  private setup: MatchSetup = { mode: "cpu", p1: "nico", p2: "ariana", difficulty: "Normal" };
  private endText = "";
  private controlsBack: Screen = "title";

  constructor(parent: HTMLElement, private readonly input: InputManager, private readonly cb: MenuCallbacks, private readonly chars: CharacterInfo[]) {
    this.root = document.createElement("div");
    this.root.className = "menu";
    parent.appendChild(this.root);
    this.root.addEventListener("click", (e) => {
      const t = (e.target as HTMLElement).closest<HTMLElement>("[data-act]");
      if (!t) return;
      e.preventDefault();
      this.click(t.dataset.act ?? "", Number(t.dataset.arg ?? 0));
    });
    this.root.addEventListener("pointermove", (e) => {
      const t = (e.target as HTMLElement).closest<HTMLElement>("[data-item]");
      if (!t) return;
      const i = Number(t.dataset.item);
      if (i !== this.cursor) {
        this.cursor = i;
        this.render();
      }
    });
  }

  get visible(): boolean {
    return this.screen !== null;
  }

  /** ¿Se muestra un menú que congela la partida en curso (pausa)? */
  get isPause(): boolean {
    return this.screen === "pause";
  }

  get currentScreen(): Screen {
    return this.screen;
  }

  showTitle(): void {
    this.open("title");
  }

  showPause(): void {
    this.open("pause");
  }

  showEnd(text: string): void {
    this.endText = text;
    this.open("end");
  }

  showSelect(mode?: MatchMode): void {
    if (mode) this.setup.mode = mode;
    this.input.assign(this.setup.mode === "versus" ? "versus" : "single");
    this.open("select");
  }

  hide(): void {
    this.screen = null;
    this.root.classList.remove("on");
    this.root.innerHTML = "";
  }

  /** Vuelve a dibujar (p. ej., al conectar o desconectar un mando). */
  refresh(): void {
    if (this.screen) this.render();
  }

  private open(screen: Screen): void {
    this.screen = screen;
    this.cursor = 0;
    this.root.classList.add("on");
    this.render();
  }

  // ------------------------------------------------------------------ Entrada

  handle(code: string): void {
    if (!this.screen) return;
    const pad = /^pad(\d+):(\w+)$/.exec(code);
    const padIndex = pad ? Number(pad[1]) : -1;
    const act = pad ? pad[2] : keyAction(code);
    if (this.screen === "select") {
      this.handleSelect(code, act, padIndex);
      return;
    }
    if (this.screen === "controls") {
      if (act === "back" || act === "ok" || act === "start") this.open(this.controlsBack);
      return;
    }
    switch (act) {
      case "up":
        this.move(-1);
        break;
      case "down":
        this.move(1);
        break;
      case "ok":
        this.items[this.cursor]?.action();
        break;
      case "back":
      case "start":
        if (this.screen === "pause") this.cb.resume();
        break;
      default:
        break;
    }
  }

  private handleSelect(code: string, act: string | null, padIndex: number): void {
    const single = this.setup.mode !== "versus";
    if (act === "ok" || act === "start") {
      this.cb.start({ ...this.setup });
      return;
    }
    if (act === "back") {
      this.open("title");
      return;
    }
    // Quién mueve: teclas WASD → P1, flechas → P2; mandos según la asignación actual.
    let who: number | null = null;
    if (padIndex >= 0) who = this.input.padOwner(padIndex) ?? (padIndex === 0 ? 0 : 1);
    else if (["KeyA", "KeyD", "KeyW", "KeyS"].includes(code)) who = 0;
    else if (code.startsWith("Arrow")) who = 1;
    if (act === "l1" || act === "r1") {
      if (single) this.cycleChar(1, act === "l1" ? -1 : 1);
      return;
    }
    if (who === null) return;
    if (act === "left" || act === "right") {
      this.cycleChar(who, act === "left" ? -1 : 1);
      return;
    }
    if ((act === "up" || act === "down") && single) {
      const d = act === "up" ? -1 : 1;
      if (this.setup.mode === "cpu") this.cycleDifficulty(-d);
      else if (padIndex >= 0) this.cycleChar(1, d);
    }
  }

  private cycleChar(p: number, d: number): void {
    const key = p === 0 ? "p1" : "p2";
    const i = this.chars.findIndex((c) => c.id === this.setup[key]);
    this.setup[key] = this.chars[(i + d + this.chars.length) % this.chars.length].id;
    this.render();
  }

  private cycleDifficulty(d: number): void {
    const i = DIFFICULTIES.indexOf(this.setup.difficulty);
    this.setup.difficulty = DIFFICULTIES[Math.max(0, Math.min(DIFFICULTIES.length - 1, i + d))];
    this.render();
  }

  private move(d: number): void {
    if (this.items.length === 0) return;
    this.cursor = (this.cursor + d + this.items.length) % this.items.length;
    this.render();
  }

  private click(act: string, arg: number): void {
    switch (act) {
      case "item":
        this.cursor = arg;
        this.items[arg]?.action();
        break;
      case "char-prev":
        this.cycleChar(arg, -1);
        break;
      case "char-next":
        this.cycleChar(arg, 1);
        break;
      case "diff":
        this.setup.difficulty = DIFFICULTIES[arg];
        this.render();
        break;
      case "fight":
        this.cb.start({ ...this.setup });
        break;
      case "back":
        this.handle("Escape");
        break;
      default:
        break;
    }
  }

  // ------------------------------------------------------------------ Dibujo

  private render(): void {
    switch (this.screen) {
      case "title":
        this.items = [
          { label: MODE_LABEL.cpu, action: () => this.showSelect("cpu") },
          { label: MODE_LABEL.versus, action: () => this.showSelect("versus") },
          { label: MODE_LABEL.training, action: () => this.showSelect("training") },
          { label: "Controles", action: () => this.showControls("title") },
        ];
        this.root.innerHTML = `<div class="menu-box title">
          <h1>UMBRAL</h1><div class="tag">Duelo 1 contra 1 · prototipo</div>
          ${this.list()}
          <div class="hint">${this.padLine()} · ↑/↓ o W/S elegir · Enter/Espacio o ✕/A aceptar</div></div>`;
        break;
      case "select":
        this.items = [];
        this.root.innerHTML = this.selectHtml();
        break;
      case "controls":
        this.items = [];
        this.root.innerHTML = this.controlsHtml();
        break;
      case "pause":
        this.items = [
          { label: "Continuar", action: () => this.cb.resume() },
          { label: "Revancha", action: () => this.cb.rematch() },
          { label: "Elegir personajes", action: () => this.showSelect() },
          { label: "Controles", action: () => this.showControls("pause") },
          { label: "Menú principal", action: () => this.cb.toTitle() },
        ];
        this.root.innerHTML = `<div class="menu-box"><h2>PAUSA</h2>${this.list()}
          <div class="hint">Esc / Start continuar</div></div>`;
        break;
      case "end":
        this.items = [
          { label: "Revancha", action: () => this.cb.rematch() },
          { label: "Elegir personajes", action: () => this.showSelect() },
          { label: "Menú principal", action: () => this.cb.toTitle() },
        ];
        this.root.innerHTML = `<div class="menu-box end"><h2>${this.endText}</h2>${this.list()}
          <div class="hint">↑/↓ elegir · Enter / ✕/A aceptar</div></div>`;
        break;
      default:
        break;
    }
  }

  private showControls(back: Screen): void {
    this.controlsBack = back;
    this.open("controls");
  }

  private list(): string {
    return `<ul class="menu-list">${this.items
      .map((it, i) => `<li data-act="item" data-arg="${i}" data-item="${i}" class="${i === this.cursor ? "sel" : ""}">${it.label}</li>`)
      .join("")}</ul>`;
  }

  private padLine(): string {
    const n = this.input.padCount;
    return n === 0 ? "Sin mandos conectados" : `${n} mando${n > 1 ? "s" : ""} conectado${n > 1 ? "s" : ""}`;
  }

  private charCard(p: number): string {
    const id = p === 0 ? this.setup.p1 : this.setup.p2;
    const c = this.chars.find((x) => x.id === id) ?? this.chars[0];
    const single = this.setup.mode !== "versus";
    const who = p === 0 ? "JUGADOR 1" : single ? (this.setup.mode === "training" ? "MUÑECO" : "CPU") : "JUGADOR 2";
    const keys = p === 0 ? "A / D" : "← / →";
    const devices = single && p === 1 ? "" : this.input.describe(p).map((l) => `<div class="dev">${l}</div>`).join("");
    return `<div class="card p${p + 1}">
      <div class="who">${who}</div>
      <div class="pick"><button data-act="char-prev" data-arg="${p}">◀</button><b>${c.name}</b><button data-act="char-next" data-arg="${p}">▶</button></div>
      <div class="blurb">${c.blurb}</div>
      <div class="keys">Cambiar: ${keys}${single && p === 1 ? " · mando L1/R1" : ""}</div>
      ${devices}</div>`;
  }

  private selectHtml(): string {
    const diff = this.setup.mode === "cpu"
      ? `<div class="diff">Dificultad: ${DIFFICULTIES.map((d, i) => `<button data-act="diff" data-arg="${i}" class="${d === this.setup.difficulty ? "sel" : ""}">${DIFF_LABEL[d]}</button>`).join("")}
         <span class="dim">(W/S · mando ↑/↓)</span></div>`
      : "";
    return `<div class="menu-box select">
      <h2>${MODE_LABEL[this.setup.mode]}</h2>
      <div class="cards">${this.charCard(0)}<div class="vs">VS</div>${this.charCard(1)}</div>
      ${diff}
      <div class="actions"><button data-act="back">Volver (Esc)</button><button class="go" data-act="fight">¡Luchar! (Enter / Start)</button></div>
      <div class="hint">${this.padLine()}${this.setup.mode === "versus" ? " · conecta o desconecta mandos y la asignación se actualiza sola" : ""}</div></div>`;
  }

  private controlsHtml(): string {
    const n = this.input.padCount;
    const versus = n === 0
      ? `<p><b>Jugador 1</b> (izquierda del teclado): ${LEFT.label}</p><p><b>Jugador 2</b> (derecha del teclado): ${RIGHT.label}</p>`
      : n === 1
        ? `<p><b>Jugador 1</b> teclado: ${CLASSIC.label}</p><p><b>Jugador 2</b> mando 1: ${PAD_LABEL}</p>`
        : `<p><b>Jugador 1</b> mando 1 (o teclado: ${CLASSIC.label})</p><p><b>Jugador 2</b> mando 2</p><p>Mando: ${PAD_LABEL}</p>`;
    return `<div class="menu-box controls">
      <h2>Controles</h2>
      <div class="hint">${this.padLine()}</div>
      <h3>Versus 2 jugadores</h3>${versus}
      <h3>Un jugador (vs CPU / entrenamiento)</h3>
      <p>Teclado: ${CLASSIC.label}</p><p>Mando: ${PAD_LABEL}</p>
      <h3>Técnicas</h3>
      <p>Adelante/atrás + botón = variante · Fuerte adelante = Quiebre · Fuerte atrás = Lanzador</p>
      <p>Fuerte+Poder: Resonancia (1 por ronda); dentro: Descarga, o Definitiva con 3 segmentos</p>
      <p>Guardia+Esquiva recibiendo: Liberación · Poder+Esquiva en Resonancia: Impulso</p>
      <h3>Combate v2</h3>
      <p><b>Estructura</b>: baja al recibir golpes, bloquear o ser contrarrestado. A cero, el rival queda roto: <b>Fuerte cerca = REMATE</b>.</p>
      <p><b>Esquiva perfecta</b>: esquiva justo antes del golpe (cámara lenta). Tras ella o tras una contra, <b>Rápida = respuesta</b>.</p>
      <p><b>EX</b>: un especial (Poder) cancelado tras un golpe que conecta gasta 1 segmento y sale potenciado.</p>
      <p><b>Pausa</b>: espera un instante antes del siguiente botón y el combo sigue por otra rama. Rival en el aire: Fuerte = remate aéreo.</p>
      <p><b>NICO</b> · Ritmo: encadena justo al final de cada golpe (<i>a tiempo</i>) para llenar el <b>Calor</b> → Pala ardiente.</p>
      <p><b>ARIANA</b> · Eco: esquivas perfectas, contras y variedad llenan la <b>Gracia</b> → Eco dorado (cada golpe se repite en luz).</p>
      <p>El <b>rango de estilo</b> (D → SSS) premia la variedad y da más energía.</p>
      <p>Esc / P / Start: pausa · R reiniciar partida</p>
      <div class="actions"><button data-act="back">Volver (Esc)</button></div></div>`;
  }
}

/** Traducción de teclas a acciones de menú. */
function keyAction(code: string): string | null {
  switch (code) {
    case "ArrowUp":
    case "KeyW":
      return "up";
    case "ArrowDown":
    case "KeyS":
      return "down";
    case "ArrowLeft":
    case "KeyA":
      return "left";
    case "ArrowRight":
    case "KeyD":
      return "right";
    case "Enter":
    case "NumpadEnter":
    case "Space":
      return "ok";
    case "Escape":
    case "Backspace":
      return "back";
    default:
      return null;
  }
}
