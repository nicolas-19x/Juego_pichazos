# Estado del proyecto

- **Fase actual:** 1. Graybox y prueba de diversión (iniciada el 27-nov-2026).
- **Build conocida:** ninguna compilada en Unity todavía. El proyecto `Umbral/` está listo para abrirse en Unity 6.3.
- **Última prueba:** 58/58 tests de la simulación superados con .NET 8. Los scripts de Unity compilan contra los ensamblados de referencia de UnityEngine (ruta de teclado clásico). La ruta del Input System se verificó contra el código fuente de la 1.20.1, sin compilarla.
- **Plataforma:** PC Windows. Móvil queda como posibilidad futura que no condiciona el código.

## Hardware del creador
_Pendiente._ CPU: ? · GPU/VRAM: ? · RAM: ? · SO: Windows (versión ?) · Disco libre: ? · Control: ?

## Decisiones vigentes
Ver `DECISIONS.md`. Resumen: Unity 6.3 LTS + URP; simulación en C# puro a 60 ticks; cámara candidata: diorama con eje de duelo (pendiente de la prueba A/B/C); 5 botones; Resonancia, Energía de 3 segmentos y Liberación; vertical slice con EJE + BASTIÓN.

## Qué hay en el graybox
- Arena circular de 8 m con muro y anillos de distancia; 2 cápsulas (EJE azul, BASTIÓN naranja).
- Combate completo: 13 acciones por luchador, guardia, contra, esquiva lateral, paso atrás, quiebre, armadura, proyectiles, lanzamientos, combos con escalado, Resonancia, Descarga, Definitiva, Impulso y Liberación.
- Tres cámaras intercambiables con F1/F2/F3 para la prueba A/B/C.
- CPU en 3 dificultades y 4 modos de dummy; modo entrenamiento con frame data, ventaja e historial de entradas; telemetría CSV (F9).
- Respuesta audiovisual mínima: colores por fase, brazo de anticipación, chispas por resultado, sonidos procedurales, hit stop y sacudida desactivable.

## Próximos tres pasos
1. **El creador abre el proyecto en su PC** (README) y confirma que compila y se juega. Envía los errores de consola si los hay.
2. **Prueba de cámara A/B/C y de diversión** según `QA_TEST_PLAN.md` §3, y guarda la telemetría con F9.
3. Con esos resultados: decidir la cámara, ajustar números y pasar a la Fase 2 (ScriptableObjects, Cinemachine 3, entrada configurable).
