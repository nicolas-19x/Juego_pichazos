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
  const used = await p2.evaluate(() => window.__umbral.game.eventLog.some((e) => e.startsWith("ActionStarted:") && e.endsWith(":eje_rapida")));
  check("tecla J lanza la Rápida", used);
  await p2.close();
} catch (e) {
  check("ejecución", false, String(e));
} finally {
  check("sin errores de consola", report.errors.length === 0, report.errors.slice(0, 3).join(" | "));
  fs.writeFileSync(path.join(out, "report.json"), JSON.stringify(report, null, 2));
  await browser.close();
  server.close();
  process.exitCode = report.checks.every((c) => c.ok) ? 0 : 1;
}
