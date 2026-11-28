/**
 * Fuego realista por shader (sin texturas externas): llamas con ruido fractal (fbm) que sube en el
 * espacio de la pantalla, distorsión por turbulencia, núcleo blanco-amarillo, cuerpo naranja, bordes
 * rojos y punta que se deshace en humo. Se dibuja en varias capas de billboards aditivos con semillas
 * distintas (volumen aparente) y se completa con brasas y humo de partículas.
 */
import {
  Color3, Color4, DynamicTexture, Effect, Mesh, MeshBuilder, ParticleSystem, Scene, ShaderMaterial, TransformNode, Vector3,
} from "@babylonjs/core";

Effect.ShadersStore["umbralFireVertexShader"] = `
precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform mat4 worldViewProjection;
varying vec2 vUV;
void main() {
  vUV = uv;
  gl_Position = worldViewProjection * vec4(position, 1.0);
}`;

Effect.ShadersStore["umbralFireFragmentShader"] = `
precision highp float;
varying vec2 vUV;
uniform float time;
uniform float intensity;
uniform float seed;
uniform vec3 tint;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; }
  return v;
}
void main() {
  vec2 uv = vUV;
  float t = time * 1.6 + seed * 13.0;
  // Turbulencia: el ruido desplaza horizontalmente, más arriba (las llamas se retuercen).
  float warp = (fbm(vec2(uv.x * 3.0 + seed, uv.y * 4.0 - t * 1.3)) - 0.5) * 0.45 * uv.y;
  vec2 p = vec2((uv.x - 0.5 + warp) * 2.2, uv.y);
  float n = fbm(vec2(p.x * 2.6 + seed * 3.1, p.y * 3.2 - t * 2.4));
  // Forma: base ancha que se estrecha y se rompe hacia arriba.
  float width = mix(0.95, 0.15, pow(uv.y, 0.8));
  float shape = 1.0 - smoothstep(width * 0.55, width, abs(p.x));
  float flame = shape * (n * 1.35 - uv.y * 0.95 + 0.25);
  flame = clamp(flame * (0.6 + 0.8 * intensity), 0.0, 1.0);
  // Base suave para que no se vea el borde del cuadro.
  flame *= smoothstep(0.0, 0.12, uv.y) * (1.0 - smoothstep(0.82, 1.0, uv.y));
  float heat = pow(flame, 0.75);
  vec3 col = mix(vec3(0.55, 0.04, 0.0), tint, smoothstep(0.08, 0.45, heat));
  col = mix(col, vec3(1.0, 0.86, 0.45), smoothstep(0.45, 0.75, heat));
  col = mix(col, vec3(1.0, 0.98, 0.9), smoothstep(0.78, 1.0, heat));
  float alpha = smoothstep(0.02, 0.35, flame) * intensity;
  gl_FragColor = vec4(col * (1.2 + 1.4 * heat) * alpha, alpha);
}`;

function softTexture(scene: Scene, name: string, inner: string, outer: string): DynamicTexture {
  const s = 64;
  const tex = new DynamicTexture(name, { width: s, height: s }, scene, false);
  const ctx = tex.getContext() as CanvasRenderingContext2D;
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0, inner);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  tex.update();
  tex.hasAlpha = true;
  return tex;
}

/** Llamas sobre un punto del mundo (sigue a `anchor`); las llamas siempre suben, gire como gire el arma. */
export class FireEmitter {
  readonly root: TransformNode;
  private readonly layers: { mesh: Mesh; mat: ShaderMaterial; base: number }[] = [];
  private readonly embers: ParticleSystem;
  private readonly smoke: ParticleSystem;
  private time = Math.random() * 10;
  private level = 0;

