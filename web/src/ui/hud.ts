/**
 * HUD en HTML/CSS sobre el canvas: vida con grieta, Firmeza, Energía en 3 segmentos, Resonancia,
 * rondas, temporizador, avisos, panel de entrenamiento (estado, frame data, ventaja, historial
 * de entradas, física) y ayuda de controles.
 */
import { TICKS_PER_SECOND, Btn, type Buttons } from "../sim/core";
import type { MatchSimulation } from "../sim/match";
import type { Fighter } from "../sim/state";

export interface HudInfo {
  cameraLabel: string;
  matchup: string;
  training: boolean;
  p2Label: string;
  showPanel: boolean;
  showHelp: boolean;
  paused: boolean;
  fps: number;
  physics: { bodies: number; debris: number; impulses: number; ragdolls: number; propSpeed: number };
  history: { forward: number; lateral: number; held: Buttons; ticks: number }[];
  hitboxes: boolean;
  shake: boolean;
  quality: string;
  renderer: string;
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, parent: HTMLElement): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  e.className = cls;
  parent.appendChild(e);
  return e;
};

class FighterBars {
  readonly root: HTMLDivElement;
  private readonly name: HTMLDivElement;
  private readonly crack: HTMLDivElement;
  private readonly hp: HTMLDivElement;
  private readonly firmeza: HTMLDivElement;
  private readonly segs: HTMLDivElement[] = [];
  private readonly status: HTMLDivElement;

  constructor(parent: HTMLElement, side: "left" | "right") {
    this.root = el("div", `bars ${side}`, parent);
    this.name = el("div", "name", this.root);
    const hpWrap = el("div", "hp", this.root);
    this.crack = el("div", "crack", hpWrap);
    this.hp = el("div", "fill", hpWrap);
    const fWrap = el("div", "firmeza", this.root);
    this.firmeza = el("div", "fill", fWrap);
    const segWrap = el("div", "energy", this.root);
    for (let i = 0; i < 3; i++) this.segs.push(el("div", "seg", segWrap));
    this.status = el("div", "status", this.root);
  }

  update(sim: MatchSimulation, f: Fighter, who: string): void {
    const R = sim.rules;
    const wins = "●".repeat(f.wins) + "○".repeat(Math.max(0, R.roundsToWin - f.wins));
    this.name.textContent = `${who} · ${f.def.displayName}  ${wins}`;
    this.hp.style.width = `${(100 * Math.max(0, f.health)) / f.def.maxHealth}%`;
    this.crack.style.width = `${(100 * Math.min(f.def.maxHealth, f.health + f.grieta)) / f.def.maxHealth}%`;
    const fr = Math.max(0, f.firmeza / f.def.maxFirmeza);
    this.firmeza.style.width = `${100 * fr}%`;
    this.firmeza.style.background = fr > 0.5 ? "#4ad6ff" : fr > 0.25 ? "#ffb347" : "#ff4d4d";
    this.segs.forEach((s, i) => {
      const fill = Math.max(0, Math.min(1, (f.energy - i * R.energySegment) / R.energySegment));
      s.style.setProperty("--fill", `${fill * 100}%`);
      s.classList.toggle("full", fill >= 1);
    });
    const parts: string[] = [];
    if (f.resonanceActive) parts.push(`<b class="res">RESONANCIA ${(f.resonanceTicksLeft / 60).toFixed(1)}s</b>`);
    else if (!f.resonanceUsed) parts.push(`<span class="dim">Resonancia lista</span>`);
    if (!f.liberationUsed && f.energy >= R.liberationCost) parts.push(`<span class="lib">Liberación</span>`);
    if (f.comboHits > 1 && f.isInComboState) parts.push(`<b class="combo">${f.comboHits} golpes · ${f.comboDamage}</b>`);
    this.status.innerHTML = parts.join(" &nbsp; ");
  }
}

const BUTTON_NAMES: [Buttons, string][] = [[Btn.Rapida, "Ráp"], [Btn.Fuerte, "Fue"], [Btn.Poder, "Pod"], [Btn.Guardia, "Gua"], [Btn.Esquiva, "Esq"]];

export class Hud {
  private readonly bars: [FighterBars, FighterBars];
  private readonly timer: HTMLDivElement;
  private readonly sub: HTMLDivElement;
  private readonly toast: HTMLDivElement;
  private readonly panel: HTMLDivElement;
  private readonly help: HTMLDivElement;
  private toastUntil = 0;
  private readonly callout: HTMLDivElement;
  private calloutUntil = 0;
  private readonly flash: HTMLDivElement;
  private readonly combos: [HTMLDivElement, HTMLDivElement];

  constructor(root: HTMLElement) {
    const top = el("div", "top", root);
    this.bars = [new FighterBars(top, "left"), new FighterBars(top, "right")];
    const center = el("div", "center", top);
    this.timer = el("div", "timer", center);
    this.sub = el("div", "sub", center);
    this.toast = el("div", "toast", root);
    this.callout = el("div", "callout", root);
    this.flash = el("div", "flash", root);
    this.combos = [el("div", "combo-count left", root), el("div", "combo-count right", root)];
    this.panel = el("div", "panel training", root);
    this.help = el("div", "panel help", root);
    this.help.innerHTML = `
      <b>Controles</b> (H oculta)<br>
      P1: WASD mover · J Rápida · K Fuerte · L Poder · Espacio Guardia · I Esquiva · O Fuerte+Poder<br>
      P2: flechas · Num1/2/3 · Num0 Guardia · Num5 Esquiva · Num6 Fuerte+Poder<br>
      Mando: □/X Rápida · △/Y Fuerte · ○/B Poder · R1 Guardia · ✕/A Esquiva · R2 Fuerte+Poder · L1 Liberación · L2 Impulso<br>
      Adelante/atrás + botón = variante · Fuerte adelante = Quiebre · Fuerte atrás = Lanzador<br>
      Fuerte+Poder: Resonancia (1/ronda); dentro: Descarga, o Definitiva con 3 segmentos<br>
      Guardia+Esquiva recibiendo: Liberación · Poder+Esquiva en Resonancia: Impulso<br>
      <b>Herramientas</b><br>
      1/2/3 cámara A/B/C · 4 hitboxes · 5 CPU/humano · 6 dificultad · 7 dummy<br>
      8 versus/entrenamiento · 9 guardar telemetría · 0 sacudida · Q calidad · G física de depuración<br>
      C enfrentamiento · R reiniciar · P/Esc pausa · Tab panel · H ayuda`;
  }

