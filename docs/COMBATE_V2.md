# UMBRAL · Combate v2: diseño de combate profundo, cinematográfico y divertido

> Documento de dirección de combate (28-nov-2026). Alcance: **duelo 1 contra 1** con los dos personajes actuales,
> **NICO** y **ARIANA**, cada uno con un **estilo fijo**. Sin combate contra grupos ni enemigos nuevos
> (decisión del creador). Toda la profundidad va a las mecánicas, no a la cantidad de contenido.

---

## 0. Resumen en una página

**La idea central:** el combate físico es el idioma y los poderes son el acento. Cada golpe tiene peso propio
(tiempos, reacción, sonido, luz). La **Estructura** (inspirada en Sifu) convierte la pelea en una lucha por el
equilibrio del rival que termina en un **Remate** cinematográfico. Cada personaje tiene **una mecánica de firma**
que cambia cómo se juega, no solo cómo se ve:

| | NICO · "Pala de Fuego" (presión ágil) | ARIANA · "Danza de Oro" (técnica de respuesta) |
|---|---|---|
| Arquetipo | Ágil y ofensivo, presión constante | Técnica: esquiva, contra y control del ritmo |
| Mecánica de firma | **Ritmo**: encadenar en el tiempo justo da un *golpe a tiempo* (más daño y Estructura, sonido "toc" brillante) | **Eco**: la esquiva perfecta y la contra cargan su Gracia; con Gracia llena sus golpes repiten un **eco de luz** |
| Recurso propio | **Calor** (se llena golpeando a tiempo) → **Pala ardiente** | **Gracia** (se llena defendiendo bien) → **Eco dorado** |
| Respuesta (tras contra o esquiva perfecta) | **Devolución**: smash de revés inmediato | **Reverencia**: giro y palma de luz |
| Remate (Estructura rota) | **Punto de partido**: drive, revés, smash al muro | **Último vals**: pirueta, palmas y estallido de luz |

**Para todos:** Estructura (Sifu), cinco niveles de reacción, esquiva perfecta, contra y respuesta, combos
ramificados por situación (pausa, aire, muro, rival roto), especiales **potenciados (EX)** al cancelar un golpe
que conecta, **Remate** cinematográfico y un **rango de estilo** D→SSS (inspirado en DMC) que recompensa la variedad.

**Controles:** no cambian. Rápida, Fuerte, Poder, Guardia, Esquiva + dirección. Todo lo nuevo es **contextual**
(se aprende jugando, no memorizando).

---

## 1. Análisis comparativo de las referencias

Lo que importa de cada juego no es su contenido sino **por qué funciona**.

