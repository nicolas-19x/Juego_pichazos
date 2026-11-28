# Registro de decisiones

| Fecha | Decisión | Estado | Alternativas | Motivo |
|---|---|---|---|---|
| 26-nov-2026 | Unity 6.3 LTS + URP | **Sustituida el 27-nov-2026** (ver abajo) | HDRP, Unreal | Equilibrio entre calidad, flexibilidad y rendimiento. Los enlaces de Unreal del brief se ignoran. |
| 26-nov-2026 | Sin historia, campaña, lore, mundo abierto, online ni equipos | Confirmada (brief) | — | Alcance cerrado. |
| 26-nov-2026 | Proyecto personal y privado, sin publicación | Confirmada (brief) | — | Se admiten licencias no comerciales que permitan el uso privado. |
| 27-nov-2026 | Cámara: diorama 3D con eje de duelo | **Candidata aprobada; se decide con la prueba A/B/C** | 2.5D lateral, arena libre | Claridad casi 2.5D con profundidad. Se valida con la prueba A/B/C en la Fase 1. |
| 27-nov-2026 | Simulación de combate en C# puro a ticks fijos (60/s), con autoridad sobre animación y VFX | **Confirmada (plan aprobado)** | Lógica basada en Animator o Animation Events | Determinismo, tests automáticos y balance independiente de los FPS. |
| 27-nov-2026 | Hitboxes lógicas propias (esferas y cápsulas), no colliders de PhysX | **Confirmada (plan aprobado)** | Colliders trigger | Determinismo y sin interferencias con la física secundaria. |
| 27-nov-2026 | Animaciones de combate in-place; root motion solo en presentación | **Confirmada (plan aprobado)** | Root motion en todo | Medibles y balanceables. |
| 27-nov-2026 | 5 botones: Rápida, Fuerte, Poder, Guardia, Esquiva | **Confirmada (plan aprobado)** | 4 o 6 botones | Accesible y con familias completas. |
| 27-nov-2026 | Resonancia (1 por ronda) + Energía de 3 segmentos + recurso propio | **Confirmada (plan aprobado)** | Solo barra de súper | Adapta el principio de Heat de Tekken 8 sin copiarlo. |
| 27-nov-2026 | Vertical slice: EJE + BASTIÓN | **Confirmada** | EJE + CHISPA | Máximo contraste de peso y ritmo; EJE como referencia de balance. |
| 27-nov-2026 | VFX Graph opcional; Particle System por defecto | **Confirmada (plan aprobado)** | VFX Graph base | En URP sigue en preview y requiere compute shaders y SSBO. |
| 27-nov-2026 | No subir fotos de personas reales a planes gratuitos de Tripo o Meshy | **Confirmada (plan aprobado)** | — | En esos planes los modelos quedan bajo CC BY 4.0 y en Tripo son públicos (pendiente de confirmar en T4). |
| 27-nov-2026 | Plataforma objetivo: PC Windows; móvil solo como posibilidad futura que no condiciona el código | Confirmada | Multiplataforma desde el inicio | Indicación del creador |
| 27-nov-2026 | La cámara del graybox usa un solver propio (C# puro) en lugar de Cinemachine | Graybox | Cinemachine 3 desde el inicio | Comparar los 3 modos con la misma lógica y probarla con tests. Cinemachine 3 se integra en la Fase 2 con el modo ganador |
| 27-nov-2026 | Datos del graybox en código (`GrayboxRoster`) como clases `[Serializable]` | Graybox | ScriptableObjects ya | Evita assets YAML escritos a mano sin editor. En la Fase 2 se envuelven en ScriptableObjects sin tocar la simulación |
| 27-nov-2026 | HUD con IMGUI y sonido procedural en el graybox | Graybox | uGUI/UI Toolkit, assets de audio | Cero dependencias ni licencias. Se sustituyen en las Fases 3 y 5 |
| 27-nov-2026 | La energía se conserva entre rondas | Hipótesis | Reiniciar cada ronda | Da continuidad a la partida. Se revisa con las pruebas |
| 27-nov-2026 | URP y Test Framework se instalan desde el editor (script de configuración), no desde el manifest | Confirmada | Fijar versión en el manifest | Son paquetes core fijados a la versión del editor y su versión no está publicada en el registro |
| 27-nov-2026 | Simulación compilable fuera de Unity (`tools/SimTests`) | Confirmada | Solo Test Runner de Unity | Permite a Claude probar el combate en la nube sin el editor |
| 27-nov-2026 | **Plataforma web: TypeScript + Babylon.js 9 + Havok** en lugar de Unity | **Confirmada por el creador** | Unity 6.3/6.6, Godot, Unreal | Unity no abrió en el PC del creador (instalación dañada). En la web Claude puede ejecutar, jugar y capturar el juego por sí mismo, sin instalación para el creador; Havok (MIT) aporta física de calidad. Ver `INVESTIGACION_WEB.md` |
| 27-nov-2026 | WebGL2 como base obligatoria; WebGPU opcional tras medir | Confirmada | Solo WebGPU | WebGPU no está disponible en el entorno de pruebas de Claude y no siempre rinde más |
| 27-nov-2026 | Escena diestra (`useRightHandedSystem`) | Confirmada | Escena zurda por defecto | Los ragdolls con glTF solo funcionan en escenas diestras |
| 27-nov-2026 | Electron para el `.exe` de Windows (fase final) | Propuesta | Tauri | Chromium fijo: el render y el WebGPU son los que probamos |
| 27-nov-2026 | El proyecto Unity (`Umbral/`) queda archivado como referencia de la simulación | Confirmada | Borrarlo | Sus 58 tests son la especificación del port a TypeScript |
| 27-nov-2026 | Teclas de herramientas en 1–0 y letras, no en F1–F12 | Confirmada | Teclas F | El navegador reserva F5 (recargar), F11 (pantalla completa) y F12 (herramientas) |
| 27-nov-2026 | Luchadores como cuerpos ANIMATED (cinemáticos) en Havok | Confirmada | Character controller de Havok | Empujan objetos sin que la física altere el movimiento que decide la simulación |
| 27-nov-2026 | Física a 60 Hz con acumulador (`setSubTimeStep`) | Confirmada | Paso variable por frame | Estabilidad independiente de los FPS |
| 27-nov-2026 | Entrega en un solo HTML (vite-plugin-singlefile, wasm incluido) | Confirmada | Servidor local / Electron | Doble clic sin instalación; Electron queda para la fase final |
| 27-nov-2026 | Sonido procedural con Web Audio en el graybox | Graybox | Audio engine v2 ya | Sin archivos ni licencias; se sustituye en la Fase 2 |
| 28-nov-2026 | Cuerpos humanoides procedurales (piezas + IK de dos huesos) en lugar de modelos importados | Graybox | Modelos glTF (Mixamo, Quaternius) | Sin descargas ni licencias. Claude puede verificar cada pose con capturas. La mano o el pie coincide con el hitbox. Se sustituirá por modelos riggeados en la Fase 3 |
| 28-nov-2026 | Animación muestreada por el tick de la acción (línea de tiempo normalizada preparación/activa/recuperación) | Confirmada | Clips con duración propia | La animación se ajusta sola al cambiar el frame data y nunca decide el combate |
| 28-nov-2026 | Capas con física desactivadas por defecto | Temporal | Mantenerlas | Distraían de los cuerpos; se reactivan en `PHYSICS_QUALITY` |
| 28-nov-2026 | Pase de ritmo global (`PACE`) sobre el frame data | Hipótesis | Reescribir cada número | El creador notó el combate lento; un factor documentado es fácil de ajustar tras jugar |
| 28-nov-2026 | Golpe de contra (+15 % daño, +6 ticks) | Hipótesis | Sin contra | Premia la lectura e interrumpir; da fluidez y variedad de combos |
| 28-nov-2026 | La simulación TypeScript es la fuente de verdad; el C# de Unity queda desactualizado a propósito | Confirmada | Mantener ambas | Unity está archivado |
| 28-nov-2026 | Fuego de la raqueta por shader propio (fbm) y no por modelo o vídeo | Confirmada | Modelo/vídeo de fuego | Casi no pesa, reacciona a los golpes y no tiene licencias que revisar |
| 28-nov-2026 | Escenario de templo con recursos CC0 de Poly Haven | Confirmada | Escenario modelado a mano | Calidad inmediata y licencia libre; sin faroles ni torii en 3D de calidad en CC0 |
| 28-nov-2026 | Combate v2: Estructura sobre la Firmeza, esquiva perfecta, respuesta, EX, Remate y rango de estilo | Confirmada | Rehacer el sistema | Amplía lo que funcionaba; todo depende de un StyleKit por personaje y los datos de prueba no cambian |
| 28-nov-2026 | Estilo fijo por personaje (NICO ritmo, ARIANA eco) sin cambio de estilo en combate | Confirmada (creador) | Tres estilos intercambiables | Identidad clara con 2 personajes; menos animaciones y equilibrio más sencillo |
| 28-nov-2026 | Sin desenfoque de movimiento de pantalla completa; cámara lenta breve y bandas de cine solo en momentos ganados | Confirmada | Desenfoque global | Mantiene la lectura y el rendimiento |
| 28-nov-2026 | Roster jugable reducido a NICO y ARIANA; EJE y BASTIÓN quedan como datos de prueba | Confirmada | Borrarlos del todo | Las 60 pruebas de la simulación y el frame data de NICO dependen de ellos |
| 28-nov-2026 | Cabeza de ARIANA a partir de una cabeza escaneada feminizada con su foto proyectada | Confirmada | Reparar la cara del GLB | La cara del GLB era un cono sin rasgos; la proyección alineada da parecido y calidad |
| 28-nov-2026 | Falda con hueso propio (vuelo y vaivén) en vez de tela simulada | Confirmada | Física de tela | Barato, estable y sin atravesar el cuerpo |
| 28-nov-2026 | Raqueta procedural con marco de muñeca; el hitbox lo toca la pala | Confirmada | Modelo externo de raqueta | Sin dependencias; lo que se ve golpear sigue siendo lo que golpea |
| 28-nov-2026 | NICO con modelo escaneado + esqueleto propio movido por el animador procedural | Confirmada | Rig con animaciones de captura | Reutiliza los 26 golpes ya ajustados; un solo sistema de animación para todos |
| 28-nov-2026 | Texturas horneadas proyectando las fotos de referencia | Confirmada | Solo colores por vértice | Los colores por vértice dejaban la cara borrosa |
| 28-nov-2026 | PvP local con teclado compartido sin teclado numérico y asignación automática de mandos | Confirmada | Exigir mandos o numérico | El creador juega en un portátil; el reparto izquierda/derecha no comparte teclas |
| 28-nov-2026 | Luz de recorte con luz direccional opuesta a la cámara (no fresnel) | Confirmada | Fresnel emisivo | El fresnel iluminaba todo el cuerpo y la capa de brillo lo amplificaba |
