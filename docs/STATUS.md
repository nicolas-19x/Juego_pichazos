# Estado del proyecto

- **Fase actual:** 1, graybox web **jugable** (27-nov-2026). Plataforma: TypeScript + Babylon.js 9.38 + Havok 1.3.14.
- **Build conocida:** `entregas/UMBRAL_graybox_fase1.html` (un solo archivo, se abre con doble clic). Código en `web/`.
- **Última prueba (28-nov-2026):** 70/70 tests (58 de simulación + 12 de animación) y e2e 11/11. Anterior (27-nov-2026):
  - Simulación: 58/58 tests en Vitest (TypeScript) y 58/58 en .NET (C# de referencia). Al portar, el test aleatorio encontró 2 errores reales (un luchador podía salir de la arena por la transferencia de empuje contra el muro o por el empuje tras el K.O.), corregidos en ambas versiones.
  - e2e con Playwright: 11/11 comprobaciones (arranque WebGL2, impactos, escombros con física, K.O. con ragdoll, impulsos, objetos desplazados, choques contra el muro, cámaras A/B/C, entrenamiento con hitboxes, teclado D/J, cero errores de consola). Capturas revisadas por Claude.
  - El HTML de un solo archivo arranca abierto como archivo local (`file://`) sin errores.
  - **No medido:** FPS en el PC del creador (en el entorno de Claude el render es por software, unos 4 FPS).
- **Proyecto Unity (`Umbral/`):** archivado como referencia.
- **Plataforma objetivo:** PC Windows (navegador; `.exe` con Electron al final). Móvil: posibilidad futura sin condicionar el código.

## Hardware del creador
_Pendiente._ CPU: ? · GPU/VRAM: ? · RAM: ? · Windows (versión ?) · Mando: ?

## Decisiones vigentes
Pilares y alcance del brief; cámara candidata diorama con eje de duelo (pendiente de A/B/C); combate de `COMBAT_DESIGN.md`; vertical slice EJE + BASTIÓN; web con Babylon.js + Havok; WebGL2 base; simulación propia determinista; física solo secundaria.

## Cuerpos y animación (28-nov-2026)
- **EJE y BASTIÓN son cuerpos humanoides articulados** (cadera, torso, cuello, cabeza, hombros, brazos, antebrazos, manos, muslos, piernas y pies), sin texturas. EJE mide 1,80 m y es esbelto; BASTIÓN mide 2,00 m y es corpulento y ancho de hombros.
- **Animación procedural por poses clave con IK de dos huesos** (`web/src/fighters/`): cada ataque tiene preparación, golpe, seguimiento y recuperación, sincronizados con el frame data. **Durante la fase activa, la mano o el pie se colocan en el hitbox de la simulación**, verificado por test en los 26 ataques.
- Guardia, caminar con ciclo de pasos, reacciones al golpe según la intensidad, guardia rota, aturdido, en el aire, derribado, levantarse, esquiva y paso atrás. Transiciones suaves entre estados.
- El miembro que se prepara brilla en amarillo y el que golpea en rojo. El ragdoll del K.O. se construye desde la pose real del cuerpo.
- Hojas de poses automáticas: `npm run build && npm run poses` (capturas en `web/tests/e2e/out/poses/`).
- Capas desactivadas por ahora para no distraer de los cuerpos.

## Qué hay en el graybox web
- Combate completo de la simulación (EJE y BASTIÓN, 13 acciones cada uno, defensa, combos, Resonancia, Liberación).
- **Física con Havok (paso fijo de 60 Hz):** 26 objetos dinámicos (pirámide de cajas, barriles, torre de bloques, cajas sueltas); cápsulas cinemáticas que siguen a los luchadores y empujan lo que tocan; impulsos radiales en golpes fuertes, Resonancia, Liberación, derribos y choques de proyectiles; escombros con física; choques contra el muro; capas de 5 eslabones con restricciones 6DOF; ragdoll de 9 piezas al K.O.; depuración de física con G. La física **no decide** el combate.
- Cámaras A/B/C (teclas 1/2/3), oclusión (lo que tapa la vista se vuelve translúcido), sacudida desactivable.
- Partículas de impacto, ondas de choque, proyectiles con estela, bloom, ACES, sombras, niebla; niveles de calidad bajo/medio/alto.
- HUD HTML, panel de entrenamiento con frame data, ventaja, historial de entradas y estadísticas de física; CPU en 3 dificultades y 4 modos de dummy; telemetría CSV.

## Próximos tres pasos
1. **Creador:** abrir `UMBRAL_graybox_fase1.html` en su PC, jugar la prueba A/B/C (`QA_TEST_PLAN.md` §3) y decir los FPS que ve en el panel (Tab).
2. **Creador:** responder las preguntas de hardware (CPU, GPU, RAM, Windows, mando).
3. **Claude:** ajustar números y física según sus impresiones y pasar a la Fase 2 (datos en JSON, entrada configurable, materiales y VFX reutilizables, audio engine v2).
