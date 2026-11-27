# TECH_ARCH — Arquitectura técnica (web)

> Vigente desde el 27-nov-2026. Sustituye a la arquitectura de Unity, archivada en `Umbral/` como referencia de la simulación.
> Detalle y fuentes: `PROMPT_MAESTRO_WEB.md` §11 e `INVESTIGACION_WEB.md`.

## Stack
| Pieza | Elección (versión al 27-nov-2026) |
|---|---|
| Lenguaje | TypeScript 7 (estricto) |
| Motor | Babylon.js 9.38 (`@babylonjs/core`, `@babylonjs/loaders`; `@babylonjs/inspector` solo en desarrollo) — Apache-2.0 |
| Física | Havok (`@babylonjs/havok` 1.3.14) — MIT, requiere WASM SIMD |
| Empaquetado | Vite 8 |
| Tests | Vitest 5 (simulación) · Playwright (juego real, partidas automáticas y capturas) |
| Render | WebGL2 base; WebGPU opcional tras medir |
| Escritorio | Electron (fase final) |

Las versiones exactas se fijan en `package.json` y solo se actualizan a propósito, con los tests en verde.

## Principio: simulación separada de la presentación
```
Teclado (eventos) + mando (sondeo por tick) ─► InputFrame relativo al rival
                                                     │
                                  sim/ (TypeScript puro, 60 ticks/s, determinista)
                                  luchadores · máquina de estados · hitboxes lógicas
                                  recursos · combos · rondas · CPU · telemetría
                                                     │ CombatEvent (HitResolved, ActionStarted…)
        ┌──────────────────┬─────────────────┬───────┴──────────┬─────────────────┐
   fighters/          fx/ + audio/        camera/              ui/            Havok (solo secundario)
 (GLB, AnimationGroups,  (partículas,       (solver puro +       (HUD HTML,      (accesorios, escombros,
  IK, outline)           Node Materials,     suavizado)           entrenamiento)   ragdoll al K.O.)
                         audio v2)
```
- `sim/` **no importa Babylon**: se prueba con Vitest en Node.
- La presentación **solo lee** el estado y los eventos.
- Havok **nunca** decide impactos ni el movimiento de los luchadores.

## Estructura prevista
```
web/
  src/
    sim/        ← port de Umbral/Assets/_Umbral/Scripts/Simulation (C#)
    data/       ← EJE y BASTIÓN (después en JSON)
    game/       ← bucle de paso fijo e interpolación
    input/  render/  fighters/  fx/  audio/  camera/  ui/
  tests/
    sim/        ← port de los 58 tests (Vitest)
    e2e/        ← Playwright: arranque, partida automática, capturas
  public/       ← assets servidos (GLB, KTX2, audio, wasm)
  package.json  vite.config.ts  tsconfig.json
Umbral/         ← proyecto Unity archivado (referencia)
docs/
```

## Decisiones técnicas clave
- **Paso fijo de 60 Hz** con acumulador, límite de delta e interpolación del render.
- **Determinismo:** PRNG con semilla; nada de `Math.random` ni `Date` en `sim/`.
- **Entrada:** pulsaciones acumuladas entre ticks y buffer de 6 ticks; autorrepetición del teclado ignorada.
- **Escena diestra** (`scene.useRightHandedSystem = true`), por compatibilidad de los ragdolls con glTF.
- **Assets propios servidos desde el proyecto**, sin el CDN de Babylon en la build.
- **Señal de "escena lista"** expuesta para que Playwright espere de forma fiable antes de capturar.

## Convenciones
- Código en TypeScript estricto; comentarios en español.
- Un `id` en minúsculas por acción con prefijo de personaje (`eje_rapida`).
- Cada cambio de reglas va acompañado de su test.
- No se borra código ni assets sin rastrear referencias.
