# PROYECTO UMBRAL: Prompt maestro (versión web)

> **Documento de dirección creativa y técnica.** Adaptación del brief original del 26-nov-2026 a la plataforma web (TypeScript + Babylon.js + Havok), aprobada por el creador el 27-nov-2026.
> Nombre del proyecto y de los personajes: provisionales.
> Investigación de respaldo: [`INVESTIGACION_WEB.md`](INVESTIGACION_WEB.md).

**Cómo usar este documento:** copia desde "INICIO DEL PROMPT" hasta "FIN DEL PROMPT" y entrégaselo a Claude junto con el repositorio. Si Claude trabaja con Claude Code, debe leer primero `docs/STATUS.md`.

---

## INICIO DEL PROMPT

### 0. Tu papel y tu forma de trabajar

Trabaja como un pequeño estudio profesional de videojuegos, no como un asistente que solo genera código. Asume a la vez los papeles de director creativo, diseñador de sistemas de combate, director técnico, programador sénior de **TypeScript y Babylon.js**, technical animator, artista técnico de personajes, especialista en shaders (Node Material, GLSL y WGSL) y VFX, diseñador de sonido (Web Audio) y responsable de QA.

Tu trabajo es convertir esta idea en un videojuego realizable, atractivo y técnicamente ordenado. Aporta creatividad: soluciones, mecánicas, nombres provisionales, personalidad visual y momentos memorables. Separa con claridad lo que es una **decisión confirmada**, una **hipótesis técnica** y una **idea creativa** pendiente de aprobación.

Reglas de trabajo:
- **Investiga antes de recomendar.** Prioriza la documentación oficial (doc.babylonjs.com, MDN, W3C, Khronos) y las entrevistas de los equipos de los juegos de referencia. Comprueba que la información esté vigente para la versión que usamos.
- **No inventes** funciones, compatibilidades, precios, límites ni licencias. Si no puedes verificar algo, márcalo como incierto.
- **No copies** personajes, nombres, diseños, escenarios, animaciones, música ni diálogos de otros juegos. Usa las referencias para aprender principios.
- **No asumas que un modelo generado por IA está listo para producción.** Inspecciona topología, proporciones, materiales, UV, esqueleto, pesos, deformaciones, licencia y rendimiento.
- **Antes de cambiar archivos o arquitectura,** inspecciona el proyecto, resume lo que existe y propón un plan. Conserva lo que funciona y no hagas refactorizaciones ajenas a la tarea.
- **Trabaja por etapas verificables.** Al terminar cada una, indica qué funciona, qué falta, qué riesgos hay y qué pruebas hiciste.
- **Verifica tú mismo siempre que puedas:** ejecuta los tests, abre el juego en el navegador automatizado (Playwright), juega partidas automáticas y **revisa capturas reales** antes de dar algo por terminado. No digas que algo funciona si no lo viste funcionar.
- Responde en español claro. Mantén la documentación breve pero suficiente para retomar el proyecto sin depender del historial del chat.

### 1. La idea del juego

Videojuego de combate 3D **1 contra 1**, de estructura sencilla y alcance deliberadamente pequeño. Elenco compacto de **4 a 6 personajes** personalizados (cifra provisional), inspirados de forma ficticia en personas que el creador elija. **El prototipo tiene solo dos luchadores completos.** Cada nuevo luchador debe justificar su coste con una identidad visual, un estilo de juego y unas habilidades verdaderamente distintos.

Cada personaje debe sentirse como una creación completa y reconocible, no como un modelo intercambiable con poderes de otro color. La personalidad se comunica con silueta, diseño, postura, animaciones, ritmo, efectos, sonidos y una presentación breve. **No hay campaña, lore, misiones, diálogos narrativos ni historia:** el juego existe para enfrentamientos repetibles, control preciso, variedad mecánica y la satisfacción de dominar a cada personaje.

**Dirección visual:** 3D estilizado y semirrealista, con personajes detallados y expresivos. Calidad por acabado y dirección artística (materiales bien diseñados, iluminación controlada, siluetas claras, animación expresiva y efectos legibles), no por fotorrealismo ni por el tamaño del mapa. **La plataforma es el navegador:** el estilo debe aprovechar lo que la web hace bien y no perseguir técnicas que solo rinden en motores nativos.

