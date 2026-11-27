/**
 * Matemáticas de la simulación en el plano del suelo (X, Z).
 * Sin dependencias del motor: se prueba en Node con Vitest.
 * Port de Umbral/Assets/_Umbral/Scripts/Simulation/Core/SimMath.cs
 */
export class Vec2 {
  constructor(public readonly x: number, public readonly z: number) {}

  static readonly zero = new Vec2(0, 0);

  get length(): number {
    return Math.sqrt(this.x * this.x + this.z * this.z);
  }

  get sqrLength(): number {
    return this.x * this.x + this.z * this.z;
  }

  get normalized(): Vec2 {
    const len = this.length;
    return len > 1e-5 ? new Vec2(this.x / len, this.z / len) : Vec2.zero;
  }

  /** Perpendicular a la izquierda (vista desde arriba, Y arriba). */
  get perpLeft(): Vec2 {
    return new Vec2(-this.z, this.x);
  }

  add(o: Vec2): Vec2 {
    return new Vec2(this.x + o.x, this.z + o.z);
  }

  sub(o: Vec2): Vec2 {
    return new Vec2(this.x - o.x, this.z - o.z);
  }

  scale(s: number): Vec2 {
    return new Vec2(this.x * s, this.z * s);
  }

  neg(): Vec2 {
    return new Vec2(-this.x, -this.z);
  }

  static dot(a: Vec2, b: Vec2): number {
    return a.x * b.x + a.z * b.z;
  }

  static distance(a: Vec2, b: Vec2): number {
    return a.sub(b).length;
  }

  toString(): string {
    return `(${this.x.toFixed(2)}, ${this.z.toFixed(2)})`;
  }
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export const vec3FromGround = (g: Vec2, y: number): Vec3 => ({ x: g.x, y, z: g.z });

export const clamp = (v: number, min: number, max: number): number => (v < min ? min : v > max ? max : v);

/** Devuelve -1, 0 o 1 aplicando una zona muerta. */
export const quantize = (v: number, deadZone: number): -1 | 0 | 1 => (v > deadZone ? 1 : v < -deadZone ? -1 : 0);

/**
 * Rota un vector del plano alrededor del eje vertical.
 * Convención: +90° lleva (0,1) a (1,0), igual que la versión C#/Unity.
 */
export function rotateY(v: Vec2, degrees: number): Vec2 {
  const r = (degrees * Math.PI) / 180;
  const c = Math.cos(r);
  const s = Math.sin(r);
  return new Vec2(v.x * c + v.z * s, -v.x * s + v.z * c);
}

/** Generador pseudoaleatorio con semilla (mulberry32). La simulación nunca usa Math.random. */
export class Rng {
  private state: number;

  constructor(seed: number) {
    this.state = seed >>> 0 || 0x9e3779b9;
  }

  /** [0, 1) */
  next(): number {
    let t = (this.state = (this.state + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Entero en [min, max) */
  int(min: number, max: number): number {
    return min + Math.floor(this.next() * (max - min));
  }
}
