# EMPEZAR AQUÍ (para la sesión nueva de Claude)

Estás en el repositorio completo de **UMBRAL** (con su historial de git). Lee en este orden:
1. `CLAUDE.md` — qué es el proyecto, mapa de carpetas, comandos y reglas.
2. `docs/HANDOFF_PERSONAJES.md` — el plan detallado de lo que sigue.
3. `docs/STATUS.md` — estado actual.

## Tarea actual
Subir la calidad de **NICO** y **ARIANA**: preparar mallas aptas para el auto-rig de **Mixamo**, rig humanoide con dedos,
animaciones de captura de movimiento e integrarlas en el juego sin tocar la simulación de combate. Empieza por **NICO (Fase A)**.

## Entorno del creador
- PC Windows con Blender instalado. Esta carpeta es el repositorio; los originales (con caras reales, fuera del repo) están en la carpeta
  `personajes_originales` y `referencias` del paquete `UmbralModelos` que el creador descomprimió (pídele la ruta si no la ves).
- Antes de trabajar: `cd web` y `npm ci`. Después de cada cambio: `npm test`, `npm run build`, `npm run e2e`.

## Prompt para empezar
> Lee `EMPEZAR_AQUI.md`, `CLAUDE.md` y `docs/HANDOFF_PERSONAJES.md`. Empieza por la Fase A con NICO: prepara una malla cerrada con dedos apta
> para el auto-rig de Mixamo, hornea una buena textura y déjame un ZIP/FBX listo para subir. Explícame en lenguaje sencillo lo que tenga que
> hacer yo, y avísame de lo que no puedas probar.