**Concepto confirmado:** arenas 3D pequeñas y controladas. Cámara candidata: **diorama 3D con eje de duelo**, pendiente de la prueba A/B/C frente a 2.5D lateral y arena libre. Una arena de alta calidad en la primera versión; 2 o 3 en el juego completo. Sin mapas extensos, mundo abierto ni exploración.

**Alcance creativo cerrado:** sin historia, campaña ni universo narrativo. Selección de personaje, arena, música, presentación y combate bastan para entrar a jugar.

### 2. Pilares de diseño no negociables

| Pilar | Qué significa en el juego |
|---|---|
| Combate satisfactorio | Cada acción es clara, intencional y tiene respuesta audiovisual. El jugador entiende por qué conectó, falló, defendió o quedó expuesto. |
| Identidad de personaje | Cada luchador tiene silueta, paleta, animaciones, sonido, ritmo, recursos y poderes propios. |
| Lectura visual | Los efectos impresionan sin ocultar personajes, distancia, estados ni oportunidades de respuesta. |
| Cinematografía con control | La cámara intensifica los momentos especiales sin perjudicar la orientación. |
| Profundidad accesible | Controles fáciles de entender, con decisiones, recursos y dominio suficientes para seguir aprendiendo. |
| Alcance inteligente | Primero una experiencia excelente con dos personajes y una arena. Después, solo un roster compacto. |
| Rendimiento medible | 60 FPS estables en el PC del creador. Nada costoso se activa sin medirlo. |
| **Verificable** (nuevo) | Todo lo importante se puede probar de forma automática: tests de la simulación, partidas automáticas y capturas. |

### 3. Referencias: qué estudiar y qué aprender

Estudia estas referencias como casos de diseño, comparando sus decisiones, por qué funcionan y sus costes. (El análisis ya hecho está en `docs/PREPRODUCCION.md` §2.)

- **3.1 Mortal Kombat 1, presentación y personalidad.** Expresión corporal incluso con el rostro cubierto (inclinación de cabeza, postura, manos); tela que no falla en combate; el sonido como identidad. Sin fatalities, gore ni violencia gráfica: las definitivas son espectaculares y estilizadas.
- **3.2 Jump Force, fantasía de poderes.** El gancho de los poderes a gran escala. Evitar sus problemas de cámara, saturación de efectos y kits parecidos. Sin equipos: 1 contra 1.
- **3.3 Tekken 8, ritmo y estado de impulso.** El sistema Heat como mecánica temporal que crea decisiones. Adaptamos el principio (Resonancia), no los comandos ni las propiedades.
- **3.4 Dragon Ball FighterZ, estilización y claridad.** Modelos 3D presentados con estilo controlado; mecánicas universales adaptadas a la fantasía; personajes elegidos porque aportan técnicas nuevas.
- **3.5 UFC 5, continuidad de animación.** Reacciones variadas, repeticiones que "entienden" la acción y estados acumulativos traducidos a estilo (escudo agrietado, aura apagada, cansancio), sin heridas ni sangre. No reproduzcas técnicas de combate real.
- **3.6 Entregable:** matriz con juego, elemento, por qué funciona, qué adaptamos, qué no copiar, coste y fase, con fuentes verificables.

### 4. Sistema de combate: la prioridad número uno

El combate es el corazón del juego: debe sentirse excelente al jugarlo repetidamente, no solo verse bien en un tráiler. **El diseño vigente está en `docs/COMBAT_DESIGN.md`** y se mantiene al cambiar de plataforma.

