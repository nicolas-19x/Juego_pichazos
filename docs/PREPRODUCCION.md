# Proyecto UMBRAL — Plan de preproducción (Fase 0)

> Respuesta a la sección 16 del brief "Prompt Maestro Unity" (versión 26-nov-2026).
> Fecha: 27-nov-2026. Nombre del proyecto y personajes: **provisionales**.

**Cómo leer este documento.** Cada afirmación lleva una de estas marcas:

- **[HECHO]**: comprobado en una fuente oficial leída en esta sesión (enlace en §11).
- **[NO VERIFICADO]**: viene de conocimiento general o de prensa; la fuente oficial no se pudo leer.
- **[RECOMENDACIÓN]**: propuesta propia que el creador debe aprobar.
- **[HIPÓTESIS]**: supuesto técnico que hay que validar con un prototipo o una medición.

---

## 1. Visión y pilares

**Visión.** UMBRAL es un juego de combate 3D 1 contra 1 en arenas compactas y controladas, con 4 a 6 luchadores originales (empezando por dos). Cada luchador se distingue por su silueta, su ritmo, sus poderes y su forma de jugar, y no por otro color de efectos. No hay historia, campaña ni exploración: eliges luchador, eliges arena y peleas. La meta es que cada combate sea legible, responda al instante y se sienta ganado. El espectáculo (poderes, cámara, presentación breve) siempre está al servicio de la lectura y del control.

**Pilares (7):**

| # | Pilar | Prueba observable |
|---|---|---|
| 1 | **Respuesta inmediata** | Cada pulsación produce una acción o una señal clara de por qué no ocurrió. Sin entradas perdidas en el buffer. |
| 2 | **Lectura antes que espectáculo** | En una captura cualquiera de combate se identifica quién actúa, a qué distancia está y en qué estado. |
| 3 | **Identidad, no recolores** | Un jugador reconoce a cada luchador solo por su silueta y su ritmo, con el color desactivado. |
| 4 | **Decisión y contrajuego** | Toda acción fuerte tiene una respuesta. Ninguna estrategia gana sola en las pruebas cruzadas. |
| 5 | **Profundidad accesible** | Se juega con 5 botones. El dominio viene de cuándo y dónde actuar, no de memorizar comandos. |
| 6 | **Cámara que acompaña** | La cámara nunca hace perder la orientación. Los momentos cinematográficos son breves y devuelven el control limpio. |
| 7 | **Alcance y rendimiento medidos** | 2 luchadores y 1 arena excelentes antes que más contenido. Nada costoso se activa sin pasar antes por el profiler. |

**Confirmado:** sin historia, sin campaña, sin lore, sin misiones, sin mundo abierto, sin modo online y sin equipos (brief §1, §10.1, §15).

---

## 2. Matriz de referencias

Las fuentes oficiales leídas en esta sesión están en §11. La entrevista de Jump Force no se pudo leer porque la página carga su contenido con JavaScript, así que esa fila es **[NO VERIFICADO]**.

