# Proyecto UMBRAL (nombre provisional)

Juego de combate 3D 1 contra 1 en arenas compactas. Unity 6.3 LTS + URP. Objetivo: PC Windows. Proyecto personal y privado.

**Estado:** Fase 1, graybox y prueba de diversión. Ver [docs/STATUS.md](docs/STATUS.md).

## Cómo probar el graybox en tu PC (Windows)

1. **Instala Unity Hub** y, desde él, **Unity 6.3 LTS** (cualquier versión 6000.3.x).
2. **Descarga el proyecto.** Con GitHub Desktop: *Clone repository* → `nicolas-19x/Juego_pichazos` → cambia a la rama `ccr-121fb168-78ua13`. Sin Git: en GitHub, elige esa rama y usa *Code → Download ZIP*.
3. En Unity Hub: **Add → Add project from disk** → elige la carpeta **`Umbral`** (dentro del repositorio).
4. Ábrelo. Si Hub avisa de que la versión del editor es distinta, elige tu 6.3 instalada.
   - Si aparece un aviso del **Input System** pidiendo activar los nuevos backends, pulsa **Yes** (Unity se reinicia).
5. **Espera a la configuración automática.** En la consola verás `[Umbral] Instalando paquetes core…`, después se recompila y aparece `[Umbral] Proyecto configurado`. Si no ocurre, usa el menú **Umbral → Configurar proyecto** (puede necesitar dos pasadas: primero instala URP y después configura).
6. Menú **Umbral → Abrir escena Graybox** y pulsa **Play**.

Los controles y las teclas de herramientas aparecen en pantalla (H para ocultarlos). Están resumidos en [docs/COMBAT_DESIGN.md](docs/COMBAT_DESIGN.md) §3.

**Tests:** *Window → General → Test Runner → EditMode → Run All* (58 tests de la simulación).

### Si algo falla
- **Todo se ve rosa:** falta asignar el asset de URP. Usa *Umbral → Configurar proyecto*, o asigna `Assets/_Umbral/Settings/Umbral_URP.asset` en *Project Settings → Graphics*.
- **El mando no responde:** en *Project Settings → Player → Active Input Handling* elige *Input System Package (New)* o *Both*. Sin eso, el juego usa solo el teclado (Input Manager).
- **Errores de paquetes:** *Window → Package Manager* y comprueba que estén Universal RP, Input System 1.20.1 y Cinemachine 3.1.8.

## Documentación
| Documento | Contenido |
|---|---|
| [docs/STATUS.md](docs/STATUS.md) | Fase actual, decisiones vigentes y próximos pasos (léelo primero) |
| [docs/PREPRODUCCION.md](docs/PREPRODUCCION.md) | Plan de preproducción completo (Fase 0) |
| [docs/COMBAT_DESIGN.md](docs/COMBAT_DESIGN.md) | Reglas de combate y frame data de EJE y BASTIÓN |
| [docs/TECH_ARCH.md](docs/TECH_ARCH.md) | Arquitectura, ensamblados y convenciones |
| [docs/QA_TEST_PLAN.md](docs/QA_TEST_PLAN.md) | Tests automáticos y protocolo de la prueba de cámara A/B/C |
| [docs/DECISIONS.md](docs/DECISIONS.md) | Registro de decisiones |
| [docs/TASKS.md](docs/TASKS.md) | Tareas priorizadas |
