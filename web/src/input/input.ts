/**
 * Entrada: teclado por eventos (ignorando la autorrepetición) y mandos sondeados en cada tick.
 * Las pulsaciones se acumulan entre ticks para no perderse aunque el juego vaya a más de 60 FPS
 * o el navegador agrupe eventos (ver INVESTIGACION_WEB.md §4.2).
 *
 * Asignación de dispositivos (PvP local en el mismo PC):
 * - Un jugador (vs CPU / entrenamiento): P1 usa el teclado clásico y el primer mando.
 * - Versus sin mandos: teclado compartido — P1 a la izquierda (WASD + F G H V B T),
 *   P2 a la derecha (flechas + K L Ñ , . O, o el teclado numérico si lo hay).
 * - Versus con 1 mando: P1 teclado clásico, P2 el mando.
 * - Versus con 2 mandos: un mando por jugador (P1 conserva también el teclado clásico).
 */
import { DuelCameraSolver } from "../sim/camera";
import { Btn, type Buttons, type InputFrame } from "../sim/core";
import type { Vec2 } from "../sim/math";

export const DEAD_ZONE = 0.35;

export interface KeyLayout {
  name: string;
  left: string[];
  right: string[];
  up: string[];
  down: string[];
  buttons: [string, Buttons][];
  /** Texto para la pantalla de controles. */
  label: string;
}

export const CLASSIC: KeyLayout = {
  name: "clasico",
  left: ["KeyA"], right: ["KeyD"], up: ["KeyW"], down: ["KeyS"],
  buttons: [["KeyJ", Btn.Rapida], ["KeyK", Btn.Fuerte], ["KeyL", Btn.Poder], ["Space", Btn.Guardia], ["KeyI", Btn.Esquiva], ["KeyO", Btn.Fuerte | Btn.Poder]],
  label: "WASD mover · J Rápida · K Fuerte · L Poder · Espacio Guardia · I Esquiva · O Fuerte+Poder",
};
export const LEFT: KeyLayout = {
  name: "izquierda",
  left: ["KeyA"], right: ["KeyD"], up: ["KeyW"], down: ["KeyS"],
  buttons: [["KeyF", Btn.Rapida], ["KeyG", Btn.Fuerte], ["KeyH", Btn.Poder], ["KeyV", Btn.Guardia], ["KeyB", Btn.Esquiva], ["KeyT", Btn.Fuerte | Btn.Poder]],
  label: "WASD mover · F Rápida · G Fuerte · H Poder · V Guardia · B Esquiva · T Fuerte+Poder",
};
export const RIGHT: KeyLayout = {
  name: "derecha",
  left: ["ArrowLeft"], right: ["ArrowRight"], up: ["ArrowUp"], down: ["ArrowDown"],
  buttons: [
    ["KeyK", Btn.Rapida], ["KeyL", Btn.Fuerte], ["Semicolon", Btn.Poder], ["Comma", Btn.Guardia], ["Period", Btn.Esquiva], ["KeyO", Btn.Fuerte | Btn.Poder],
    // Alternativa con teclado numérico (si el equipo lo tiene).
    ["Numpad1", Btn.Rapida], ["Numpad2", Btn.Fuerte], ["Numpad3", Btn.Poder], ["Numpad0", Btn.Guardia], ["Numpad5", Btn.Esquiva], ["Numpad6", Btn.Fuerte | Btn.Poder],
  ],
  label: "Flechas mover · K Rápida · L Fuerte · Ñ Poder · , Guardia · . Esquiva · O Fuerte+Poder (o Num1/2/3/0/5/6)",
};

export const PAD_LABEL = "□/X Rápida · △/Y Fuerte · ○/B Poder · R1 Guardia · ✕/A Esquiva · R2 Fuerte+Poder · L1 Liberación · L2 Impulso · Start pausa";

// Mando estándar (W3C "standard" mapping).
const PAD_BUTTONS: [number, Buttons][] = [
  [2, Btn.Rapida],                 // X / □
  [3, Btn.Fuerte],                 // Y / △
  [1, Btn.Poder],                  // B / ○
  [5, Btn.Guardia],                // RB / R1
  [0, Btn.Esquiva],                // A / ✕
  [7, Btn.Fuerte | Btn.Poder],     // RT / R2
  [4, Btn.Guardia | Btn.Esquiva],  // LB / L1 (Liberación)
  [6, Btn.Poder | Btn.Esquiva],    // LT / L2 (Impulso)
];

