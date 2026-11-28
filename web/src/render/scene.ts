/**
 * Escena del graybox: arena, luces, sombras, post-proceso y niveles de calidad.
 * Escena diestra (useRightHandedSystem) por compatibilidad futura de ragdolls con glTF.
 */
import {
  Color3, Color4, DefaultRenderingPipeline, DirectionalLight, GlowLayer, HemisphericLight, ImageProcessingConfiguration,
  MeshBuilder, PhotoDome, SSAO2RenderingPipeline, Scene, ShadowGenerator, StandardMaterial, Texture, Vector3, type AbstractEngine, type Camera, type Mesh,
} from "@babylonjs/core";
// Escenario: patio de jardín japonés al amanecer. Recursos CC0 de Poly Haven (polyhaven.com):
// panorama "Ninomaru Teien" (Greg Zaal) y texturas "cobblestone_04" y "gravel".
import panoUrl from "../assets/arena/jardin_pano.jpg?url";
import stoneDiffUrl from "../assets/arena/cobblestone_04_diff.jpg?url";
import stoneNorUrl from "../assets/arena/cobblestone_04_nor_gl.jpg?url";
import gravelDiffUrl from "../assets/arena/gravel_diff.jpg?url";
import gravelNorUrl from "../assets/arena/gravel_nor_gl.jpg?url";

export type QualityLevel = "bajo" | "medio" | "alto";

export interface SceneBundle {
  scene: Scene;
  shadows: ShadowGenerator | null;
  glow: GlowLayer;
  pipeline: DefaultRenderingPipeline | null;
  ssao: SSAO2RenderingPipeline | null;
}

export function createScene(engine: AbstractEngine): Scene {
  const scene = new Scene(engine);
  scene.useRightHandedSystem = true;
  scene.clearColor = new Color4(0.55, 0.6, 0.68, 1);
  scene.ambientColor = new Color3(0.3, 0.29, 0.27);
  scene.skipPointerMovePicking = true; // no usamos ratón en combate
  scene.fogMode = Scene.FOGMODE_EXP2;
  scene.fogDensity = 0.006;
  scene.fogColor = new Color3(0.62, 0.62, 0.6);
  return scene;
}

export function setupLighting(scene: Scene, camera: Camera, quality: QualityLevel): SceneBundle {
  const hemi = new HemisphericLight("hemi", new Vector3(0, 1, 0), scene);
  hemi.intensity = 0.85;
  hemi.diffuse = new Color3(0.8, 0.84, 0.92);
  hemi.groundColor = new Color3(0.28, 0.25, 0.2);

  const sun = new DirectionalLight("sun", new Vector3(-0.45, -1, 0.35), scene);
  sun.position = new Vector3(10, 18, -8);
  sun.intensity = 1.9;
  sun.diffuse = new Color3(1, 0.88, 0.72); // sol bajo de amanecer, como el panorama

  // Luz de relleno que sigue a la cámara: los cuerpos se leen aunque la luz principal venga de atrás.
  const fill = new DirectionalLight("fill", new Vector3(0, -0.3, 1), scene);
  fill.intensity = 0.55;
  fill.diffuse = new Color3(0.85, 0.9, 1);
  fill.specular = new Color3(0.2, 0.2, 0.2);
  // Luz de recorte (contraluz): viene desde detrás de los luchadores hacia la cámara y dibuja las siluetas.
  const rimLight = new DirectionalLight("rim", new Vector3(0, -0.4, -1), scene);
  rimLight.intensity = 1.1;
  rimLight.diffuse = new Color3(0.6, 0.78, 1);
  rimLight.specular = new Color3(0.9, 0.95, 1);
  scene.onBeforeRenderObservable.add(() => {
    const cam = scene.activeCamera;
    if (!cam) return;
    const dir = cam.getForwardRay(1).direction;
    fill.direction.set(dir.x, dir.y - 0.35, dir.z);
    rimLight.direction.set(-dir.x, -0.55, -dir.z);
  });

  let shadows: ShadowGenerator | null = null;
  if (quality !== "bajo") {
    shadows = new ShadowGenerator(quality === "alto" ? 2048 : 1024, sun);
    shadows.usePercentageCloserFiltering = true;
    shadows.bias = 0.0008;
    shadows.normalBias = 0.02;
    sun.shadowMinZ = 1;
    sun.shadowMaxZ = 40;
  }

  const glow = new GlowLayer("glow", scene, { mainTextureRatio: quality === "alto" ? 0.5 : 0.35 });
  glow.intensity = 0.7;

  let pipeline: DefaultRenderingPipeline | null = null;
  if (quality !== "bajo") {
    pipeline = new DefaultRenderingPipeline("pipeline", true, scene, [camera]);
    pipeline.fxaaEnabled = true;
    pipeline.bloomEnabled = true;
    pipeline.bloomThreshold = 0.8;
    pipeline.bloomWeight = 0.35;
    pipeline.bloomKernel = 48;
    pipeline.imageProcessingEnabled = true;
    pipeline.imageProcessing.toneMappingEnabled = true;
    pipeline.imageProcessing.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
    pipeline.imageProcessing.exposure = 1.25;
    pipeline.imageProcessing.contrast = 1.15;
    pipeline.imageProcessing.vignetteEnabled = true;
    pipeline.imageProcessing.vignetteWeight = 1.1;
  }
  // Oclusión ambiental (SSAO2): asienta a los luchadores en el suelo y da volumen a los cuerpos.
  let ssao: SSAO2RenderingPipeline | null = null;
  if (quality === "alto") {
    ssao = new SSAO2RenderingPipeline("ssao", scene, { ssaoRatio: 0.5, blurRatio: 0.5 }, [camera]);
    ssao.radius = 1.2;
    ssao.totalStrength = 1.1;
    ssao.samples = 16;
    ssao.maxZ = 60;
    if (pipeline) {
      pipeline.sharpenEnabled = true;
      pipeline.sharpen.edgeAmount = 0.25;
      pipeline.bloomWeight = 0.4;
    }
  }
  return { scene, shadows, glow, pipeline, ssao };
}