| Juego | Qué lo hace funcionar | Qué adaptamos | Qué NO adaptamos |
|---|---|---|---|
| **Sifu** | Estructura compartida: bloquear la llena, parar y esquivar castigan; romperla abre un derribo corto y espectacular. La defensa es activa: bloquear todo te rompe. Reacciones físicas creíbles y cámara cercana. | **Estructura** sobre la Firmeza actual: se llena con golpes y bloqueos, la contra y la esquiva perfecta la castigan, al romperse hay **Remate**. Regenera más lento con poca vida (como Sifu). | Envejecimiento, combate contra grupos, entorno y armas del suelo (fuera de alcance). |
| **Absolver** | El *deck*: las cadenas se componen; cada golpe termina en una postura distinta y eso decide el siguiente. Propiedades de ataque (rompe guardia, carga, esquiva vertical). | **Propiedades por ataque** (rompe guardia, armadura, rastreo, lanzador, multi-impacto, EX) y **ramas por situación** (pausa, aire, muro). | Editor de deck: para 2 personajes fijos añade menús sin añadir diversión. |
| **Lost Judgment** | Estilos con identidad clara (Grulla = movilidad, Tigre = daño, Serpiente = defensa) y "EX" contextuales. | La **identidad fija por personaje** (NICO ofensivo, ARIANA técnica) y los **Remates contextuales**. | Cambio de estilo en caliente (el creador eligió estilo fijo por personaje). |
| **Yakuza 0** | Cada estilo cambia el ritmo de los botones; los "Heat Actions" son la recompensa visible. | **Recurso propio por personaje** (Calor / Gracia) que transforma el estilo un rato. | Árbol de habilidades y economía de dinero. |
| **Midnight Fight Express** | Muchas animaciones distintas, transiciones rápidas, contras legibles. | Más **variedad de reacciones** y transiciones cortas (0–60 ms) para que nada se sienta atascado. | Cantidad masiva de animaciones capturadas. |
| **Scarlet Nexus** | El golpe físico **prepara** el poder: tras conectar, el poder sale más fuerte; el poder reabastece el físico. | **EX**: cancelar un golpe que conecta en el especial lo potencia con energía. El físico alimenta el poder. | Objetos del escenario lanzables. |
| **Final Fantasy XVI** | Habilidades con propiedades distintas (contra, presión, área) integradas con la movilidad. | Los especiales de cada personaje cubren **roles distintos** (proyectil, carga, área, lanzador) y se integran en combos. | Varios Eikons y su gestión de enfriamientos. |
| **Devil May Cry 5** | Rango de estilo que premia la **variedad** y castiga repetir y recibir golpes. | **Rango de estilo D→SSS** con penalización por repetir y bonus por acciones perfectas. Da energía extra. | Puntuación de misión y tienda. |
| **Hi-Fi Rush** | Recompensa (no castigo) por el tiempo justo; sonido y golpe sincronizados; el error sigue funcionando. | **Ritmo de NICO**: el golpe a tiempo es un bonus, nunca un requisito. Sonido distinto para el golpe a tiempo. | Música que dicta el tempo (no tenemos banda sonora dinámica). |

### Errores que sería un error copiar
1. **Combate contra grupos (Sifu, Yakuza):** destruye la lectura en el diorama 1 contra 1.
2. **Deck editable (Absolver):** menús y equilibrio caro para 2 personajes.
3. **Poderes como proyectiles repetidos:** el poder debe vivir en el cuerpo y en el golpe.
4. **Ritmo obligatorio (Hi-Fi Rush):** sin banda sonora dinámica sería frustrante. Bonus, no requisito.
5. **Árboles de habilidades:** contenido que no mejora el duelo.
6. **Finalizadores largos que roban el control:** el Remate dura < 1,5 s y solo sale con Estructura rota.

---

## 2. Auditoría del sistema actual (antes de v2)

**Ya existe y funciona** (se conserva):
- Simulación determinista a 60 ticks/s separada de la presentación, buffer de entradas de 6 ticks, acordes con tolerancia.
- Frame data completo (preparación/activo/recuperación), hitbox esféricas, multi-impacto, rastreo, armadura, lanzadores, derribos, juggles limitados, escalado de combo y tope de combo.
- Guardia con **Firmeza** y ruptura, **contra** (parry) que aturde, esquiva lateral con invulnerabilidad, paso atrás.
- Golpe de contra (counter hit), Resonancia/Descarga/Definitiva/Impulso, Liberación (escape), grieta (vida recuperable).
- Cancelaciones por rutas (combos ramificados básicos), energía en 3 segmentos.
- Presentación: hit-stop por intensidad, sacudida, golpe de cámara, aberración, estrellas de impacto, pulso de luz, estelas, ragdoll al K.O., cámara diorama.
- IA con dificultades y modos de entrenamiento; 72 tests de simulación y animación, e2e en navegador.

**Huecos que limitan la diversión:**
1. La Firmeza solo importa si el rival bloquea: **atacar sin parar no tiene una meta intermedia** (solo vida).
2. **Esquivar y contraatacar no tienen recompensa propia** más allá de no recibir daño.
3. Las ramas de combo dependen solo del botón y la dirección; **no de la situación** (aire, muro, rival roto).
4. Los personajes se diferencian en golpes, **no en cómo se juegan**.
5. La energía solo se usa en Resonancia/Definitiva: **el poder no se mezcla con el físico** dentro de un combo.
6. **No hay culminación**: el combate no tiene momentos cinematográficos ganados por el jugador.
7. Las reacciones al golpe son una sola animación escalada.

---

## 3. Arquitectura propuesta (modular y escalable)

