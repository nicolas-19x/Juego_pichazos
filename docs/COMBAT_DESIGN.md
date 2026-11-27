# COMBAT_DESIGN — Diseño de combate (graybox, Fase 1)

> Fuente de verdad de los **datos**: `Umbral/Assets/_Umbral/Scripts/Simulation/Data/GrayboxRoster.cs` y `Combat/CombatRules.cs`.
> Las tablas de este documento se **generan desde el código**: si cambian los datos, se regeneran.
> Todos los números son **HIPÓTESIS** de prototipo: se miden en el modo entrenamiento y con telemetría, y se ajustan.

## 1. Bucle
Neutral → compromiso → resolución → ventaja o castigo → recursos → vuelta a neutral (detalle en `PREPRODUCCION.md` §4.1).

## 2. Convenciones de tiempo
- Simulación a **60 ticks/s**, independiente de los FPS (`CombatClock`).
- El tick en que se pulsa el botón es el **tick 1** de la acción. Una acción con *Prep. 6* conecta por primera vez en el **tick 7**.
- **Buffer de entradas:** 6 ticks. Prioridad cuando coinciden varias pulsaciones: acordes de sistema > Poder > Fuerte > Rápida > Esquiva > Guardia.
- **Acorde tolerante:** si el segundo botón de Fuerte+Poder llega hasta 2 ticks tarde, la acción se convierte en el acorde.
- **Hit stop:** congela a ambos luchadores. Las pulsaciones durante el hit stop se guardan en el buffer.
- **Ventaja al bloqueo*** = blockstun − (activa restante + recuperación), con bloqueo en el primer tick activo. Positivo = el atacante actúa antes.

## 3. Controles
| Entrada | Teclado P1 | Teclado P2 | Mando |
|---|---|---|---|
| Mover | WASD | Flechas | Stick izq. / cruceta |
| Rápida | J | Num1 | □ / X |
| Fuerte | K | Num2 | △ / Y |
| Poder | L | Num3 | ○ / B |
| Guardia | Espacio | Num0 | R1 / RB |
| Esquiva | I | Num5 | ✕ / A |
| Fuerte+Poder (atajo) | O | Num6 | R2 / RT |
| Guardia+Esquiva (Liberación, atajo) | — | — | L1 / LB |
| Poder+Esquiva (Impulso, atajo) | — | — | L2 / LT |

La dirección es **relativa a la pantalla** y se convierte en *hacia el rival / alejándose / paso lateral*. Adelante o atrás + botón elige variante.

## 4. Defensa
| Opción | Cómo | Vence a | Pierde contra |
|---|---|---|---|
| Guardia | Mantener Guardia | Ataques normales y proyectiles | Quiebre; Firmeza agotada → guardia rota |
| Contra | Pulsar Guardia justo antes del impacto (EJE 5 ticks, BASTIÓN 4) | Un ataque cuerpo a cuerpo (aturde 28 ticks) | Proyectiles (solo se bloquean). Soltar antes de 15 ticks sin interacción → 16 ticks de recuperación |
| Esquiva lateral | Esquiva + dirección lateral | Acciones sin rastreo | Acciones con **rastreo** |
| Paso atrás | Esquiva sin lateral (o en modo 2.5D) | Acciones cortas | Proyectiles y avances |
| Quiebre | Fuerte + adelante | Guardia | Cualquier acción más rápida |
| Liberación | Guardia + Esquiva recibiendo daño o presión | Combos y presión | — (2 segmentos, 1 vez por ronda; repele al rival 2,5 m) |
| Armadura | Propiedad de algunas acciones | Absorbe golpes normales (recibe 50 % de daño) | Quiebre y Definitiva |

**Firmeza:** cada bloqueo la reduce; se regenera tras 1 s sin bloquear. A 0 → *guardia rota* (40 ticks vulnerable).

