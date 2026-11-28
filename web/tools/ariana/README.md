# ARIANA: del GLB del vestido de gala al personaje con piel

Necesita Python 3 con `numpy scipy trimesh pyfqmr xatlas pillow networkx`.

```
python3 build_ariana.py Ariana_modelo_rostro_realista.glb Modelo_Nico_HD_final.glb ../../src/assets/ariana
```

- **Cabeza:** la cara del GLB era un cono deformado. Se sustituye por una cabeza escaneada (la base de
  `tools/nico`), con la boca cerrada, el cuero cabelludo suavizado y rasgos feminizados (`head.py`):
  más pequeña, mandíbula más fina y mentón algo más largo. La foto de alta resolución de la cara (la
  textura `face_reference_projection` del GLB) se proyecta alineando los ojos y la boca.
- **Pelo:** el pelo largo del modelo, sin el casquete ni los mechones que tapaban la cara nueva; donde
  atraviesa la cabeza se empuja hacia fuera.
- **Vestido:** la falda pasa de 269k a ~40k triángulos, se recolorea con los tonos de la referencia y
  lleva lentejuelas doradas. El corpiño lleva un fruncido metálico en color de vértice.
- **Esqueleto:** 13 huesos más un hueso de falda (vuelo en los giros y vaivén al moverse).
  `DIMS` debe coincidir con `arianaDims` en `src/fighters/moves.ts`.
- El GLB y las fotos de origen no se guardan en el repositorio; solo los resultados en `src/assets/ariana/`.
