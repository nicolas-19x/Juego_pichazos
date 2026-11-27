# TECH_ARCH — Arquitectura técnica

## Motor y paquetes
- **Unity 6.3 LTS (6000.3)** + **URP**. Objetivo: **PC Windows**. Móvil podría plantearse en el futuro, pero no condiciona el código.
- Declarados en `Umbral/Packages/manifest.json` (versiones verificadas para 6000.3): Input System **1.20.1**, Cinemachine **3.1.8**, Animation Rigging **1.4.1**, Timeline **1.8.13**.
- **URP y Test Framework** son paquetes *core* fijados a la versión del editor. El script `Umbral > Configurar proyecto` los instala sin indicar versión al abrir el proyecto por primera vez.

## Principio: simulación separada de la presentación
```
Input (Input System / Input Manager) ─► InputFrame relativo al rival
                                              │
                              MatchSimulation (C# puro, 60 ticks/s)
                              Fighter ×2 · CombatStateMachine · hitboxes lógicas
                              recursos · combos · rondas · telemetría
                                              │ CombatEvent (HitResolved, ActionStarted…)
           ┌──────────────────┬───────────────┼────────────────┬──────────────┐
      FighterView       GrayboxFeedback   DuelCameraView     GrayboxHud    CombatTelemetry
   (cápsula, brazo,     (chispas, sonido    (solver puro +    (IMGUI)        (CSV)
    anillo de guardia)   procedural)         suavizado)
```
- La simulación **no referencia UnityEngine** (`noEngineReferences: true`): se compila y prueba con .NET fuera del editor.
- La presentación **solo lee** el estado y los eventos. Nunca decide impactos.

## Ensamblados
| Ensamblado | Carpeta | Depende de | Contenido |
|---|---|---|---|
| `Umbral.Simulation` | `Scripts/Simulation` | — | `Core` (reloj, entrada, matemáticas), `Data` (definiciones y roster de graybox), `Combat` (simulación, reglas, eventos, telemetría), `AI` (CPU y dummy), `CameraMath` (solver de cámara) |
| `Umbral.Graybox` | `Scripts/Graybox` | Simulation, Unity.InputSystem (opcional) | Escena de prueba construida por código |
| `Umbral.Editor` | `Scripts/Editor` | Graybox, URP (opcional) | Configuración automática del proyecto |
| `Umbral.Simulation.Tests` | `Tests/EditMode` | Simulation, NUnit | 58 tests EditMode |

Los defines opcionales (`UMBRAL_INPUT_SYSTEM`, `UMBRAL_URP`, `UMBRAL_TEST_FRAMEWORK`) salen de `versionDefines`. Así el proyecto compila aunque falte un paquete.

## Decisiones técnicas clave
- **Tick fijo de 60 Hz** con acumulador (`CombatClock`), máximo 5 ticks por frame e interpolación visual con `Alpha`.
- **Hitboxes lógicas** (esferas contra cápsula vertical) calculadas por la simulación. Sin PhysX en el combate.
- **Orientación bloqueada** durante acciones sin rastreo: el paso lateral las esquiva de forma natural.
- **Evaluación simultánea** de impactos: los intercambios son posibles y deterministas.
- **Datos como clases `[Serializable]`** en C# puro (`ActionDefinition`, `CharacterDefinition`). En la Fase 2 se envolverán en ScriptableObjects (`CharacterAsset`), sin cambiar la simulación.
- **GUIDs estables** en los `.meta`: se derivan de la ruta del archivo, así las referencias no se rompen al clonar el repositorio.

## Estructura de carpetas
```
Umbral/                       ← proyecto Unity (abrir esta carpeta en Unity Hub)
  Assets/_Umbral/
    Scripts/Simulation/{Core,Data,Combat,AI,CameraMath}
    Scripts/Graybox/
    Scripts/Editor/
    Tests/EditMode/
    Scenes/Graybox.unity      ← se genera al abrir el proyecto
    Settings/                 ← asset de URP generado
  Packages/manifest.json
  ProjectSettings/ProjectVersion.txt
tools/SimTests/               ← tests de la simulación con .NET (fuera de Unity)
docs/
```

## Convenciones
- Código y comentarios en español (los identificadores técnicos pueden ir en inglés).
- Un `id` en minúsculas por acción con prefijo de personaje: `eje_rapida`, `bastion_fuerte`.
- No se borra código ni assets sin rastrear referencias.
- Cada cambio de reglas va acompañado de su test.
