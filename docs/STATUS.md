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

## Raqueta de fuego, escenario y plan de calidad (28-nov-2026, octava entrega)
- **Raqueta de NICO** ×1,5 con fuego por shader propio (ruido fractal en tres capas, brasas y humo de partículas) que arde siempre y estalla al cargar y golpear (`fx/fire.ts`).
- **Escenario:** patio de templo en un jardín japonés. Panorama "Ninomaru Teien" y texturas de adoquín y grava de Poly Haven (CC0, créditos en el README), borde de piedra, columnas bermellón y luz de amanecer.
- **Estado de calidad (honesto):** los personajes son mallas de baja resolución con el esqueleto de 13 huesos y los pesos que calculé yo; la animación es procedural. Para subir de nivel hace falta un rig humanoide completo (con dedos), animaciones de captura de movimiento (p. ej. Mixamo) y mejores modelos base. Mixamo no acepta los modelos actuales (mallas sueltas, falda de campana).
- **Herramientas:** `web/tools/export_obj.py` exporta los modelos a OBJ; Blender está disponible como módulo de Python (`bpy`) en el entorno de trabajo. `entregas/modelos/*.zip` contiene los ZIP para Mixamo.
- **Siguiente:** conectar el PC del creador con Remote Control (carpeta `C:\UmbralModelos`) para rehacer el rig de NICO con Blender y GPU.

## Combate v2: profundidad, estilos fijos y poderes integrados (28-nov-2026, séptima entrega)
Diseño completo en [COMBATE_V2.md](COMBATE_V2.md), con el análisis de las referencias y el plan.
- **Estructura (adaptación de Sifu)** sobre la Firmeza: baja con golpes limpios, bloqueos, contras y esquivas perfectas, y se recupera más lento con poca vida. A cero queda **rota**: Fuerte cerca hace el **Remate**, cinematográfico, invulnerable, de 4 golpes y con lanzamiento final (bandas de cine, cámara lenta y onda).
- **Esquiva perfecta:** esquivar o retroceder en el inicio de la esquiva ante un golpe aturde al atacante, castiga su Estructura y da cámara lenta y una imagen residual. Tras ella o tras una contra, **Rápida = respuesta**: Devolución (NICO) o Reverencia (ARIANA). La respuesta cancela la propia esquiva.
- **Rutas por situación:** con pausa (esperar antes del botón), con el rival en el aire o contra el muro (golpe al muro). La misma entrada da otra continuación.
- **EX:** un especial cancelado tras conectar gasta 1 segmento y sale potenciado (+35 % de daño, +60 % de Estructura, efectos propios y proyectil mayor).
- **Estilos fijos:**
  - **NICO "Pala de Fuego"** (ritmo): encadenar justo al final del golpe es un *golpe a tiempo* (+20 % de daño y +50 % de Estructura). Llena el **Calor** y con él la **Pala ardiente**.
  - **ARIANA "Danza de Oro"** (eco): las esquivas perfectas (ventana mayor), las contras y la variedad llenan la **Gracia**. Con ella, el **Eco dorado**: cada golpe se repite en luz.
- **Rango de estilo D→SSS** (inspirado en DMC): premia la variedad, penaliza repetir y recibir, y da más energía.
- **Reacciones por niveles** (leve, media, fuerte, giro y bajo) que alternan de lado. **IA** con personalidad: NICO agresivo y rítmico, ARIANA técnica (esquiva perfecta y contra). Ambas usan respuesta, EX y Remate.
- EJE y BASTIÓN (datos de prueba) conservan las reglas clásicas: todo lo v2 depende del kit de estilo del personaje.

## ARIANA y roster NICO + ARIANA (28-nov-2026, sexta entrega)
- **Roster jugable: NICO y ARIANA.** EJE y BASTIÓN salen del menú, la selección y la demostración. Su frame data se conserva solo como datos de prueba de la simulación (las pruebas de combate lo usan), y NICO parte del de EJE.
- **ARIANA** (`tools/ariana`) parte de un GLB de vestido de gala con la cara rota (un cono):
  - Cabeza escaneada feminizada con la foto de su cara proyectada en alta resolución, y pelo largo ajustado a la cabeza nueva.
  - Tiara con gemas que brillan, collar con cruz y corpiño cobrizo con fruncido metálico.
  - Falda reducida con lentejuelas que centellean y hueso de falda: vuela en los giros y se balancea al moverse.
- **Estilo "Danza de Oro", distinto del de NICO:** palmas abiertas, giros de vals y luz dorada, sin patadas.
  - Golpes: Palma de seda, Abanico, Pirueta de luz, Lanza de luz, Estrella fugaz (rompe guardia), Ascensión (lanzador), Corona de estrellas, Diamante (cristal proyectil), Vals, Remolino dorado (3 impactos), Coronación, Rayo dorado y Gran vals.
  - Menos vida (930), más movilidad y combos que fluyen entre giros.
- **Impactos legibles para todos:** estrella de impacto, pulso de luz real y haz de luz de la mano al punto de impacto en los golpes de ARIANA, con "cristal" sonoro.

