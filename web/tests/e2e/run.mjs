// Prueba e2e del graybox: arranca el build en Chromium, juega CPU contra CPU, saca capturas
// en momentos clave, prueba el teclado y falla si hay errores de consola.
// Uso: npm run build && npm run e2e
import { createRequire } from "node:module";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../dist");
const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "out");
fs.mkdirSync(out, { recursive: true });

const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".wasm": "application/wasm", ".png": "image/png" };
const server = http.createServer((req, res) => {
  const file = path.join(root, decodeURIComponent(new URL(req.url, "http://x").pathname.replace(/^\/$/, "/index.html")));
  if (!file.startsWith(root) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { "Content-Type": types[path.extname(file)] ?? "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const base = `http://127.0.0.1:${server.address().port}/`;

const report = { checks: [], errors: [], screenshots: [] };
const check = (name, ok, detail = "") => { report.checks.push({ name, ok, detail }); console.log(`${ok ? "OK  " : "FALLO"} ${name} ${detail}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch();
async function open(query) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on("console", (m) => { if (m.type() === "error") report.errors.push(m.text()); });
  page.on("pageerror", (e) => report.errors.push(String(e)));
  await page.goto(base + "?" + query);
  await page.waitForFunction(() => window.__umbral?.ready || window.__umbral?.error, null, { timeout: 90000 });
  const err = await page.evaluate(() => window.__umbral?.error);
  if (err) throw new Error("El juego no arrancó: " + err);
  return page;
}
const shot = async (page, name) => { const f = path.join(out, name + ".png"); await page.screenshot({ path: f }); report.screenshots.push(f); };
const counters = (page) => page.evaluate(() => ({ ...window.__umbral.game.counters, phys: { ...window.__umbral.game.physics.stats, debris: window.__umbral.game.physics.activeDebris } }));
async function waitFor(page, pred, timeoutMs) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) { const c = await counters(page); if (pred(c)) return c; await sleep(250); }
  return counters(page);
}

try {
  // 1) CPU contra CPU con física.
  const page = await open("auto=1&semilla=7&calidad=medio");
  check("arranca con " + (await page.evaluate(() => window.__umbral.renderer)), true);
  await sleep(2500);
  await shot(page, "01_inicio_diorama");
  let c = await waitFor(page, (c) => c.hits >= 3 && c.phys.debris > 0, 60000);
  await shot(page, "02_impactos_escombros");
  check("hay impactos", c.hits >= 3, `hits=${c.hits}`);
  check("los impactos sueltan escombros con física", c.phys.debrisSpawned > 0, `escombros=${c.phys.debrisSpawned}`);
  c = await waitFor(page, (c) => c.kos >= 1, 240000);
  check("hay un K.O.", c.kos >= 1, `kos=${c.kos} rondas=${c.rounds}`);
  await sleep(700);
  await shot(page, "03_ko_ragdoll");
  check("el K.O. genera ragdoll", c.phys.ragdolls >= 1, `ragdolls=${c.phys.ragdolls}`);
  c = await counters(page);
  check("la física recibió impulsos", c.phys.impulses > 0, `impulsos=${c.phys.impulses}`);
  const moved = await page.evaluate(() => window.__umbral.game.physics.propsDisplaced(0.3));
  check("los objetos de la arena se desplazan con los combates", moved >= 1, `desplazados=${moved} choques_muro=${c.wallSlams}`);
  // Cámaras A y C.
  await page.keyboard.press("Digit1"); await sleep(2500); await shot(page, "04_camara_A_2_5D");
  await page.keyboard.press("Digit3"); await sleep(2500); await shot(page, "05_camara_C_libre");
  // Entrenamiento con hitboxes y panel.
  await page.keyboard.press("Digit2"); await page.keyboard.press("Digit8"); await page.keyboard.press("Digit4");
  await sleep(4000); await shot(page, "06_entrenamiento_hitboxes");
  const sim = await page.evaluate(() => { const s = window.__umbral.game.sim.current; return { phase: s.phase, ticks: s.tick, p1: s.fighters[0].health, p2: s.fighters[1].health }; });
  check("la simulación avanza", sim.ticks > 100, JSON.stringify(sim));
  await page.close();

  // 2) Teclado: D acerca a P1 al rival con la cámara diorama.
  const p2 = await open("entrenamiento=1&semilla=3&calidad=bajo");
  await p2.keyboard.press("Digit7"); // rival: Quieto
  await p2.waitForFunction(() => window.__umbral.game.sim.current.phase === "Fighting", null, { timeout: 30000 });
  const x0 = await p2.evaluate(() => window.__umbral.game.sim.current.fighters[0].position.x);
  await p2.keyboard.down("KeyD"); await sleep(1500); await p2.keyboard.up("KeyD");
  const x1 = await p2.evaluate(() => window.__umbral.game.sim.current.fighters[0].position.x);
  check("tecla D acerca a P1 al rival", x1 > x0 + 0.3, `x ${x0.toFixed(2)} → ${x1.toFixed(2)}`);
  await p2.keyboard.press("KeyJ"); await sleep(300);
  const used = await p2.evaluate(() => window.__umbral.game.eventLog.some((e) => e.startsWith("ActionStarted:") && e.endsWith(":nico_rapida")));
  check("tecla J lanza la Rápida", used);
  await p2.close();

  // 3) Menú de inicio → Versus 2 jugadores con teclado compartido (sin mandos).
  const p3 = await open("semilla=5&calidad=bajo");
  const menuOn = () => p3.evaluate(() => !!document.querySelector(".menu.on"));
  check("abre con el menú de inicio", await menuOn());
  await shot(p3, "07_menu_inicio");
  await p3.keyboard.press("ArrowDown"); await p3.keyboard.press("Enter"); await sleep(300);
  await shot(p3, "08_seleccion_versus");
  const title = await p3.evaluate(() => document.querySelector(".menu h2")?.textContent);
  check("selección de personajes en Versus 2 jugadores", title === "Versus 2 jugadores", String(title));
  await p3.keyboard.press("KeyD"); // P1 cambia de personaje (NICO → ARIANA)
  await p3.keyboard.press("ArrowRight"); // P2 cambia (ARIANA → NICO)
  await p3.keyboard.press("Enter"); await sleep(200);
  check("el menú se cierra al empezar", !(await menuOn()));
  const picked = await p3.evaluate(() => window.__umbral.game.sim.current.fighters.map((f) => f.def.id).join(","));
  check("cada jugador elige su personaje", picked === "ariana,nico", picked);
  await p3.waitForFunction(() => window.__umbral.game.sim.current.phase === "Fighting", null, { timeout: 30000 });
  const pos = () => p3.evaluate(() => window.__umbral.game.sim.current.fighters.map((f) => f.position.x));
  const [a0, b0] = await pos();
  await p3.keyboard.down("KeyD"); await p3.keyboard.down("ArrowLeft"); await sleep(1200);
  await p3.keyboard.up("KeyD"); await p3.keyboard.up("ArrowLeft");
  const [a1, b1] = await pos();
  check("P1 (WASD) y P2 (flechas) se mueven a la vez", a1 > a0 + 0.2 && b1 < b0 - 0.2, `P1 ${a0.toFixed(2)}→${a1.toFixed(2)} · P2 ${b0.toFixed(2)}→${b1.toFixed(2)}`);
  // Separados para que ningún golpe interrumpa al otro.
  await p3.evaluate(() => { const g = window.__umbral.game; g.eventLog.length = 0; g.sim.current.resetPositions(); });
  await p3.keyboard.press("KeyK"); await sleep(500);
  await p3.keyboard.press("KeyF"); await sleep(500);
  const acts = await p3.evaluate(() => window.__umbral.game.eventLog.filter((e) => e.startsWith("ActionStarted:")).join(" "));
  check("K lanza la Rápida de P2 y F la de P1", acts.includes(":ariana_rapida") && acts.includes(":nico_rapida"), acts);
  await p3.keyboard.press("KeyG"); await sleep(300);
  check("G (Fuerte de P1) no activa la herramienta de física", await p3.evaluate(() => window.__umbral.game.physicsViewer === null));
  await shot(p3, "09_versus_teclado");
  await p3.keyboard.press("Escape"); await sleep(200);
  const paused = await p3.evaluate(() => document.querySelector(".menu h2")?.textContent === "PAUSA" && window.__umbral.game.paused);
  check("Esc abre el menú de pausa", paused);
  await shot(p3, "10_pausa");
  await p3.keyboard.press("Escape"); await sleep(200);
  check("Esc en la pausa continúa", !(await menuOn()) && !(await p3.evaluate(() => window.__umbral.game.paused)));
  // Combate v2: Estructura rota → Remate con Fuerte (P1 = ARIANA, F Rápida, G Fuerte en el teclado compartido).
  await p3.evaluate(() => { const g = window.__umbral.game; const s = g.sim.current; s.resetPositions(); s.fighters[0].position.x = -0.65; s.fighters[1].position.x = 0.65; s.fighters[0].position.z = 0; s.fighters[1].position.z = 0; const d = s.fighters[1]; d.firmeza = 1; d.ticksSinceBlock = 0; });
  await p3.keyboard.press("KeyF"); await sleep(250); await p3.keyboard.press("KeyG"); await sleep(1500);
  const v2 = await p3.evaluate(() => ({ ...window.__umbral.game.counters }));
  check("Estructura rota → Remate cinematográfico", v2.structureBreaks >= 1 && v2.remates >= 1, `roturas=${v2.structureBreaks} remates=${v2.remates}`);
  await shot(p3, "11b_remate");
  // K.O. de NICO: el cuerpo con piel sigue al ragdoll.
  await p3.evaluate(() => { const g = window.__umbral.game; g.setAutoplay(true); g.sim.current.fighters[1].health = 20; });
  const t0 = Date.now();
  while (Date.now() - t0 < 120000 && (await p3.evaluate(() => window.__umbral.game.counters.kos)) === 0) await sleep(250);
  await sleep(800);
  const drive = await p3.evaluate(() => { const g = window.__umbral.game; return { kos: g.counters.kos, driven: !!g.views[1].ragdollDrive || g.sim.current.fighters[1].state !== "KO", hidden: g.views[1].hidden }; });
  await shot(p3, "11_nico_ko");
  check("NICO cae con su cuerpo (ragdoll con piel)", drive.kos >= 1 && drive.driven && !drive.hidden, JSON.stringify(drive));
  await p3.close();
} catch (e) {
  check("ejecución", false, String(e));
} finally {
  check("sin errores de consola", report.errors.length === 0, report.errors.slice(0, 3).join(" | "));
  fs.writeFileSync(path.join(out, "report.json"), JSON.stringify(report, null, 2));
  await browser.close();
  server.close();
  process.exitCode = report.checks.every((c) => c.ok) ? 0 : 1;
}
