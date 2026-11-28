# NICO: del modelo escaneado al personaje con piel

Convierte un GLB estático (colores por vértice, sin esqueleto) en el personaje jugable NICO.
Necesita Python 3 con `numpy scipy trimesh pyfqmr xatlas pillow`.

```
python3 step1_mesh.py Modelo_Nico_HD_final.glb work/mesh.npz          # normaliza (1,78 m, pies en y=0) y reduce a ~85k triángulos
python3 step2_bake.py work/mesh.npz frente.jpg espalda.jpg work         # UV (xatlas) + texturas horneadas con las fotos de referencia
python3 step3_skin.py work/mesh.npz work ../../src/assets/nico          # esqueleto de 13 huesos, pesos de piel y nico.bin
```

- Las proyecciones de frente/espalda (`PROJ` en `step2_bake.py`) se ajustaron superponiendo la silueta del modelo a cada imagen.
- Las medidas del esqueleto (`DIMS` en `step3_skin.py`) deben coincidir con `nicoDims` en `src/fighters/moves.ts`.
- El modelo y las fotos de origen no se guardan en el repositorio (son del creador); solo los resultados en `src/assets/nico/`.