/** Arena circular con muro bajo, anillos de distancia y pilares de referencia (visual). */
export function buildArenaVisual(scene: Scene, radius: number, shadows: ShadowGenerator | null): Mesh[] {
  const occluders: Mesh[] = [];
  // Cielo y jardín de fondo (panorama equirrectangular).
  const dome = new PhotoDome("jardin", panoUrl, { resolution: 48, size: 160 }, scene);
  dome.mesh.applyFog = false;
  dome.mesh.isPickable = false;
  dome.rotation.y = 1.2;
  const tex = (url: string, scale: number): Texture => {
    const t = new Texture(url, scene);
    t.uScale = scale;
    t.vScale = scale;
    t.anisotropicFilteringLevel = 8;
    return t;
  };
  const floorMat = new StandardMaterial("floor", scene);
  floorMat.diffuseTexture = tex(stoneDiffUrl, radius * 0.9);
  floorMat.bumpTexture = tex(stoneNorUrl, radius * 0.9);
  floorMat.bumpTexture.level = 0.8;
  floorMat.diffuseColor = new Color3(1.25, 1.2, 1.12);
  floorMat.specularColor = new Color3(0.12, 0.12, 0.12);
  const floor = MeshBuilder.CreateCylinder("floor", { diameter: radius * 2, height: 0.1, tessellation: 64 }, scene);
  floor.position.y = -0.05;
  floor.material = floorMat;
  floor.receiveShadows = true;

  // Suelo exterior: evita ver el borde de la arena contra el vacío cuando la cámara queda fuera del muro.
  const outerMat = new StandardMaterial("outer", scene);
  outerMat.diffuseTexture = tex(gravelDiffUrl, 40);
  outerMat.bumpTexture = tex(gravelNorUrl, 40);
  outerMat.diffuseColor = new Color3(0.9, 0.88, 0.84);
  outerMat.specularColor = Color3.Black();
  const outer = MeshBuilder.CreateGround("outerGround", { width: 120, height: 120 }, scene);
  outer.position.y = -0.11;
  outer.material = outerMat;
  outer.receiveShadows = true;

  const ringMat = new StandardMaterial("ring", scene);
  ringMat.diffuseColor = new Color3(0.3, 0.27, 0.22);
  ringMat.alpha = 0.45;
  ringMat.emissiveColor = new Color3(0.02, 0.02, 0.015);
  for (let r = 2; r < radius; r += 2) {
    const ring = MeshBuilder.CreateTorus(`ring${r}`, { diameter: r * 2, thickness: 0.035, tessellation: 64 }, scene);
    ring.position.y = 0.005;
    ring.scaling.y = 0.1;
    ring.material = ringMat;
  }
  // Línea central de referencia.
  const lineMat = new StandardMaterial("line", scene);
  lineMat.emissiveColor = new Color3(0.08, 0.06, 0.04);
  lineMat.diffuseColor = Color3.Black();
  const line = MeshBuilder.CreateBox("centerLine", { width: radius * 1.6, height: 0.004, depth: 0.04 }, scene);
  line.position.y = 0.006;
  line.material = lineMat;

  // Borde de piedra con remate de madera lacada (estilo templo).
  const wallMatA = new StandardMaterial("wallA", scene);
  wallMatA.diffuseTexture = tex(stoneDiffUrl, 0.6);
  wallMatA.diffuseColor = new Color3(0.75, 0.72, 0.68);
  const wallMatB = wallMatA;
  const trimMat = new StandardMaterial("trim", scene);
  trimMat.diffuseColor = new Color3(0.55, 0.12, 0.06);
  trimMat.emissiveColor = new Color3(0.08, 0.02, 0.0);
  trimMat.specularColor = new Color3(0.3, 0.2, 0.15);
  const segments = 32;
  const r = radius + 0.25;
  for (let i = 0; i < segments; i++) {
    const a = (i * Math.PI * 2) / segments;
    const wall = MeshBuilder.CreateBox(`wall${i}`, { width: (2 * Math.PI * r) / segments + 0.05, height: 1, depth: 0.3 }, scene);
    wall.position.set(Math.sin(a) * r, 0.5, Math.cos(a) * r);
    wall.rotation.y = a;
    wall.material = i % 2 === 0 ? wallMatA : wallMatB;
    wall.receiveShadows = true;
    occluders.push(wall);
    const trim = MeshBuilder.CreateBox(`trim${i}`, { width: (2 * Math.PI * r) / segments + 0.05, height: 0.05, depth: 0.32 }, scene);
    trim.position.set(Math.sin(a) * r, 1.02, Math.cos(a) * r);
    trim.rotation.y = a;
    trim.material = trimMat;
    occluders.push(trim);
  }

  // Columnas de madera lacada en bermellón, como las de los templos.
  const pillarMat = new StandardMaterial("pillar", scene);
  pillarMat.diffuseColor = new Color3(0.62, 0.14, 0.07);
  pillarMat.specularColor = new Color3(0.35, 0.25, 0.2);
  pillarMat.specularPower = 40;
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6 + 0.3;
    const p = MeshBuilder.CreateCylinder(`pillar${i}`, { diameter: 0.8, height: 5, tessellation: 20 }, scene);
    p.position.set(Math.sin(a) * (radius + 3), 2.5, Math.cos(a) * (radius + 3));
    p.material = pillarMat;
    shadows?.addShadowCaster(p);
    occluders.push(p);
  }
  return occluders;
}