| Juego | Elemento estudiado | Por qué funciona | Qué adaptamos | Qué NO copiar | Coste | Fase |
|---|---|---|---|---|---|---|
| **Mortal Kombat 1** | Expresión sin rostro (Ghostface) | **[HECHO]** Sin expresiones faciales, NetherRealm capturó *movimientos corporales extra* para que "una ligera inclinación de cabeza o un gesto" transmita malicia, humor o rabia. | Una "hoja de gestos" por personaje (cabeza, hombros, manos, respiración) en idle, provocación y victoria. Sirve también para luchadores con máscara o rostro poco animado. | Fatalities, gore, personajes o diseños de MK. | Medio (animación) | 3 |
| Mortal Kombat 1 | Tela que no falla | **[HECHO]** Un traje entero de tela con flecos "puede comportarse de forma inesperada y enredarse" en combate. Artistas técnicos y animadores iteraron juntos para resolverlo. | Tela simulada solo en piezas acotadas (capa, cinta), con huesos secundarios y límites. Toda tela pasa una prueba de estrés con el set completo de animaciones. | Trajes completos simulados en el MVP. | Alto | 5 |
| Mortal Kombat 1 | Sonido como identidad | **[HECHO]** "El sonido es tan importante como el movimiento". La voz es el hilo más reconocible del personaje. | Una firma sonora por luchador (timbre de energía, pasos, una frase breve opcional). Sin clonar voces. | Voces o música de terceros. | Medio | 3 |
| **Tekken 8** | Sistema Heat | **[HECHO]** Una vez por ronda. Se activa con Heat Burst (10 s; ataque que absorbe ataques altos/medios, da ligera ventaja) o con un Heat Engager que conecta (15 s). Dentro: Heat Smash consume todo el Heat y lo termina; Heat Dash da ventaja o combo y lo termina. Durante Heat, incluso bloqueado, el daño queda como *vida recuperable* y "las propiedades y estrategias del personaje se potencian". | **Resonancia** (§4.6): estado temporal una vez por ronda, con dos entradas (segura o arriesgada) y dos salidas (gastarlo en un golpe fuerte o en movilidad). Potencia el rasgo propio de cada luchador. | Comandos, nombres, propiedades exactas y duraciones de Tekken. | Medio | 2 |
| Tekken 8 | Vida recuperable y Rage | **[HECHO]** Recibir daño en el aire, en el suelo o bloqueando ataques especiales crea vida recuperable, que se recupera golpeando o forzando bloqueo. Rage: por debajo de cierta vida los ataques son más fuertes y se desbloquea un Rage Art que absorbe y contraataca. | Evaluar "vitalidad agrietada" como presión contra la defensa pasiva. Probarlo en el graybox; no es obligatorio. | La mecánica de comeback exacta. | Bajo–medio | 2 |
| **Dragon Ball FighterZ** | 2.5D con modelos 3D | **[HECHO]** Modelos 3D presentados con un estilo anime 2.5D para "representar fielmente su aspecto 2D". Reproducir el anime literalmente "no tenía el efecto emocionante": tuvieron que repensar el estilo por prueba y error. | Encuadres compuestos y poses legibles. El estilo se diseña como una versión potenciada de la idea, no como una copia literal de la referencia. | Estética de Dragon Ball, Arc System Works o su pipeline exacto. | Medio | 1–3 |
| Dragon Ball FighterZ | Fantasía contra marco competitivo | **[HECHO]** Cambiaron los agarres clásicos por Dragon Rush porque encajaba mejor con la fantasía de ráfagas rápidas, y eligieron personajes nuevos *porque permitían técnicas nuevas*. | Cada mecánica universal se adapta a la fantasía del juego. Regla de roster: un personaje entra solo si aporta una técnica o verbo nuevo (§5). | Nombres o movimientos de la serie. | Bajo (diseño) | 0–4 |
| **UFC 5** | Repetición cinematográfica que "entiende" la acción | **[HECHO]** El sistema "sabe si fue el puño derecho o el izquierdo" y coloca las cámaras en la posición más dramática. Suavizaron cada animación en cámara lenta y cuidaron pelo, ropa y ragdoll para esas repeticiones. | Al terminar la ronda o tras una definitiva, la cámara usa los datos del evento (atacante, lado, dirección) para elegir el encuadre. Esto es barato porque la simulación ya emite esos datos. | Repeticiones realistas de golpes reales. | Medio | 5 |
| UFC 5 | Daño acumulativo por zonas | **[HECHO]** Ocho zonas corporales con cinco niveles cada una afectan a los atributos (por ejemplo, una pierna dañada reduce la movilidad). | Versión estilizada: escudo que se agrieta, aura que se apaga, respiración o pose de cansancio. Afecta a recursos, nunca a "lesiones". | Sangre, heridas, cortes, parada médica. | Medio | 3–5 |
| UFC 5 | Fluidez frente a minijuegos | **[HECHO]** Eliminaron los minijuegos de sumisión para que el suelo fuera "más rápido y mucho más intuitivo". | Nada de QTE ni minijuegos que corten el combate. La definitiva es una secuencia corta que no exige pulsaciones extra. | Sistemas de suelo o sumisión. | Bajo | 2 |
| **Jump Force** | Fantasía de poderes en arena 3D | **[NO VERIFICADO]** Controles universales accesibles y poderes de gran escala en arenas 3D libres. Recibió críticas por la cámara en espacio libre, la saturación de efectos y la sensación de que los personajes se controlaban de forma parecida. | La fantasía de poder es el gancho. Evitar sus problemas: arena acotada, efectos con presupuesto de opacidad y kits realmente distintos. | Equipos de 3, arena libre, personajes de Shōnen Jump. | — | 0 |

**Conclusión de la investigación [RECOMENDACIÓN]:** la intensidad no sale del realismo, sino de tres cosas que estas referencias hacen bien: (1) el cuerpo y el sonido comunican la personalidad, (2) un recurso temporal crea momentos de decisión y (3) la presentación usa datos de la simulación para enfatizar lo que de verdad ocurrió.

---

## 3. Cámara: recomendación

| Opción | Ventajas | Riesgos |
|---|---|---|
| 2.5D lateral | Máxima claridad, cámara trivial, colisiones simples. | Menos profundidad. Las arenas lucen menos. Puede sentirse "plano" frente al objetivo cinematográfico. |
| **Diorama 3D con eje de duelo** | Profundidad visible. La arena luce. La cámara sigue a ambos con límites. Admite un paso lateral limitado. | Cámara con más reglas (oclusión, esquinas). El paso lateral exige rastreo en ciertas acciones. |
| Arena 3D libre | Libertad total y fantasía tipo Jump Force. | Orientación, oclusión, rastreo, IA con navegación y lectura difícil. Es el mayor riesgo del proyecto. |

**[RECOMENDACIÓN] Diorama 3D con eje de duelo**, que confirma tu hipótesis con una precisión: los dos luchadores definen siempre una línea (el eje de duelo). El movimiento principal va a lo largo de esa línea y un **paso lateral corto** permite rodear. La cámara se mantiene perpendicular al eje, ligeramente elevada y oblicua, y solo rota con suavidad cuando el eje gira. La arena es un círculo u óvalo con muros. Se conserva casi toda la claridad del 2.5D y se gana profundidad.

