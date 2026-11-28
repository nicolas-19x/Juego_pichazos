# Traspaso: mejorar los personajes y prepararlos para Mixamo

> Documento para retomar el trabajo en una **sesión nueva** (idealmente corriendo en el PC del creador, con Blender y su GPU).
> Estado al 28-nov-2026. Léelo junto con `CLAUDE.md`.

## 1. Objetivo

Subir de nivel la calidad de **NICO** y **ARIANA** (hoy se ven básicos):
1. Mallas **continuas y limpias** (un cuerpo cerrado, con dedos), aptas para el auto-rig de Mixamo.
2. Esqueleto **humanoide estándar** (rig de Mixamo, ~65 huesos con dedos) en vez de mi rig de 13 huesos.
3. **Animaciones de captura de movimiento** (Mixamo) para el combate, integradas en el motor del juego.
4. Materiales **PBR** e iluminación basada en imagen (con el panorama del jardín).
5. Escenario con modelos 3D (opcional, después).

## 2. Cómo están hechos hoy (y por qué se ven básicos)

| | NICO | ARIANA |
|---|---|---|
| Origen | `Modelo_Nico_HD_final.glb`: **160k triángulos, 27 piezas**, solo color por vértice (sin UV ni texturas) | `Ariana_modelo_rostro_realista.glb`: 9 materiales, falda de 269k triángulos, **cara rota** (un cono) |
| Proceso | `web/tools/nico/step1..3` (reducción a ~47k, UV con xatlas, texturas horneadas proyectando las fotos, pesos por regiones) | `web/tools/ariana/build_ariana.py` + `head.py` (cabeza de Nico feminizada con la foto de Ariana proyectada, falda reducida con lentejuelas, hueso de falda) |
| Rig | 13 huesos, pesos por reglas (no pintados) | 13 huesos + hueso de falda |
| Animación | Procedural: poses → IK de dos huesos → matrices de hueso (`fighters/animator.ts`, `pose.ts`, `skinned.ts`) | Igual |
| Limitaciones | Manos planas sin dedos; cabeza abierta por el cuello; piezas sueltas | Falda de campana sin piernas dentro; manos planas; cabeza de otra base |

**Mixamo no acepta los modelos actuales** (el creador lo probó). Causas probables: mallas sueltas y abiertas, sin piernas bajo la falda
(Ariana), manos sin dedos. Los ZIP que se subieron están en `entregas/modelos/*.zip` (OBJ + texturas).

## 3. Herramientas disponibles

- **Blender como módulo de Python** (`pip install bpy`, versión 5.3 con Python 3.13 funcionó en el entorno de nube). En el PC del creador,
  instala Blender (blender.org) y usa `blender --background --python script.py`; con la GPU se puede renderizar con Cycles/EEVEE.
