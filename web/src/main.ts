/**
 * Arranque: motor (WebGL2 por defecto; WebGPU con ?webgpu=1 si está disponible), Havok y juego.
 * Parámetros de URL: calidad=bajo|medio|alto · camara=A|B|C · entrenamiento=1 · auto=1 (CPU vs CPU) · semilla=N · directo=1 (sin menú)
 */
import "./style.css";
import { Engine, WebGPUEngine, type AbstractEngine } from "@babylonjs/core";
import type { CameraMode } from "./sim/camera";
import { Game } from "./game/game";
import { loadHavok } from "./physics/world";
import { loadSkinnedAssets } from "./fighters/skinned";
import { createScene, type QualityLevel } from "./render/scene";

declare global {
  interface Window {
    __umbral?: { ready: boolean; error?: string; game?: Game; renderer?: string };
  }
}

async function createEngine(canvas: HTMLCanvasElement, wantWebGPU: boolean): Promise<{ engine: AbstractEngine; renderer: string }> {
  if (wantWebGPU && (await WebGPUEngine.IsSupportedAsync)) {
    const engine = new WebGPUEngine(canvas, { antialias: true });
    await engine.initAsync();
    return { engine, renderer: "WebGPU" };
  }
  const engine = new Engine(canvas, true, { preserveDrawingBuffer: true, stencil: true, powerPreference: "high-performance" }, true);
  return { engine, renderer: `WebGL${engine.webGLVersion}` };
}

async function main(): Promise<void> {
  window.__umbral = { ready: false };
  const params = new URLSearchParams(window.location.search);
  const quality = (["bajo", "medio", "alto"].includes(params.get("calidad") ?? "") ? params.get("calidad") : "alto") as QualityLevel;
  const cam = ({ A: "Lateral25D", B: "DioramaEjeDuelo", C: "ArenaLibre" } as Record<string, CameraMode>)[params.get("camara") ?? "B"] ?? "DioramaEjeDuelo";

  const canvas = document.getElementById("game") as HTMLCanvasElement;
  const loading = document.getElementById("loading")!;
  const { engine, renderer } = await createEngine(canvas, params.get("webgpu") === "1");
  if (quality === "bajo") engine.setHardwareScalingLevel(1.5);

  loading.textContent = "Cargando física (Havok)…";
  const havok = await loadHavok();
  loading.textContent = "Cargando personajes…";
  await loadSkinnedAssets();

  const scene = createScene(engine);
  const game = new Game(engine, scene, havok, document.getElementById("hud")!, {
    quality, camera: cam, training: params.get("entrenamiento") === "1", autoplay: params.get("auto") === "1",
    seed: Number(params.get("semilla") ?? Date.now() % 100000), renderer,
    // Sin parámetros de herramienta, el juego abre con el menú de inicio.
    menu: !["auto", "entrenamiento", "directo"].some((k) => params.has(k)),
  });

  let last = performance.now();
  engine.runRenderLoop(() => {
    const now = performance.now();
    const dt = Math.min(0.25, (now - last) / 1000);
    last = now;
    game.frame(dt);
    scene.render();
  });
  window.addEventListener("resize", () => engine.resize());

  await scene.whenReadyAsync();
  loading.remove();
  window.__umbral = { ready: true, game, renderer };
}

main().catch((err: unknown) => {
  console.error(err);
  const msg = err instanceof Error ? `${err.message}` : String(err);
  window.__umbral = { ready: false, error: msg };
  const loading = document.getElementById("loading");
  if (loading) loading.textContent = `Error al iniciar: ${msg}`;
});