**Principio:** todo lo nuevo son **datos** en `CharacterDefinition` / `ActionDefinition` y **reglas** en `MatchSimulation`.
La presentación solo escucha eventos. Añadir un tercer personaje = un archivo de datos + animaciones.

```
CharacterDefinition
 ├─ actions / moves / rutas (ya existía)
 ├─ style: StyleKit                  ← NUEVO: la firma del personaje
 │    ├─ kind: "ritmo" | "eco"       (mecánica de firma, implementada como estrategia en la sim)
 │    ├─ gaugeName, gaugeGain*, burstTicks
 │    ├─ responseId                  (acción de respuesta tras contra/esquiva perfecta)
 │    ├─ remateId                    (Remate con Estructura rota)
 │    └─ perfectDodgeWindow, perfectDodgeStun
 └─ estructura: maxFirmeza (reutilizada)

ActionDefinition (+ propiedades)
 ├─ structureDamage (daño a la Estructura al golpear; por defecto ~ guardDamage)
 ├─ reaction: "leve" | "media" | "fuerte" | "giro" | "barrido" (reacción del rival)
 └─ rutas con condición: when?: "pausa" | "aire" | "muro" | "roto"

Fighter (+ estado)
 ├─ gauge (Calor/Gracia), burstTicks (Pala ardiente / Eco dorado activos)
 ├─ responseTicks (ventana de respuesta), exAction (acción potenciada en curso)
 ├─ style score + rango, historial de acciones (variedad)
 └─ ecos pendientes (golpes de eco de ARIANA)

Eventos nuevos: PerfectDodge, Response, ExStarted, StructureBroken, RemateStarted, BeatHit,
                BurstStarted, StyleRankUp, EchoHit
```

**Nada se destruye:** la Firmeza pasa a llamarse **Estructura** en la interfaz y amplía su función; las rutas
antiguas siguen valiendo (sin condición = como antes). Los 60 tests de la simulación siguen pasando.

---

## 4. Controles (sin botones nuevos)

| Entrada | Acción | Novedad v2 |
|---|---|---|
| Rápida / Fuerte (+ adelante / atrás) | Golpes y variantes | Ramas por situación; Fuerte junto a un rival **roto** = **Remate** |
| Poder (+ dirección) | Especiales | Cancelado tras un golpe que conecta con ≥ 1 segmento = **EX** (potenciado) |
| Guardia (mantener) | Bloquear (llena tu Estructura) | — |
| Guardia (tocar justo antes) | Contra | Abre la **ventana de respuesta**: pulsa un ataque → respuesta de firma |
| Esquiva (+ lateral) / Esquiva sola | Paso lateral / paso atrás | En el último instante = **Esquiva perfecta** (cámara lenta breve, castigo, respuesta) |
| Fuerte + Poder | Resonancia / Descarga / Definitiva | — |
| Guardia + Esquiva | Liberación | — |
| Encadenar en el tiempo justo (NICO) | **Golpe a tiempo** | Sonido y destello propios |

**Regla de oro:** todo lo nuevo sale de pulsar lo mismo en el momento o la situación adecuada.
El jugador novato juega desde el primer segundo; el experto descubre capas.

---

## 5. Sistema de combos

### 5.1 Capas
1. **Cadena base** (memoria cero): Rápida ×3 tiene 3 golpes distintos por personaje.
2. **Ramas por botón y dirección** (ya existían): de cualquier rápida a fuerte, lanzador (atrás), especial.
3. **Ramas por situación** (v2), con la misma entrada:
   - **Pausa:** esperar un instante antes del siguiente botón da una continuación distinta (como Absolver/Yakuza).
   - **Aire:** si el rival está en el aire, el mismo botón da la versión aérea.
   - **Muro:** con el rival contra el muro, el golpe fuerte lo estampa (rebote, más daño, más hit-stop).
   - **Rival roto:** Fuerte se convierte en el **Remate**.
4. **EX:** cancelar en especial tras conectar gasta 1 segmento y lo potencia (daño, Estructura, propiedades, efectos).
5. **Firma:** golpe a tiempo (NICO) o eco (ARIANA) multiplican la recompensa de un combo bien hecho.