- Python con `numpy scipy trimesh pyfqmr xatlas pillow networkx` (ver los README de `web/tools/`).
- Los **originales** y las **fotos de referencia** NO están en el repositorio (contienen caras reales). Están en el PC del creador, en
  `C:\UmbralModelos\personajes_originales\` (`Nico_original.glb`, `Ariana_original.glb`) y `C:\UmbralModelos\referencias\`
  (`nico_ref_1..3.jpg`, `ariana_ref.jpg`). **Si no los encuentras, pídeselos al creador; no los busques en internet.**
- Proyecciones ya ajustadas para las texturas de Nico: `web/tools/nico/step2_bake.py` (diccionario `PROJ`: frente `bd13a3f6` = `nico_ref_1.jpg`,
  espalda `526e1bd3` = `nico_ref_2.jpg`). Para Ariana, la foto de la cara sale de la textura `face_reference_projection` del GLB original.

## 4. Plan de trabajo (en este orden)

### Fase A — Malla apta para Mixamo (NICO primero)
1. Importar `Nico_original.glb` en Blender (script con `bpy`). Unir el cuerpo en **un solo objeto**; conservar accesorios finos
   (cordones, cremallera, escudo) como objetos aparte o descartarlos (no deben impedir el rig).
2. **Cerrar la malla:** soldar vértices, rellenar agujeros (cuello, muñecas, base de los pies), comprobar normales y que no haya
   geometría no-múltiple. Orientar **+Y arriba, mirando +Z**, pose **T o A simétrica**, brazos separados del torso y piernas separadas.
3. **Manos con dedos:** el modelo no los tiene. Opciones (de más a menos recomendable): (a) crear manos con dedos separados en Blender
   (modelado/escultura procedural) y fusionarlas; (b) pedir al creador una malla de manos; (c) dejar manos de "manopla" y que Mixamo
   las trate con dedos simplificados. Explica la decisión al creador.
4. **Retopología ligera** a ~25–40k triángulos con buena distribución y **re-hornear** la textura (color + normal) desde la malla original
   a un UV limpio (un solo material, 2K). Reutiliza la idea de `step2_bake.py` (proyección frente/espalda) pero horneando desde la malla de alta.
5. Exportar **FBX** (o OBJ + textura) con escala en metros y subir a Mixamo; si falla, investigar el mensaje y repetir.
   *El creador debe hacer la subida en mixamo.com con su cuenta de Adobe (gratis); tú no puedes iniciar sesión por él.*

### Fase B — ARIANA
1. **Separar el vestido del cuerpo.** Crear un **cuerpo base debajo** (mannequin con piernas y pies) para que el auto-rig vea piernas;
   subir a Mixamo el cuerpo (cabeza, torso, brazos, piernas), **sin falda**.
2. La falda y el corpiño se rigean aparte: pesos por transferencia desde el cuerpo (data transfer / pesos automáticos) y un **hueso/cadena
   de falda** para el vuelo (ya existe el concepto en `skinned.ts`: hueso `skirt`).
3. La cara: la cabeza actual usa una base de Nico feminizada con la foto proyectada. Si se consigue un modelo de cabeza mejor, sustituir.
4. Manos con dedos: igual que NICO.

### Fase C — Animaciones de Mixamo en el juego
1. En Mixamo: descargar el personaje rigeado (**FBX con piel**) y unas ~15 animaciones de pelea **sin piel**: guardia (idle), caminar adelante/atrás/
   lateral, golpes (jab, cruzado, gancho), patadas (frontal, giratoria), esquiva, reacción a golpe (ligera/fuerte), caída, levantarse, K.O.,
   y una celebración. Para ARIANA: bailes y movimientos de torso.
2. Convertir FBX → **glTF/GLB** (Blender con `bpy`: importar FBX, exportar glTF con animaciones; o `FBX2glTF`).
3. **Integrar en el motor** (nueva ruta junto a `skinned.ts`, sin romper la procedural):
   - Cargar el GLB con `@babylonjs/loaders` (glTF) y sus `AnimationGroup`.
   - Mapear cada acción del combate (`nico_rapida`, …) a un clip, **normalizando el tiempo** a la línea de tiempo del frame data
     (preparación 0–1, activa 1–2, recuperación 2–3, como en `animator.ts`/`actionTime`). Eliminar el *root motion*.
   - Mezclar (crossfade) entre clips, 3–6 fotogramas para golpes.
   - **El hitbox sigue mandando:** comprobar con tests que la mano/pie del clip pasa por el centro del hitbox durante el activo
     (como en `tests/anim/animator.test.ts`); si no, ajustar la velocidad del clip o la posición del hitbox, o mezclar con IK.
   - La raqueta de NICO va en el hueso de la mano derecha (`weapon.ts`/`paddle.ts` hoy usan el marco de la muñeca procedural).
   - Falda de ARIANA: hueso/cadena dinámica según la velocidad del cuerpo.
4. Mantener la simulación **intacta**: solo cambia la presentación. `npm test` debe seguir pasando.

### Fase D — Calidad visual
- Pasar los materiales de `StandardMaterial` a **PBRMaterial** (piel con subsuperficie sencilla, tela, metal para el corpiño/joyas) e **IBL**
  con el panorama del jardín (`web/src/assets/arena/jardin_pano.jpg`).
- Sombras suaves por cascada, SSAO ya activo en calidad alta, ajustar *tone mapping*.
- Si el creador puede, un modelo base mejor (escáner, Character Creator, modelador) da más salto de calidad que cualquier proceso.

## 5. Cosas a comunicar al creador (lenguaje sencillo)
- Qué debe hacer él (instalar Blender, subir a Mixamo, descargar FBX) y qué hace Claude (todo lo demás).
- Que la sensación de juego solo la puede valorar él en su PC.
- Que el HTML final pesa ~27 MB y se puede reducir si lo desea.

## 6. Lista de comprobación de entrega de cada paso
- [ ] `npm test`, `npm run build`, `npm run e2e` en verde.
- [ ] Capturas de los personajes (frente, ¾, espalda, cara) y de los golpes principales.
- [ ] `docs/STATUS.md`, `docs/TASKS.md` y `docs/DECISIONS.md` actualizados; commit y push.
- [ ] Enviar el HTML actualizado (`entregas/UMBRAL_graybox_fase1.html`).

## 7. Prompt para pegar al empezar la sesión nueva

> Lee `CLAUDE.md` y `docs/HANDOFF_PERSONAJES.md`. Estoy en mi PC con Blender instalado y los archivos originales en `C:\UmbralModelos`.
> Empieza por la **Fase A con NICO**: prepara una malla cerrada con dedos apta para el auto-rig de Mixamo, hornea una buena textura y
> déjame un ZIP/FBX listo para subir. Explícame en lenguaje sencillo lo que tenga que hacer yo.