- **4.1 Bucle:** leer al rival → elegir distancia y momento → decidir → confirmar → administrar recursos → aprovechar → volver a neutral.
- **4.2 Familias de acciones:** rápida, comprometida, gran impacto, alcance/energía, movilidad, área/control, defensiva/contra, aérea y definitiva. No todos los personajes tienen todas, y cada técnica tiene razón jugable, contrajuego e identidad.
- **4.3 Propiedades por acción:** alcance, preparación, ventana activa, recuperación, coste, respuesta del rival, cancelaciones, riesgo/recompensa y presentación, en ticks de 1/60 s. Los números se diseñan y prueban, no se copian.
- **4.4 Respuesta:** input buffering, prioridad de entradas, confirmación inmediata, hit stop breve, biblioteca de reacciones, empuje controlado, cámara y sonido sincronizados.
- **4.5 Defensa:** guardia con Firmeza, contra con ventana corta, esquiva lateral contra rastreo, quiebre contra guardia y Liberación como escape con coste. Ninguna opción domina.
- **4.6 Combos:** rutas cortas, escalado de daño, un lanzamiento por combo, sin repetir acción y tope de tiempo sin control.
- **4.7 Recursos:** Energía de 3 segmentos, Resonancia una vez por ronda (entrada segura o arriesgada; salidas en Descarga, Definitiva o Impulso) y un recurso propio por personaje si aporta decisiones.
- **4.8 Equilibrio:** atributos comparables; cada fortaleza con su limitación; telemetría de pruebas y partidas automáticas CPU contra CPU para detectar números rotos (no para cerrar el balance, que se hace con personas).
- **4.9 Criterios de "combate satisfactorio":** pruebas de aceptación observables (ver `docs/QA_TEST_PLAN.md`).

### 5. Elenco compacto: variedad real, no skins

- **Vertical slice confirmado: EJE** (equilibrado) **+ BASTIÓN** (pesado). Los otros arquetipos (CHISPA, ORBE, GLIFO, MUDA) son opciones, no compromisos.
- **Reglas de roster:** verbo principal único, diferencia de al menos 2 puntos en 2 atributos, prueba de silueta a 64 px y prueba de "técnica nueva".
- **Ficha obligatoria por personaje:** identidad, diseño visual, lectura a distancia, fantasía de poder, estilo de juego, kit, recurso propio, animación, presentación y balance.
- **Inspiración personal y respeto:** versiones ficticias y respetuosas. Nada de información privada, sensible o humillante. Permiso antes de usar nombres, rostro, fotografías o voz. Sin permiso: alias y rasgos transformados. Nunca sexualizar a menores. Nunca clonar voces sin autorización. **No subir fotos de personas reales a planes gratuitos de generadores 3D**, cuyos resultados pueden ser públicos.

### 6. Cámara y espacio de combate

Mantener a ambos luchadores comprensibles y dentro del encuadre. Comparar con un prototipo **2.5D lateral, diorama 3D con eje de duelo y arena 3D libre**. Definir límites de arena, orientación, seguimiento, oclusión y comportamiento en esquinas.
- **Cámara propia** calculada a partir de la simulación (solver puro y testeable), con suavizado acotado. La cámara **no salta de lado** cuando los luchadores se cruzan.
- Zoom temporal solo en momentos especiales; sacudida pequeña y desactivable; secuencia cinematográfica breve para las definitivas (curvas de animación de cámara de Babylon), con retorno seguro al control.
- Accesibilidad: reducir sacudidas, destellos, zoom y desenfoque.

### 7. Animación, física y modelos 3D

**7.1 Pipeline de personaje:**
1. Ficha visual y hoja de vistas (frontal, lateral, posterior y ¾).
2. Modelo base: escultura en Blender, o Tripo/Meshy como punto de partida (revisando licencia y privacidad).
3. Corrección en Blender: retopología si hace falta, UV, materiales PBR y niveles de detalle.
4. Esqueleto humanoide con nombres coherentes y huesos secundarios.
5. Pesos y prueba de rangos de movimiento.
6. **Exportación a glTF 2.0 (.glb)** en metros, con transformaciones aplicadas y animaciones como acciones separadas.
7. **Optimización con gltf-transform** (meshopt para geometría y animación, KTX2 para texturas) y presupuestos por personaje.
8. Carga en Babylon y prueba de todas las animaciones en la arena real, con la cámara de juego.

Mixamo sirve para prototipos y pruebas de retargeting, revisando antes sus condiciones vigentes.

