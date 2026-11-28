// Hoja de poses: congela cada ataque de cada personaje en su preparación y en su fase activa,
// saca capturas con la cámara lateral y monta una hoja de contacto para revisarlas.
// Uso: npm run build && node tests/e2e/poses.mjs
import { createRequire } from "node:module";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../../dist");
const out = path.resolve(here, "out/poses");
fs.mkdirSync(out, { recursive: true });
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".wasm": "application/wasm", ".png": "image/png" };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, "http://x").pathname);
  const file = u.startsWith("/poses/") ? path.join(out, u.slice(7)) : path.join(root, u === "/" ? "/index.html" : u);
  if (!fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { "Content-Type": types[path.extname(file)] ?? "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const base = `http://127.0.0.1:${server.address().port}/`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const only = process.argv[2] ?? "";

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
await page.goto(base + "?entrenamiento=1&camara=A&calidad=medio&semilla=1");
await page.waitForFunction(() => window.__umbral?.ready, null, { timeout: 90000 });
await page.evaluate(() => { document.querySelectorAll(".panel,.top,.toast").forEach((e) => (e.style.display = "none")); });

const shots = [];
for (const [matchKey, who] of [["eje", 0], ["bastion", 0]]) {
  // Enfrentamiento: EJE vs BASTIÓN (P1 = EJE) y BASTIÓN vs EJE (P1 = BASTIÓN).
  if (matchKey === "bastion") { await page.keyboard.press("KeyC"); await sleep(1500); await page.evaluate(() => document.querySelectorAll(".panel,.top,.toast").forEach((e) => (e.style.display = "none"))); }
  const actions = await page.evaluate((i) => window.__umbral.game.sim.current.fighters[i].def.actions.map((a) => ({ id: a.id, name: a.displayName, startup: a.startup, active: a.active })), who);
  const list = [["stance", null, 0, "Neutral"], ["guardia", null, 5, "Guard"], ["golpeado", null, 3, "Hitstun"], ["aire", null, 5, "Airborne"], ["derribado", null, 5, "Knockdown"], ["esquiva", null, 9, "Dodge"]];
  for (const a of actions) {
    list.push([`${a.id}_prep`, a.id, Math.max(1, Math.round(a.startup * 0.7)), "Action"]);
    list.push([`${a.id}_activa`, a.id, a.startup + Math.min(2, a.active), "Action"]);
  }
  for (const [name, id, tick, state] of list) {
    if (only && !name.includes(only)) continue;
    await page.evaluate(({ id, tick, state, who }) => window.__umbral.game.debugPose(who, id, tick, state, 1.7), { id, tick, state, who });
    await sleep(450);
    const file = `${matchKey}_${name}.png`;
    await page.screenshot({ path: path.join(out, file), clip: { x: 290, y: 90, width: 700, height: 560 } });
    shots.push({ file, label: `${matchKey} · ${name}` });
  }
}
// Hojas de contacto (8 por hoja).
const sheets = [];
for (let s = 0; s * 8 < shots.length; s++) {
  const group = shots.slice(s * 8, s * 8 + 8);
  const html = `<html><body style="margin:0;background:#111;color:#ddd;font:14px sans-serif;display:grid;grid-template-columns:repeat(4,300px);gap:4px">${group.map((g) => `<div><img src="${base}poses/${g.file}" style="width:300px;height:240px;object-fit:cover;display:block"><div>${g.label}</div></div>`).join("")}</body></html>`;
  const sp = await browser.newPage({ viewport: { width: 1212, height: 520 } });
  await sp.setContent(html);
  await sp.waitForLoadState("networkidle");
  await sleep(300);
  const f = path.join(out, `hoja_${String(s + 1).padStart(2, "0")}.png`);
  await sp.screenshot({ path: f, fullPage: true });
  sheets.push(f);
  await sp.close();
}
console.log(JSON.stringify({ shots: shots.length, sheets, errors }));
await browser.close();
server.close();