**[HIPÓTESIS] Prueba para decidir (Fase 1):** el mismo graybox (cápsulas, 4 acciones) con tres configuraciones de cámara intercambiables en caliente: 2.5D, diorama y libre. Hacer 10 partidas por configuración con al menos 2 jugadores y medir:
- veces que un jugador dice "no sé qué pasó" o pierde de vista al rival (objetivo ≈ 0 en la opción elegida),
- solapes u oclusiones visibles por ronda,
- tiempo hasta entender la orientación tras cruzarse,
- preferencia subjetiva de 1 a 5.

Se elige la opción con menos pérdidas de orientación. Si empata, la que dé más profundidad visual.

**Accesibilidad de cámara (desde la Fase 2):** sacudida, zoom, destellos y desenfoque, cada uno con su propio ajuste a 0.

---

## 4. Diseño inicial del combate

> Todos los números son **[HIPÓTESIS]** para el graybox. Se miden y ajustan; no se copian de otros juegos (brief §4.3).

### 4.1 Bucle
1. **Neutral**: leer al rival y elegir distancia. Decisión: acercarme, esperar o provocar un error.
2. **Compromiso**: acción rápida (comprobar), comprometida (apostar), de alcance (controlar espacio) o de movilidad (reposicionarse).
3. **Resolución**: impacto, bloqueo, esquiva, interrupción o fallo. La simulación decide y la presentación lo comunica en menos de 100 ms.
4. **Ventaja o castigo**: quien tiene ventaja elige entre presionar y asegurar. Quien está en desventaja elige entre defender, esquivar o gastar recurso para escapar.
5. **Recursos**: se gana energía actuando y recibiendo daño. Decisión: gastar ahora o guardar para la Resonancia o la definitiva.
6. **Vuelta a neutral**: un empuje o caída estilizada separa a los luchadores y se reinicia la lectura.

### 4.2 Controles (5 botones + movimiento) [RECOMENDACIÓN]
| Entrada | Familia |
|---|---|
| **Rápida** | Acción rápida de baja inversión |
| **Fuerte** | Acción comprometida / de gran impacto (según dirección o mantener) |
| **Poder** | Habilidades distintivas (alcance, área o control según el personaje) |
| **Guardia** | Bloqueo (mantener) y contra (pulsar justo antes del impacto) |
| **Esquiva** | Movilidad: paso lateral, retroceso o variante propia del personaje |
| Fuerte + Poder | **Resonancia** (o Definitiva si la barra está llena durante la Resonancia) |

La dirección más un botón da variantes (adelante, atrás o neutral). No hay comandos de giro ni cuartos de círculo en el MVP: la profundidad viene del momento y el espacio.

### 4.3 Propiedades de cada acción
Cada `CombatActionDefinition` documenta: alcance, preparación, ventana activa, recuperación (en ticks de la simulación), coste, efecto en el rival (al impactar o al ser bloqueada), ventanas de cancelación, prioridad, ventaja resultante, *rastreo* (si alcanza a quien hace un paso lateral) y presentación (clip, VFX, sonido, cámara). Es la tabla de §4.3 del brief convertida en datos.

### 4.4 Confirmación de impacto
- **Reloj de combate a 60 ticks/s** [HIPÓTESIS] que no depende de los FPS de render. Es la autoridad única de ventanas y frame data.
- **Input buffer** de unos 6 ticks [HIPÓTESIS] con prioridad fija: Definitiva > Resonancia > Poder > Fuerte > Rápida > Esquiva > Guardia. Si llegan varias entradas en el mismo tick se resuelven con esa tabla, sin duplicar.
- **Hit stop** escalado por la intensidad de la acción (rápida < fuerte < definitiva), con tope duro y desactivable en entrenamiento.
- **Evento único `HitResolved`** (tipo, atacante, defensor, acción, punto, dirección, intensidad). VFX, audio, cámara, HUD y vibración se suscriben a ese evento, así nunca se acumulan efectos al azar.
- **Biblioteca de reacciones**: leve, media, fuerte o lanzamiento × frontal/lateral × de pie/en el aire. Se comparte entre luchadores con el mismo esqueleto y cada uno añade variantes de personalidad.

### 4.5 Defensa y contrajuego
| Opción | Vence a | Pierde contra | Coste o riesgo |
|---|---|---|---|
| **Guardia** (mantener) | Rápidas, fuertes y poderes normales | **Quiebre** | Gasta *Firmeza*: el escudo se agrieta visualmente. Con la Firmeza a 0, el siguiente golpe rompe la guardia. |
| **Contra** (pulsar Guardia en una ventana corta) | Una acción concreta, con castigo fuerte | Fintas, quiebres y acciones con varios impactos | Si falla, queda una recuperación larga y punible. |
| **Esquiva** (paso lateral o atrás) | Acciones lineales y comprometidas | Acciones con *rastreo* y quiebres rápidos | Tiene recuperación y no se puede encadenar sin fin. |
| **Quiebre** (Fuerte hacia el rival, lento) | Guardia | Cualquier ataque rápido o esquiva | Preparación visible. Punible si falla. |
| **Liberación** (Guardia + Esquiva mientras recibes) | Presión o combo en curso | — | Cuesta 2 segmentos de energía, una vez por ronda. Empuja al rival sin dañarlo. |

Ninguna opción sirve para todo y toda opción tiene una ventana de vulnerabilidad.

