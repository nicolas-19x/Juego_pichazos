# Estado del proyecto

- **Fase actual:** 1, graybox web (por empezar). **Plataforma cambiada a web el 27-nov-2026:** TypeScript + Babylon.js 9 + Havok. Ver `DECISIONS.md`.
- **Documento rector:** [`PROMPT_MAESTRO_WEB.md`](PROMPT_MAESTRO_WEB.md) (sustituye al brief de Unity). Investigación: [`INVESTIGACION_WEB.md`](INVESTIGACION_WEB.md).
- **Build conocida:** ninguna web todavía. El proyecto Unity (`Umbral/`) no llegó a abrirse en el PC del creador: la instalación de Unity 6000.6.11f1 estaba dañada (faltaba `UnityPackageManager.exe`). Queda archivado.
- **Última prueba:** simulación C# 58/58 tests (.NET 8). Es la especificación del port a TypeScript.
- **Entorno de pruebas de Claude:** Chromium con WebGL2 (software) y WASM SIMD disponibles; sin WebGPU.
- **Plataforma objetivo:** PC Windows (navegador; `.exe` con Electron al final). Móvil: posibilidad futura sin condicionar el código.

## Hardware del creador
_Pendiente._ CPU: ? · GPU/VRAM: ? · RAM: ? · Windows (versión ?) · Mando: ?

## Decisiones vigentes
Pilares y alcance del brief; cámara candidata diorama con eje de duelo (pendiente de A/B/C); combate de `COMBAT_DESIGN.md`; vertical slice EJE + BASTIÓN; web con Babylon.js + Havok; WebGL2 base; simulación propia determinista; física solo secundaria.

## Próximos tres pasos
1. **Claude:** crear el proyecto web (Vite + TS + Babylon + Havok) y portar la simulación con sus tests.
2. **Claude:** graybox web con cámaras A/B/C, CPU, entrenamiento, HUD y Playwright con capturas revisadas.
3. **Creador:** abrirlo en su PC (instrucciones de una línea), jugar la prueba A/B/C y responder las preguntas de hardware.
