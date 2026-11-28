/**
 * Reloj de paso fijo, entrada y buffer de entradas.
 * Port de CombatClock.cs y CombatInput.cs.
 */

export const TICKS_PER_SECOND = 60;
export const TICK_SECONDS = 1 / TICKS_PER_SECOND;

/**
 * Convierte el tiempo real de cada frame en ticks enteros de simulación,
 * para que las ventanas de combate no dependan de los FPS.
 */
export class CombatClock {
  /** Máximo de ticks por frame (evita la "espiral de la muerte" tras un parón). */
  maxTicksPerAdvance = 8;
  totalTicks = 0;
  private accumulator = 0;

  /** Fracción [0,1) del siguiente tick ya transcurrida (interpolación visual). */
  get alpha(): number {
    return this.accumulator / TICK_SECONDS;
  }

  advance(deltaSeconds: number): number {
    if (!(deltaSeconds > 0)) deltaSeconds = 0;
    this.accumulator += deltaSeconds;
    let ticks = Math.floor((this.accumulator + 1e-9) / TICK_SECONDS);
    if (ticks > this.maxTicksPerAdvance) {
      ticks = this.maxTicksPerAdvance;
      this.accumulator = 0;
    } else {
      this.accumulator -= ticks * TICK_SECONDS;
      if (this.accumulator < 0) this.accumulator = 0;
    }
    this.totalTicks += ticks;
    return ticks;
  }

  reset(): void {
    this.accumulator = 0;
    this.totalTicks = 0;
  }
}

/** Botones de combate (máscara de bits). */
export const Btn = {
  None: 0,
  Rapida: 1 << 0,
  Fuerte: 1 << 1,
  Poder: 1 << 2,
  Guardia: 1 << 3,
  Esquiva: 1 << 4,
} as const;
export type Buttons = number;

const ALL_BUTTONS = [Btn.Rapida, Btn.Fuerte, Btn.Poder, Btn.Guardia, Btn.Esquiva];

/**
 * Entrada de un luchador para un tick. La dirección llega relativa al rival:
 * forward = hacia el rival (+1) o alejándose (-1); lateral = paso a su izquierda (+1) o derecha (-1).
 * pressed acumula las pulsaciones desde el tick anterior (no se pierden entre frames).
 */
export interface InputFrame {
  forward: -1 | 0 | 1;
  lateral: -1 | 0 | 1;
  held: Buttons;
  pressed: Buttons;
}

export const emptyInput = (): InputFrame => ({ forward: 0, lateral: 0, held: 0, pressed: 0 });

export const isHeld = (f: InputFrame, b: Buttons): boolean => (f.held & b) === b;

/**
 * Buffer de entradas: recuerda el tick de cada pulsación para aceptar órdenes que llegan
 * un poco antes de que el luchador pueda actuar. Cada pulsación se consume una sola vez.
 */
export class InputBuffer {
  static readonly defaultWindow = 6;
  private static readonly never = -1e15;

  window = InputBuffer.defaultWindow;
  private readonly pressTick = new Array<number>(ALL_BUTTONS.length).fill(InputBuffer.never);

  clear(): void {
    this.pressTick.fill(InputBuffer.never);
  }

  register(pressed: Buttons, tick: number): void {
    for (let i = 0; i < ALL_BUTTONS.length; i++) {
      if (pressed & ALL_BUTTONS[i]) this.pressTick[i] = tick;
    }
  }

  has(button: Buttons, tick: number): boolean {
    const i = ALL_BUTTONS.indexOf(button);
    return i >= 0 && tick - this.pressTick[i] <= this.window && tick >= this.pressTick[i];
  }

  hasChord(a: Buttons, b: Buttons, tick: number): boolean {
    return this.has(a, tick) && this.has(b, tick);
  }

  /** Tick de la última pulsación pendiente del botón (o -infinito). */
  pressedAt(button: Buttons): number {
    const i = ALL_BUTTONS.indexOf(button);
    return i >= 0 ? this.pressTick[i] : InputBuffer.never;
  }

  consume(buttons: Buttons): void {
    for (let i = 0; i < ALL_BUTTONS.length; i++) {
      if (buttons & ALL_BUTTONS[i]) this.pressTick[i] = InputBuffer.never;
    }
  }
}