### 4.6 Recursos
- **Energía (compartida):** 3 segmentos. Se gana actuando, bloqueando y recibiendo daño. Se gasta en Poder reforzado (1), Liberación (2) y Definitiva (3).
- **Resonancia (una vez por ronda),** adaptación del principio de Heat:
  - Entrada segura: pulsar Fuerte + Poder. La acción de activación absorbe un golpe y da una pequeña ventaja. Duración corta.
  - Entrada arriesgada: una acción propia del personaje que, si conecta, activa la Resonancia con más duración.
  - Dentro: se potencia el **rasgo propio** del luchador (no todos se potencian igual) y los golpes bloqueados agrietan la vitalidad.
  - Salida: gastar lo que queda en una **Descarga** (golpe fuerte) o en un **Impulso** (acercamiento con ventaja). Ambas terminan el estado.
  - Contrajuego: es visible (aura y sonido), se puede esperar a que termine y la Definitiva solo existe dentro de ella.
- **Recurso propio** por luchador (§5): solo si añade decisiones.

### 4.7 Combos
- Rutas cortas: Rápida → Rápida → Fuerte o Poder, con cancelaciones en ventanas definidas por datos.
- **Escalado de daño** por golpe (hasta un mínimo del 30–40 %) [HIPÓTESIS].
- **Gravedad creciente** en lanzamientos y **límite de lanzamientos** por combo.
- La misma acción no puede repetirse más de una vez por combo.
- **Tope de tiempo sin control** para el defensor [HIPÓTESIS: unos 3 s], medido en el modo entrenamiento.
- Acciones aéreas: solo como golpe de lanzamiento y un remate corto en el MVP. Se amplían si las pruebas muestran que divierten.

### 4.8 Equilibrio
- Atributos de 1 a 5: movilidad, alcance, potencia, control de espacio, defensa, complejidad y dependencia de recursos. La suma es similar entre luchadores y cada 5 se paga con un 1–2.
- **Telemetría desde la Fase 2:** duración de ronda, uso de cada acción, porcentaje de bloqueos, esquivas y contras, acciones dominantes (más del 30 % del uso), acciones nunca usadas y victorias por emparejamiento. Se registra en CSV local.
- Pruebas cruzadas: cada emparejamiento con jugadores de distinto nivel y contra la CPU.

### 4.9 Criterios de "combate satisfactorio" (aceptación)
1. Un jugador nuevo ejecuta las 5 familias básicas en 2 minutos sin tutorial escrito.
2. 0 entradas perdidas en 100 pulsaciones registradas con el historial de entradas.
3. En 10 rondas grabadas, el jugador explica correctamente por qué ganó o perdió cada intercambio importante.
4. Ninguna acción tiene más del 30 % del uso total en las partidas de prueba.
5. Ningún combo deja al defensor sin control por encima del tope.
6. Con siluetas en negro, 4 de 5 testers distinguen a los dos luchadores del vertical slice.

---

## 5. Arquetipos provisionales (6)

Nombres en clave, no definitivos. **No usan a personas reales:** eso llega cuando el creador presente a sus inspiraciones y los permisos correspondientes (brief §5.3).

| Clave | Arquetipo | Verbo principal | Distancia | Recurso propio (idea) | Rasgo potenciado en Resonancia | Debilidad clara |
|---|---|---|---|---|---|---|
| **EJE** | Equilibrado/adaptable | *Responder* | Media | — (usa solo la energía) | Contras más amplias | No domina ningún campo |
| **CHISPA** | Ágil/impulsivo | *Encadenar* | Corta | Impulso: sube al acertar, se vacía al recibir | Esquivas cancelables | Poca vida, castigos duros |
| **BASTIÓN** | Pesado/defensivo | *Aguantar* | Corta–media | Armadura: absorbe un golpe por carga | Acciones con armadura | Lento, vulnerable a los proyectiles |
| **ORBE** | Especialista de energía | *Alejar* | Larga | Calor: los proyectiles calientan y el exceso lo bloquea | Proyectiles que se dividen | Muy débil de cerca |
| **GLIFO** | Controlador/estratega | *Preparar* | Media–larga | Marcas: coloca zonas y las activa después | Activa varias marcas a la vez | Indefenso si lo presionan pronto |
| **MUDA** | Transformación/entidad | *Cambiar* | Variable | Forma: alterna dos repertorios con un coste | Tercera forma temporal | Ventanas de cambio punibles |

**Cómo evitar solapamientos (reglas de roster):**
1. **Verbo único:** cada luchador tiene un verbo principal distinto de los demás.
2. **Diferencia de atributos:** cualquier par difiere en al menos 2 puntos en al menos 2 atributos.
3. **Prueba de silueta:** miniaturas en negro distinguibles a 64 px.
4. **Prueba de técnica nueva** (lección de DBFZ): si un personaje no aporta una técnica o regla que no tenga otro, no entra.
5. Se revisan los solapamientos tras cada incorporación, en la Fase 4.

**Solapes detectados:** ORBE y GLIFO comparten distancia larga. Se separan porque ORBE controla con *trayectorias* (tiempo real) y GLIFO con *zonas preparadas* (tiempo diferido). Si el roster final es de 4, se elige uno de los dos.

