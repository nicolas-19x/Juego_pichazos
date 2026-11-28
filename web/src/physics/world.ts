/**
 * Física secundaria con Havok. REGLA: la física nunca decide el combate.
 * Impactos, hitboxes y movimiento de los luchadores son de la simulación (src/sim).
 * Aquí la física da peso visual: objetos de la arena que se empujan y vuelan con los golpes,
 * escombros, capas con restricciones y un ragdoll al K.O.
 * Paso fijo de 60 Hz con acumulador (setSubTimeStep), independiente de los FPS.
 */
import {
  Color3, HavokPlugin, Mesh, MeshBuilder, Physics6DoFConstraint, PhysicsAggregate, PhysicsConstraintAxis,
  PhysicsMotionType, PhysicsShapeType, Quaternion, Scene, StandardMaterial, Vector3,
  type AbstractMesh, type PhysicsBody, type ShadowGenerator,
} from "@babylonjs/core";
import HavokPhysics from "@babylonjs/havok";
import havokWasmUrl from "@babylonjs/havok/lib/esm/HavokPhysics.wasm?url";
import type { RagdollSegment } from "../fighters/rig";

/** Grupos de colisión (máscaras de bits). */
const G = { STATIC: 1, PROP: 2, FIGHTER: 4, CAPE: 8, DEBRIS: 16, RAGDOLL: 32 } as const;

export interface PhysicsQuality {
  props: boolean;
  maxDebris: number;
  capes: boolean;
  ragdoll: boolean;
}

export const PHYSICS_QUALITY: Record<"bajo" | "medio" | "alto", PhysicsQuality> = {
  bajo: { props: true, maxDebris: 12, capes: false, ragdoll: true },
  // Capas desactivadas mientras el foco son los cuerpos y sus animaciones (se pueden reactivar aquí).
  medio: { props: true, maxDebris: 30, capes: false, ragdoll: true },
  alto: { props: true, maxDebris: 60, capes: false, ragdoll: true },
};

interface Debris {
  mesh: Mesh;
  agg: PhysicsAggregate;
  life: number;
  mat: StandardMaterial;
}

interface Proxy {
  node: Mesh;
  agg: PhysicsAggregate;
  target: Vector3;
}

interface Cape {
  anchor: Mesh;
  anchorAgg: PhysicsAggregate;
  links: { mesh: Mesh; agg: PhysicsAggregate }[];
  owner: number;
  segLen: number;
  placed: boolean;
  lastTarget: Vector3;
}

interface Ragdoll {
  parts: { mesh: Mesh; agg: PhysicsAggregate; name?: string; half?: number }[];
  sharedMaterials?: boolean;
}

/** Carga el wasm de Havok desde el propio proyecto (nunca desde el CDN). */
export async function loadHavok(): Promise<unknown> {
  const response = await fetch(havokWasmUrl);
  const wasmBinary = await response.arrayBuffer();
  return HavokPhysics({ wasmBinary });
}

export class PhysicsWorld {
  readonly plugin: HavokPlugin;
  private readonly props: { mesh: Mesh; agg: PhysicsAggregate; home: Vector3; homeRot: Quaternion }[] = [];
  private readonly debris: Debris[] = [];
  private readonly fighters: Proxy[] = [];
  private readonly projectiles = new Map<number, Proxy>();
  private readonly capes: Cape[] = [];
  private ragdoll: Ragdoll | null = null;
  private readonly debrisMats: StandardMaterial[] = [];
  /** Estadísticas para el HUD y los tests. */
  stats = { bodies: 0, debrisSpawned: 0, impulses: 0, ragdolls: 0, propMaxSpeed: 0 };

  constructor(private readonly scene: Scene, havok: unknown, private readonly shadows: ShadowGenerator | null, public quality: PhysicsQuality) {
    this.plugin = new HavokPlugin(true, havok);
    scene.enablePhysics(new Vector3(0, -9.81, 0), this.plugin);
    const engine = scene.getPhysicsEngine()!;
    engine.setSubTimeStep(1000 / 60); // paso fijo de 60 Hz con acumulador
    scene.onBeforePhysicsObservable.add(() => this.beforeStep());
  }