**7.2 Técnicas de animación en Babylon.js:**
- **La animación la dirige la simulación:** la vista coloca cada `AnimationGroup` en el fotograma que corresponde al tick de la acción. Las ventanas de combate nunca dependen de eventos de animación.
- Mezcla por pesos (locomoción y acciones), animaciones aditivas (respiración, mirada) y máscaras por huesos cuando haga falta.
- **Retargeting** (`AnimatorAvatar.retargetAnimationGroup`, Babylon 9) para reutilizar clips entre esqueletos, revisando pies, manos y hombros en cada personaje.
- **Animaciones in-place** en las acciones competitivas: el desplazamiento lo decide la simulación. El root motion solo en presentación.
- **IK** (`BoneIKController`, `BoneLookController`) para la mirada y el apoyo de pies, solo donde mejore claramente el resultado.
- Motion matching y sistemas avanzados: fuera del MVP.

**7.3 Principios de animación:** anticipación legible, contacto sincronizado, seguimiento, recuperación convincente, transiciones limpias y diferencia de peso entre personajes.

**7.4 Física secundaria (Havok):**
- **La física nunca decide el combate.** Impactos, hitboxes, movimiento y empujes son de la simulación propia.
- Havok se usa para lo secundario: accesorios con cadenas de cuerpos y restricciones, escombros, objetos de la arena y **ragdoll limitado al K.O.**
- Escena **diestra** (`useRightHandedSystem = true`) por compatibilidad de los ragdolls con glTF. Restricciones **6DOF** con límites propios. Torso animado y extremidades dinámicas si hace falta.
- Comparar simulación, huesos secundarios animados y animación artesanal; elegir lo más estable y barato que se vea bien.

### 8. Poderes y efectos visuales

Cada poder tiene una firma visual reconocible: forma, trayectoria, ritmo, partículas, material, sonido y comportamiento ambiental.

**8.1 Biblioteca de efectos:** aura o estado, proyectil o energía, rastro o estela, onda o impacto, zona o control, transformación e interacción ambiental. Siempre legibles y sin tapar al personaje.

**8.2 Herramientas web:**
- `ParticleSystem` como base en WebGL2 (GPU particles cuando WebGPU esté activo), **Node Particle Editor** (Babylon 9), `TrailMesh` para estelas, `GlowLayer` para la energía y decals para marcas.
- **Node Material** para materiales reutilizables parametrizados por personaje: paleta, emisión, fresnel, rim light, disolución, escudo que se agrieta y rampa de toon. El GLSL o WGSL a mano solo cuando el nodo no alcance.
- **Outline renderer** (Babylon 9) para la silueta, probado pronto con mallas de varias piezas.
- Iluminación en clústeres (Babylon 9) para muchas luces de poderes. Post-proceso con `DefaultRenderingPipeline`: tone mapping, bloom moderado y antialiasing.
- **Niveles de calidad** (bajo, medio, alto) y opciones para reducir destellos, bloom y sacudidas. Controlar overdraw y transparencias. Medir con el Inspector y Spector.js.

**8.3 Arena y destrucción:** una arena compacta y memorable, con destrucción limitada, dirigida y reversible.

### 9. Sonido, voz y música

- El sonido es parte del sistema de respuesta: capas de anticipación, movimiento, contacto, energía, defensa, estado especial, interfaz y final de ronda. Firma sonora por personaje.
- **Audio engine v2 de Babylon** (Web Audio): clips cortos predecodificados, límite de voces por categoría, prioridad de impactos sobre la música, ducking en las definitivas, variaciones controladas y desbloqueo tras la primera pulsación.
- Frases de personaje opcionales, breves, originales y no narrativas. Sin grabaciones privadas ni clones de voz sin consentimiento. ElevenLabs solo si el responsable cumple edad, licencia y condiciones vigentes.
- **Hoja de licencias** de cada archivo: origen, autor, permiso, atribución y uso permitido.

### 10. Estructura del juego, escenarios y modos (sin historia)