### 5.2 Recompensa sin memorizar
- **Rango de estilo D, C, B, A, S, SS, SSS.**
  - Cada golpe suma según su intensidad; repetir el mismo golpe suma menos (½, ¼).
  - Golpe a tiempo, esquiva perfecta, contra, respuesta, EX y Remate suman extra.
  - Recibir un golpe resta un 35 %; el rango cae con la inactividad.
- **El rango da energía** (×1,0 a ×1,5): la variedad alimenta los poderes.

---

## 6. Estilos (fijos por personaje)

### NICO · "Pala de Fuego" — ágil y ofensivo
- **Fantasía:** jugador de tenis de mesa callejero que pelea al ritmo de un peloteo.
- **Movimientos:** revés de muñeca, drive, patada frontal, smash, cortado, topspin, remate aéreo, saque de fuego, embestida y giro.
- **Ritmo:** al encadenar, el golpe que sigue justo al final del activo del anterior es un **golpe a tiempo**: +20 % de daño, +50 % de Estructura, "toc" brillante y destello. Equivocarse no rompe la cadena.
- **Calor:** se llena con golpes (+6) y golpes a tiempo (+16). Al 100 %: **Pala ardiente** (6 s). La pala arde, los golpes queman (+15 % de daño, +30 % de Estructura) y el Calor no se gana.
- **Respuesta, "Devolución":** tras una contra o esquiva perfecta, revés de contragolpe muy rápido que aturde.
- **Remate, "Punto de partido":** drive, revés, drive y smash que lanza al rival; con poca vida es K.O. cinematográfico.
- **Debilidad:** poca defensa propia (Estructura 95) y sus golpes a distancia son pocos.

### ARIANA · "Danza de Oro" — técnica, defensa activa y contra
- **Fantasía:** bailarina de gala que pelea con luz: no bloquea, **desvía y responde**.
- **Movimientos:** palmas, abanico, pirueta, lanza de luz, estrella fugaz, ascensión, corona, diamante, vals y remolino.
- **Eco:** su esquiva perfecta tiene una ventana más amplia y aturde más.
- **Gracia:** se llena con esquiva perfecta (+35), contra (+40), respuesta (+20) y golpes variados (+4). Al 100 %: **Eco dorado** (6 s). Cada golpe que conecta se repite como un eco de luz 10 ticks después, con el 40 % del daño.
- **Respuesta, "Reverencia":** pirueta y palma de luz que lanza al rival (abre combos aéreos).
- **Remate, "Último vals":** tres palmas en giro y estallido de luz final.
- **Debilidad:** menos vida y Estructura (90); si bloquea mucho, se rompe antes.

---

## 7. Sistema de poderes (integrado en el cuerpo)

Evaluación de las ideas propuestas (utilidad jugable × impacto visual ÷ coste):

| Idea | Valor | Decisión |
|---|---|---|
| Fuego en la pala / extremidades | Alto: lectura instantánea de "potenciado" | **NICO** (Pala ardiente, EX) |
| Luz y ecos (imágenes residuales) | Alto: muestra el tiempo y la técnica | **ARIANA** (Eco dorado, esquiva perfecta) |
| Ondas de impacto | Alto y barato | Ambos: EX, Remate y golpes al muro |
| Electricidad | Medio: se confunde con el azul del HUD | Solo la Resonancia de NICO |
| Aumentos temporales de velocidad | Medio, caro de equilibrar | Implícito en Pala ardiente (no hay recuperación extra) |
| Sombras/velocidad (estelas) | Alto, ya existe | Estelas por golpe; más anchas en EX |
| Proyectiles | Bajo si se repiten | Solo uno por personaje (pelota / diamante) |

**Ejemplos de física → poder:**
- NICO: **Revés → Drive → (Poder) Saque de fuego EX**. La pala se enciende y la pelota sale más rápida y grande.
- NICO: **Topspin (lanzador) → Remate aéreo a tiempo**: smash en llamas con onda de choque.
- ARIANA: **Palma → Abanico → (adelante+Poder) Vals EX**: el giro deja un rastro de luz que **activa la Resonancia** al conectar.
- ARIANA: **Esquiva perfecta → Reverencia (lanza) → Corona de estrellas** con Eco dorado: cada golpe se repite en luz.

