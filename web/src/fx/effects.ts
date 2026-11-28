/**
 * Efectos visuales del graybox: chispas por resultado (sistema de partículas con textura
 * generada por código, sin descargas), ondas de choque y proyectiles con estela.
 * Todo se dispara desde los eventos de la simulación.
 */
import {
  Color3, Color4, DynamicTexture, Mesh, MeshBuilder, ParticleSystem, PointLight, Scene, StandardMaterial, TrailMesh, Vector3,
} from "@babylonjs/core";
import { HitIntensity } from "../sim/data";

interface Ring {
  mesh: Mesh;
  mat: StandardMaterial;
  life: number;
  maxLife: number;
  maxSize: number;
}

interface ProjectileVisual {
  mesh: Mesh;
  trail: TrailMesh;
  /** Pelota de NICO: aura de fuego que gira y chisporrotea. */
  aura?: Mesh;
  fire?: ParticleSystem;
  /** El propio proyectil gira (cristal). */
  spin?: boolean;
}

function makeSparkTexture(scene: Scene): DynamicTexture {
  const size = 64;
  const tex = new DynamicTexture("sparkTex", { width: size, height: size }, scene, false);
  const ctx = tex.getContext() as CanvasRenderingContext2D;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.25, "rgba(255,255,255,0.8)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  tex.update();
  tex.hasAlpha = true;
  return tex;
}

/** Estrella de impacto: núcleo blanco y cuatro rayos largos más cuatro cortos. */
function makeStarTexture(scene: Scene): DynamicTexture {
  const size = 128;
  const tex = new DynamicTexture("starTex", { width: size, height: size }, scene, false);
  const ctx = tex.getContext() as CanvasRenderingContext2D;
  ctx.clearRect(0, 0, size, size);
  const c = size / 2;
  const core = ctx.createRadialGradient(c, c, 0, c, c, c * 0.45);
  core.addColorStop(0, "rgba(255,255,255,1)");
  core.addColorStop(0.35, "rgba(255,255,255,0.7)");
  core.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, size, size);
  ctx.translate(c, c);
  for (let i = 0; i < 8; i++) {
    const long = i % 2 === 0;
    const L = long ? c * 0.98 : c * 0.55;
    const w = long ? 5 : 3;
    const g = ctx.createLinearGradient(0, 0, L, 0);
    g.addColorStop(0, "rgba(255,255,255,0.95)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, -w);
    ctx.lineTo(L, 0);
    ctx.lineTo(0, w);
    ctx.closePath();
    ctx.fill();
    ctx.rotate(Math.PI / 4);
  }
  tex.update();
  tex.hasAlpha = true;
  return tex;
}

interface Flash {
  mesh: Mesh;
  mat: StandardMaterial;
  life: number;
  maxLife: number;
  size: number;
}

export class Effects {
  private readonly tex: DynamicTexture;
  private readonly starTex: DynamicTexture;
  private readonly flashes: Flash[] = [];
  private readonly impactLight: PointLight;
  private lightLife = 0;
  private readonly rings: Ring[] = [];
  private readonly projectiles = new Map<number, ProjectileVisual>();
  private readonly projMats: StandardMaterial[];

  constructor(private readonly scene: Scene) {
    this.tex = makeSparkTexture(scene);
    this.starTex = makeStarTexture(scene);
    this.impactLight = new PointLight("impactLight", Vector3.Zero(), scene);
    this.impactLight.range = 6;
    this.impactLight.intensity = 0;
    this.projMats = [new Color3(0.45, 0.75, 1), new Color3(1, 0.65, 0.3)].map((c, i) => {
      const m = new StandardMaterial(`proj${i}`, scene);
      m.emissiveColor = c;
      m.diffuseColor = c;
      m.disableLighting = true;
      return m;
    });
  }

  /** Ráfaga de chispas. */
  burst(point: Vector3, color: Color3, count: number, power: number, size = 0.12): void {
    const ps = new ParticleSystem("burst", count, this.scene);
    ps.particleTexture = this.tex;
    ps.emitter = point.clone();
    ps.minEmitBox = new Vector3(-0.05, -0.05, -0.05);
    ps.maxEmitBox = new Vector3(0.05, 0.05, 0.05);
    ps.color1 = new Color4(color.r, color.g, color.b, 1);
    ps.color2 = new Color4(Math.min(1, color.r + 0.3), Math.min(1, color.g + 0.3), Math.min(1, color.b + 0.3), 1);
    ps.colorDead = new Color4(color.r * 0.3, color.g * 0.3, color.b * 0.3, 0);
    ps.minSize = size * 0.5;
    ps.maxSize = size * 1.3;
    ps.minLifeTime = 0.12;
    ps.maxLifeTime = 0.35 + power * 0.05;
    ps.emitRate = count * 20;
    ps.manualEmitCount = count;
    ps.blendMode = ParticleSystem.BLENDMODE_ADD;
    ps.gravity = new Vector3(0, -6, 0);
    ps.direction1 = new Vector3(-1, -0.3, -1);
    ps.direction2 = new Vector3(1, 1.2, 1);
    ps.minEmitPower = 1.5 + power;
    ps.maxEmitPower = 3 + power * 2;
    ps.updateSpeed = 1 / 60;
    ps.disposeOnStop = true;
    ps.targetStopDuration = 0.5;
    ps.start();
  }