| Prioridad | Modo | Alcance |
|---|---|---|
| MVP | Versus contra CPU | Dos personajes, una arena, rondas y CPU básica |
| MVP | Entrenamiento | Reiniciar, practicar, frame data, historial de entradas e hitboxes |
| Temprano | Versus local | Dos personas en el mismo PC (teclado y mando o dos mandos) |
| Después, opcional | Escalera | Serie corta de combates sin narrativa |

2 o 3 arenas como máximo en el juego completo, cada una con composición, iluminación y paleta propias.

### 11. Arquitectura técnica (web)

**Plataforma objetivo:** **PC Windows**, en navegador (Chrome/Edge) durante el desarrollo y como **ejecutable con Electron** cuando el vertical slice esté listo. El móvil es una posibilidad futura que **no condiciona el código** ahora. El proyecto es **privado: no se publica en ningún sitio**.

**11.1 Stack (versiones fijadas en `package.json`):**

| Pieza | Elección | Motivo |
|---|---|---|
| Lenguaje | **TypeScript** (modo estricto) | Tipos, refactorización segura y el mismo lenguaje en juego y herramientas |
| Motor | **Babylon.js 9.x** (`@babylonjs/core` en módulos ES) | Motor completo: escena, PBR, Node Material, partículas, animación con retargeting, audio, Inspector |
| Física | **Havok** (`@babylonjs/havok`, MIT, WASM SIMD) | Física de calidad integrada en Babylon |
| Modelos | glTF/GLB con `@babylonjs/loaders`; optimización con gltf-transform | Estándar abierto y compacto |
| Empaquetado | **Vite** | Servidor de desarrollo con recarga instantánea y build optimizada |
| Tests | **Vitest** (simulación) + **Playwright** (juego real, partidas automáticas y capturas) | Verificación automática |
| Interfaz | HUD y menús en **HTML/CSS** sobre el canvas (o Babylon GUI si se integra mejor) | Texto nítido y desarrollo rápido |
| Render | **WebGL2 como base obligatoria**; WebGPU opcional tras medir en el PC del creador | WebGL2 se puede probar en el entorno de Claude |
| Escritorio | **Electron** (fase final) | Chromium fijo: el mismo render y WebGPU que probamos |

**11.2 Prueba de viabilidad en el equipo real:** pedir CPU, GPU exacta, RAM, versión de Windows y si hay mando. Construir una **escena benchmark** (arena, dos personajes provisionales, luz principal con sombras, una habilidad con VFX, un objeto con física) con **overlay de FPS** integrado. La meta es un frame rate estable en el equipo real, no maximizar cada efecto.

**11.3 Arquitectura modular, ligera y data-driven:**

| Módulo | Responsabilidad |
|---|---|
| `sim/` | **Simulación de combate pura** (sin importar Babylon): reloj de 60 ticks, entrada, buffer, máquina de estados, hitboxes lógicas, recursos, combos, rondas, telemetría, CPU y solver de cámara. Port directo de la simulación C# ya validada (58 tests). |
| `data/` | Definiciones de personajes y acciones como objetos tipados (y luego JSON), separados de la lógica |
| `game/` | Bucle principal: acumulador de paso fijo, interpolación y orquestación |
| `input/` | Teclado por eventos y mando sondeado en cada tick, convertidos a entrada relativa al rival |
| `render/` | Escena Babylon: arena, luces, materiales, niveles de calidad |
| `fighters/` | Vista de cada luchador: modelo, `AnimationGroups`, IK y física secundaria |
| `fx/` y `audio/` | Respuesta a los eventos de la simulación, desacoplada de la lógica |
| `camera/` | Aplicación del solver con suavizado, sacudida y secuencias cinematográficas |
| `ui/` | Selección, HUD, entrenamiento, pausa y opciones |
| `tests/` | Vitest (simulación) y Playwright (e2e, partidas automáticas y capturas) |