**Recursos:**
- **Energía común** (3 segmentos): EX = 1 segmento; Definitiva = 3; Liberación = 2.
- **Recurso de firma**: Calor / Gracia, que se gana jugando bien su estilo.
- No hay enfriamientos: el coste es la energía y la oportunidad (hay que conectar).

---

## 8. Estructura y reacciones

### 8.1 Estructura (adaptación de Sifu sobre la Firmeza)
- **Baja** al recibir golpes limpios, al bloquear, al ser contrarrestado y al ser esquivado perfectamente.
- **Regenera** tras 1 s sin presión, más lento cuanto menos vida (×0,35 con la vida al mínimo).
- **A cero → "Estructura rota":** el luchador queda desequilibrado unos 0,7 s y el rival puede hacer el **Remate** pulsando Fuerte cerca.
- **El HUD lo muestra:** la barra tiembla y se enrojece por debajo del 25 %, y al romperse aparece "¡REMATE!" sobre el rival.

### 8.2 Niveles de reacción (por intensidad, altura y contexto)
| Nivel | Cuándo | Respuesta visual |
|---|---|---|
| Leve | Golpes rápidos | Latigazo corto de cabeza/tronco, el pie no se mueve |
| Media | Golpes medios, rodillazos | Dobla el tronco, retrocede un paso |
| Fuerte | Golpes fuertes y contras | Gira el torso, tambaleo, hit-stop largo |
| Giro | Golpes de contra fuertes, giros | Media vuelta del cuerpo antes de recuperar |
| Bajo | Golpes a la altura de la cintura | Se dobla hacia delante (en vez de echar la cabeza atrás) |
| Estructura rota | Estructura a 0 | Brazos abiertos, tambaleo largo, abierto al Remate |
| Aire / derribo / K.O. | Lanzadores, derribos | Arco en el aire, tumbado, ragdoll |

La reacción **escala con la acumulación** (el hitstun ya decae en combos) y nunca se repite igual dos veces seguidas: lado y amplitud varían.

---

## 9. Adversarios (CPU) — personalidades sin enemigos nuevos

La IA de cada personaje refleja su estilo y **usa las mismas mecánicas que el jugador**:
- **NICO (CPU): Agresivo rítmico.** Presiona, busca cadenas largas, cancela en EX con energía, remata con Estructura rota.
- **ARIANA (CPU): Técnica.** Espera, intenta esquivas perfectas y contras, responde y castiga.
- **Dificultad:** cambia el tiempo de reacción y la probabilidad de cada decisión, nunca da ventajas ocultas.

**Legibilidad y justicia:**
- Los ataques fuertes tienen anticipación visible (brillo de la extremidad y de la magia).
- La CPU no hace la esquiva perfecta en Fácil, y en Normal falla a menudo.

---

## 10. Presentación visual y cinematográfica

**Tres capas de impacto bien distintas:**
1. **Golpe normal:** chispas pequeñas, estrella breve, hit-stop de 2–4 ticks y sonido seco.
2. **Golpe fuerte o de contra:** estrella grande, pulso de luz, golpe de cámara, aberración leve, hit-stop de 6–8 ticks y estelas.
3. **Poder (EX, Remate, Definitiva):** onda de choque, color del personaje (fuego/oro), cámara lenta breve, destello de pantalla, bandas de cine en el Remate y sonido propio.

**Momentos cinematográficos (cortos y ganados):**
- **Esquiva perfecta:** el tiempo baja al 35 % durante 0,35 s, aberración y eco de la silueta (ARIANA en oro).
- **Golpe a tiempo:** destello blanco en la mano y "toc" agudo (NICO).
- **Remate:** bandas de cine, la cámara se acerca un poco, cámara lenta en el último golpe y nombre del remate en pantalla.
- **Cambio de rango de estilo:** la letra crece con un golpe de color.

**Lo que NO hacemos:** desenfoque de movimiento de pantalla completa (tapa la lectura y es caro) ni cámaras que giren alrededor de los personajes.

