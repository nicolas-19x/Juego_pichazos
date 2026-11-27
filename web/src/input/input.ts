/**
 * Entrada: teclado por eventos (ignorando la autorrepetición) y mandos sondeados en cada tick.
 * Las pulsaciones se acumulan entre ticks para no perderse aunque el juego vaya a más de 60 FPS
 * o el navegador agrupe eventos (ver INVESTIGACION_WEB.md §4.2).
 */
import { DuelCameraSolver } from "../sim/camera";
import { Btn, type Buttons, type InputFrame } from "../sim/core";
import type { Vec2 } from "../sim/math";

export const DEAD_ZONE = 0.35;

interface KeyMap {
  left: string[];
  right: string[];
  up: string[];
  down: string[];
  buttons: [string, Buttons][];
}

const P1: KeyMap = {
  left: ["KeyA"], right: ["KeyD"], up: ["KeyW"], down: ["KeyS"],
  buttons: [["KeyJ", Btn.Rapida], ["KeyK", Btn.Fuerte], ["KeyL", Btn.Poder], ["Space", Btn.Guardia], ["KeyI", Btn.Esquiva], ["KeyO", Btn.Fuerte | Btn.Poder]],
};
const P2: KeyMap = {
  left: ["ArrowLeft"], right: ["ArrowRight"], up: ["ArrowUp"], down: ["ArrowDown"],
  buttons: [["Numpad1", Btn.Rapida], ["Numpad2", Btn.Fuerte], ["Numpad3", Btn.Poder], ["Numpad0", Btn.Guardia], ["Numpad5", Btn.Esquiva], ["Numpad6", Btn.Fuerte | Btn.Poder]],
};
const MAPS = [P1, P2];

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

export type HotkeyHandler = (code: string) => void;

export class InputManager {
  private readonly down = new Set<string>();
  private readonly pressedAccum = [0, 0];
  private readonly padPrev: Buttons[] = [0, 0];
  onHotkey: HotkeyHandler | null = null;
  onFirstInteraction: (() => void) | null = null;

  constructor(target: Window) {
    target.addEventListener("keydown", (e) => {
      this.onFirstInteraction?.();
      if (e.code.startsWith("F") && e.code.length <= 3) e.preventDefault(); // F1..F12
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Tab"].includes(e.code)) e.preventDefault();
      if (e.repeat) return;
      this.down.add(e.code);
      for (let p = 0; p < 2; p++) for (const [code, b] of MAPS[p].buttons) if (code === e.code) this.pressedAccum[p] |= b;
      this.onHotkey?.(e.code);
    });
    target.addEventListener("keyup", (e) => this.down.delete(e.code));
    target.addEventListener("blur", () => this.down.clear());
    target.addEventListener("pointerdown", () => this.onFirstInteraction?.());
  }

  private keyAxis(map: KeyMap): [number, number] {
    const k = (codes: string[]) => (codes.some((c) => this.down.has(c)) ? 1 : 0);
    return [k(map.right) - k(map.left), k(map.up) - k(map.down)];
  }

  private pad(index: number): Gamepad | null {
    const pads = typeof navigator !== "undefined" && navigator.getGamepads ? navigator.getGamepads() : [];
    const list = [...pads].filter((p): p is Gamepad => !!p && p.connected);
    return list[index] ?? null;
  }

  /** Construye la entrada de un tick para el jugador p y vacía sus pulsaciones acumuladas. */
  buildFrame(p: number, cameraRight: Vec2, cameraForward: Vec2, toOpponent: Vec2): InputFrame {
    const map = MAPS[p];
    let [x, y] = this.keyAxis(map);
    let held = 0;
    for (const [code, b] of map.buttons) if (this.down.has(code)) held |= b;
    let pressed = this.pressedAccum[p];

    // Mando: se sondea en cada tick y se detectan flancos de botón.
    const pad = this.pad(p);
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

  clearPressed(): void {
    this.pressedAccum[0] = 0;
    this.pressedAccum[1] = 0;
  }

  padLabel(p: number): string | null {
    return this.pad(p)?.id ?? null;
  }
}