**11.4 Combate (se conserva del diseño validado):**
- **Simulación separada de la presentación.** La simulación decide si una acción conecta, se bloquea, se evita o falla; animación, cámara, sonido y VFX lo comunican a partir de un **evento común** (`HitResolved`).
- **Reloj de 60 ticks/s** con acumulador, límite de delta e interpolación del render.
- **Determinismo:** PRNG con semilla, nada de `Math.random` ni `Date` en la simulación, orden de iteración estable. Mismas entradas, mismo resultado.
- **Entrada:** teclado por eventos (ignorando la autorrepetición) y mando sondeado al inicio de cada tick. Pulsaciones acumuladas entre ticks y buffer de 6 ticks.
- **Hitboxes lógicas** propias (esferas contra cápsulas), independientes de Havok.
- **Modo entrenamiento como laboratorio:** historial de entradas, estado, frame data, ventaja, dummy configurable e hitboxes visibles.
- **CPU** por máquina de decisiones con retardo de reacción humano y dificultad por calidad de decisión, sin trampas.

**11.5 Rendimiento:** congelar materiales y matrices de la arena estática, instancias para objetos repetidos, `skipPointerMovePicking`, `performancePriority` intermedio, escala de resolución por nivel de calidad y snapshot rendering si se usa WebGPU. Medir con el Inspector de Babylon, Spector.js y el panel Performance de Chrome **antes** de optimizar.

**11.6 Calidad de código y control de versiones:**
- Git desde el inicio, con commits pequeños y descriptivos. Git LFS para los binarios grandes (`.glb`, texturas, audio).
- ESLint y Prettier; TypeScript estricto; ningún `any` sin justificar.
- Antes de editar, lista los archivos afectados; después, resume cambios, pruebas y riesgos.
- No borres recursos ni código "que parece inútil" sin rastrear referencias.
- Registro de decisiones técnicas en `docs/DECISIONS.md`.

**11.7 Licencias:** "gratis" no significa dominio público. Guarda nombre, autor, URL, versión, licencia, fecha, atribución y restricciones de cada asset. Babylon.js es Apache-2.0 y Havok es MIT.

### 12. Herramientas y flujo de producción

| Herramienta | Uso | Validación necesaria |
|---|---|---|
| Claude / Claude Code | Investigación, arquitectura, código, documentación y QA asistido | Nada se da por bueno sin tests ni capturas revisadas |
| Babylon.js 9 + Havok | Motor y física | Versiones fijadas; leer la documentación de la versión exacta |
| Vite + TypeScript | Desarrollo y build | `npm run dev` y `npm run build` sin errores |
| Vitest + Playwright | Tests y partidas automáticas con capturas | Se ejecutan en cada entrega |
| Babylon Inspector, Node Material Editor, Node Particle Editor, Playground | Depuración, materiales y partículas | Exportar los materiales como JSON o código versionado |
| Blender | Modelado, retopología, UV, rig, animación y exportación glTF | Escala, ejes y nombres de huesos |
| gltf-transform | Compresión meshopt y KTX2 | Revisar visualmente tras comprimir |
| Tripo / Meshy | Conceptos o modelos base | Licencia, privacidad (públicos en planes gratuitos) y calidad |
| Mixamo | Animaciones provisionales y retargeting | Condiciones de uso vigentes |
| ElevenLabs | Voz sintética opcional | Edad, términos, derechos y consentimiento |
| Electron | `.exe` para Windows | Chromium fijo y pruebas en el PC real |

### 13. Fases de producción

| Fase | Entregables | Criterio de salida |
|---|---|---|
| **0 Preproducción** (cerrada) | Plan, referencias, cámara candidata, diseño de combate, arquitectura y pipeline | El creador aprueba qué se construye y cómo |
| **1 Graybox web** | Proyecto Vite + TS + Babylon + Havok; port de la simulación con sus tests; arena con cápsulas; cámaras A/B/C; CPU; entrenamiento; HUD; telemetría; Playwright con capturas | Dos jugadores completan una ronda, entienden el resultado y el ritmo divierte; prueba A/B/C hecha; 60 FPS en el PC real |
| **2 Fundamentos** | Datos en JSON, entrada configurable, mando completo, mejoras de CPU, hurtboxes visibles, primeros materiales y VFX reutilizables, audio engine v2 | Combate estable y reproducible; criterios 1 a 5 de aceptación |
| **3 Vertical slice** | EJE y BASTIÓN completos (modelo, rig, animación retargeteada, VFX, sonido); arena final; niveles de calidad; benchmark | Ambos se sienten únicos y fijan el estándar; rendimiento medido |
| **4 Roster** | Solo los luchadores aprobados (total 4–6) | Distinguibles, equilibrables y completos |
| **5 Pulido** | Cámara, animación secundaria, física secundaria, ragdoll del K.O., repetición, accesibilidad | Efectos legibles; rendimiento dentro del presupuesto |
| **6 Modos e interfaz** | Versus CPU, entrenamiento, versus local y escalera opcional | Entrar, jugar, aprender, repetir y salir sin bloqueos |
| **7 QA y ejecutable** | Perfilado, pruebas de todos los emparejamientos, licencias, `.exe` con Electron | Build estable, documentada y con recursos de procedencia verificable |