---

## 11. Cámara y control
- Se conserva la **cámara diorama lateral** y su lado continuo (sin cambios de lado bruscos).
- En el **Remate** solo hay un acercamiento ligero (−12 % de distancia) y cámara lenta. **Nunca se corta** a otra cámara.
- Los efectos son aditivos y breves (menos de 0,2 s) y no tapan las siluetas.

---

## 12. Plan por fases y prioridades

| Prioridad | Elemento | Diversión | Coste | Fase |
|---|---|---|---|---|
| 1 | Estructura + Remate | Muy alta: da meta y clímax | Medio | 2–3 |
| 2 | Esquiva perfecta + respuesta | Muy alta: premia la lectura | Bajo | 2 |
| 3 | Firma de cada personaje (Ritmo / Eco) | Alta: identidad real | Medio | 3 |
| 4 | EX al cancelar | Alta: mezcla físico y poder | Bajo | 3 |
| 5 | Rango de estilo | Alta: motiva la variedad | Bajo | 4 |
| 6 | Ramas por situación (pausa, aire, muro) | Media-alta | Bajo | 2 |
| 7 | Reacciones por niveles | Media-alta (sensación) | Bajo | 1 |
| 8 | IA que usa todo | Media | Medio | 4 |
| 9 | Pulido de cámara y efectos | Media | Bajo | 4 |

**Fases (cada una con tests y validación):**
1. **Fundamentos:** reacciones por niveles y altura; capas de impacto.
2. **Profundidad:** Estructura, esquiva perfecta, contra con respuesta y ramas por situación.
3. **Poderes:** firma de cada personaje (Calor/Gracia), EX y Remate con presentación.
4. **Pulido:** rango de estilo, HUD, IA, cámara, sonido y balance.

**Validación en tu PC (lo que no puedo medir aquí):**
- La sensación del golpe a tiempo: ¿se nota sin mirar la pantalla?
- La frecuencia de Remates: debería ser 1 o 2 por ronda, no más.
- Si la esquiva perfecta resulta demasiado fácil o difícil.
- Si los efectos tapan alguna vez a los personajes.

---

## Fuentes consultadas
- Sifu: [PlayStation Blog — How Sifu's kung fu combat works](https://blog.playstation.com/2021/11/18/how-sifus-kung-fu-combat-works/), [TechRaptor — Advanced Combat Guide](https://techraptor.net/gaming/guides/sifu-advanced-combat-guide)
- Absolver: [Fextralife — Combat Deck](https://absolver.wiki.fextralife.com/Combat+Deck), [PlayStation Blog EU](https://blog.eu.playstation.com/2017/07/20/the-weapons-and-powers-of-absolver-detailed-in-slick-new-gameplay-trailer/)
- Devil May Cry 5: [Shacknews — Stylish Points and Style Ranks](https://shacknews.com/article/110322/stylish-points-and-style-ranks-in-devil-may-cry-5), [Tom's Guide](https://www.tomsguide.com/us/devil-may-cry-5-tips,news-29586.html)
- Hi-Fi Rush: [Unreal Engine — developer interview](https://www.unrealengine.com/en-US/developer-interviews/hi-fi-rush-was-inspired-by-shaun-of-the-dead-and-futurama), [Tampere PlayLab review](https://www.tuni.fi/playlab/an-upbeat-beat-em-up-on-the-beat-hi-fi-rush-review/)
- Scarlet Nexus: [Fextralife — Combat](https://scarletnexus.wiki.fextralife.com/Combat), [Gematsu](https://gematsu.com/2021/05/scarlet-nexus-details-psychokinetic-actions-bonds-system)
- Lost Judgment: [Pro Game Guides — fighting styles](https://progameguides.com/lost-judgment/all-fighting-styles-in-lost-judgment-best-fighting-style-vs-opponents/), [Game Rant](https://gamerant.com/lost-judgment-how-to-change-fighting-style-guide/)
- Yakuza 0, Midnight Fight Express y Final Fantasy XVI: análisis a partir de conocimiento general de sus sistemas (sin fuente concreta consultada en esta sesión).