/** Botones del mando para navegar menús → códigos virtuales "padN:accion". */
const PAD_MENU: [number, string][] = [[14, "left"], [15, "right"], [12, "up"], [13, "down"], [0, "ok"], [1, "back"], [9, "start"], [4, "l1"], [5, "r1"]];

export type InputMode = "single" | "versus";

export interface Binding {
  keys: KeyLayout[];
  pad: number | null;
}

export type HotkeyHandler = (code: string) => void;

export class InputManager {
  private readonly down = new Set<string>();
  private readonly pressedAccum = [0, 0];
  private readonly padPrev: Buttons[] = [0, 0];
  private readonly menuPrev = new Map<number, Set<string>>();
  private mode: InputMode = "single";
  bindings: [Binding, Binding] = [{ keys: [CLASSIC], pad: 0 }, { keys: [], pad: 1 }];
  onHotkey: HotkeyHandler | null = null;
  onFirstInteraction: (() => void) | null = null;
  /** Se llama cuando cambia la asignación (mando conectado/desconectado o cambio de modo). */
  onDevicesChanged: ((info: { connected: boolean | null; id: string }) => void) | null = null;

  constructor(target: Window) {
    target.addEventListener("keydown", (e) => {
      this.onFirstInteraction?.();
      if (e.code.startsWith("F") && e.code.length <= 3) e.preventDefault(); // F1..F12
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Tab"].includes(e.code)) e.preventDefault();
      if (e.repeat) return;
      this.down.add(e.code);
      for (let p = 0; p < 2; p++) for (const layout of this.bindings[p].keys) for (const [code, b] of layout.buttons) if (code === e.code) this.pressedAccum[p] |= b;
      this.onHotkey?.(e.code);
    });
    target.addEventListener("keyup", (e) => this.down.delete(e.code));
    target.addEventListener("blur", () => this.down.clear());
    target.addEventListener("pointerdown", () => this.onFirstInteraction?.());
    target.addEventListener("gamepadconnected", (e) => {
      this.assign(this.mode);
      this.onDevicesChanged?.({ connected: true, id: (e as GamepadEvent).gamepad.id });
    });
    target.addEventListener("gamepaddisconnected", (e) => {
      this.assign(this.mode);
      this.onDevicesChanged?.({ connected: false, id: (e as GamepadEvent).gamepad.id });
    });
  }

  private pads(): Gamepad[] {
    const pads = typeof navigator !== "undefined" && navigator.getGamepads ? navigator.getGamepads() : [];
    return [...pads].filter((p): p is Gamepad => !!p && p.connected);
  }

  get padCount(): number {
    return this.pads().length;
  }

  /** Recalcula qué dispositivo controla a cada jugador según el modo y los mandos conectados. */
  assign(mode: InputMode): void {
    this.mode = mode;
    const n = this.padCount;
    if (mode === "single") {
      this.bindings = [{ keys: [CLASSIC], pad: n >= 1 ? 0 : null }, { keys: [], pad: n >= 2 ? 1 : null }];
    } else if (n === 0) {
      this.bindings = [{ keys: [LEFT], pad: null }, { keys: [RIGHT], pad: null }];
    } else if (n === 1) {
      this.bindings = [{ keys: [CLASSIC], pad: null }, { keys: [], pad: 0 }];
    } else {
      this.bindings = [{ keys: [CLASSIC], pad: 0 }, { keys: [], pad: 1 }];
    }
    this.padPrev[0] = this.padPrev[1] = 0;
    this.clearPressed();
  }

  get currentMode(): InputMode {
    return this.mode;
  }

  /** ¿La tecla está asignada a un jugador? (las herramientas la ignoran para no chocar). */
  isGameplayKey(code: string): boolean {
    for (const b of this.bindings) {
      for (const l of b.keys) {
        if (l.left.includes(code) || l.right.includes(code) || l.up.includes(code) || l.down.includes(code)) return true;
        if (l.buttons.some(([c]) => c === code)) return true;
      }
    }
    return false;
  }

  /** Descripción de los controles del jugador p (pantalla de controles y ayuda). */
  describe(p: number): string[] {
    const b = this.bindings[p];
    const lines = b.keys.map((l) => `Teclado: ${l.label}`);
    if (b.pad !== null) {
      const pad = this.pads()[b.pad];
      lines.push(`Mando ${b.pad + 1}${pad ? ` (${shortPadName(pad.id)})` : ""}: ${PAD_LABEL}`);
    }
    if (lines.length === 0) lines.push("Sin dispositivo asignado");
    return lines;
  }

  private keyAxis(layout: KeyLayout): [number, number] {
    const k = (codes: string[]) => (codes.some((c) => this.down.has(c)) ? 1 : 0);
    return [k(layout.right) - k(layout.left), k(layout.up) - k(layout.down)];
  }

