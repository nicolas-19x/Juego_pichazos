# Investigación: técnicas avanzadas para un juego de combate 3D de calidad en la web

> Fecha: 27-nov-2026. Stack evaluado: **TypeScript + Babylon.js 9 + Havok**.
> Marcas: **[HECHO]** = comprobado en una fuente oficial o en el registro de paquetes en esta sesión · **[SECUNDARIA]** = prensa, foros o blogs · **[PRUEBA LOCAL]** = medido en este entorno · **[RECOMENDACIÓN]** = propuesta propia.

---

## 1. Versiones y licencias (registro npm, 27-nov-2026) [HECHO]

| Paquete | Versión | Licencia | Uso |
|---|---|---|---|
| `@babylonjs/core` | 9.38.0 | Apache-2.0 | Motor de render, escena, animación, partículas, audio |
| `@babylonjs/havok` | 1.3.14 | MIT | Física (WebAssembly) |
| `@babylonjs/loaders` | 9.38.0 | Apache-2.0 | Carga de glTF/GLB |
| `@babylonjs/gui` | 9.38.0 | Apache-2.0 | Interfaz dentro del canvas (opcional) |
| `@babylonjs/inspector` | 9.38.0 | Apache-2.0 | Depuración en desarrollo (no se incluye en la build final) |
| `vite` | 8.4.0 | MIT | Servidor de desarrollo y empaquetado |
| `typescript` | 7.0.2 | Apache-2.0 | Lenguaje |
| `vitest` | 5.1.2 | MIT | Tests de la simulación |
| `@gltf-transform/cli` | 4.5.1 | MIT | Optimización de modelos |
| `electron` | 45.5.0 | MIT | Ejecutable de Windows (fase final) |
| `@tauri-apps/cli` | 2.12.6 | Apache-2.0 / MIT | Alternativa ligera a Electron |

