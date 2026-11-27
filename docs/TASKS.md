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

## Fase 1: graybox y prueba de diversión
| # | Tarea | Responsable | Estado |
|---|---|---|---|
| F1-1 | Graybox jugable: arena, 2 luchadores, combate completo, CPU, entrenamiento, telemetría | Claude | **Hecha** (sin probar en el editor) |
| F1-2 | Abrir el proyecto en Unity 6.3 en el PC del creador y reportar errores | Creador | **Siguiente** |
| F1-3 | Escena benchmark / FPS en el PC real (equivale a T3) | Creador + Claude | Pendiente |
| F1-4 | Prueba de cámara A/B/C (QA_TEST_PLAN §3) | Creador (+ 1 amigo) | Pendiente |
| F1-5 | Ajuste de números según telemetría y sensaciones | Claude | Pendiente |
| F1-6 | Decidir cámara y registrar en DECISIONS.md | Creador | Pendiente |

## Fase 2 (preparada)
- Envolver datos en ScriptableObjects (`CharacterAsset`) y editor de acciones.
- Cámara del modo ganador con Cinemachine 3.
- Entrada configurable con Input Actions (rebind).
- HUD con UI Toolkit; mejoras de la CPU; visualización de hurtboxes.
