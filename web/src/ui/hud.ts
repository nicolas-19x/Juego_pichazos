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
  p1Label: string;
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
  private readonly gaugeWrap: HTMLDivElement;
  private readonly gaugeFill: HTMLDivElement;
  private readonly gaugeLabel: HTMLDivElement;
  private readonly fWrap: HTMLDivElement;
  readonly rank: HTMLDivElement;
  private lastRank = -1;

  constructor(parent: HTMLElement, side: "left" | "right") {
    this.root = el("div", `bars ${side}`, parent);
    this.name = el("div", "name", this.root);
    const hpWrap = el("div", "hp", this.root);
    this.crack = el("div", "crack", hpWrap);
    this.hp = el("div", "fill", hpWrap);
    // Estructura (antes Firmeza): baja con golpes, bloqueos y contras; a cero, Remate.
    this.fWrap = el("div", "firmeza", this.root);
    this.firmeza = el("div", "fill", this.fWrap);
    const segWrap = el("div", "energy", this.root);
    for (let i = 0; i < 3; i++) this.segs.push(el("div", "seg", segWrap));
    // Recurso de firma (Calor / Gracia).
    this.gaugeWrap = el("div", "gauge", this.root);
    this.gaugeLabel = el("div", "glabel", this.gaugeWrap);
    const gbar = el("div", "gbar", this.gaugeWrap);
    this.gaugeFill = el("div", "gfill", gbar);
    this.status = el("div", "status", this.root);
    this.rank = el("div", `style-rank ${side}`, parent.parentElement ?? parent);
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
    this.fWrap.classList.toggle("danger", fr < 0.25 || f.state === "GuardBroken");
    const st = f.def.style;
    this.gaugeWrap.style.display = st ? "" : "none";
    if (st) {
      const burst = f.burstTicks > 0;
      this.gaugeLabel.textContent = burst ? st.burstName.toUpperCase() : st.gaugeName.toUpperCase();
      this.gaugeFill.style.width = `${Math.min(100, (100 * f.gauge) / R.gaugeMax)}%`;
      this.gaugeWrap.className = `gauge ${st.kind}${burst ? " burst" : ""}`;
    }
    // Rango de estilo (D → SSS).
    const names = ["D", "C", "B", "A", "S", "SS", "SSS"];
    const r = f.styleRank;
    const show = f.styleScore > 5;
    this.rank.style.opacity = show ? "1" : "0";
    if (r !== this.lastRank) {
      this.rank.innerHTML = `<b>${names[r]}</b><i></i>`;
      this.rank.className = `style-rank ${this.root.classList.contains("left") ? "left" : "right"} r${r}`;
      if (r > this.lastRank && this.lastRank >= 0) {
        this.rank.classList.remove("pop");
        void this.rank.offsetWidth;
        this.rank.classList.add("pop");
      }
      this.lastRank = r;
    }
    const lo = R.styleRanks[r];
    const hi = R.styleRanks[r + 1] ?? R.styleMax;
    const bar = this.rank.querySelector("i") as HTMLElement | null;
    if (bar) bar.style.width = `${Math.max(0, Math.min(100, (100 * (f.styleScore - lo)) / Math.max(1, hi - lo)))}%`;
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
  private readonly prompt: HTMLDivElement;
  private readonly letterbox: HTMLDivElement;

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
    this.prompt = el("div", "prompt", root);
    this.letterbox = el("div", "letterbox", root);
    el("div", "lb-top", this.letterbox);
    el("div", "lb-bottom", this.letterbox);
    this.panel = el("div", "panel training", root);
    this.help = el("div", "panel help", root);
  }

  /** Aviso flotante sobre un luchador (posición en píxeles de pantalla) o null para ocultarlo. */
  setPrompt(text: string | null, x = 0, y = 0): void {
    if (!text) {
      this.prompt.classList.remove("on");
      return;
    }
    if (this.prompt.textContent !== text) this.prompt.textContent = text;
    this.prompt.style.left = `${x}px`;
    this.prompt.style.top = `${y}px`;
    this.prompt.classList.add("on");
  }

  /** Bandas de cine (Remate). */
  setCinematic(on: boolean): void {
    this.letterbox.classList.toggle("on", on);
  }

  setHelp(html: string): void {
    this.help.innerHTML = html;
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
    this.bars[0].update(sim, sim.fighters[0], info.p1Label);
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