**[RECOMENDACIÓN] Pareja para el vertical slice: EJE + BASTIÓN.** EJE sirve de referencia para equilibrar y ejercita todas las familias básicas e incluye un proyectil simple. BASTIÓN es el mayor contraste de peso, ritmo y silueta, y obliga a validar armadura, hit stop pesado y cámara con cuerpos grandes. Alternativa: EJE + CHISPA, si se prefiere validar velocidad y movilidad primero.

---

## 6. Arquitectura técnica (Unity 6.3 LTS + URP)

> **Sustituida el 27-nov-2026** por la plataforma web (Babylon.js + Havok). Ver `TECH_ARCH.md` y `PROMPT_MAESTRO_WEB.md`. Esta sección se conserva como registro.

### 6.1 Versiones verificadas
| Paquete | Versión para 6000.3 | Estado |
|---|---|---|
| Unity Editor | **6000.3 (6.3 LTS)** | **[HECHO]** LTS. 6000.6 es "Current" y 6000.7 está en beta: no los usamos. |
| URP / Shader Graph / VFX Graph | **17.3.x** (paquetes core incluidos en el editor) | **[HECHO]** |
| Input System | **1.20.1** | **[HECHO]** |
| Cinemachine | **3.1.8** | **[HECHO]** Ojo: en la beta de 6.3 se instalaba 2.10 por defecto (incidencia resuelta). Hay que comprobar que es la 3.x. |
| Animation Rigging | **1.4.1** | **[HECHO]** |
| Timeline, Test Framework | Las que traiga la plantilla | **[NO VERIFICADO]** Se revisan en el Package Manager. |

### 6.2 Principio central
**La simulación separada de la presentación.** El combate es C# puro (sin `MonoBehaviour`) que avanza por ticks fijos. Eso permite:
- probarlo con **tests automáticos en EditMode** sin abrir escenas,
- que el balance no dependa de los FPS ni de Animation Events,
- repetir partidas a partir de las entradas, lo que facilita la depuración y alimenta la repetición estilo UFC.

```
Input (Input System) ──► InputBuffer ──► MatchSimulation (ticks fijos, C# puro)
                                              │  FighterState × 2, CombatStateMachine,
                                              │  resolución de hitboxes, recursos, combos
                                              ▼
                                        CombatEvents (HitResolved, ActionStarted, ResonanceOn…)
                              ┌───────────────┼───────────────┬──────────────┐
                        AnimationDriver   VFX/AudioDirector  CameraDirector   HUD/Telemetría
                        (Animator, IK)    (pool, mixer)      (Cinemachine 3)
```

### 6.3 Módulos y assemblies
```
Assets/_Umbral/
  Scripts/
    Core/          Umbral.Core        – CombatClock, utilidades, eventos (sin dependencias de Unity salvo Mathematics)
    Combat/        Umbral.Combat      – MatchSimulation, FighterState, CombatStateMachine, InputBuffer,
                                        HitResolver, ComboRules, Resources (C# puro, testeable)
    Data/          Umbral.Data        – ScriptableObjects: CharacterDefinition, CombatActionDefinition,
                                        AbilityDefinition, HitboxTrack, ReactionSet, ArenaDefinition
    Fighters/      Umbral.Fighters    – FighterView (MonoBehaviour puente simulación ↔ escena)
    Animation/     Umbral.Animation   – AnimationDriver, IK con Animation Rigging, reacciones
    Presentation/  Umbral.Presentation– VFXDirector, AudioDirector, HitStop, accesibilidad
    Camera/        Umbral.Camera      – CameraDirector (Cinemachine 3), modos y presets
    AI/            Umbral.AI          – CpuBrain: máquina de estados por distancia, ventaja y recursos
    UI/            Umbral.UI          – selección, HUD, resultados, opciones
    Match/         Umbral.Match       – flujo de partida y rondas, carga de arena
    Training/      Umbral.Training    – historial de entradas, frame data en pantalla, dummy, hitboxes
  Tests/EditMode/  Umbral.Combat.Tests
  Data/Characters/<Clave>/  (definiciones, acciones, reacciones)
  Art/  Audio/  Arenas/  ThirdParty/  (con LICENSES.md)
```

