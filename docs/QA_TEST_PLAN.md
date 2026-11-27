# QA_TEST_PLAN — Plan de pruebas

## 0. Versión web (vigente)
- **Simulación:** `cd web && npm test`. 58 tests de Vitest, port 1:1 de los de C#. Último resultado: 58/58 (27-nov-2026).
- **e2e con Playwright:** `npm run build && npm run e2e`. Arranca el juego, juega CPU contra CPU y comprueba 11 puntos: arranque, impactos, escombros, K.O. con ragdoll, impulsos, objetos desplazados, choques contra el muro, cámaras, entrenamiento, teclado y consola sin errores. Guarda capturas en `web/tests/e2e/out/`. Último resultado: 11/11.
- **Teclas de la prueba de cámara en la web:** 1/2/3 (en lugar de F1/F2/F3); 9 descarga la telemetría.
- El resto de este documento describe la versión Unity (archivada); los protocolos de §3 y §4 se mantienen.

## 1. Pruebas automáticas (simulación de combate)

58 tests NUnit en `Umbral/Assets/_Umbral/Tests/EditMode/`. Se ejecutan de dos formas:
- **En Unity:** Window > General > Test Runner > EditMode > Run All.
- **Fuera de Unity** (como hace Claude en la nube): `cd tools/SimTests && dotnet test`.

| Área | Qué comprueban |
|---|---|
| Núcleo | Reloj a 60 ticks independiente de FPS (30/75/144/240), límite tras parón, buffer con ventana y consumo único, validez de los datos de EJE y BASTIÓN |
| Tiempos | La rápida conecta exactamente en su primer tick activo; fallo fuera de alcance con recuperación completa; la entrada guardada sale en el primer tick libre |
| Defensa | Guardia sin daño con gasto de Firmeza; quiebre vence a guardia; rápida interrumpe quiebre; contra a tiempo; contra fallida punible; guardia mantenida sin penalización; guardia rota con Firmeza a 0; esquiva contra acción sin rastreo; rastreo contra esquiva; armadura |
| Proyectiles | Viajan y conectan, chocan entre sí, solo se bloquean (no admiten contra) |
| Combos | Cadena Rápida → Rápida → Fuerte; escalado y su mínimo; sin repetir acción; un lanzamiento por combo; lanzamiento y caída; tope de tiempo sin control |
| Recursos | Resonancia 1 vez por ronda; acorde tolerante; entrada arriesgada; Descarga termina la Resonancia; Definitiva exige Resonancia y 3 segmentos; grieta y su recuperación; Liberación con coste y 1 vez por ronda |
| Partida | K.O.; al mejor de 3; tiempo agotado; entrenamiento sin fin de ronda |
| Robustez | 30.000 ticks de entradas aleatorias sin valores imposibles; determinismo; CPU contra CPU termina en las 3 dificultades; la CPU varía acciones y defiende; exportación CSV |
| Cámara | 2.5D con P1 a la izquierda; el diorama no salta al cruzarse; distancia acotada; conversión de entrada de pantalla a relativa al rival |

**Último resultado (27-nov-2026, .NET 8):** 58/58 superados.

## 2. Simulación de balance CPU contra CPU (orientativa)

40 partidas por enfrentamiento, CPU Normal contra CPU Normal:

| Enfrentamiento | Victorias P1 – P2 | Ronda media | Acción más usada |
|---|---|---|---|
| EJE vs BASTIÓN | 21 – 19 | 30,3 s | EJE Rápida 26 % · BASTIÓN Rápida 30 % |
| EJE vs EJE | 24 – 16 | 37,6 s | Rápida 23 % |
| BASTIÓN vs BASTIÓN | 19 – 21 | 30,7 s | Rápida 32 % |

Esto mide sobre todo el comportamiento de la CPU, no el equilibrio real. Sirve para detectar números rotos, no para cerrar el balance.

## 3. Prueba de diversión y de cámara A/B/C (Fase 1, con personas)

**Preparación:** 2 jugadores (o 1 contra la CPU Normal), escena Graybox, modo Versus.

Por cada cámara (F1 = A 2.5D lateral, F2 = B diorama, F3 = C libre):
1. Jugar **10 rondas** sin cambiar de cámara.
2. Apuntar en la tabla de abajo:
   - **Pérdidas de orientación:** veces que alguien dice "¿dónde estoy?" o "no vi qué pasó".
   - **Solapes u oclusiones** visibles.
   - **Entendí por qué gané o perdí** (sí/no) por ronda.
   - **Preferencia** de 1 a 5.
3. Pulsar **F9** al final para guardar la telemetría (el nombre del archivo incluye la cámara).

| Cámara | Pérdidas de orientación | Solapes | Rondas entendidas / 10 | Preferencia 1–5 | Notas |
|---|---|---|---|---|---|
| A 2.5D lateral | | | | | |
| B Diorama | | | | | |
| C Libre | | | | | |

**Regla de decisión:** gana la cámara con menos pérdidas de orientación; en caso de empate, la que dé más profundidad visual.

## 4. Criterios de aceptación de la Fase 1 (de PREPRODUCCION §4.9 y brief §13)

| # | Criterio | Cómo se mide | Estado |
|---|---|---|---|
| 1 | Dos jugadores completan una ronda y entienden el resultado de sus acciones | Prueba §3 | Pendiente (PC del creador) |
| 2 | Un jugador nuevo usa las 5 familias básicas en 2 min sin tutorial | Observación | Pendiente |
| 3 | 0 entradas perdidas en 100 pulsaciones | Historial de entradas (Tab) | Pendiente |
| 4 | Ninguna acción supera el 30 % de uso | Telemetría F9 | Pendiente (la CPU roza el 32 % con la Rápida de BASTIÓN) |
| 5 | Ningún combo supera el tope sin control | Tests + telemetría (`combo_caps_received`) | Automático: superado |
| 6 | El ritmo ya divierte con cápsulas | Opinión de los jugadores | Pendiente |
| 7 | Rendimiento estable en el PC real | FPS (Stats en la Game view) | Pendiente |

## 5. Registro de errores
| Fecha | Descripción | Pasos | Estado |
|---|---|---|---|
| | | | |