## 5. Recursos
- **Energía:** 3 segmentos de 100. Se gana actuando (+4), conectando, bloqueando y recibiendo daño. Se conserva entre rondas (decisión de graybox).
- **Resonancia** (1 vez por ronda):
  - Entrada segura: Fuerte+Poder → *Resonar* (armadura total en preparación; 5 s).
  - Entrada arriesgada: Poder + adelante (*Asalto* / *Embestida*) que conecte → 10 s.
  - Dentro: rasgo propio (EJE: ventana de contra +4 y una contra restaura la Firmeza; BASTIÓN: +1 armadura en Fuerte/Comprometidas). Los golpes bloqueados dejan **grieta** (25 % del daño).
  - Salidas: **Descarga** (Fuerte+Poder), **Definitiva** (Fuerte+Poder con 3 segmentos) o **Impulso** (Poder+Esquiva). Todas terminan la Resonancia. Desde una acción que conecta se puede cancelar en Descarga o Definitiva.
- **Grieta:** vida perdida "recuperable". Se recupera entera si golpeas o fuerzas un bloqueo; se vuelve permanente si te golpean. El daño de grieta nunca produce K.O.

## 6. Combos
- Rutas de cancelación definidas por acción (columna *cancela en*). Solo si la acción **conectó** (impacto o bloqueo), desde el primer tick activo hasta 8 ticks después de la activa (14 en lanzadores).
- La **misma acción no se repite** dentro de una cadena.
- **Escalado:** −10 % por golpe previo del combo, mínimo 35 %.
- **Hitstun decreciente:** −2 ticks por golpe del combo (mínimo 8).
- **1 lanzamiento por combo**, máximo 6 golpes en el aire, gravedad creciente.
- **Tope de 180 ticks (3 s)** sin control: el defensor se vuelve intocable y recupera el control.

## 7. Datos de los luchadores (generado)

### EJE

Vida 1000 · Firmeza 100 · Cuerpo r=0.4 m, h=1.8 m · Peso 1 · Andar 2.6/2/1.6 m/s · Contra 5 ticks · Rasgo de Resonancia: ContrasAmplias

| Entrada | Acción | Familia | Prep. | Activa | Rec. | Total | Daño | Firmeza | Hitstun | Blockstun | Ventaja al bloqueo* | Propiedades |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Rapida | Golpe rápido | Rapida | 6 | 3 | 10 | 19 | 40 | 8 | 17 | 12 | 0 | cancela en: rapida2, fuerte, proyectil |
| cancelación | Segundo golpe | Rapida | 7 | 3 | 14 | 24 | 45 | 9 | 18 | 13 | -3 | cancela en: fuerte, lanzador, proyectil |
| Fuerte | Golpe pesado | Impacto | 13 | 4 | 20 | 37 | 95 | 22 | 24 | 16 | -7 | avance 0.3 m · cancela en: proyectil |
| Fuerte + Adelante | Quiebre | Quiebre | 18 | 3 | 26 | 47 | 70 | 0 | 22 | 0 | — | quiebre · avance 0.4 m |
| Fuerte + Atras | Lanzador | Aerea | 11 | 3 | 24 | 38 | 60 | 14 | 20 | 14 | -12 | lanza · cancela en: remate |
| cancelación | Remate aéreo | Aerea | 8 | 5 | 16 | 29 | 55 | 10 | 20 | 12 | -8 | derriba |
| Poder | Esfera | Energia | 14 | 1 | 22 | 37 | 60 | 15 | 20 | 14 | -8 | proyectil 9 m/s |
| Poder + Adelante | Asalto resonante | Comprometida | 15 | 4 | 22 | 41 | 80 | 20 | 24 | 12 | -13 | rastreo · Resonancia al conectar · avance 1.8 m |
| Poder + Atras | Giro de contención | Area | 9 | 6 | 18 | 33 | 50 | 12 | 20 | 12 | -11 | rastreo |
| Fuerte+Poder | Resonar | Sistema | 10 | 3 | 14 | 27 | 30 | 10 | 18 | 14 | -2 | rastreo · armadura total |
| Fuerte+Poder (en Resonancia) | Descarga | Impacto | 12 | 4 | 26 | 42 | 140 | 50 | 30 | 18 | -11 | rastreo · derriba · avance 0.6 m |
| Fuerte+Poder (Resonancia, 3 seg.) | Definitiva | Definitiva | 10 | 6 | 40 | 56 | 300 | 60 | 40 | 20 | -25 | rastreo · derriba · avance 0.8 m · cuesta 300 |
| Poder+Esquiva (Resonancia) | Impulso | Movilidad | 2 | 12 | 2 | 16 | 0 | 8 | 16 | 12 | — | rastreo |