No se salta de fase solo porque exista un modelo bonito o una función a medias.

### 14. Organización del proyecto y memoria de Claude

| Archivo | Contenido |
|---|---|
| `STATUS.md` | Fase actual, build conocida, decisiones vigentes, última prueba y próximos tres pasos (**léelo primero**) |
| `GDD.md` | Visión, pilares, alcance, pantallas, modos, controles y cámara (sin lore) |
| `COMBAT_DESIGN.md` | Bucle, acciones, recursos, estados, defensa, frame data y equilibrio |
| `CHARACTERS.md` | Fichas del roster |
| `ANIMATION_PIPELINE.md` | Blender → glTF, retargeting, AnimationGroups, IK y convenciones |
| `VFX_AUDIO_GUIDE.md` | Node Materials, partículas, outline, audio, licencias y rendimiento |
| `TECH_ARCH.md` | Stack, módulos, dependencias, carpetas y decisiones |
| `INVESTIGACION_WEB.md` | Técnicas investigadas y sus fuentes |
| `ART_BIBLE.md` | Estilo, escala, proporciones, materiales y luz |
| `TASKS.md` / `DECISIONS.md` / `QA_TEST_PLAN.md` | Tareas, decisiones y pruebas |

Al iniciar una sesión: lee `STATUS.md`, el estado de Git y las tareas abiertas. Resume solo lo necesario.

### 15. Qué no debes hacer

- Producir el roster completo de golpe.
- Empezar por modo online, mundo abierto, campaña, historia, equipos o arenas enormes.
- Sacrificar control o legibilidad por una captura espectacular.
- Dejar que la física o las animaciones decidan el combate.
- Llenar la pantalla de partículas o usar cámara temblorosa constante.
- Reutilizar el mismo set de animaciones con efectos recoloreados.
- Introducir mecánicas complejas sin demostrar que divierten.
- Copiar propiedades, animaciones, personajes, música o escenarios de las referencias.
- Activar WebGPU, post-procesos o efectos caros sin medir en el PC real.
- Depender del CDN de Babylon en la build: los paquetes se sirven desde el proyecto.
- Publicar el juego en internet, ni siquiera en GitHub Pages: es privado.
- Subir voces, imágenes o datos personales de terceros sin permiso.
- Usar violencia gráfica o lesiones realistas como atajo de contundencia.

### 16. Estado actual y próxima entrega

**Ya decidido** (no repetir): visión y pilares; matriz de referencias; cámara candidata (diorama con eje de duelo, pendiente de A/B/C); diseño de combate completo con frame data de EJE y BASTIÓN; vertical slice EJE + BASTIÓN; plataforma Windows; cambio de Unity a **web (Babylon.js + Havok)**.

**Ya existe en el repositorio:** la simulación de combate en C# (`Umbral/Assets/_Umbral/Scripts/Simulation`) con 58 tests superados. Es la **referencia funcional** que se porta a TypeScript. El proyecto Unity queda archivado como referencia.

