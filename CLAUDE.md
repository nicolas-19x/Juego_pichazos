# UMBRAL — instrucciones para Claude (léelo primero)

Juego de combate 3D 1 contra 1 para **PC Windows**, en el navegador (**TypeScript + Babylon.js 9 + Havok**). Proyecto
**personal y privado: nunca se publica** (nada de GitHub Pages ni subir a tiendas). Responde siempre **en español**.

## Estado en una frase
Hay un graybox jugable con dos personajes, **NICO** (raqueta de ping pong con fuego) y **ARIANA** (vestido de gala, magia de luz),
combate v2 (Estructura, esquiva perfecta, respuesta, EX, Remate, estilos fijos), PvP local, menús y un escenario de templo.
**Lo que sigue: subir la calidad de los personajes** (rig humanoide completo, animaciones de captura de movimiento, materiales PBR).
El plan detallado está en **`docs/HANDOFF_PERSONAJES.md`**. Léelo antes de tocar nada de los personajes.

## Mapa del repositorio
- `web/src/sim/` — simulación determinista de combate (TS puro, sin Babylon). **Es la fuente de verdad**; la animación nunca decide el combate.
- `web/src/fighters/` — cuerpos y animación procedural (`pose.ts`, `animator.ts`, `moves.ts`), rig con piel (`skinned.ts`), raqueta (`paddle.ts`, `weapon.ts`).
- `web/src/fx/` — efectos (`effects.ts`, `fire.ts` con shader de fuego). `web/src/render/scene.ts` — escenario y luces.
- `web/src/assets/{nico,ariana,arena}/` — modelos procesados (`.bin` propio + JPG) y texturas del escenario (CC0 de Poly Haven).
- `web/tools/` — scripts de Python que generan los modelos (`nico/`, `ariana/`, `export_obj.py`).
- `docs/` — `STATUS.md` (estado), `COMBATE_V2.md` (diseño), `DECISIONS.md`, `TASKS.md`, `HANDOFF_PERSONAJES.md`.
- `entregas/` — HTML de un solo archivo para jugar (`UMBRAL_graybox_fase1.html`) y los ZIP de modelos para Mixamo.
- `Umbral/` — prototipo antiguo en Unity, archivado; no tocar.

## Comandos (desde `web/`)
```
npm ci                 # instalar dependencias
npm test               # 84 tests de simulación, combate v2 y animación (deben pasar siempre)
npm run build          # compila (tsc estricto + vite)
npm run e2e            # prueba en navegador con Playwright (22 comprobaciones; necesita `npm run build` antes)
npm run poses          # hojas de poses automáticas
npm run build:single   # genera el HTML único → copiar a ../entregas/UMBRAL_graybox_fase1.html
```
Antes de dar algo por hecho: `npm test`, `npm run build` y `npm run e2e` en verde.

## Reglas del proyecto
- **Respeto y privacidad:** solo personajes ficticios en el juego. Las fotos de referencia de las caras son del creador: **no subas
  fotos de personas reales a servicios gratuitos de generación 3D**, no las publiques y no las incluyas en commits (están fuera del repo).
- No copies personajes, animaciones ni sistemas de otros juegos; adapta principios de diseño.
- No gore. Estilo semirrealista, no fotorrealista.
- No rehagas sistemas que funcionan sin justificarlo; amplía. Los datos de combate de EJE y BASTIÓN (`roster.ts`) se conservan solo como datos de prueba.
- Cada fase se valida con tests y capturas. **No puedes juzgar la sensación de control** (en el entorno de nube el juego corre a 3–5 FPS):
  pide al creador que pruebe y reporte.
- Commits en español, con el pie de atribución que indique el sistema. Rama de trabajo: la que indique la sesión. No hagas PR salvo petición.
- Recursos externos: solo licencias libres (CC0 o similares) y con crédito en el README.

## Preferencias del creador
Quiere el máximo de calidad visual y de animación posible, estilo cinematográfico, y que se **automatice lo máximo**: explícale los pasos
manuales en lenguaje sencillo (no es técnico en 3D). Sé honesto sobre los límites (por ejemplo, qué no puedes ver o probar).