  /** Chispas estiradas en la dirección del golpe (velocidad visible, aspecto de impacto real). */
  streaks(point: Vector3, direction: Vector3, color: Color3, count: number, power: number): void {
    const ps = new ParticleSystem("streaks", count, this.scene);
    ps.particleTexture = this.tex;
    ps.emitter = point.clone();
    ps.billboardMode = ParticleSystem.BILLBOARDMODE_STRETCHED;
    ps.color1 = new Color4(1, 1, 1, 1);
    ps.color2 = new Color4(color.r, color.g, color.b, 1);
    ps.colorDead = new Color4(color.r, color.g, color.b, 0);
    ps.minSize = 0.03;
    ps.maxSize = 0.07;
    ps.minScaleY = 2.5;
    ps.maxScaleY = 5;
    ps.minLifeTime = 0.08;
    ps.maxLifeTime = 0.22;
    ps.manualEmitCount = count;
    ps.blendMode = ParticleSystem.BLENDMODE_ADD;
    const d = direction.normalizeToNew();
    ps.direction1 = d.add(new Vector3(-0.8, -0.4, -0.8));
    ps.direction2 = d.add(new Vector3(0.8, 0.9, 0.8));
    ps.minEmitPower = 4 + power * 2;
    ps.maxEmitPower = 8 + power * 3;
    ps.gravity = new Vector3(0, -9, 0);
    ps.updateSpeed = 1 / 60;
    ps.disposeOnStop = true;
    ps.targetStopDuration = 0.3;
    ps.start();
  }

  /** Onda de choque: anillo emisivo que se expande en el suelo. */
  shockwave(point: Vector3, color: Color3, maxSize: number, life = 0.35): void {
    const mesh = MeshBuilder.CreateTorus("shock", { diameter: 1, thickness: 0.08, tessellation: 48 }, this.scene);
    mesh.position.set(point.x, Math.max(0.05, point.y * 0.15), point.z);
    const mat = new StandardMaterial("shockMat", this.scene);
    mat.emissiveColor = color;
    mat.disableLighting = true;
    mesh.material = mat;
    this.rings.push({ mesh, mat, life, maxLife: life, maxSize });
  }

  /** Respuesta visual a un impacto según resultado e intensidad. */
  hit(outcome: string, intensity: HitIntensity, point: Vector3): void {
    const k = intensity as number;
    switch (outcome) {
      case "Hit":
        this.burst(point, new Color3(1, 0.7, 0.3), 18 + k * 14, 1 + k, 0.1 + k * 0.04);
        if (intensity >= HitIntensity.Fuerte) this.shockwave(point, new Color3(1, 0.6, 0.25), 2 + k);
        break;
      case "Blocked":
        this.burst(point, new Color3(0.3, 0.85, 1), 12, 0.5, 0.08);
        break;
      case "Parried":
        this.burst(point, new Color3(1, 0.92, 0.4), 40, 2.5, 0.16);
        this.shockwave(point, new Color3(1, 0.9, 0.4), 2.5);
        break;
      case "Armored":
        this.burst(point, new Color3(1, 0.7, 0.1), 16, 0.8, 0.12);
        break;
      case "GuardBreak":
        this.burst(point, new Color3(1, 0.25, 0.9), 50, 3, 0.16);
        this.shockwave(point, new Color3(1, 0.25, 0.9), 3);
        break;
      case "Dodged":
        this.burst(point, new Color3(0.7, 0.7, 0.75), 6, 0.2, 0.06);
        break;
      default:
        break;
    }
  }