  /** Cámara lenta de la física (K.O.): paso de mundo más corto que el tiempo real transcurrido. */
  setTimeScale(scale: number): void {
    // HavokPlugin expone el paso fijo; mientras dura la cámara lenta se usa en lugar del delta real.
    const plugin = this.plugin as unknown as { _useDeltaForWorldStep: boolean };
    plugin._useDeltaForWorldStep = scale === 1;
    this.plugin.setTimeStep((1 / 60) * scale);
  }

  // ------------------------------------------------------------------ Construcción

  private filter(agg: PhysicsAggregate, membership: number, collide: number): void {
    agg.shape.filterMembershipMask = membership;
    agg.shape.filterCollideMask = collide;
  }

  private mat(name: string, color: Color3): StandardMaterial {
    const m = new StandardMaterial(name, this.scene);
    m.diffuseColor = color;
    m.specularColor = new Color3(0.15, 0.15, 0.15);
    return m;
  }

  /** Suelo y muro de la arena como cuerpos estáticos. El muro de física (6 m) es más alto que el visible: nada escapa de la arena. */
  buildStatic(arenaRadius: number): void {
    const ground = MeshBuilder.CreateBox("pGround", { width: arenaRadius * 2 + 8, depth: arenaRadius * 2 + 8, height: 1 }, this.scene);
    ground.position.y = -0.5;
    ground.isVisible = false;
    const gAgg = new PhysicsAggregate(ground, PhysicsShapeType.BOX, { mass: 0, friction: 0.8, restitution: 0.1 }, this.scene);
    this.filter(gAgg, G.STATIC, 0xffff);

    const segments = 32;
    const r = arenaRadius + 0.25;
    for (let i = 0; i < segments; i++) {
      const a = (i * Math.PI * 2) / segments;
      const wall = MeshBuilder.CreateBox(`pWall${i}`, { width: (2 * Math.PI * r) / segments + 0.05, height: 6, depth: 0.3 }, this.scene);
      wall.position.set(Math.sin(a) * r, 3, Math.cos(a) * r);
      wall.rotation.y = a;
      wall.isVisible = false;
      const agg = new PhysicsAggregate(wall, PhysicsShapeType.BOX, { mass: 0, friction: 0.5, restitution: 0.2 }, this.scene);
      this.filter(agg, G.STATIC, 0xffff);
    }
  }

