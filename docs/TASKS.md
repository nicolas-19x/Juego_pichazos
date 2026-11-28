# Tareas

## Fase 0 (cerrada el 27-nov-2026)
| # | Tarea | Estado |
|---|---|---|
| T1 | Hardware y plataforma | **Parcial**: plataforma Windows confirmada; faltan CPU/GPU/RAM |
| T2 | Aprobar el plan | **Hecha** |
| T4 | Verificar licencias (Mixamo, Meshy/Tripo, UTS3, Looksmith, Free Outline) | Pendiente (necesario antes de la Fase 3) |
| T5 | COMBAT_DESIGN.md | **Hecha** |
| T6 | TECH_ARCH.md (GDD.md pendiente, sin bloqueo) | **Parcial** |
| T7 | Estructura del proyecto Unity, .gitignore, LFS, versiones | **Hecha** (falta abrirlo en el editor) |
| T8 | Núcleo de simulación + tests | **Hecha**: 58/58 |
| T9 | Fichas de EJE y BASTIÓN (CHARACTERS.md) | Pendiente (Fase 1–2) |
| T10 | ART_BIBLE.md inicial | Pendiente (antes de modelar) |

## Fase 1 (Unity, archivada el 27-nov-2026)
| # | Tarea | Responsable | Estado |
|---|---|---|---|
| F1-1 | Graybox jugable: arena, 2 luchadores, combate completo, CPU, entrenamiento, telemetría | Claude | **Hecha** (sin probar en el editor) |
| F1-2 | Abrir el proyecto en Unity 6.3 en el PC del creador y reportar errores | Creador | **Siguiente** |
| F1-3 | Escena benchmark / FPS en el PC real (equivale a T3) | Creador + Claude | Pendiente |
| F1-4 | Prueba de cámara A/B/C (QA_TEST_PLAN §3) | Creador (+ 1 amigo) | Pendiente |
| F1-5 | Ajuste de números según telemetría y sensaciones | Claude | Pendiente |
| F1-6 | Decidir cámara y registrar en DECISIONS.md | Creador | Pendiente |

## Fase 1: graybox web (actual)
| # | Tarea | Responsable | Estado |
|---|---|---|---|
| W1 | Adaptar el prompt maestro a la web e investigar técnicas | Claude | **Hecha** (`PROMPT_MAESTRO_WEB.md`, `INVESTIGACION_WEB.md`) |
| W2 | Proyecto Vite + TypeScript + Babylon.js 9 + Havok con versiones fijadas | Claude | **Hecha** |
| W3 | Port de la simulación a `sim/` con los 58 tests en Vitest | Claude | **Hecha** (58/58; 2 errores encontrados y corregidos) |
| W4 | Graybox: arena, cápsulas, cámaras A/B/C, HUD, entrenamiento, chispas y sonido | Claude | **Hecha** |
| W4b | Física con Havok: objetos, empuje cinemático, impulsos, escombros, capas, ragdoll | Claude | **Hecha** |
| W5 | Playwright: partida automática y capturas revisadas | Claude | **Hecha** (11/11) |
| W5b | Cuerpos humanoides y animación de los 26 ataques, reacciones y locomoción | Claude | **Hecha** (28-nov-2026) |
| W5c | PvP local: menú, selección por jugador, teclado compartido sin numérico, mandos automáticos, pausa y revancha | Claude | **Hecha** (28-nov-2026, e2e 20/20) |
| W5d | NICO: modelo escaneado con piel, texturas horneadas, golpes y ragdoll | Claude | **Hecha** (28-nov-2026) |
| W5e | Raqueta de NICO: modelo 3D, golpes de tenis de mesa con poderes y efectos | Claude | **Hecha** (28-nov-2026) |
| W5f | ARIANA: modelo mejorado, esqueleto con falda, estilo propio con magia y destellos de impacto; roster NICO + ARIANA | Claude | **Hecha** (28-nov-2026) |
| W5g | Combate v2 (COMBATE_V2.md): Estructura, Remate, esquiva perfecta, respuesta, EX, rutas por situación, estilos fijos, rango de estilo, IA | Claude | **Hecha** (28-nov-2026) |
| W5h | Raqueta ×1,5 con fuego por shader y escenario de templo con recursos CC0 | Claude | **Hecha** (28-nov-2026) |
| W5i | Rig humanoide completo de NICO y ARIANA con Blender (mallas continuas, dedos, pesos automáticos) y animaciones de Mixamo | Claude + Creador | **Siguiente** (requiere Remote Control en el PC del creador) |
| W6 | Abrir en el PC, jugar con los nuevos cuerpos, prueba A/B/C, FPS y datos de hardware | Creador | **Siguiente** |
| W7 | Optimizar el tamaño del bundle (importaciones por módulo de Babylon; hoy ~5 MB minificado) | Claude | Pendiente (Fase 2) |
| W8 | Sustituir el sonido procedural por el audio engine v2 de Babylon | Claude | Pendiente (Fase 2) |

## Fase 2 (preparada, se adaptará a la web)
- Envolver datos en ScriptableObjects (`CharacterAsset`) y editor de acciones.
- Cámara del modo ganador con Cinemachine 3.
- Entrada configurable con Input Actions (rebind).
- HUD con UI Toolkit; mejoras de la CPU; visualización de hurtboxes.