  syncProjectiles(list: { id: number; owner: number; position: Vector3; radius: number; kind?: "pelota" | "diamante" }[]): void {
    const alive = new Set<number>();
    for (const p of list) {
      alive.add(p.id);
      let v = this.projectiles.get(p.id);
      if (!v && p.kind === "pelota") {
        v = this.makeBall(p.position, p.radius);
        this.projectiles.set(p.id, v);
      }
      if (!v && p.kind === "diamante") {
        v = this.makeDiamond(p.position, p.radius);
        this.projectiles.set(p.id, v);
      }
      if (!v) {
        const mesh = MeshBuilder.CreateSphere("projectile", { diameter: p.radius * 2, segments: 16 }, this.scene);
        mesh.material = this.projMats[p.owner];
        mesh.position.copyFrom(p.position);
        const trail = new TrailMesh("projTrail", mesh, this.scene, p.radius * 0.8, 24, true);
        const tm = new StandardMaterial("trailMat", this.scene);
        tm.emissiveColor = this.projMats[p.owner].emissiveColor;
        tm.disableLighting = true;
        tm.alpha = 0.5;
        trail.material = tm;
        v = { mesh, trail };
        this.projectiles.set(p.id, v);
      }
      v.mesh.position.copyFrom(p.position);
      if (v.spin) {
        v.mesh.rotation.y += 0.3;
        v.mesh.rotation.z = 0.35;
      } else if (v.aura) {
        v.aura.rotation.y += 0.35;
        v.aura.rotation.x += 0.21;
      }
    }
    for (const [id, v] of this.projectiles) {
      if (alive.has(id)) continue;
      this.burst(v.mesh.position, v.aura ? new Color3(1, 0.5, 0.1) : this.projMats[0].emissiveColor, v.aura ? 24 : 10, v.aura ? 1.2 : 0.5, 0.08);
      v.trail.dispose();
      v.fire?.stop();
      const fire = v.fire;
      if (fire) setTimeout(() => fire.dispose(), 600);
      v.aura?.dispose();
      v.mesh.dispose();
      this.projectiles.delete(id);
    }
  }

  /**
   * Destello de impacto: estrella brillante orientada a la cámara que crece y se apaga en ~0,15 s,
   * más un pulso de luz real que ilumina a los luchadores y el suelo. Hace legible cada golpe.
   */
  impactFlash(point: Vector3, color: Color3, size: number, light = 1): void {
    const mesh = MeshBuilder.CreatePlane("impactStar", { size: 1 }, this.scene);
    mesh.billboardMode = Mesh.BILLBOARDMODE_ALL;
    mesh.position.copyFrom(point);
    mesh.rotation.z = Math.random() * Math.PI;
    const mat = new StandardMaterial("impactStarMat", this.scene);
    mat.diffuseTexture = this.starTex;
    mat.opacityTexture = this.starTex;
    mat.emissiveColor = color;
    mat.disableLighting = true;
    mat.backFaceCulling = false;
    mat.alphaMode = 1; // aditivo
    mesh.material = mat;
    mesh.isPickable = false;
    this.flashes.push({ mesh, mat, life: 0.16, maxLife: 0.16, size });
    if (light > 0) {
      this.impactLight.position.copyFrom(point);
      this.impactLight.diffuse = color;
      this.impactLight.intensity = Math.max(this.impactLight.intensity, 2.5 * light);
      this.lightLife = 0.18;
    }
  }

  /** Cristal de luz de ARIANA: diamante facetado que gira, con estela dorada y destellos. */
  private makeDiamond(position: Vector3, radius: number): ProjectileVisual {
    const scene = this.scene;
    const gem = MeshBuilder.CreatePolyhedron("diamante", { type: 1, size: radius * 0.45 }, scene);
    gem.scaling.y = 1.5;
    const gm = new StandardMaterial("diamanteMat", scene);
    gm.emissiveColor = new Color3(1, 0.9, 0.6);
    gm.diffuseColor = new Color3(1, 1, 1);
    gm.specularColor = new Color3(1, 1, 1);
    gm.specularPower = 128;
    gm.alpha = 0.92;
    gem.material = gm;
    gem.position.copyFrom(position);
    const aura = MeshBuilder.CreateSphere("diamanteAura", { diameter: radius * 1.6, segments: 12 }, scene);
    const am = new StandardMaterial("diamanteAuraMat", scene);
    am.emissiveColor = new Color3(1, 0.75, 0.3);
    am.disableLighting = true;
    am.alpha = 0.18;
    aura.material = am;
    aura.parent = gem;
    const trail = new TrailMesh("diamanteTrail", gem, scene, radius * 0.5, 26, true);
    const tm = new StandardMaterial("diamanteTrailMat", scene);
    tm.emissiveColor = new Color3(1, 0.82, 0.45);
    tm.disableLighting = true;
    tm.alpha = 0.5;
    trail.material = tm;
    const fire = new ParticleSystem("diamanteDestellos", 160, scene);
    fire.particleTexture = this.starTex;
    fire.emitter = gem;
    fire.minEmitBox = new Vector3(-0.06, -0.06, -0.06);
    fire.maxEmitBox = new Vector3(0.06, 0.06, 0.06);
    fire.color1 = new Color4(1, 0.95, 0.75, 1);
    fire.color2 = new Color4(1, 0.75, 0.35, 1);
    fire.colorDead = new Color4(0.6, 0.4, 0.1, 0);
    fire.minSize = 0.05;
    fire.maxSize = 0.14;
    fire.minLifeTime = 0.15;
    fire.maxLifeTime = 0.4;
    fire.emitRate = 140;
    fire.blendMode = ParticleSystem.BLENDMODE_ADD;
    fire.direction1 = new Vector3(-0.4, -0.4, -0.4);
    fire.direction2 = new Vector3(0.4, 0.6, 0.4);
    fire.minEmitPower = 0.2;
    fire.maxEmitPower = 0.6;
    fire.start();
    return { mesh: gem, trail, aura, fire, spin: true };
  }