  /** Objetos dinámicos de la arena: pilas de cajas, barriles y una torre de bloques. */
  buildProps(arenaRadius: number): void {
    if (!this.quality.props) return;
    const crateMat = this.mat("crate", new Color3(0.55, 0.42, 0.28));
    const barrelMat = this.mat("barrel", new Color3(0.45, 0.28, 0.16));
    const blockMat = this.mat("block", new Color3(0.68, 0.64, 0.56));

    const place = (mesh: Mesh, shape: PhysicsShapeType, mass: number, angle: number, radius: number, y: number, offset = Vector3.Zero()) => {
      mesh.position = new Vector3(Math.sin(angle) * radius, y, Math.cos(angle) * radius).add(offset);
      mesh.rotation.y = angle;
      mesh.rotationQuaternion = Quaternion.FromEulerAngles(0, angle, 0);
      mesh.receiveShadows = true;
      this.shadows?.addShadowCaster(mesh);
      const agg = new PhysicsAggregate(mesh, shape, { mass, friction: 0.6, restitution: 0.15 }, this.scene);
      agg.body.setLinearDamping(0.05);
      agg.body.setAngularDamping(0.1);
      this.filter(agg, G.PROP, G.STATIC | G.PROP | G.FIGHTER | G.DEBRIS | G.RAGDOLL);
      this.props.push({ mesh, agg, home: mesh.position.clone(), homeRot: mesh.rotationQuaternion.clone() });
    };

    const r = arenaRadius - 1.1;
    // Pirámide de cajas (3 + 2 + 1).
    const pyramidAngle = Math.PI * 0.25;
    const tangent = new Vector3(Math.cos(pyramidAngle), 0, -Math.sin(pyramidAngle));
    const s = 0.6;
    let n = 0;
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i < 3 - row; i++) {
        const off = tangent.scale((i - (2 - row) / 2) * (s + 0.02));
        const box = MeshBuilder.CreateBox(`crate${n++}`, { size: s }, this.scene);
        box.material = crateMat;
        place(box, PhysicsShapeType.BOX, 8, pyramidAngle, r, s / 2 + row * (s + 0.01), off);
      }
    }
    // Barriles.
    for (let i = 0; i < 4; i++) {
      const b = MeshBuilder.CreateCylinder(`barrel${i}`, { diameter: 0.55, height: 0.85, tessellation: 16 }, this.scene);
      b.material = barrelMat;
      place(b, PhysicsShapeType.CYLINDER, 12, Math.PI * 0.95 + i * 0.09, r, 0.43);
    }
    // Torre de bloques.
    for (let i = 0; i < 5; i++) {
      const blk = MeshBuilder.CreateBox(`block${i}`, { width: 0.9, height: 0.45, depth: 0.45 }, this.scene);
      blk.material = blockMat;
      place(blk, PhysicsShapeType.BOX, 10, Math.PI * 1.55, r, 0.225 + i * 0.46, Vector3.Zero());
      if (i % 2 === 1) blk.rotationQuaternion = Quaternion.FromEulerAngles(0, Math.PI * 1.55 + Math.PI / 2, 0);
    }
    // Cajas sueltas.
    for (let i = 0; i < 5; i++) {
      const box = MeshBuilder.CreateBox(`crateS${i}`, { size: 0.5 }, this.scene);
      box.material = crateMat;
      place(box, PhysicsShapeType.BOX, 5, Math.PI * (0.55 + i * 0.07), r - (i % 2) * 0.6, 0.25);
    }
    // Dos pilas pequeñas más cerca del centro: los luchadores las empujan al moverse.
    for (const [angle, rr] of [[Math.PI * 0.62, 4.6], [Math.PI * 1.78, 4.9]] as const) {
      for (let i = 0; i < 3; i++) {
        const box = MeshBuilder.CreateBox(`crateC${angle.toFixed(2)}_${i}`, { size: 0.45 }, this.scene);
        box.material = crateMat;
        const off = i < 2 ? new Vector3(Math.cos(angle) * (i - 0.5) * 0.47, 0, -Math.sin(angle) * (i - 0.5) * 0.47) : Vector3.Zero();
        place(box, PhysicsShapeType.BOX, 4, angle, rr, i < 2 ? 0.225 : 0.68, off);
      }
    }
    this.stats.bodies = this.props.length;
  }

  /** Devuelve todos los objetos a su sitio (inicio de ronda). */
  resetProps(): void {
    for (const p of this.props) {
      p.agg.body.disablePreStep = false;
      p.mesh.position.copyFrom(p.home);
      p.mesh.rotationQuaternion!.copyFrom(p.homeRot);
      p.agg.body.setLinearVelocity(Vector3.Zero());
      p.agg.body.setAngularVelocity(Vector3.Zero());
    }
    this.scene.onAfterPhysicsObservable.addOnce(() => {
      for (const p of this.props) p.agg.body.disablePreStep = true;
    });
    for (const d of this.debris.splice(0)) this.disposeDebris(d);
    this.clearRagdoll();
    for (const c of this.capes) c.placed = false;
  }

  // ------------------------------------------------------------------ Cuerpos cinemáticos que siguen a la simulación

  /** Cápsula ANIMATED que sigue al luchador: empuja objetos y escombros, pero la física no lo mueve a él. */
  addFighterProxy(radius: number, height: number): number {
    const node = MeshBuilder.CreateCapsule("fighterProxy", { radius, height }, this.scene);
    node.isVisible = false;
    node.position.y = height / 2;
    const agg = new PhysicsAggregate(node, PhysicsShapeType.CAPSULE, { mass: 80, friction: 0.4 }, this.scene);
    agg.body.setMotionType(PhysicsMotionType.ANIMATED);
    agg.body.disablePreStep = true;
    this.filter(agg, G.FIGHTER, G.PROP | G.DEBRIS | G.CAPE | G.RAGDOLL);
    this.fighters.push({ node, agg, target: node.position.clone() });
    return this.fighters.length - 1;
  }

  setFighterTarget(index: number, position: Vector3, height: number, visible: boolean): void {
    const p = this.fighters[index];
    p.target.set(position.x, visible ? position.y + height / 2 : -50, position.z);
  }

  syncProjectiles(list: { id: number; position: Vector3; radius: number }[]): void {
    const alive = new Set<number>();
    for (const pr of list) {
      alive.add(pr.id);
      let proxy = this.projectiles.get(pr.id);
      if (!proxy) {
        const node = MeshBuilder.CreateSphere("projProxy", { diameter: pr.radius * 2 }, this.scene);
        node.isVisible = false;
        node.position.copyFrom(pr.position);
        const agg = new PhysicsAggregate(node, PhysicsShapeType.SPHERE, { mass: 20 }, this.scene);
        agg.body.setMotionType(PhysicsMotionType.ANIMATED);
        agg.body.disablePreStep = true;
        this.filter(agg, G.FIGHTER, G.PROP | G.DEBRIS | G.RAGDOLL);
        proxy = { node, agg, target: pr.position.clone() };
        this.projectiles.set(pr.id, proxy);
      }
      proxy.target.copyFrom(pr.position);
    }
    for (const [id, proxy] of this.projectiles) {
      if (alive.has(id)) continue;
      proxy.agg.dispose();
      proxy.node.dispose();
      this.projectiles.delete(id);
    }
  }

  private beforeStep(): void {
    for (const p of this.fighters) p.agg.body.setTargetTransform(p.target, Quaternion.Identity());
    for (const p of this.projectiles.values()) p.agg.body.setTargetTransform(p.target, Quaternion.Identity());
    for (const c of this.capes) {
      const t = c.anchor.metadata as { target: Vector3; rot: Quaternion };
      c.anchorAgg.body.setTargetTransform(t.target, t.rot);
    }
  }

  // ------------------------------------------------------------------ Capas (cadena de cuerpos con restricciones)

  addCape(owner: number, color: Color3, width: number): void {
    if (!this.quality.capes) return;
    const mat = this.mat(`cape${owner}`, color);
    mat.backFaceCulling = false;
    const anchor = MeshBuilder.CreateBox(`capeAnchor${owner}`, { width, height: 0.05, depth: 0.05 }, this.scene);
    anchor.isVisible = false;
    anchor.metadata = { target: new Vector3(0, -50, 0), rot: Quaternion.Identity() };
    anchor.position.y = -50;
    const anchorAgg = new PhysicsAggregate(anchor, PhysicsShapeType.BOX, { mass: 1 }, this.scene);
    anchorAgg.body.setMotionType(PhysicsMotionType.ANIMATED);
    anchorAgg.body.disablePreStep = true;
    this.filter(anchorAgg, 0, 0);

    const links: Cape["links"] = [];
    const segLen = 0.22;
    let prev: PhysicsBody = anchorAgg.body;
    let prevHalf = 0.025;
    for (let i = 0; i < 5; i++) {
      const w = width * (1 - i * 0.06);
      const link = MeshBuilder.CreateBox(`cape${owner}_${i}`, { width: w, height: segLen, depth: 0.03 }, this.scene);
      link.material = mat;
      link.position.set(0, -50 - (i + 1) * segLen, 0);
      this.shadows?.addShadowCaster(link);
      const agg = new PhysicsAggregate(link, PhysicsShapeType.BOX, { mass: 0.6, friction: 0.2 }, this.scene);
      agg.body.setLinearDamping(0.6);
      agg.body.setAngularDamping(2.5);
      this.filter(agg, G.CAPE, G.STATIC);
      const joint = new Physics6DoFConstraint(
        { pivotA: new Vector3(0, -prevHalf, 0), pivotB: new Vector3(0, segLen / 2, 0), axisA: new Vector3(1, 0, 0), axisB: new Vector3(1, 0, 0), perpAxisA: new Vector3(0, 1, 0), perpAxisB: new Vector3(0, 1, 0), collision: false },
        [
          { axis: PhysicsConstraintAxis.LINEAR_DISTANCE, minLimit: 0, maxLimit: 0 },
          { axis: PhysicsConstraintAxis.ANGULAR_X, minLimit: -1.2, maxLimit: 1.2 },
          { axis: PhysicsConstraintAxis.ANGULAR_Y, minLimit: -0.15, maxLimit: 0.15 },
          { axis: PhysicsConstraintAxis.ANGULAR_Z, minLimit: -0.35, maxLimit: 0.35 },
        ],
        this.scene,
      );
      prev.addConstraint(agg.body, joint);
      links.push({ mesh: link, agg });
      prev = agg.body;
      prevHalf = segLen / 2;
    }
    this.capes.push({ anchor, anchorAgg, links, owner, segLen, placed: false, lastTarget: new Vector3(0, -50, 0) });
  }

  /** Coloca el anclaje de la capa en la espalda del luchador. */
  setCapeAnchor(owner: number, position: Vector3, facingYaw: number, visible: boolean): void {
    const c = this.capes.find((x) => x.owner === owner);
    if (!c) return;
    const t = c.anchor.metadata as { target: Vector3; rot: Quaternion };
    const target = visible ? position : new Vector3(position.x, -50, position.z);
    t.target.copyFrom(target);
    t.rot = Quaternion.FromEulerAngles(0, facingYaw, 0);
    // Si el anclaje salta (aparición, inicio de ronda), la capa se recoloca colgando: sin tirones.
    if (!c.placed || Vector3.Distance(target, c.lastTarget) > 1.5) this.teleportCape(c, target, t.rot);
    c.lastTarget.copyFrom(target);
    for (const l of c.links) l.mesh.isVisible = visible;
  }

  private teleportCape(c: Cape, at: Vector3, rot: Quaternion): void {
    c.placed = true;
    const bodies = [{ mesh: c.anchor, body: c.anchorAgg.body, y: 0 }, ...c.links.map((l, i) => ({ mesh: l.mesh, body: l.agg.body, y: -0.025 - (i + 0.5) * c.segLen }))];
    for (const b of bodies) {
      b.mesh.position.copyFrom(at.add(new Vector3(0, b.y, 0)));
      b.mesh.rotationQuaternion = rot.clone();
      b.body.disablePreStep = false;
      b.body.setLinearVelocity(Vector3.Zero());
      b.body.setAngularVelocity(Vector3.Zero());
    }
    this.scene.onAfterPhysicsObservable.addOnce(() => {
      for (const b of bodies) b.body.disablePreStep = true;
    });
  }

  /** Mallas de los objetos dinámicos (para la oclusión de cámara). */
  get propMeshes(): Mesh[] {
    return this.props.map((p) => p.mesh);
  }

  // ------------------------------------------------------------------ Impulsos y escombros

  /** Onda de choque radial sobre objetos, escombros y ragdoll. */
  radialImpulse(center: Vector3, radius: number, strength: number, upward = 0.35): void {
    this.stats.impulses++;
    const bodies: { mesh: AbstractMesh; body: PhysicsBody }[] = [
      ...this.props.map((p) => ({ mesh: p.mesh as AbstractMesh, body: p.agg.body })),
      ...this.debris.map((d) => ({ mesh: d.mesh as AbstractMesh, body: d.agg.body })),
      ...(this.ragdoll?.parts.map((p) => ({ mesh: p.mesh as AbstractMesh, body: p.agg.body })) ?? []),
    ];
    for (const { mesh, body } of bodies) {
      const pos = mesh.getAbsolutePosition();
      const delta = pos.subtract(center);
      const dist = delta.length();
      if (dist > radius) continue;
      const falloff = 1 - dist / radius;
      const dir = delta.normalizeToNew();
      dir.y = Math.max(dir.y, 0) + upward;
      dir.normalize();
      const mass = body.getMassProperties().mass ?? 1;
      body.applyImpulse(dir.scale(strength * falloff * Math.sqrt(mass)), pos);
    }
  }

  /** Escombros en impactos fuertes: cubos pequeños con física, limitados por calidad. */
  spawnDebris(point: Vector3, direction: Vector3, count: number, color: Color3, speed: number): void {
    for (let i = 0; i < count; i++) {
      if (this.debris.length >= this.quality.maxDebris) this.disposeDebris(this.debris.shift()!);
      const size = 0.06 + Math.random() * 0.08;
      const mesh = MeshBuilder.CreateBox("debris", { size }, this.scene);
      const mat = this.debrisMats.pop() ?? new StandardMaterial("debrisMat", this.scene);
      mat.diffuseColor = color;
      mat.emissiveColor = color.scale(0.6);
      mat.alpha = 1;
      mesh.material = mat;
      mesh.position.copyFrom(point);
      mesh.rotationQuaternion = Quaternion.FromEulerAngles(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      const agg = new PhysicsAggregate(mesh, PhysicsShapeType.BOX, { mass: 0.2, friction: 0.5, restitution: 0.35 }, this.scene);
      this.filter(agg, G.DEBRIS, G.STATIC | G.PROP | G.DEBRIS | G.FIGHTER | G.RAGDOLL);
      const spread = new Vector3((Math.random() - 0.5) * 1.6, Math.random() * 1.2 + 0.4, (Math.random() - 0.5) * 1.6);
      const v = direction.scale(speed * (0.6 + Math.random() * 0.6)).add(spread.scale(speed * 0.6));
      agg.body.setLinearVelocity(v);
      agg.body.setAngularVelocity(new Vector3(Math.random() * 20 - 10, Math.random() * 20 - 10, Math.random() * 20 - 10));
      this.debris.push({ mesh, agg, life: 2.5 + Math.random(), mat });
      this.stats.debrisSpawned++;
    }
  }

  private disposeDebris(d: Debris): void {
    d.agg.dispose();
    d.mesh.dispose();
    this.debrisMats.push(d.mat);
  }

  // ------------------------------------------------------------------ Ragdoll del K.O.

  /**
   * Ragdoll de 10 piezas con restricciones 6DOF y límites angulares propios
   * (la doc. recomienda 6DOF porque los límites del Ragdoll estándar no llegan a la restricción).
   */
  spawnRagdoll(position: Vector3, yaw: number, height: number, color: Color3, impulseDir: Vector3, strength: number): void {
    if (!this.quality.ragdoll) return;
    this.clearRagdoll();
    const mat = this.mat("ragdoll", color);
    const s = height / 1.8;
    const rot = Quaternion.FromEulerAngles(0, yaw, 0);
    const local = (x: number, y: number, z: number) => position.add(new Vector3(x * s, y * s, z * s).rotateByQuaternionToRef(rot, new Vector3()));
    const parts: Ragdoll["parts"] = [];
    const make = (name: string, w: number, h: number, d: number, at: Vector3, mass: number) => {
      const m = MeshBuilder.CreateBox(name, { width: w * s, height: h * s, depth: d * s }, this.scene);
      m.material = mat;
      m.position.copyFrom(at);
      m.rotationQuaternion = rot.clone();
      this.shadows?.addShadowCaster(m);
      const agg = new PhysicsAggregate(m, PhysicsShapeType.BOX, { mass, friction: 0.7, restitution: 0.05 }, this.scene);
      agg.body.setLinearDamping(0.1);
      agg.body.setAngularDamping(0.6);
      this.filter(agg, G.RAGDOLL, G.STATIC | G.PROP | G.DEBRIS | G.FIGHTER);
      parts.push({ mesh: m, agg });
      return agg.body;
    };
    const pelvis = make("rdPelvis", 0.38, 0.22, 0.22, local(0, 0.95, 0), 12);
    const chest = make("rdChest", 0.46, 0.45, 0.26, local(0, 1.32, 0), 18);
    const head = make("rdHead", 0.24, 0.26, 0.24, local(0, 1.7, 0), 5);
    const armL = make("rdArmL", 0.12, 0.6, 0.12, local(-0.32, 1.25, 0), 4);
    const armR = make("rdArmR", 0.12, 0.6, 0.12, local(0.32, 1.25, 0), 4);
    const thighL = make("rdThighL", 0.16, 0.45, 0.16, local(-0.11, 0.62, 0), 8);
    const thighR = make("rdThighR", 0.16, 0.45, 0.16, local(0.11, 0.62, 0), 8);
    const shinL = make("rdShinL", 0.13, 0.45, 0.13, local(-0.11, 0.2, 0), 5);
    const shinR = make("rdShinR", 0.13, 0.45, 0.13, local(0.11, 0.2, 0), 5);

    const joint = (a: PhysicsBody, b: PhysicsBody, pivotA: Vector3, pivotB: Vector3, lim: [number, number, number]) => {
      const c = new Physics6DoFConstraint(
        { pivotA: pivotA.scale(s), pivotB: pivotB.scale(s), axisA: new Vector3(1, 0, 0), axisB: new Vector3(1, 0, 0), perpAxisA: new Vector3(0, 1, 0), perpAxisB: new Vector3(0, 1, 0), collision: false },
        [
          { axis: PhysicsConstraintAxis.LINEAR_DISTANCE, minLimit: 0, maxLimit: 0 },
          { axis: PhysicsConstraintAxis.ANGULAR_X, minLimit: -lim[0], maxLimit: lim[0] },
          { axis: PhysicsConstraintAxis.ANGULAR_Y, minLimit: -lim[1], maxLimit: lim[1] },
          { axis: PhysicsConstraintAxis.ANGULAR_Z, minLimit: -lim[2], maxLimit: lim[2] },
        ],
        this.scene,
      );
      a.addConstraint(b, c);
    };
    joint(pelvis, chest, new Vector3(0, 0.11, 0), new Vector3(0, -0.225, 0), [0.5, 0.3, 0.3]);
    joint(chest, head, new Vector3(0, 0.225, 0), new Vector3(0, -0.13, 0), [0.6, 0.6, 0.4]);
    joint(chest, armL, new Vector3(-0.25, 0.18, 0), new Vector3(0.0, 0.3, 0), [1.4, 0.6, 1.4]);
    joint(chest, armR, new Vector3(0.25, 0.18, 0), new Vector3(0.0, 0.3, 0), [1.4, 0.6, 1.4]);
    joint(pelvis, thighL, new Vector3(-0.11, -0.11, 0), new Vector3(0, 0.225, 0), [1.2, 0.3, 0.5]);
    joint(pelvis, thighR, new Vector3(0.11, -0.11, 0), new Vector3(0, 0.225, 0), [1.2, 0.3, 0.5]);
    joint(thighL, shinL, new Vector3(0, -0.225, 0), new Vector3(0, 0.225, 0), [1.3, 0.05, 0.05]);
    joint(thighR, shinR, new Vector3(0, -0.225, 0), new Vector3(0, 0.225, 0), [1.3, 0.05, 0.05]);

    const dir = impulseDir.normalizeToNew();
    dir.y = 0.55;
    dir.normalize();
    chest.applyImpulse(dir.scale(strength * 18), chest.transformNode.getAbsolutePosition());
    pelvis.applyImpulse(dir.scale(strength * 10), pelvis.transformNode.getAbsolutePosition());
    head.applyImpulse(dir.scale(strength * 3), head.transformNode.getAbsolutePosition());
    this.ragdoll = { parts };
    this.stats.ragdolls++;
  }

  /**
   * Ragdoll construido desde la pose actual del cuerpo humanoide: cada pieza (cápsula) aparece donde
   * estaba el miembro animado y las articulaciones se unen en los mismos puntos. Así no hay salto
   * entre la animación y la física.
   */
  spawnRagdollFromSegments(segs: RagdollSegment[], materials: StandardMaterial[], impulseDir: Vector3, strength: number, invisible = false): void {
    if (!this.quality.ragdoll) return;
    this.clearRagdoll();
    const parts: Ragdoll["parts"] = [];
    const bodies = new Map<string, { body: PhysicsBody; mesh: Mesh }>();
    const matFor = (name: string): StandardMaterial => {
      const pick = (key: string) => materials.find((m) => m.name === key) ?? materials[0];
      if (name.startsWith("head")) return pick("skin");
      if (name.startsWith("foreArm")) return pick("skin");
      if (name.startsWith("thigh") || name.startsWith("shin")) return pick("suit2");
      return pick("suit");
    };
    for (const s of segs) {
      const dir = s.b.subtract(s.a);
      const length = Math.max(0.05, dir.length());
      const m = MeshBuilder.CreateCapsule(`rd_${s.name}`, { height: length + s.radius * 2, radius: s.radius, tessellation: 12 }, this.scene);
      m.material = matFor(s.name);
      m.position.copyFrom(s.a.add(s.b).scale(0.5));
      m.rotationQuaternion = new Quaternion();
      Quaternion.FromUnitVectorsToRef(Vector3.Up(), dir.scale(1 / length), m.rotationQuaternion);
      m.computeWorldMatrix(true);
      // Invisible: un cuerpo con piel sigue a las piezas (ver ragdollSegmentEnds).
      if (invisible) m.isVisible = false;
      else this.shadows?.addShadowCaster(m);
      const agg = new PhysicsAggregate(m, PhysicsShapeType.CAPSULE, { mass: s.mass, friction: 0.7, restitution: 0.05 }, this.scene);
      agg.body.setLinearDamping(0.1);
      agg.body.setAngularDamping(0.8);
      this.filter(agg, G.RAGDOLL, G.STATIC | G.PROP | G.DEBRIS);
      parts.push({ mesh: m, agg, name: s.name, half: length / 2 });
      bodies.set(s.name, { body: agg.body, mesh: m });
    }
    const seg = (n: string) => segs.find((x) => x.name === n)!;
    const link = (a: string, b: string, at: Vector3, lim: [number, number, number]) => {
      const A = bodies.get(a);
      const B = bodies.get(b);
      if (!A || !B) return;
      const pivotA = Vector3.TransformCoordinates(at, A.mesh.getWorldMatrix().clone().invert());
      const pivotB = Vector3.TransformCoordinates(at, B.mesh.getWorldMatrix().clone().invert());
      const c = new Physics6DoFConstraint(
        { pivotA, pivotB, axisA: new Vector3(1, 0, 0), axisB: new Vector3(1, 0, 0), perpAxisA: new Vector3(0, 1, 0), perpAxisB: new Vector3(0, 1, 0), collision: false },
        [
          { axis: PhysicsConstraintAxis.LINEAR_DISTANCE, minLimit: 0, maxLimit: 0 },
          { axis: PhysicsConstraintAxis.ANGULAR_X, minLimit: -lim[0], maxLimit: lim[0] },
          { axis: PhysicsConstraintAxis.ANGULAR_Y, minLimit: -lim[1], maxLimit: lim[1] },
          { axis: PhysicsConstraintAxis.ANGULAR_Z, minLimit: -lim[2], maxLimit: lim[2] },
        ],
        this.scene,
      );
      A.body.addConstraint(B.body, c);
    };
    link("pelvis", "chest", seg("chest").a, [0.5, 0.4, 0.4]);
    link("chest", "head", seg("head").a, [0.7, 0.7, 0.5]);
    link("chest", "upperArmL", seg("upperArmL").a, [1.5, 1.0, 1.5]);
    link("chest", "upperArmR", seg("upperArmR").a, [1.5, 1.0, 1.5]);
    link("upperArmL", "foreArmL", seg("foreArmL").a, [1.4, 0.2, 0.3]);
    link("upperArmR", "foreArmR", seg("foreArmR").a, [1.4, 0.2, 0.3]);
    link("pelvis", "thighL", seg("thighL").a, [1.3, 0.4, 0.6]);
    link("pelvis", "thighR", seg("thighR").a, [1.3, 0.4, 0.6]);
    link("thighL", "shinL", seg("shinL").a, [1.3, 0.05, 0.05]);
    link("thighR", "shinR", seg("shinR").a, [1.3, 0.05, 0.05]);

    const dir = impulseDir.normalizeToNew();
    dir.y = 0.5;
    dir.normalize();
    for (const [name, k] of [["chest", 16], ["pelvis", 9], ["head", 3]] as const) {
      const b = bodies.get(name);
      if (b) b.body.applyImpulse(dir.scale(strength * k), b.mesh.getAbsolutePosition());
    }
    this.ragdoll = { parts, sharedMaterials: true };
    this.stats.ragdolls++;
  }

  clearRagdoll(): void {
    if (!this.ragdoll) return;
    for (const p of this.ragdoll.parts) {
      p.agg.dispose();
      p.mesh.dispose();
    }
    this.ragdoll = null;
  }

  /** Extremos actuales (mundo) de cada pieza del ragdoll creado a partir de segmentos. */
  ragdollSegmentEnds(): Map<string, { a: Vector3; b: Vector3 }> | null {
    if (!this.ragdoll) return null;
    const out = new Map<string, { a: Vector3; b: Vector3 }>();
    for (const p of this.ragdoll.parts) {
      if (!p.name || p.half === undefined) return null;
      const wm = p.mesh.computeWorldMatrix(true);
      out.set(p.name, { a: Vector3.TransformCoordinates(new Vector3(0, -p.half, 0), wm), b: Vector3.TransformCoordinates(new Vector3(0, p.half, 0), wm) });
    }
    return out;
  }

  get hasRagdoll(): boolean {
    return this.ragdoll !== null;
  }

  // ------------------------------------------------------------------ Por frame

  update(dt: number): void {
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i];
      d.life -= dt;
      if (d.life < 0.6) d.mat.alpha = Math.max(0, d.life / 0.6);
      if (d.life <= 0) {
        this.disposeDebris(d);
        this.debris.splice(i, 1);
      }
    }
    let max = 0;
    const v = new Vector3();
    for (const p of this.props) {
      p.agg.body.getLinearVelocityToRef(v);
      max = Math.max(max, v.length());
    }
    this.stats.propMaxSpeed = Math.max(this.stats.propMaxSpeed * 0.98, max);
  }

  /** Número de objetos desplazados más de `min` metros de su posición inicial. */
  propsDisplaced(min = 0.3): number {
    return this.props.filter((p) => Vector3.Distance(p.mesh.position, p.home) > min).length;
  }

  get activeDebris(): number {
    return this.debris.length;
  }
}