  showToast(text: string, seconds = 1.6): void {
    this.toast.textContent = text;
    this.toast.classList.add("on");
    this.toastUntil = performance.now() + seconds * 1000;
  }

  /** Aviso corto (¡CONTRA!, ¡QUIEBRE!...). */
  showCallout(text: string, cls = ""): void {
    this.callout.textContent = text;
    this.callout.className = `callout on ${cls}`;
    this.calloutUntil = performance.now() + 650;
  }

  /** Destello de pantalla (impactos muy fuertes y K.O.). */
  flashScreen(opacity: number, ms = 90): void {
    this.flash.style.transition = "none";
    this.flash.style.opacity = String(opacity);
    requestAnimationFrame(() => {
      this.flash.style.transition = `opacity ${ms}ms ease-out`;
      this.flash.style.opacity = "0";
    });
  }

  update(sim: MatchSimulation, info: HudInfo): void {
    if (this.calloutUntil && performance.now() > this.calloutUntil) {
      this.callout.classList.remove("on");
      this.calloutUntil = 0;
    }
    // Contador de combo grande en el lado del atacante.
    sim.fighters.forEach((def) => {
      const box = this.combos[1 - def.index];
      const show = def.comboHits >= 2 && def.isInComboState;
      if (show) {
        box.innerHTML = `<b>${def.comboHits}</b><span>GOLPES</span><i>${def.comboDamage} daño</i>`;
        box.classList.add("on");
      } else if (box.classList.contains("on") && def.isActionable) {
        box.classList.remove("on");
      }
    });
    this.bars[0].update(sim, sim.fighters[0], "P1");
    this.bars[1].update(sim, sim.fighters[1], info.p2Label);
    this.timer.textContent = info.training ? "∞" : String(Math.ceil(Math.max(0, sim.roundTicksLeft) / TICKS_PER_SECOND));
    this.sub.textContent = `${info.training ? "ENTRENAMIENTO" : `Ronda ${sim.roundNumber}`} · ${info.cameraLabel} · ${info.matchup}${info.paused ? " · PAUSA" : ""}`;
    if (this.toastUntil && performance.now() > this.toastUntil) {
      this.toast.classList.remove("on");
      this.toastUntil = 0;
    }

    this.help.style.display = info.showHelp ? "block" : "none";
    this.panel.style.display = info.showPanel ? "block" : "none";
    if (!info.showPanel) return;
    const lines: string[] = [];
    for (const f of sim.fighters) {
      const a = f.action;
      const label = f.state === "Action" && a ? `${a.displayName} ${f.actionTick}/${a.startup + a.active + a.recovery} (${f.phase})` : f.state;
      const data = a ? ` <span class="dim">[pre ${a.startup} · act ${a.active} · rec ${a.recovery} · daño ${a.damage}]</span>` : "";
      lines.push(`<b>P${f.index + 1}</b> ${label}${data}`);
    }
    const adv = sim.lastAdvantage !== null ? `${sim.lastAdvantageAction}: P${sim.lastAdvantageAttacker + 1} ${sim.lastAdvantage >= 0 ? "+" : ""}${sim.lastAdvantage} ticks` : "—";
    lines.push(`Ventaja tras la última interacción: <b>${adv}</b>`);
    lines.push(`Distancia ${sim.distance.toFixed(2)} m · hitboxes ${info.hitboxes ? "sí" : "no"} · sacudida ${info.shake ? "sí" : "no"} · calidad ${info.quality}`);
    const ph = info.physics;
    lines.push(`<b>Física (Havok)</b>: ${ph.bodies} objetos · ${ph.debris} escombros · ${ph.impulses} impulsos · ragdolls ${ph.ragdolls} · vel. máx. ${ph.propSpeed.toFixed(1)} m/s`);
    lines.push(`<span class="dim">${info.renderer} · ${info.fps.toFixed(0)} FPS</span>`);
    lines.push(`<b>Historial P1</b>`);
    for (let i = info.history.length - 1; i >= 0 && i >= info.history.length - 10; i--) {
      const h = info.history[i];
      const dir = h.forward === 0 && h.lateral === 0 ? "·" : `${h.forward > 0 ? "adelante" : h.forward < 0 ? "atrás" : ""} ${h.lateral > 0 ? "lat+" : h.lateral < 0 ? "lat−" : ""}`.trim();
      const btns = BUTTON_NAMES.filter(([b]) => h.held & b).map(([, n]) => `[${n}]`).join("");
      lines.push(`<span class="mono">${String(h.ticks).padStart(4, " ")}  ${dir} ${btns}</span>`);
    }
    this.panel.innerHTML = lines.join("<br>");
  }
}