### BASTIÓN

Vida 1150 · Firmeza 130 · Cuerpo r=0.5 m, h=2 m · Peso 1.3 · Andar 2/1.5/1.2 m/s · Contra 4 ticks · Rasgo de Resonancia: ArmaduraPesada

| Entrada | Acción | Familia | Prep. | Activa | Rec. | Total | Daño | Firmeza | Hitstun | Blockstun | Ventaja al bloqueo* | Propiedades |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Rapida | Golpe corto | Rapida | 8 | 3 | 13 | 24 | 50 | 10 | 18 | 13 | -2 | cancela en: fuerte, lanzador, onda |
| Fuerte | Mazazo | Impacto | 17 | 5 | 24 | 46 | 130 | 32 | 26 | 18 | -10 | armadura 1 · avance 0.3 m |
| Fuerte + Adelante | Quiebre pesado | Quiebre | 20 | 4 | 28 | 52 | 90 | 0 | 24 | — | — | quiebre · derriba · avance 0.5 m |
| Fuerte + Atras | Lanzador pesado | Aerea | 14 | 4 | 28 | 46 | 75 | 18 | 22 | 16 | -15 | lanza · cancela en: remate |
| cancelación | Martillo aéreo | Aerea | 12 | 5 | 22 | 39 | 75 | 14 | 22 | 14 | -12 | derriba |
| Poder | Onda sísmica | Area | 16 | 5 | 26 | 47 | 70 | 18 | 22 | 14 | -16 | rastreo |
| Poder + Adelante | Embestida resonante | Comprometida | 16 | 8 | 26 | 50 | 90 | 25 | 26 | 12 | -21 | armadura 1 · Resonancia al conectar · avance 3 m |
| Poder + Atras | Pisotón | Area | 10 | 3 | 20 | 33 | 45 | 12 | 18 | 12 | -10 | rastreo |
| Fuerte+Poder | Resonar | Sistema | 10 | 3 | 14 | 27 | 40 | 10 | 18 | 14 | -2 | rastreo · armadura total |
| Fuerte+Poder (en Resonancia) | Descarga | Impacto | 12 | 4 | 26 | 42 | 160 | 50 | 30 | 18 | -11 | rastreo · derriba · avance 0.6 m |
| Fuerte+Poder (Resonancia, 3 seg.) | Definitiva | Definitiva | 10 | 6 | 40 | 56 | 320 | 60 | 40 | 20 | -25 | rastreo · derriba · avance 0.8 m · cuesta 300 |
| Poder+Esquiva (Resonancia) | Impulso | Movilidad | 2 | 12 | 2 | 16 | 0 | 8 | 16 | 12 | — | rastreo |

## 8. Rondas
99 s por ronda, al mejor de 3, máximo 5 rondas. Si se acaba el tiempo gana quien tiene más porcentaje de vida. Entrenamiento: sin tiempo, la vida se recupera tras 1 s en neutral.

## 9. Pendiente de validar en la Fase 1
- ¿Se entiende la diferencia entre bloquear y contraatacar? ¿La contra fallida castiga demasiado?
- ¿La Resonancia segura de 5 s es suficiente para que merezca la pena?
- ¿La armadura de BASTIÓN es frustrante para EJE?
- ¿El paso lateral se usa de verdad o sobra (comparar con la cámara A, sin lateral)?
