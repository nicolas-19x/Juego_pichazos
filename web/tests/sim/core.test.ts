import { describe, expect, it } from "vitest";
import { Btn, CombatClock, InputBuffer } from "../../src/sim/core";
import { getAction, resolveMove, validateCharacter } from "../../src/sim/data";
import { Vec2, rotateY } from "../../src/sim/math";
import { createAriana, createBastion, createEje, createNico } from "../../src/sim/roster";

describe("Núcleo", () => {
  it("60 frames de 60 Hz dan 60 ticks", () => {
    const clock = new CombatClock();
    let total = 0;
    for (let i = 0; i < 60; i++) total += clock.advance(1 / 60);
    expect(total).toBe(60);
  });

  it("el reloj es independiente de los FPS", () => {
    for (const fps of [30, 75, 144, 240]) {
      const clock = new CombatClock();
      let total = 0;
      for (let i = 0; i < fps * 10; i++) total += clock.advance(1 / fps);
      expect(total).toBeGreaterThanOrEqual(599);
      expect(total).toBeLessThanOrEqual(600);
    }
  });

  it("limita los ticks tras un parón", () => {
    const clock = new CombatClock();
    expect(clock.advance(2)).toBe(clock.maxTicksPerAdvance);
    expect(clock.advance(0)).toBe(0);
  });

  it("el buffer acepta dentro de la ventana y caduca", () => {
    const b = new InputBuffer();
    b.register(Btn.Rapida, 10);
    expect(b.has(Btn.Rapida, 10)).toBe(true);
    expect(b.has(Btn.Rapida, 10 + InputBuffer.defaultWindow)).toBe(true);
    expect(b.has(Btn.Rapida, 11 + InputBuffer.defaultWindow)).toBe(false);
  });

  it("cada pulsación se consume una vez", () => {
    const b = new InputBuffer();
    b.register(Btn.Fuerte | Btn.Poder, 5);
    expect(b.hasChord(Btn.Fuerte, Btn.Poder, 6)).toBe(true);
    b.consume(Btn.Fuerte);
    expect(b.has(Btn.Fuerte, 6)).toBe(false);
    expect(b.has(Btn.Poder, 6)).toBe(true);
  });

  it("las definiciones del roster son válidas", () => {
    expect(validateCharacter(createEje())).toEqual([]);
    expect(validateCharacter(createBastion())).toEqual([]);
    expect(validateCharacter(createNico())).toEqual([]);
    expect(validateCharacter(createAriana())).toEqual([]);
  });

  it("EJE y BASTIÓN se diferencian", () => {
    const eje = createEje();
    const bastion = createBastion();
    expect(bastion.maxHealth).toBeGreaterThan(eje.maxHealth);
    expect(eje.walkForward).toBeGreaterThan(bastion.walkForward);
    expect(bastion.bodyHeight).toBeGreaterThan(eje.bodyHeight);
    expect(resolveMove(eje, Btn.Poder, "Neutral")!.projectile).not.toBeNull();
    expect(resolveMove(bastion, Btn.Poder, "Neutral")!.projectile).toBeNull();
  });

  it("sin variante direccional se usa la neutral", () => {
    const eje = createEje();
    expect(resolveMove(eje, Btn.Rapida, "Adelante")!.id).toBe("eje_rapida");
    expect(resolveMove(eje, Btn.Fuerte, "Adelante")!.id).toBe("eje_quiebre");
    expect(getAction(eje, "no_existe")).toBeUndefined();
  });

  it("rotateY sigue la convención del prototipo", () => {
    const r = rotateY(new Vec2(0, 1), 90);
    expect(r.x).toBeCloseTo(1, 4);
    expect(r.z).toBeCloseTo(0, 4);
  });
});