## La raqueta de NICO (28-nov-2026, quinta entrega)
- Raqueta de tenis de mesa procedural (`fighters/paddle.ts`): pala de contrachapado de 5 capas, goma roja y negra con poro y logotipo ficticio, cinta de canto, mango acampanado con veta y virola, y aura de energía.
- Muñeca en las poses (`wristPitch`, `wristRoll`) y marco del arma (`fighters/weapon.ts`). En las claves de golpe la que llega al hitbox es la PALA: `placeWeapon` corrige la mano con el IK, y las pruebas lo verifican.
- Movimientos nuevos de tenis de mesa con poderes: Revés rápido, Drive, Smash, Cortado (rompe guardia), Topspin (lanzador), Remate aéreo, Saque de fuego (pelota en llamas como proyectil), Embestida de revés, Giro de raqueta, Raqueta al cielo (Resonancia), Smash relámpago y Supernova (definitiva). La pala da algo más de alcance.
- Efectos: la pala se carga en la anticipación y arde al golpear (fuego); en Resonancia, energía eléctrica. Estela del ancho de la pala, "toc" de raqueta procedural, llamarada y rayos en los especiales.
- Corrección importante: las caras del modelo de NICO se veían del revés (el orden de los triángulos del GLB); desde ahora la malla se ve por fuera, con la cara y la sudadera en su sitio.

## NICO, personaje con modelo escaneado (28-nov-2026, cuarta entrega)
- Tercer personaje jugable a partir del modelo `Modelo_Nico_HD_final.glb` (malla estática con colores por vértice) y tres imágenes de referencia.
- Proceso en `web/tools/nico`: reducción a ~80k triángulos; UV con xatlas; texturas horneadas mezclando colores del modelo con las fotos de frente y espalda proyectadas (cara, pelo y sudadera nítidos); esqueleto de 13 huesos y pesos de piel por regiones.
- En el juego, `SkinnedRig` mueve los huesos con el mismo animador procedural (todos los golpes de EJE con nombres propios: Jab, Cruzado, Uppercut, Patada giratoria…). Skinning en GPU, contorno, sombras, autoiluminación suave con la textura y ragdoll al K.O. que arrastra el cuerpo con piel.
- Juego: frame data base de EJE con 960 de vida y algo más de velocidad al caminar. Limitaciones: manos abiertas (el modelo no tiene dedos articulados) y el pelo es un volumen sencillo.

## PvP local en el mismo PC (28-nov-2026, tercera entrega)
- **Menú de inicio** (Versus CPU con dificultad, Versus 2 jugadores, Entrenamiento, Controles) con una demostración CPU contra CPU de fondo. Selección de personaje por jugador (A/D para P1, ←/→ para P2, o ratón y mando).
- **Asignación automática:** sin mandos, teclado compartido (P1 WASD + F G H V B T; P2 flechas + K L Ñ , . O, o el numérico si lo hay); con 1 mando, P1 teclado y P2 mando; con 2 mandos, uno por jugador. Se recalcula al conectar o desconectar.
- **Pausa** (Esc/P/Start: continuar, revancha, elegir personajes, controles, menú) y **fin de partida** (revancha, elegir personajes, menú).
- Las teclas asignadas a un jugador nunca disparan herramientas; en las partidas del menú solo quedan R, H, Tab, 4 y 0. Duelo espejo con paleta alternativa para P2.
- Con `?auto=1`, `?entrenamiento=1` o `?directo=1` se salta el menú (herramientas y pruebas).

## Ritmo, combos y acabado (28-nov-2026, segunda entrega)
- **Ritmo:** recuperaciones −22 %, arranque de ataques pesados −12 %, hit stop −25 %, caminar +30 %, esquivas −18 % (`PACE` en `web/src/sim/roster.ts`). Hitstun y blockstun intactos → más ventaja y más enlaces.
- **Golpe de contra:** interrumpir al rival en su preparación o fase activa da +15 % de daño y +6 ticks de aturdimiento, con aviso "¡CONTRA!".
- **Combos nuevos:** tercer golpe en cada cadena (EJE Patada frontal, BASTIÓN Revés) y rutas de cancelación hacia giros, asaltos, embestidas, ondas y remates en el aire. Ejemplos: EJE Rápida·Rápida·Rápida · Rápida·Rápida·(atrás)Fuerte·Rápida (lanzador + remate) · Rápida·Fuerte·(adelante)Poder.
- **Animación:** anticipación de salida rápida, golpe que acelera antes, vuelta a la guardia sin arrastre, latigazo al recibir (pico al 7 %), transiciones de 16–60 ms, rebote vivo en reposo, caminar con más zancada, contrarrotación del tronco y brazos.
- **Acabado visual:** estelas en el miembro que golpea, chispas estiradas en la dirección del golpe, luz de recorte (contraluz) que sigue a la cámara, contorno fino de silueta, SSAO2 y nitidez en calidad alta, zoom de cámara y aberración cromática en impactos fuertes, destello de pantalla en definitivas y K.O., cámara lenta (×0,3) y acercamiento en el K.O., contador de combo grande y avisos (¡CONTRA!, ¡GUARDIA ROTA!, ¡CONTRAATAQUE!).
- **Calidad alta por defecto** con ajuste automático: si los FPS bajan de 40 durante 3 s se quita la SSAO y después se reduce la resolución interna.
- Tests: 72/72 (60 de simulación + 12 de animación). e2e 11/11. Hojas de poses revisadas.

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