### 6.4 Piezas clave
- **`CombatActionDefinition` (SO):** startup/active/recovery en ticks, coste, ventanas de cancelación, prioridad, *rastreo*, efecto al impactar o al ser bloqueada, ventaja, escalado y una **pista de hitboxes** (formas simples por rango de ticks, en espacio local del luchador). Incluye referencias de presentación (clip, VFX, sonido y preset de cámara) que la simulación no lee.
- **`CharacterDefinition` (SO):** atributos, lista de acciones, recurso propio (estrategia intercambiable), modelo, Avatar y paleta.
- **`CombatStateMachine`:** Neutral, Preparación, Activa, Recuperación, Guardia, Reacción, Caída, Levantarse, Resonancia (como capa) y Definitiva. Las transiciones son explícitas, así que dos acciones incompatibles nunca se ejecutan a la vez.
- **Hitboxes y hurtboxes lógicas:** la simulación usa esferas y cápsulas propias, sin colliders de PhysX. Así el resultado es determinista y nunca interfiere con la física secundaria [RECOMENDACIÓN]. Cada acción registra a quién golpeó para no aplicar dos impactos por error.
- **Movimiento:** la simulación mueve a los luchadores (curvas de desplazamiento en los datos). Las animaciones de combate son *in-place* [RECOMENDACIÓN]. El root motion se reserva para la definitiva o la presentación (Timeline), y el AnimationDriver corrige el desfase visual dentro de un límite.
- **AnimationDriver:** traduce "acción X, tick n" a reproducir el clip en su tiempo normalizado. Usa un Animator con capas (locomoción en Blend Tree, acciones, aditivas de respiración/mirada y máscara de torso) y Animation Rigging para mirar al rival y apoyar los pies.
- **CameraDirector:** Cinemachine 3 con un Target Group de los dos luchadores sobre el eje de duelo, límites de zoom y amortiguación acotada. Usa cámaras de prioridad para la definitiva y vuelve con una mezcla corta.
- **CpuBrain:** máquina de estados por distancia, ventaja, recursos y "lectura" (patrones del jugador). La dificultad sube con mejores decisiones, nunca con trampas.

### 6.5 Opcionales y descartes
- **VFX Graph:** opcional. **[HECHO]** En URP no está fuera de preview: exige compute shaders y SSBO y no admite espacio de color gamma. Se usa Particle System y Trail Renderer por defecto.
- **Shaders gratuitos** (candidatos, se prueban en la Fase 1–3):
  - **Unity Toon Shader**: **[HECHO]** compatible con Built-in, URP y HDRP. El código está bajo Unity Companion License y los assets de ejemplo bajo la Unity-Chan License (son licencias distintas). Se recomienda espacio lineal.
  - **Looksmith Lite**: **[HECHO]** gratis, compatible con URP (probado con 6000.3.8f1), 226,4 MB, versión 1.0.1 del 24-nov-2026, EULA estándar del Asset Store. Es muy reciente y no tiene valoraciones todavía.
  - **Free Outline** (Alexander Ameye): **[HECHO]** gratis, compatible con URP (6000.0.85f1 en la ficha), 89 KB, versión 2.0.0, EULA estándar. Hay que probarlo en 6.3.
  - La ficha "Linework Lite" que cita el brief: la ficha enlazada se llama hoy *Free Outline*.
- **Shader Graph 6.3:** **[HECHO]** permite modelos de iluminación propios en URP (material Unlit con iluminación personalizada) y tiene plantillas. Es la base ideal para un toon propio si UTS o Looksmith no encajan.
- **Bloom en URP 6.3:** **[HECHO]** tiene filtros Dual y Kawase, más baratos. Útil para los niveles de calidad.
- **LeanTween:** solo para la interfaz y opcional. El brief también enlaza PrimeTween; se elige uno solo cuando haga falta.
- **Descartes:** HDRP, AI Navigation, Motion Matching, frameworks de habilidades de terceros, netcode.
- **Enlaces de Unreal en el brief:** son restos de una versión anterior y se ignoran porque el motor está decidido.

---

## 7. Pipeline de personaje

1. **Ficha y hoja de vistas** (frontal, lateral, posterior, ¾) con ropa y accesorios coherentes. Pasan la **prueba de silueta** antes de modelar nada.
2. **Modelo base:** escultura propia en Blender, o Tripo/Meshy como punto de partida.
   - **[NO VERIFICADO, prensa y ayuda oficial vía búsqueda]** En los planes gratuitos de Meshy y Tripo los modelos quedan bajo **CC BY 4.0** (con atribución). En Tripo, además, los modelos del plan gratuito son **públicos**.
   - **Consecuencia [RECOMENDACIÓN]:** **no subir fotos de personas reales a planes gratuitos.** Generar desde conceptos estilizados o usar un plan con modelos privados.
3. **Inspección en Blender (QA de modelos IA):**
   - escala real y orientación (+Y arriba en Unity, frente a −Z de Blender, aplicar transformaciones),
   - topología: quads en zonas que se deforman (hombros, codos, rodillas, cadera, cara), sin n-gons ni caras internas, manifold,
   - triángulos por personaje (presupuesto provisional 30–60k para el héroe [HIPÓTESIS]) y LOD,
   - UV sin solapes indebidos, densidad de texel uniforme, texturas a 2K o 4K como máximo,
   - materiales reconstruidos para URP o toon (nunca se conserva el material del generador),
   - simetría, manos y dedos utilizables, pelo como mallas cerradas o tarjetas.
4. **Retopología** si la malla generada falla el QA, que es lo habitual en la cara, las manos y la ropa.
5. **Esqueleto** humanoide compatible con el **Humanoid Avatar** de Unity, más huesos secundarios (capa, pelo, accesorios).
6. **Pesos y rango de movimiento:** pose de prueba con brazos arriba, sentadilla, torsión de torso y giro de muñeca, más el set de animaciones de combate completo.
7. **Exportación FBX** con escala y ejes estándar documentados en `ANIMATION_PIPELINE.md`. En Unity: Avatar configurado, prueba de retargeting con animaciones Mixamo o propias y pies en contacto.
8. **En juego:** hurtboxes ajustadas a la silueta, material, LOD y prueba en la arena real con la cámara de juego.
9. **Documentar** los problemas del personaje antes de empezar el siguiente.

