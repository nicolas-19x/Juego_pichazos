/**
 * Sonido procedural del graybox con Web Audio (sin archivos ni licencias de terceros).
 * Se desbloquea con la primera pulsación, como exigen los navegadores.
 * En la Fase 2 se sustituye por el audio engine v2 de Babylon con clips propios.
 */
import { HitIntensity } from "../sim/data";

export class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private readonly buffers = new Map<string, AudioBuffer>();
  private lastPlay = new Map<string, number>();
  volume = 0.5;
  /** Atenuación (0..1) para la demostración de fondo del menú. */
  setDucked(on: boolean): void {
    this.ducked = on;
    if (this.master) this.master.gain.value = this.volume * (on ? 0.15 : 1);
  }
  private ducked = false;

  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === "suspended") void this.ctx.resume();
      return;
    }
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    this.ctx = new Ctx();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.volume * (this.ducked ? 0.15 : 1);
    this.master.connect(this.ctx.destination);
    this.build();
  }

  private make(seconds: number, fn: (t: number, env: number, rnd: () => number) => number): AudioBuffer {
    const ctx = this.ctx!;
    const n = Math.max(1, Math.floor(seconds * ctx.sampleRate));
    const buf = ctx.createBuffer(1, n, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let seed = 1234567;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff) * 2 - 1;
    for (let i = 0; i < n; i++) data[i] = Math.max(-1, Math.min(1, fn(i / ctx.sampleRate, 1 - i / n, rnd)));
    return buf;
  }

  private build(): void {
    const hit = (dur: number, freq: number, gain: number, crunch = false) =>
      this.make(dur, (t, env, rnd) => {
        const body = Math.sin(2 * Math.PI * freq * t * (1 - (0.5 * t) / dur));
        let s = (rnd() * 0.6 + body * 0.7) * env * env;
        if (crunch) s = Math.sign(s) * Math.sqrt(Math.abs(s)) * 0.8;
        return s * gain;
      });
    const tone = (dur: number, freq: number, gain: number, noise: number, harm = 0) =>
      this.make(dur, (t, env, rnd) => {
        let s = Math.sin(2 * Math.PI * freq * t);
        if (harm) s = s * 0.6 + Math.sin(2 * Math.PI * harm * t) * 0.4;
        return (s + rnd() * noise) * env * gain;
      });
    let last = 0;
    this.buffers.set("leve", hit(0.07, 900, 0.55));
    this.buffers.set("media", hit(0.1, 600, 0.7));
    this.buffers.set("fuerte", hit(0.16, 320, 0.9));
    this.buffers.set("definitiva", hit(0.35, 140, 1));
    this.buffers.set("bloqueo", tone(0.06, 1800, 0.35, 0.4));
    this.buffers.set("contra", tone(0.25, 1320, 0.5, 0, 1980));
    this.buffers.set("quiebre", hit(0.22, 220, 0.9, true));
    this.buffers.set("armadura", tone(0.12, 260, 0.6, 0.2));
    this.buffers.set("accion", this.make(0.09, (_t, env, rnd) => ((last = last + (rnd() - last) * 0.15), last * Math.sin(Math.PI * (1 - env)) * 0.6)));
    this.buffers.set("golpeSeco", hit(0.12, 120, 0.5, true));
    let phase = 0;
    this.buffers.set("resonancia", this.make(0.6, (t, env) => {
      phase += (2 * Math.PI * (200 + (700 * t) / 0.6)) / this.ctx!.sampleRate;
      return Math.sin(phase) * Math.sin(Math.PI * (1 - env)) * 0.45;
    }));
    this.buffers.set("ronda", tone(0.4, 660, 0.4, 0, 990));
    // Golpe a tiempo: tic brillante y corto (metrónomo).
    this.buffers.set("beat", this.make(0.07, (t, env) => (Math.sin(2 * Math.PI * 2093 * t) * 0.7 + Math.sin(2 * Math.PI * 4186 * t) * 0.3) * Math.exp(-t * 60) * env * 0.7));
    // Esquiva: soplo de aire que barre en frecuencia.
    let wl = 0;
    this.buffers.set("whoosh", this.make(0.28, (t, env, rnd) => {
      const c = 0.04 + 0.5 * Math.sin(Math.PI * (t / 0.28));
      wl = wl + (rnd() - wl) * c;
      return wl * Math.sin(Math.PI * (1 - env)) * 0.9;
    }));
    // EX / Remate: subida de energía.
    let ph = 0;
    this.buffers.set("ex", this.make(0.32, (t, env, rnd) => {
      ph += (2 * Math.PI * (300 + 1400 * (t / 0.32) ** 2)) / this.ctx!.sampleRate;
      return (Math.sin(ph) * 0.6 + rnd() * 0.15) * Math.sin(Math.PI * (1 - env)) * 0.6;
    }));
    // Golpe final del Remate: estruendo grave con cola.
    this.buffers.set("remate", this.make(0.9, (t, env, rnd) => {
      const body = Math.sin(2 * Math.PI * 70 * t * (1 - 0.4 * t)) * Math.exp(-t * 4);
      const crack = rnd() * Math.exp(-t * 25);
      return Math.max(-1, Math.min(1, (body * 1.2 + crack * 0.8) * env));
    }));
    // "Cristal": campanilla brillante (golpes de luz de ARIANA).
    this.buffers.set("cristal", this.make(0.35, (t, env, rnd) => {
      const bell = Math.sin(2 * Math.PI * 1760 * t) * 0.5 + Math.sin(2 * Math.PI * 2637 * t) * 0.3 + Math.sin(2 * Math.PI * 3520 * t) * 0.2;
      const hit = Math.exp(-t * 400) * rnd() * 0.6;
      return (bell * Math.exp(-t * 9) + hit) * env * 0.55;
    }));
    // "Toc" de raqueta: golpe seco de madera y goma con el pitido corto de la pelota.
    this.buffers.set("toc", this.make(0.09, (t, env, rnd) => {
      const click = Math.exp(-t * 900) * rnd();
      const wood = Math.sin(2 * Math.PI * 1150 * t) * Math.exp(-t * 70);
      const ball = Math.sin(2 * Math.PI * 2600 * t) * Math.exp(-t * 55) * 0.6;
      return (click * 0.7 + wood * 0.6 + ball) * env * 0.8;
    }));
  }

  play(key: string, volume = 1, pitch = 1): void {
    if (!this.ctx || !this.master) return;
    const buf = this.buffers.get(key);
    if (!buf) return;
    // Límite de voces simple: no repetir el mismo sonido más de una vez cada 25 ms.
    const now = this.ctx.currentTime;
    if (now - (this.lastPlay.get(key) ?? -1) < 0.025) return;
    this.lastPlay.set(key, now);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = pitch;
    const g = this.ctx.createGain();
    g.gain.value = volume;
    src.connect(g).connect(this.master);
    src.start();
  }

  hit(outcome: string, intensity: HitIntensity): void {
    const jitter = 0.95 + Math.random() * 0.1;
    switch (outcome) {
      case "Hit":
        this.play(["leve", "media", "fuerte", "definitiva"][intensity] ?? "media", 1, jitter);
        break;
      case "Blocked":
        this.play("bloqueo", 0.9, jitter);
        break;
      case "Parried":
        this.play("contra");
        break;
      case "Armored":
        this.play("armadura", 0.9);
        break;
      case "GuardBreak":
        this.play("quiebre");
        break;
      default:
        break;
    }
  }
}