La documentación oficial de Havok confirma: *"It is available free to use under the MIT license"* y que **requiere WebAssembly SIMD** (no funciona en iOS anterior a 16.4). [HECHO: [doc.babylonjs.com – Havok plugin](https://doc.babylonjs.com/features/featuresDeepDive/physics/havokPlugin)]. También advierte que **el CDN no debe usarse en producción**: los paquetes se sirven desde el propio proyecto.

## 2. Qué trae Babylon.js 9 que nos sirve

| Función | Para qué en UMBRAL | Fuente |
|---|---|---|
| **Retargeting de animaciones** (`AnimatorAvatar.retargetAnimationGroup`, desde la 9.0) | Reutilizar animaciones de un esqueleto en otro (Mixamo, librerías propias), con corrección de altura de raíz, contacto con el suelo y arreglo de cuaterniones | [HECHO: docs de Animation Retargeting](https://doc.babylonjs.com/features/featuresDeepDive/animation/animationRetargeting) |
| **Character controller de Havok** (8.0) | No lo usaremos para los luchadores (su movimiento lo decide nuestra simulación), pero sirve de referencia | [HECHO: docs](https://doc.babylonjs.com/features/featuresDeepDive/physics/characterController) |
| **Ragdolls** (`Ragdoll`, en modo cinemático hasta llamar a `ragdoll()`) | Caída estilizada al K.O. o en la Definitiva | [HECHO: docs de Ragdolls](https://doc.babylonjs.com/features/featuresDeepDive/physics/ragdolls) |
| **Iluminación en clústeres, luces volumétricas, luces de área con textura** (9.0) | Muchas luces de poderes sin caída de rendimiento; haces de luz en la arena | [SECUNDARIA: Cinevva](https://app.cinevva.com/news/2026-03-26-babylonjs-9), [ArtTechPost](https://www.arttechpost.com/blog/babylon-js-9-0-what-is-new-in-the-web-3d-engine) |
| **Node Particle Editor**, flow maps y atractores (9.0) | Diseñar partículas de poderes de forma visual | [SECUNDARIA: mismas fuentes] |
| **Outline renderer** (9.0) | Contorno de personajes para la lectura visual | [SECUNDARIA: mismas fuentes] |
| **Frame Graph v1** (9.0) | Control fino del orden de render y de los post-procesos | [SECUNDARIA: mismas fuentes] |
| **Inspector y Playground renovados** (9.0) | Depurar escena, materiales y rendimiento | [SECUNDARIA: mismas fuentes] |
| **Audio engine v2** (8.0, `CreateAudioEngineAsync`) | Sonido con estados (suspendido o en marcha) y desbloqueo tras la primera interacción | [HECHO: tipos de `@babylonjs/core`](https://app.unpkg.com/@babylonjs/core@9.18.0/files/AudioV2/abstractAudio/audioEngineV2.d.ts); anuncio: [Windows Dev Blog 8.0, parte 2](https://blogs.windows.com/windowsdeveloper/2025/03/31/part-2-babylon-js-8-0-audio-gaussian-splat-and-physics-updates/) |
| **WebGPU** con la misma API que WebGL (solo cambia `await engine.initAsync()`), soporte de WebGL mantenido "en paralelo para el futuro previsible", tone mapping extendido y Display P3 | Activar WebGPU en tu PC si mejora el rendimiento, con WebGL2 como respaldo | [HECHO: docs de WebGPU](https://doc.babylonjs.com/setup/support/webGPU) |

**Comprobación en el paquete real** [HECHO]: en las definiciones de tipos de `@babylonjs/core@9.38.0` existen `AnimatorAvatar.retargetAnimationGroup`, `OutlineRenderer`, `NodeParticleSystemSet` (Node Particle Editor), `GPUParticleSystem`, `TrailMesh`, `GlowLayer`, `Ragdoll`, `Physics6DoFConstraint`, `PhysicsCharacterController`, `BoneIKController`, `BoneLookController`, `DefaultRenderingPipeline`, `CascadedShadowGenerator`, `CreateAudioEngineAsync`, `useRightHandedSystem`, `skipPointerMovePicking` y `performancePriority`.

Los anuncios oficiales del blog de Windows para la 9.0 ([parte 1](https://blogs.windows.com/windowsdeveloper/2026/03/26/announcing-babylon-js-9-0/), [parte 2](https://blogs.windows.com/windowsdeveloper/2026/03/30/part-2-babylon-js-9-0-tooling-updates-and-new-geospatial-features/)) bloquearon la descarga automática. Por eso las funciones de la 9.0 sin documentación propia figuran como [SECUNDARIA].

## 3. Prueba local: ¿puede Claude probar el juego aquí? [PRUEBA LOCAL]

Medido con el Chromium + Playwright de este entorno:

| Capacidad | Resultado |
|---|---|
| WebGL2 | **Sí**, por software (SwiftShader sobre Vulkan) |
| WebAssembly SIMD (lo exige Havok) | **Sí** |
| WebGPU | **No** (no hay adaptador sin GPU real) |

**Consecuencia:** desarrollamos con **WebGL2 como base obligatoria**. Así puedo ejecutar el juego, jugar partidas automáticas, sacar capturas reales y revisarlas. WebGPU queda como **mejora opcional en tu PC**, activable tras medir. La documentación oficial mantiene ambos con la misma API.

El render por software es lento. Las capturas sirven para verificar lo que se ve, no para medir FPS: el rendimiento real se mide en tu PC.

## 4. Arquitectura de juego: técnicas clave

### 4.1 Simulación separada y bucle de paso fijo [RECOMENDACIÓN, respaldada por las fuentes]
- Se mantiene el diseño ya validado: **simulación pura a 60 ticks/s**, sin importar Babylon. La simulación actual (C#, 58 tests) se **porta a TypeScript** con los mismos tests en Vitest.
- **Acumulador + interpolación** para el render (`alpha = acumulador / paso`), con **límite del delta** para evitar la espiral de la muerte. [SECUNDARIA: [codeincomplete – game loop](https://codeincomplete.com/articles/javascript-game-foundations-the-game-loop), [JamJar](https://jamjar.readthedocs.io/en/latest/Architecture/game_loop/)]. Referencia canónica: *Fix Your Timestep!* (Glenn Fiedler).
- **Determinismo en JS:** generador aleatorio con semilla propio (nunca `Math.random` en la simulación), nada de `Date.now()` dentro de la simulación, orden de iteración estable y números en `number` (doble precisión, idénticos en una misma build).
- **Web Worker** para la simulación: solo si el perfilado lo justifica. Añade un salto entre hilos para la entrada. [SECUNDARIA: [lista W3C](https://lists.w3.org/Archives/Public/public-webapps-github/2025Mar/0436.html)]

### 4.2 Entrada y latencia (crítico en un juego de lucha)
- **La Gamepad API no tiene eventos: hay que sondearla.** Sondear a 60 Hz añade unos 8,3 ms de latencia media, y sondear solo en `requestAnimationFrame` puede perder pulsaciones. [HECHO: [explainer de Microsoft Edge](https://microsoftedge.github.io/MSEdgeExplainers/GamepadEventDrivenInputAPI/explainer.html); [revisión TAG del W3C](https://tag-github-bot.w3.org/gh/w3ctag/design-reviews/662)]
- **Técnica [RECOMENDACIÓN]:**
  - **Teclado por eventos** (`keydown`/`keyup`) con marca de tiempo, acumulando las pulsaciones entre ticks como en el graybox de Unity.
  - **Mando sondeado al inicio de cada tick** de simulación (no solo una vez por frame), detectando flancos de botón.
  - Ignorar la autorrepetición del teclado (`event.repeat`).
  - **Ventana de buffer de 6 ticks** como ya está diseñada.
- Hay informes de que algunos navegadores devuelven estado del mando con retraso (24 ms en Chrome, según un informe anecdótico). Hay que medir con el historial de entradas en tu PC. [SECUNDARIA: lista W3C]

### 4.3 Física (Havok) solo para lo secundario
Coherente con el brief: **la física no decide el combate**.
- Usos: accesorios con cadenas de cuerpos y restricciones (capa, cintas), escombros, objetos de la arena y **ragdoll limitado al K.O.**
- Avisos de la documentación y la comunidad:
  - Los ragdolls con glTF **solo funcionan en escenas diestras** (*right-handed*). [HECHO: docs de Ragdolls] → **usar `scene.useRightHandedSystem = true`** desde el principio [RECOMENDACIÓN].
  - Los límites `min`/`max` del ragdoll **no llegan a la restricción** según un informe reciente; la solución habitual son restricciones 6DOF propias. [SECUNDARIA: [foro – límites del ragdoll](https://forum.babylonjs.com/t/ragdoll-config-min-max-is-unused/63651)]
  - Técnica híbrida: torso ANIMATED (dirigido por la animación) y extremidades DYNAMIC. La vuelta de ragdoll a animación no tiene solución estándar: en UMBRAL el ragdoll **solo se usa al final de la ronda**. [SECUNDARIA: [foro – ragdolls](https://forum.babylonjs.com/t/issues-with-ragdolls-physics-v2/49090)]

### 4.4 Animación dirigida por la simulación
- Los personajes llegan como **glTF/GLB**. Cada clip es un `AnimationGroup`.
- La simulación dice "acción X, tick n" y la vista coloca el `AnimationGroup` en el fotograma equivalente: el balance no depende de la animación (igual que en el diseño de Unity).
- **Mezcla** por pesos entre locomoción y acciones; **capas aditivas** para respiración y mirada; **retargeting 9.0** para reutilizar clips entre EJE y BASTIÓN.
- **IK** con los controladores de huesos de Babylon (`BoneIKController`, `BoneLookController`) para mirar al rival y apoyar los pies [RECOMENDACIÓN; verificar API en la fase de animación].

### 4.5 Render y estilo visual
- **Base:** materiales PBR con IBL (entorno `.env`), `DefaultRenderingPipeline` (tone mapping, bloom moderado, antialiasing) y sombras en cascada para la luz principal. [RECOMENDACIÓN]
- **Estilo semirrealista estilizado:** Node Material propio para la rampa de luz, el rim light y la emisión, más el **outline renderer**. Los contornos dan problemas con mallas de varias piezas: hay que probarlos pronto con el modelo real. [SECUNDARIA: [foro – outlines](https://forum.babylonjs.com/t/how-can-i-create-a-beautiful-outline-for-meshes-aka-cell-shading/61556), [demo oficial de cel shading](https://www.babylonjs.com/Demos/CellShading/source/)]
- **Poderes:** `ParticleSystem` en WebGL2 (y GPU particles cuando esté WebGPU), Node Particle Editor, `TrailMesh` para estelas, `GlowLayer` para la energía y Node Materials para disolución, fresnel y escudos que se agrietan.
- **Niveles de calidad** (bajo, medio, alto): escala de resolución (`engine.setHardwareScalingLevel`), sombras, bloom, partículas y antialiasing.

### 4.6 Rendimiento
Técnicas de la guía oficial de optimización [HECHO: [doc.babylonjs.com – Optimize your scene](https://doc.babylonjs.com/features/featuresDeepDive/scene/optimize_your_scene)]:
- `material.freeze()`, `mesh.freezeWorldMatrix()` y `scene.freezeActiveMeshes()` para la arena estática.
- **Instancias** para objetos repetidos (una sola llamada de dibujo).
- `scene.skipPointerMovePicking = true` (no usamos ratón en combate).
- `scene.autoClear = false` si siempre hay cielo o fondo.
- `scene.performancePriority = Intermediate`.
- **Snapshot rendering** en WebGPU: según web.dev, unas 10 veces más rápido en escenas estáticas, pero es una cifra del fabricante. [SECUNDARIA: [web.dev](https://web.dev/blog/webgpu-supported-major-browsers)]
- WebGPU no siempre gana: hay informes de WebGL2 más rápido en algunos dispositivos. **Se mide en tu PC antes de decidir.** [SECUNDARIA: [foro – WebGPU en móvil](https://forum.babylonjs.com/t/webgpu-on-mobile-is-it-ready/63694)]
- Herramientas: Inspector de Babylon (estadísticas y rendimiento), Spector.js (captura de llamadas WebGL) y el panel *Performance* de Chrome.

### 4.7 Audio
- **Audio engine v2** de Babylon sobre Web Audio. La Web Audio procesa en bloques de 128 muestras, unos 3 ms a 48 kHz, para todas las fuentes y efectos juntos. [HECHO: [Mozilla Hacks – AudioWorklet](https://hacks.mozilla.org/2020/05/high-performance-web-audio-with-audioworklet-in-firefox/)]
- **Técnica [RECOMENDACIÓN]:**
  - Clips cortos predecodificados.
  - **Límite de voces por categoría** e impactos con prioridad sobre la música.
  - **Ducking** de la música en las definitivas.
  - Variaciones de tono y volumen controladas.
  - Desbloqueo del audio con la primera pulsación (lo exigen los navegadores).
- La latencia depende del dispositivo: hay que medirla en tu PC. [HECHO: [W3C – diapositivas del Audio WG](https://www.w3.org/2021/03/media-production-workshop/talks/slides/hongchan-choi-building-audio-apps.pdf)]

## 5. Pipeline de assets

1. **Blender → glTF 2.0 (.glb):** escala en metros, transformaciones aplicadas, esqueleto con nombres coherentes y animaciones como acciones separadas.
2. **Optimización con gltf-transform** [SECUNDARIA: [npm – @gltf-transform/cli](https://www.npmjs.com/package/@gltf-transform/cli), [Khronos glTF-Compressor](https://github.com/khronosgroup/gltf-compressor)]:
   - **Meshopt** para geometría y animación (descompresión rápida).
   - **KTX2/Basis** para texturas (suelen ser la mayor parte del peso).
   - Comando de partida: `gltf-transform optimize in.glb out.glb --compress meshopt --texture-compress ktx2`. Verificar las opciones en la documentación oficial antes de usarlo.
3. **Babylon** carga GLB con `@babylonjs/loaders`. Hay que configurar el decodificador de meshopt y el transcodificador KTX2 servidos desde el propio proyecto.
4. **Tripo / Meshy:** se mantienen como base y siguen las reglas de licencia y privacidad del plan de preproducción (no subir fotos de personas reales a planes gratuitos).

## 6. Pruebas automáticas

- **Vitest:** la simulación de combate (port de los 58 tests actuales).
- **Playwright:**
  - Arranca el juego en Chromium y espera a que la escena esté lista (señal propia del juego, no un tiempo fijo).
  - Juega **partidas automáticas CPU contra CPU** y guarda telemetría.
  - Saca **capturas del canvas** en momentos clave (inicio de ronda, impacto, Resonancia, K.O.) para que yo las revise.
  - Compara capturas con `toHaveScreenshot()` (regresión visual), pero solo con la simulación determinista y animaciones congeladas.
  [SECUNDARIA: [foro Babylon – e2e con Playwright](https://forum.babylonjs.com/t/end-to-end-testing-with-playwright/58244), [guía de WebGL y canvas](https://momentic.ai/resources/the-definitive-guide-to-webgl-and-canvas-test-automation-from-pixels-to-pipelines)]

## 7. Distribución en Windows

| Opción | Ventajas | Inconvenientes |
|---|---|---|
| **Navegador** (`npm run dev` o build estática servida localmente) | Cero empaquetado; el más rápido para iterar | Abrir `index.html` con doble clic (`file://`) suele romper la carga de WASM: hace falta un servidor local |
| **Electron** (ejecutable con Chromium incluido) | Render idéntico en cualquier PC, WebGPU de su Chromium | Instalador grande (~100 MB) |
| **Tauri** (usa WebView2 de Windows) | Instalador muy pequeño (~3 MB) | Depende del WebView del sistema; un informe de instalador que no instaló WebView2 en Windows 10 |

[SECUNDARIA: [Better Stack – comparativa](https://betterstack.com/community/guides/scaling-nodejs/tauri-vs-electron-vs-deno-vs-electrobun/), [abratabia – rendimiento de wrappers](https://abratabia.com/native-wrappers/wrapper-performance.php)]

**[RECOMENDACIÓN]:** navegador durante el desarrollo. **Electron** para un `.exe` de doble clic cuando el vertical slice esté listo, porque garantiza la misma versión de Chromium (y de WebGPU) que probamos. El proyecto es privado: **no se publica en ningún sitio**, ni GitHub Pages ni tiendas. Móvil en el futuro: la misma base web (PWA o Capacitor), sin condicionar el código ahora.

## 8. Riesgos específicos de la web

| Riesgo | Mitigación |
|---|---|
| Techo visual menor que Unity o Unreal | Dirección de arte estilizada, iluminación controlada, post-proceso medido; la calidad viene del acabado, como pide el brief |
| Latencia de entrada del navegador | Sondeo por tick, buffer y medición en el PC real; Electron permite fijar el Chromium |
| Rendimiento de WebGPU irregular | WebGL2 como base y WebGPU opcional tras medir |
| Ragdolls de Havok con límites poco fiables | Solo al K.O., con 6DOF propias y escena diestra |
| Assets pesados | gltf-transform (meshopt + KTX2) y presupuestos por personaje |
| API de una función nueva cambia | Fijar versiones exactas en `package.json` y actualizar a propósito, con tests |
| El render por software de Claude no mide FPS | El rendimiento se mide siempre en tu PC (overlay de FPS integrado) |