  /** Construye la entrada de un tick para el jugador p y vacía sus pulsaciones acumuladas. */
  buildFrame(p: number, cameraRight: Vec2, cameraForward: Vec2, toOpponent: Vec2): InputFrame {
    const binding = this.bindings[p];
    let x = 0;
    let y = 0;
    let held = 0;
    for (const layout of binding.keys) {
      const [kx, ky] = this.keyAxis(layout);
      if (kx !== 0) x = kx;
      if (ky !== 0) y = ky;
      for (const [code, b] of layout.buttons) if (this.down.has(code)) held |= b;
    }
    let pressed = this.pressedAccum[p];

    // Mando: se sondea en cada tick y se detectan flancos de botón.
    const pad = binding.pad !== null ? this.pads()[binding.pad] ?? null : null;
    if (pad) {
      const ax = pad.axes[0] ?? 0;
      const ay = -(pad.axes[1] ?? 0);
      const dx = (pad.buttons[15]?.pressed ? 1 : 0) - (pad.buttons[14]?.pressed ? 1 : 0);
      const dy = (pad.buttons[12]?.pressed ? 1 : 0) - (pad.buttons[13]?.pressed ? 1 : 0);
      if (Math.hypot(ax, ay) > Math.hypot(x, y)) [x, y] = [ax, ay];
      if (dx !== 0 || dy !== 0) [x, y] = [dx, dy];
      let padHeld = 0;
      for (const [i, b] of PAD_BUTTONS) if (pad.buttons[i]?.pressed) padHeld |= b;
      pressed |= padHeld & ~this.padPrev[p];
      this.padPrev[p] = padHeld;
      held |= padHeld;
    }

    const len = Math.hypot(x, y);
    if (len > 1) [x, y] = [x / len, y / len];
    const { forward, lateral } = DuelCameraSolver.screenToDuel(x, y, cameraRight, cameraForward, toOpponent, DEAD_ZONE);
    this.pressedAccum[p] = 0;
    return { forward, lateral, held: held | pressed, pressed };
  }

  /**
   * Flancos de botones de navegación de todos los mandos conectados, como códigos virtuales
   * "padN:left|right|up|down|ok|back|start|l1|r1" (N = índice del mando). Se llama una vez por fotograma.
   */
  pollMenuPads(): string[] {
    const out: string[] = [];
    this.pads().forEach((pad, n) => {
      const prev = this.menuPrev.get(n) ?? new Set<string>();
      const now = new Set<string>();
      for (const [i, name] of PAD_MENU) if (pad.buttons[i]?.pressed) now.add(name);
      const ax = pad.axes[0] ?? 0;
      const ay = pad.axes[1] ?? 0;
      if (ax < -0.6) now.add("left");
      if (ax > 0.6) now.add("right");
      if (ay < -0.6) now.add("up");
      if (ay > 0.6) now.add("down");
      for (const name of now) if (!prev.has(name)) out.push(`pad${n}:${name}`);
      this.menuPrev.set(n, now);
    });
    return out;
  }

  /** Jugador al que pertenece el mando n en la asignación actual (o null). */
  padOwner(n: number): number | null {
    if (this.bindings[0].pad === n) return 0;
    if (this.bindings[1].pad === n) return 1;
    return null;
  }

  /** Jugador al que pertenece una tecla (o null). */
  keyOwner(code: string): number | null {
    for (let p = 0; p < 2; p++) {
      for (const l of this.bindings[p].keys) {
        if (l.left.includes(code) || l.right.includes(code) || l.up.includes(code) || l.down.includes(code) || l.buttons.some(([c]) => c === code)) return p;
      }
    }
    return null;
  }

  /** Dirección horizontal de una tecla para el jugador dueño (-1, 1) o 0. */
  keyDirection(code: string): number {
    for (const b of this.bindings) for (const l of b.keys) {
      if (l.left.includes(code)) return -1;
      if (l.right.includes(code)) return 1;
    }
    return 0;
  }

  clearPressed(): void {
    this.pressedAccum[0] = 0;
    this.pressedAccum[1] = 0;
  }

  padLabel(p: number): string | null {
    const i = this.bindings[p].pad;
    return i === null ? null : this.pads()[i]?.id ?? null;
  }
}

function shortPadName(id: string): string {
  const clean = id.replace(/\(.*?\)/g, "").replace(/\s+/g, " ").trim();
  return clean.length > 28 ? `${clean.slice(0, 28)}…` : clean || "mando";
}