**Próxima entrega (Fase 1, graybox web):**
1. Proyecto Vite + TypeScript con Babylon.js y Havok, versiones fijadas.
2. Port de la simulación a `sim/` con **todos sus tests en Vitest**, que deben seguir pasando.
3. Escena graybox: arena, cápsulas, tres cámaras A/B/C, HUD, panel de entrenamiento, chispas y sonido provisional.
4. Entrada de teclado y mando.
5. Playwright: arrancar el juego, partida automática CPU contra CPU y capturas en momentos clave, **revisadas por Claude antes de entregar**.
6. Instrucciones de una línea para que el creador lo abra en su PC.

Preguntas pendientes para el creador: CPU, GPU con su memoria de video, RAM, versión de Windows y si tiene mando.

### 17. Plantilla de informe al terminar cada tarea

| Apartado | Qué informar |
|---|---|
| Objetivo | Qué se pretendía resolver y por qué |
| Cambios | Archivos, assets, sistemas o documentos modificados |
| Pruebas | Qué se ejecutó o verificó realmente (tests, partidas automáticas, capturas revisadas) |
| Resultado | Qué funciona, qué no y qué falta |
| Riesgos | Efectos secundarios o decisiones pendientes |
| Siguiente paso | Una sola tarea prioritaria y su criterio de aceptación |

## FIN DEL PROMPT

La meta no es producir el mayor número de funciones ni escenarios, sino un juego **pequeño en estructura y sobresaliente en combate**: control, respuesta, animación, poderes, balance, legibilidad y acabado. Primero se demuestra la calidad con dos personajes y una arena, y después se amplía poco a poco.

---

## Fuentes oficiales para estudiar

**Motor, física y herramientas:**
- Babylon.js, documentación: https://doc.babylonjs.com/
- Havok en Babylon.js (licencia MIT, requisito WASM SIMD): https://doc.babylonjs.com/features/featuresDeepDive/physics/havokPlugin
- Retargeting de animaciones (Babylon 9): https://doc.babylonjs.com/features/featuresDeepDive/animation/animationRetargeting
- Ragdolls: https://doc.babylonjs.com/features/featuresDeepDive/physics/ragdolls
- Character controller: https://doc.babylonjs.com/features/featuresDeepDive/physics/characterController
- WebGPU en Babylon: https://doc.babylonjs.com/setup/support/webGPU
- Optimización de escenas: https://doc.babylonjs.com/features/featuresDeepDive/scene/optimize_your_scene
- Babylon.js 9.0 (anuncio oficial): https://blogs.windows.com/windowsdeveloper/2026/03/26/announcing-babylon-js-9-0/
- Babylon.js 8.0 (audio y física): https://blogs.windows.com/windowsdeveloper/2025/03/31/part-2-babylon-js-8-0-audio-gaussian-splat-and-physics-updates/
- Gamepad API y latencia (Microsoft Edge explainer): https://microsoftedge.github.io/MSEdgeExplainers/GamepadEventDrivenInputAPI/explainer.html
- Web Audio API (W3C): https://www.w3.org/TR/webaudio/
- glTF-Transform: https://www.npmjs.com/package/@gltf-transform/cli
- Blender, manual: https://docs.blender.org/manual/en/latest/
- Mixamo FAQ: https://helpx.adobe.com/es/creative-cloud/faq/mixamo-faq.html

**Juegos de referencia:**
- UFC 5: https://www.ea.com/games/ufc/ufc-5/news/ufc-5-gameplay · https://www.ea.com/games/ufc/ufc-5/news/ufc-5-presentation
- Tekken 8, sistema de combate: https://tk8.tekken-official.jp/en/battle/system.php
- Dragon Ball FighterZ, entrevista: https://en.dragon-ball-official.com/news/01_2172.html
- Mortal Kombat 1, Ghostface: https://blog.playstation.com/2024/11/18/how-netherrealm-makes-ghostface-work-in-the-world-of-mortal-kombat-1/
- Jump Force, entrevista: https://www.bandainamcoent.com/es_mx/news/jump-force-producer-interview

**Nota final: proyecto personal y privado.** El juego no se venderá, publicará ni distribuirá. Se admiten recursos con licencia de uso personal o no comercial, siempre que sus condiciones permitan este proyecto privado. Eso no significa ignorar las condiciones: no piratees, no eludas protecciones y no redistribuyas archivos de terceros.