**Mixamo:** solo para prototipo y retargeting. Las condiciones de uso se revisan antes de dejar una animación en el juego (la página de Adobe se consultará en la tarea T4).

---

## 8. Riesgos priorizados

| # | Riesgo | Prob. | Impacto | Mitigación |
|---|---|---|---|---|
| 1 | **Hardware insuficiente** (editor lento, sin margen GPU) | ? | Alto | Preguntas de §10, escena benchmark (T3) y niveles de calidad desde el principio. |
| 2 | **Animación es el cuello de botella** (decenas de clips por luchador) | Alta | Alto | Biblioteca de reacciones compartida, Mixamo para el graybox, set mínimo por luchador definido en COMBAT_DESIGN y vertical slice antes de ampliar. |
| 3 | **Modelos IA inutilizables** (topología, rig) | Alta | Alto | QA de §7, presupuesto de tiempo para retopología y empezar con un solo personaje completo. |
| 4 | **El combate no divierte** pese a verse bien | Media | Crítico | Graybox con cápsulas en la Fase 1, criterios de §4.9 y no pasar de fase sin cumplirlos. |
| 5 | **Cámara 3D confusa** | Media | Alto | Eje de duelo y prueba A/B/C de §3. |
| 6 | **Desincronía animación–lógica** (golpes que conectan sin contacto visual) | Media | Alto | Simulación con autoridad, depuración de hitboxes en entrenamiento y prueba visual por acción. |
| 7 | **Saturación de VFX** | Media | Medio | Presupuesto de opacidad y overdraw, regla de "silueta siempre visible" y niveles de calidad. |
| 8 | **Personas reales**: permisos, privacidad, subir fotos a servicios públicos | Media | Alto | §5.3 del brief, permiso explícito, no usar planes gratuitos con fotos y registro de consentimientos. |
| 9 | **Crecimiento del alcance** (más personajes, modos o arenas) | Alta | Alto | Criterios de salida por fase y `DECISIONS.md`. Todo lo nuevo pasa por aprobación. |
| 10 | **Licencias poco claras** de assets o shaders | Media | Medio | `ThirdParty/LICENSES.md` por archivo y probar antes de adoptar. |
| 11 | **Paquetes en versiones incorrectas** (p. ej. Cinemachine 2.x) | Baja | Medio | Fijar versiones en `manifest.json` y revisarlas al abrir el proyecto. |
| 12 | **Repositorio pesado** sin LFS | Media | Medio | `.gitattributes` con Git LFS para fbx, png, psd, wav y blend desde el primer asset. |

---

## 9. Fases (resumen; detalle en el brief §13)

| Fase | Entregables | Criterio de salida |
|---|---|---|
| **0 Preproducción** | Este plan, respuestas de hardware, GDD, COMBAT_DESIGN, TECH_ARCH, ART_BIBLE inicial, registro de licencias, 2 arquetipos elegidos | El creador entiende y aprueba qué se construye, en qué equipo y con qué alcance. No hay personajes finales ni código de producción. |
| **1 Graybox** | Proyecto Unity 6.3 + URP, cápsulas, 4–5 acciones, guardia, esquiva, prueba de cámara A/B/C, simulación con tests | Dos jugadores completan una ronda, entienden lo que pasa y el ritmo ya divierte. |
| **2 Fundamentos** | Máquina de estados completa, buffer, hitboxes, reacciones, recursos y Resonancia, HUD mínimo, CPU básica, modo entrenamiento, telemetría CSV | Combate estable y reproducible, sin cadenas infinitas ni atravesar al rival. Cumple §4.9 (1–5). |
| **3 Vertical slice** | 2 luchadores completos (modelo, rig, animación, VFX, sonido) y 1 arena de calidad final medida | Ambos se sienten únicos, cumplen §4.9 (6) y se fija el estándar artístico y técnico. |
| **4 Roster** | Solo los luchadores aprobados (total 4–6) | Distinguibles, equilibrables y completos. |
| **5 Pulido** | Cámara, animación secundaria, tela o pelo selectivos, repetición, accesibilidad | Efectos legibles y rendimiento dentro del presupuesto. |
| **6 Modos e interfaz** | Versus CPU, entrenamiento, versus local y escalera opcional | Entrar, jugar, aprender, repetir y salir sin bloqueos. |
| **7 QA y build** | Perfilado, pruebas de emparejamientos, licencias, build reproducible | Build estable y documentada. Recursos con procedencia verificable. Sin publicación: el proyecto es privado. |

---

## 10. Preguntas estrictamente necesarias

1. **CPU** (modelo exacto), **GPU** (modelo exacto y VRAM) y **RAM** del equipo donde trabajarás.
2. **Sistema operativo** y versión (Unity 6.3 exige Windows 10 21H1+ x64, macOS Ventura 13+ o Ubuntu 22.04/24.04 **[HECHO]**).
3. **Espacio libre en disco** (y si es SSD).
4. **Plataforma final:** supongo **PC Windows** **[HIPÓTESIS]**. Confírmalo o corrígelo.
5. **Control:** ¿tienes mando (cuál) o solo teclado? Define el esquema del graybox.
6. **¿Pareja del vertical slice** EJE + BASTIÓN (recomendada) o EJE + CHISPA?

