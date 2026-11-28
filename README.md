# Proyecto UMBRAL (nombre provisional)

Juego de combate 3D 1 contra 1 en arenas compactas. **Plataforma: web (TypeScript + Babylon.js 9 + Havok)**, para PC Windows. Proyecto personal y privado.

**Estado:** Fase 1, graybox web **jugable**. Ver [docs/STATUS.md](docs/STATUS.md).

## Cómo jugar el graybox (Windows)

**Lo más fácil:** descarga [`entregas/UMBRAL_graybox_fase1.html`](entregas/UMBRAL_graybox_fase1.html) y ábrelo con doble clic en **Chrome o Edge**. No hace falta instalar nada. Pulsa una tecla para activar el sonido.

Personajes: **NICO** (pelea con una raqueta de tenis de mesa con poderes) y **ARIANA** (vestido de gala, estilo "Danza de Oro" con magia de luz).

Al abrirlo aparece el **menú de inicio**: Versus CPU, **Versus 2 jugadores** (mismo PC) o Entrenamiento.
- **Sin mandos** (teclado compartido): Jugador 1 `WASD` + `F` Rápida · `G` Fuerte · `H` Poder · `V` Guardia · `B` Esquiva · `T` Fuerte+Poder. Jugador 2 `flechas` + `K` Rápida · `L` Fuerte · `Ñ` Poder · `,` Guardia · `.` Esquiva · `O` Fuerte+Poder (o el teclado numérico).
- **Con 1 mando:** Jugador 1 teclado (`WASD` + `J K L`, `Espacio` Guardia, `I` Esquiva, `O`), Jugador 2 el mando. **Con 2 mandos:** uno por jugador. Se ajusta solo al conectarlos.
- `Esc` / `Start`: pausa con revancha y vuelta al menú.
- **Combate v2** ([docs/COMBATE_V2.md](docs/COMBATE_V2.md)):
  - Esquiva justo antes del golpe para la esquiva perfecta; tras ella o una contra, Rápida da la respuesta.
  - Un especial tras un golpe que conecta sale como EX.
  - Con la Estructura del rival a cero, Fuerte cerca hace el **Remate**.

Opciones en la URL (añádelas tras `index.html`, p. ej. `UMBRAL_graybox_fase1.html?calidad=alto`):
`calidad=bajo|medio|alto` · `camara=A|B|C` · `entrenamiento=1` · `auto=1` (CPU contra CPU) · `directo=1` (sin menú) · `webgpu=1`

**Para desarrollar** (requiere [Node.js LTS](https://nodejs.org)):
```
cd web
npm install
npm run dev        # abre el juego con recarga instantánea
npm test           # 84 tests de la simulación, el combate v2 y la animación
npm run build && npm run e2e   # prueba automática con capturas
npm run build:single           # genera el HTML de un solo archivo
```
El documento rector es [docs/PROMPT_MAESTRO_WEB.md](docs/PROMPT_MAESTRO_WEB.md).

> La carpeta `Umbral/` contiene el prototipo anterior en Unity, archivado. Su simulación de combate (C#, 58 tests) es la referencia que se porta a TypeScript.

## Documentación
| Documento | Contenido |
|---|---|
| [docs/STATUS.md](docs/STATUS.md) | Fase actual, decisiones vigentes y próximos pasos (léelo primero) |
| [docs/PROMPT_MAESTRO_WEB.md](docs/PROMPT_MAESTRO_WEB.md) | Prompt maestro adaptado a la web (documento rector) |
| [docs/INVESTIGACION_WEB.md](docs/INVESTIGACION_WEB.md) | Técnicas avanzadas para la web, con fuentes |
| [docs/PREPRODUCCION.md](docs/PREPRODUCCION.md) | Plan de preproducción (Fase 0; la arquitectura de Unity de su §6 queda sustituida) |
| [docs/COMBAT_DESIGN.md](docs/COMBAT_DESIGN.md) | Reglas de combate y frame data de EJE y BASTIÓN |
| [docs/TECH_ARCH.md](docs/TECH_ARCH.md) | Arquitectura web, módulos y convenciones |
| [docs/QA_TEST_PLAN.md](docs/QA_TEST_PLAN.md) | Tests automáticos y protocolo de la prueba de cámara A/B/C |
| [docs/DECISIONS.md](docs/DECISIONS.md) | Registro de decisiones |
| [docs/TASKS.md](docs/TASKS.md) | Tareas priorizadas |
| [docs/HANDOFF_PERSONAJES.md](docs/HANDOFF_PERSONAJES.md) | Traspaso: cómo seguir mejorando a NICO y ARIANA y prepararlos para Mixamo |
| [CLAUDE.md](CLAUDE.md) | Instrucciones para Claude: mapa del repositorio, comandos y reglas |

## Créditos de recursos
- Escenario: panorama "Ninomaru Teien" (Greg Zaal) y texturas "cobblestone_04" y "gravel", de [Poly Haven](https://polyhaven.com) — licencia CC0.