  constructor(scene: Scene, size = 0.42) {
    this.root = new TransformNode("fuego", scene);
    const glow = scene.effectLayers?.find((l) => l.getClassName() === "GlowLayer") as { addExcludedMesh?: (m: Mesh) => void } | undefined;
    const specs = [
      { w: 1.0, h: 1.35, seed: 0.13, y: 0.45, tint: new Color3(1, 0.42, 0.05) },
      { w: 0.8, h: 1.1, seed: 0.71, y: 0.38, tint: new Color3(1, 0.55, 0.1) },
      { w: 0.55, h: 0.8, seed: 0.37, y: 0.3, tint: new Color3(1, 0.7, 0.2) },
    ];
    for (const sp of specs) {
      const mesh = MeshBuilder.CreatePlane("llama", { width: size * sp.w, height: size * sp.h }, scene);
      mesh.billboardMode = Mesh.BILLBOARDMODE_ALL;
      mesh.parent = this.root;
      mesh.position.y = size * sp.y;
      mesh.isPickable = false;
      mesh.alwaysSelectAsActiveMesh = true;
      const mat = new ShaderMaterial("fuegoMat", scene, { vertex: "umbralFire", fragment: "umbralFire" }, {
        attributes: ["position", "uv"], uniforms: ["worldViewProjection", "time", "intensity", "seed", "tint"], needAlphaBlending: true,
      });
      mat.backFaceCulling = false;
      mat.alphaMode = 1; // aditivo
      mat.disableDepthWrite = true;
      mat.setFloat("seed", sp.seed);
      mat.setColor3("tint", sp.tint);
      mat.setFloat("intensity", 0);
      mesh.material = mat;
      // El fuego ya es luminoso: con la capa de brillo encima se convertiría en una mancha.
      glow?.addExcludedMesh?.(mesh);
      this.layers.push({ mesh, mat, base: sp.seed });
    }

    // Brasas: chispas que suben, se apagan y oscilan.
    this.embers = new ParticleSystem("brasas", 260, scene);
    this.embers.particleTexture = softTexture(scene, "brasaTex", "rgba(255,240,200,1)", "rgba(255,120,20,0)");
    this.embers.emitter = this.root.position;
    this.embers.createSphereEmitter(size * 0.35, 1);
    this.embers.color1 = new Color4(1, 0.85, 0.4, 1);
    this.embers.color2 = new Color4(1, 0.45, 0.08, 1);
    this.embers.colorDead = new Color4(0.4, 0.05, 0, 0);
    this.embers.minSize = 0.012;
    this.embers.maxSize = 0.035;
    this.embers.minLifeTime = 0.35;
    this.embers.maxLifeTime = 0.9;
    this.embers.gravity = new Vector3(0, 2.2, 0);
    this.embers.minEmitPower = 0.3;
    this.embers.maxEmitPower = 1.2;
    this.embers.blendMode = ParticleSystem.BLENDMODE_ADD;
    this.embers.emitRate = 0;
    this.embers.start();

    // Humo tenue por encima de las llamas.
    this.smoke = new ParticleSystem("humo", 80, scene);
    this.smoke.particleTexture = softTexture(scene, "humoTex", "rgba(60,50,45,0.5)", "rgba(30,25,25,0)");
    this.smoke.emitter = this.root.position;
    this.smoke.minEmitBox = new Vector3(-size * 0.2, size * 0.7, -size * 0.2);
    this.smoke.maxEmitBox = new Vector3(size * 0.2, size * 0.9, size * 0.2);
    this.smoke.color1 = new Color4(0.25, 0.22, 0.2, 0.35);
    this.smoke.color2 = new Color4(0.15, 0.13, 0.12, 0.25);
    this.smoke.colorDead = new Color4(0.1, 0.1, 0.1, 0);
    this.smoke.minSize = size * 0.4;
    this.smoke.maxSize = size * 0.9;
    this.smoke.minLifeTime = 0.6;
    this.smoke.maxLifeTime = 1.2;
    this.smoke.gravity = new Vector3(0, 1.0, 0);
    this.smoke.direction1 = new Vector3(-0.1, 0.5, -0.1);
    this.smoke.direction2 = new Vector3(0.1, 1, 0.1);
    this.smoke.minAngularSpeed = -1;
    this.smoke.maxAngularSpeed = 1;
    this.smoke.blendMode = ParticleSystem.BLENDMODE_STANDARD;
    this.smoke.emitRate = 0;
    this.smoke.start();
  }

  /** Coloca el fuego y fija su intensidad (0..1). */
  update(dt: number, at: Vector3, intensity: number, visible = true): void {
    this.time += dt;
    this.level += (intensity - this.level) * Math.min(1, dt * (intensity > this.level ? 20 : 5));
    const lv = visible ? this.level : 0;
    this.root.position.copyFrom(at);
    const flicker = 0.9 + 0.1 * Math.sin(this.time * 37) * Math.sin(this.time * 13);
    for (const l of this.layers) {
      l.mat.setFloat("time", this.time);
      l.mat.setFloat("intensity", Math.min(1, lv * flicker));
      l.mesh.isVisible = lv > 0.02;
      const s = 0.7 + 0.5 * lv;
      l.mesh.scaling.set(s, s * (0.9 + 0.2 * flicker), s);
    }
    this.embers.emitRate = 160 * lv;
    this.smoke.emitRate = 26 * lv;
  }

  dispose(): void {
    this.embers.dispose();
    this.smoke.dispose();
    this.root.dispose(false, true);
  }
}