---

## 11. Fuentes consultadas (27-nov-2026)

Leídas en esta sesión:
- UFC 5 — Frostbite x Real Impact System: https://www.ea.com/games/ufc/ufc-5/features/authentic-gameplay
- UFC 5 — Gameplay Deep Dive (22-sep-2023): https://www.ea.com/games/ufc/ufc-5/news/ufc-5-gameplay
- UFC 5 — Presentation Deep Dive (6-oct-2023): https://www.ea.com/games/ufc/ufc-5/news/ufc-5-presentation
- TEKKEN 8 — Battle System: https://tk8.tekken-official.jp/en/battle/system.php
- Entrevista productores DBFZ / Xenoverse 2 (18-oct-2023): https://en.dragon-ball-official.com/news/01_2172.html
- PlayStation Blog — Ghostface en MK1 (18-nov-2024): https://blog.playstation.com/2024/11/18/how-netherrealm-makes-ghostface-work-in-the-world-of-mortal-kombat-1/
- Unity 6.3 — requisitos del sistema: https://docs.unity.com/en-us/engine/6000.3/manual/get-started/install-and-upgrade/getting-started-installing-unity/system-requirements
- Unity 6.3 — Animation Rigging: https://docs.unity.com/en-us/engine/6000.3/manual/packages-list/packages-all/pack-safe/com-unity-animation-rigging
- Unity 6.3 — Cinemachine: https://docs.unity3d.com/6000.3/Documentation/Manual/com.unity.cinemachine.html
- Unity 6.3 — Input System: https://docs.unity3d.com/6000.3/Documentation/Manual/com.unity.inputsystem.html
- Unity 6.3 — Novedades: https://docs.unity.com/en-us/engine/6000.3/manual/whats-new/unity63
- VFX Graph 17.3 — requisitos: https://docs.unity3d.com/Packages/com.unity.visualeffectgraph@17.3/manual/System-Requirements.html
- Unity Personal: https://unity.com/products/unity-personal (umbral de 200.000 USD de ingresos y fondos en 12 meses; el proyecto es privado y gratuito, así que entra)
- Unity Toon Shader: https://github.com/Unity-Technologies/com.unity.toonshader
- Looksmith Lite: https://assetstore.unity.com/packages/vfx/shaders/looksmith-lite-stylized-toon-rendering-for-urp-420944
- Free Outline: https://assetstore.unity.com/packages/vfx/shaders/free-outline-326925
- Incidencia de Cinemachine en 6.3: https://issuetracker.unity3d.com/issues/cinemachine-installs-the-outdated-version-by-default-in-the-unity-6-dot-3

No leídas (pendientes):
- Entrevista de Jump Force (Bandai Namco): la página carga su contenido por script. Fila marcada como [NO VERIFICADO].
- Licencias de Meshy y Tripo: solo por búsqueda. Leer https://help.meshy.ai y la página de precios de Tripo antes de generar nada.
- Mixamo FAQ: https://helpx.adobe.com/es/creative-cloud/faq/mixamo-faq.html (tarea T4).

---

## 12. Primeras 10 tareas de preproducción (en orden)

| # | Tarea | Criterio de aceptación |
|---|---|---|
| T1 | **Responder las preguntas de §10** | Especificaciones exactas registradas en `STATUS.md`. |
| T2 | **Aprobar o corregir este plan** (cámara, controles, defensa, Resonancia, pareja del slice) | Decisiones registradas en `DECISIONS.md`. |
| T3 | **Escena benchmark** en el equipo real: arena simple, 2 maniquíes, 1 luz, Cinemachine, 1 animación, 1 VFX, 1 física secundaria | FPS y tiempos de CPU/GPU del Profiler anotados; se decide el presupuesto de calidad. |
| T4 | **Verificar licencias** de Mixamo, Meshy/Tripo, UTS3, Looksmith y Free Outline | `ThirdParty/LICENSES.md` con una fila por herramienta o asset. |
| T5 | **Escribir `COMBAT_DESIGN.md`** a partir de §4 | Las tablas de acciones del graybox existen como especificación de datos. |
| T6 | **Escribir `GDD.md` y `TECH_ARCH.md`** a partir de §1, §3 y §6 | Pantallas, modos, controles, cámara, módulos y carpetas documentados. |
| T7 | **Crear el proyecto Unity 6.3 LTS + URP** con la estructura de §6.3, `.gitignore` y `.gitattributes` (LFS), y versiones fijadas | El proyecto abre sin errores y los paquetes están en las versiones de §6.1. |
| T8 | **Núcleo de simulación en C# puro** (CombatClock, InputBuffer, CombatStateMachine) con tests EditMode | Los tests pasan: tick fijo, buffer sin pérdidas ni duplicados, transiciones válidas. |
| T9 | **Fichas de los 2 arquetipos elegidos** (`CHARACTERS.md`, sin personas reales todavía) | Cada ficha cumple la plantilla de §5.2 del brief y las reglas de roster. |
| T10 | **`ART_BIBLE.md` inicial**: escala, proporciones, paleta de lectura, presupuesto de VFX y regla de silueta | Documento aprobado por el creador antes de modelar nada. |