  /** Pelota de tenis de mesa en llamas (saque de fuego de NICO). */
  private makeBall(position: Vector3, radius: number): ProjectileVisual {
    const scene = this.scene;
    const ball = MeshBuilder.CreateSphere("pelota", { diameter: 0.09, segments: 16 }, scene);
    const bm = new StandardMaterial("pelotaMat", scene);
    bm.emissiveColor = new Color3(1, 0.95, 0.85);
    bm.disableLighting = true;
    ball.material = bm;
    ball.position.copyFrom(position);
    const aura = MeshBuilder.CreateIcoSphere("pelotaAura", { radius: radius * 0.85, subdivisions: 2, flat: true }, scene);
    const am = new StandardMaterial("pelotaAuraMat", scene);
    am.emissiveColor = new Color3(1, 0.42, 0.08);
    am.disableLighting = true;
    am.alpha = 0.32;
    am.wireframe = false;
    aura.material = am;
    aura.parent = ball;
    const trail = new TrailMesh("pelotaTrail", ball, scene, radius * 0.7, 30, true);
    const tm = new StandardMaterial("pelotaTrailMat", scene);
    tm.emissiveColor = new Color3(1, 0.5, 0.12);
    tm.disableLighting = true;
    tm.alpha = 0.55;
    trail.material = tm;
    const fire = new ParticleSystem("pelotaFuego", 200, scene);
    fire.particleTexture = this.tex;
    fire.emitter = ball;
    fire.minEmitBox = new Vector3(-0.05, -0.05, -0.05);
    fire.maxEmitBox = new Vector3(0.05, 0.05, 0.05);
    fire.color1 = new Color4(1, 0.7, 0.2, 1);
    fire.color2 = new Color4(1, 0.3, 0.05, 1);
    fire.colorDead = new Color4(0.3, 0.05, 0, 0);
    fire.minSize = 0.06;
    fire.maxSize = 0.16;
    fire.minLifeTime = 0.12;
    fire.maxLifeTime = 0.3;
    fire.emitRate = 260;
    fire.blendMode = ParticleSystem.BLENDMODE_ADD;
    fire.direction1 = new Vector3(-0.5, 0.6, -0.5);
    fire.direction2 = new Vector3(0.5, 1.2, 0.5);
    fire.minEmitPower = 0.3;
    fire.maxEmitPower = 1;
    fire.start();
    return { mesh: ball, trail, aura, fire };
  }

  update(dt: number): void {
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const f = this.flashes[i];
      f.life -= dt;
      const t = 1 - Math.max(0, f.life / f.maxLife);
      const s = f.size * (0.45 + 1.1 * Math.sqrt(t));
      f.mesh.scaling.set(s, s, s);
      f.mat.alpha = 1 - t * t;
      if (f.life <= 0) {
        f.mesh.dispose();
        f.mat.dispose();
        this.flashes.splice(i, 1);
      }
    }
    if (this.lightLife > 0) {
      this.lightLife -= dt;
      this.impactLight.intensity *= Math.exp(-dt * 18);
      if (this.lightLife <= 0) this.impactLight.intensity = 0;
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      const t = 1 - Math.max(0, r.life / r.maxLife);
      const s = 0.3 + r.maxSize * t;
      r.mesh.scaling.set(s, 0.3, s);
      r.mat.alpha = 1 - t;
      if (r.life <= 0) {
        r.mesh.dispose();
        r.mat.dispose();
        this.rings.splice(i, 1);
      }
    }
  }
}
