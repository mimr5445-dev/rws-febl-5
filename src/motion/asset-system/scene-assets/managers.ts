import * as THREE from "three";
import { AssetError } from "../asset-errors";
import type { AssetLoader } from "../asset-loader";
import { CharacterLoader } from "../characters/character-loader";
import { CharacterManager } from "../characters/character-manager";
import { AnimationLoader } from "../animations/animation-loader";
import type { AssetRecord } from "../asset-types";
import { ENVIRONMENT_ASSET_IDS, PROP_ASSET_IDS, VEHICLE_ASSET_IDS, type EnvironmentComposition, type EnvironmentModelId, type PropModelId, type SceneModelInstance, type VehicleModelId } from "./types";
import { SceneModelPool } from "./model-pool";

export interface SceneAssetStatus { status: "missing" | "verified" | "invalid"; reason?: string }
function requireKnown(id: string, roster: readonly string[], type: string): void {
  if (!roster.includes(id)) throw new AssetError({ code: "ASSET_NOT_FOUND", reason: `${type} id is not present in the existing project catalog`, asset: { id } });
}

class TypedModelLoader<TId extends string> {
  constructor(protected readonly pool: SceneModelPool, private readonly type: "vehicle" | "environment" | "prop", private readonly ids: readonly string[]) {}
  inspect(id: TId) { requireKnown(id, this.ids, this.type); return this.pool.inspect(id, this.type); }
  status(id: TId) { requireKnown(id, this.ids, this.type); return this.pool.status(id, this.type); }
  acquire(id: TId) { requireKnown(id, this.ids, this.type); return this.pool.acquire(id, this.type); }
}

export class VehicleLoader extends TypedModelLoader<VehicleModelId> {
  constructor(pool: SceneModelPool) { super(pool, "vehicle", VEHICLE_ASSET_IDS); }
}
export class PropLoader extends TypedModelLoader<PropModelId> {
  constructor(pool: SceneModelPool) { super(pool, "prop", PROP_ASSET_IDS); }
}

export class EnvironmentLoader extends TypedModelLoader<EnvironmentModelId> {
  constructor(pool: SceneModelPool) { super(pool, "environment", ENVIRONMENT_ASSET_IDS); }
  async acquireCompositionAsset(id: string): Promise<SceneModelInstance> {
    const asset = await this.pool.findRecord(id);
    if (asset.type !== "environment" && asset.type !== "prop") throw new AssetError({ code: "ASSET_FORMAT_INVALID", reason: `environment component must be environment or prop, received ${asset.type}`, asset });
    return this.pool.acquire(id, asset.type);
  }
  async inspectComposition(id: EnvironmentModelId): Promise<EnvironmentComposition> {
    const summary = await this.inspect(id);
    const composition = summary.composition;
    const placementIds = (composition.placements ?? []).map((placement) => placement.asset_id);
    const groups: [string[], string[]][] = [
      [[...(composition.ground_asset_id ? [composition.ground_asset_id] : [])], ["environment", "prop"]],
      [composition.building_asset_ids ?? [], ["environment", "prop"]],
      [composition.prop_asset_ids ?? [], ["prop"]],
      [composition.collision_asset_ids ?? [], ["environment", "prop", "vehicle"]],
      [placementIds, ["environment", "prop"]],
    ];
    for (const [ids, allowedTypes] of groups) for (const assetId of ids) {
      const asset = await this.pool.findRecord(assetId);
      if (!allowedTypes.includes(asset.type)) throw new AssetError({ code: "ASSET_FORMAT_INVALID", reason: `environment composition reference ${assetId} has unsupported type ${asset.type}`, asset });
    }
    return composition;
  }
}

export interface VehicleMotionCommand {
  /** Positive advances along the asset's declared forward axis; negative reverses. */
  linearSpeed?: number;
  /** Positive turns the root left around world up, in radians per second. */
  turnRate?: number;
  steering?: number;
  rotorSpeed?: number;
  trackSpeed?: number;
  doorsOpen?: boolean;
  /** Timeline-driven animation weight in [0, 1]. */
  weight?: number;
}

/** Controls only manifest-named, real nodes. No wheels, doors or rotors are synthesized. */
export class VehicleInstance {
  readonly id: string;
  readonly root: THREE.Group;
  private released = false;
  private elapsed = 0;
  private readonly nodeGroups = new Map<string, THREE.Object3D[]>();
  private readonly initialRotations = new WeakMap<THREE.Object3D, THREE.Euler>();
  constructor(readonly model: SceneModelInstance) {
    this.id = model.instanceId;
    this.root = model.root;
    const parts = model.parts;
    for (const [group, names] of Object.entries(parts)) {
      if (!Array.isArray(names)) continue;
      this.nodeGroups.set(group, names.map((name) => {
        const node = this.root.getObjectByName(name);
        if (!node) throw new AssetError({ code: "ASSET_FORMAT_INVALID", reason: `manifest parts.${group} references absent node "${name}"`, asset: model.asset });
        this.initialRotations.set(node, node.rotation.clone());
        return node;
      }));
    }
  }
  update(dt: number, command: VehicleMotionCommand = {}, timelineTimeSec?: number): void {
    if (this.released) throw new AssetError({ code: "ASSET_LOAD_FAILED", reason: "vehicle instance has been released", asset: this.model.asset });
    const step = Math.max(0, Math.min(dt, 0.25));
    const weight = THREE.MathUtils.clamp(command.weight ?? 1, 0, 1);
    const speed = (command.linearSpeed ?? 0) * weight;
    this.elapsed = timelineTimeSec ?? this.elapsed + step;
    const controls = this.model.asset.controls;
    if (controls?.forward_axis) {
      const forward = new THREE.Vector3(...controls.forward_axis).normalize().applyQuaternion(this.root.quaternion);
      this.root.position.addScaledVector(forward, speed * step);
    }
    if (controls?.turn_axis && command.turnRate) this.root.rotateOnAxis(new THREE.Vector3(...controls.turn_axis).normalize(), command.turnRate * step * weight);
    const animateAxis = (group: string, axis: [number, number, number] | undefined, radians: number) => {
      if (!axis) return;
      for (const node of this.nodeGroups.get(group) ?? []) {
        const base = this.initialRotations.get(node)!;
        node.rotation.set(base.x + axis[0] * radians, base.y + axis[1] * radians, base.z + axis[2] * radians);
      }
    };
    animateAxis("steering", controls?.steering_axis, (command.steering ?? 0) * weight);
    animateAxis("wheels", controls?.wheel_axis, controls?.wheel_radius ? speed * step / (controls.wheel_radius * (this.model.asset.scale ?? 1)) : 0);
    animateAxis("tracks", controls?.track_axis, (command.trackSpeed ?? speed) * step);
    animateAxis("rotors", controls?.rotor_axis, (command.rotorSpeed ?? 0) * step);
    animateAxis("doors", controls?.door_axis, command.doorsOpen ? (controls?.door_open_radians ?? 0) * weight : 0);
    this.root.updateMatrixWorld(true);
  }
  get bounds(): THREE.Box3 { return new THREE.Box3().setFromObject(this.root); }
  release(): void { if (this.released) return; this.released = true; this.model.release(); }
}

export class VehicleManager {
  constructor(private readonly loader: VehicleLoader) {}
  async spawn(id: VehicleModelId): Promise<VehicleInstance> { return new VehicleInstance(await this.loader.acquire(id)); }
  async status(id: VehicleModelId): Promise<SceneAssetStatus> {
    const state = await this.loader.status(id);
    return state.status === "verified" ? { status: "verified" } : { status: state.status, reason: state.error };
  }
}

export interface PropPlacement { position?: [number, number, number]; rotation?: [number, number, number]; scale?: number | [number, number, number] }
export class PropInstance {
  readonly id: string;
  readonly root: THREE.Group;
  private released = false;
  private readonly basePosition: THREE.Vector3;
  private readonly baseRotation: THREE.Euler;
  private readonly baseScale: THREE.Vector3;
  intact = true;
  constructor(readonly model: SceneModelInstance, placement: PropPlacement = {}) {
    this.id = model.instanceId;
    this.root = model.root;
    this.basePosition = this.root.position.clone();
    this.baseRotation = this.root.rotation.clone();
    this.baseScale = this.root.scale.clone();
    this.setTransform(placement);
  }
  setTransform(placement: PropPlacement): void {
    this.root.position.copy(this.basePosition);
    if (placement.position) this.root.position.add(new THREE.Vector3(...placement.position));
    this.root.rotation.copy(this.baseRotation);
    if (placement.rotation) { this.root.rotation.x += placement.rotation[0]; this.root.rotation.y += placement.rotation[1]; this.root.rotation.z += placement.rotation[2]; }
    this.root.scale.copy(this.baseScale);
    if (typeof placement.scale === "number") this.root.scale.multiplyScalar(placement.scale);
    else if (placement.scale) this.root.scale.multiply(new THREE.Vector3(...placement.scale));
  }
  setIntact(intact: boolean): void { this.intact = intact; this.root.visible = intact; }
  setInteractivePartVisible(nodeName: string, visible: boolean): void {
    if (!(this.model.parts.interactive ?? []).includes(nodeName)) throw new AssetError({ code: "ASSET_SCHEMA_INVALID", reason: `node "${nodeName}" is not registered in parts.interactive`, asset: this.model.asset });
    const node = this.root.getObjectByName(nodeName);
    if (!node) throw new AssetError({ code: "ASSET_FORMAT_INVALID", reason: `interactive node "${nodeName}" is absent`, asset: this.model.asset });
    node.visible = visible;
  }
  release(): void { if (this.released) return; this.released = true; this.model.release(); }
}
export class PropManager {
  constructor(private readonly loader: PropLoader) {}
  async spawn(id: PropModelId, placement: PropPlacement = {}): Promise<PropInstance> { return new PropInstance(await this.loader.acquire(id), placement); }
  async spawnMany(items: { id: PropModelId; placement?: PropPlacement }[]): Promise<PropInstance[]> {
    const result: PropInstance[] = [];
    try { for (const item of items) result.push(await this.spawn(item.id, item.placement)); return result; }
    catch (error) { result.forEach((instance) => instance.release()); throw error; }
  }
  async status(id: PropModelId): Promise<SceneAssetStatus> {
    const state = await this.loader.status(id);
    return state.status === "verified" ? { status: "verified" } : { status: state.status, reason: state.error };
  }
}

export class EnvironmentInstance {
  readonly id: string;
  readonly root: THREE.Group;
  readonly composition: EnvironmentComposition;
  private released = false;
  constructor(readonly model: SceneModelInstance, private readonly components: SceneModelInstance[] = []) {
    this.id = model.instanceId;
    this.root = model.root;
    this.composition = model.asset.composition ?? {};
  }
  characterSpawn(name: string): THREE.Vector3 | undefined {
    const point = this.composition.character_spawn_points?.find((entry) => entry.name === name);
    return point ? new THREE.Vector3(...point.position) : undefined;
  }
  vehicleSpawn(name: string): THREE.Vector3 | undefined {
    const point = this.composition.vehicle_spawn_points?.find((entry) => entry.name === name);
    return point ? new THREE.Vector3(...point.position) : undefined;
  }
  get bounds(): THREE.Box3 {
    const configured = this.composition.bounds;
    if (!configured) return new THREE.Box3().setFromObject(this.root);
    this.root.updateMatrixWorld(true);
    return new THREE.Box3(new THREE.Vector3(...configured.min), new THREE.Vector3(...configured.max)).applyMatrix4(this.root.matrixWorld);
  }
  release(): void {
    if (this.released) return;
    this.released = true;
    for (const component of this.components) { this.root.remove(component.root); component.release(); }
    this.model.release();
  }
}
export class EnvironmentManager {
  constructor(private readonly loader: EnvironmentLoader) {}
  async load(id: EnvironmentModelId): Promise<EnvironmentInstance> {
    const composition = await this.loader.inspectComposition(id);
    const model = await this.loader.acquire(id);
    const components: SceneModelInstance[] = [];
    try {
      for (const placement of composition.placements ?? []) {
        const component = await this.loader.acquireCompositionAsset(placement.asset_id);
        component.root.position.add(new THREE.Vector3(...placement.position));
        if (placement.rotation) { component.root.rotation.x += placement.rotation[0]; component.root.rotation.y += placement.rotation[1]; component.root.rotation.z += placement.rotation[2]; }
        if (typeof placement.scale === "number") component.root.scale.multiplyScalar(placement.scale);
        else if (placement.scale) component.root.scale.multiply(new THREE.Vector3(...placement.scale));
        model.root.add(component.root);
        components.push(component);
      }
      return new EnvironmentInstance(model, components);
    } catch (error) {
      components.forEach((component) => { model.root.remove(component.root); component.release(); });
      model.release();
      throw error;
    }
  }
  async status(id: EnvironmentModelId): Promise<SceneAssetStatus> {
    try { await this.loader.inspectComposition(id); return { status: "verified" }; }
    catch (error) { return { status: error instanceof AssetError && error.code === "ASSET_NOT_FOUND" ? "missing" : "invalid", reason: error instanceof Error ? error.message : String(error) }; }
  }
}

/** Coarse world-AABB collision utility. It never invents colliders; bounds come from loaded geometry/config. */
export class CollisionManager {
  private colliders = new Map<string, THREE.Box3>();
  register(id: string, object: THREE.Object3D, configuredBounds?: { min: [number, number, number]; max: [number, number, number] }): THREE.Box3 {
    object.updateMatrixWorld(true);
    if (configuredBounds) {
      const valid = [...configuredBounds.min, ...configuredBounds.max].every(Number.isFinite)
        && configuredBounds.min.every((value, index) => value < configuredBounds.max[index]);
      if (!valid) throw new AssetError({ code: "ASSET_FORMAT_INVALID", reason: "configured collision bounds must be finite and non-empty", asset: { id } });
    }
    const worldBounds = configuredBounds
      ? new THREE.Box3(new THREE.Vector3(...configuredBounds.min), new THREE.Vector3(...configuredBounds.max)).applyMatrix4(object.matrixWorld)
      : new THREE.Box3().setFromObject(object);
    if (worldBounds.isEmpty() || [...worldBounds.min.toArray(), ...worldBounds.max.toArray()].some((value) => !Number.isFinite(value))) throw new AssetError({ code: "ASSET_FORMAT_INVALID", reason: "cannot register collision bounds from an empty or non-finite model", asset: { id } });
    this.colliders.set(id, worldBounds.clone());
    return worldBounds;
  }
  unregister(id: string): void { this.colliders.delete(id); }
  intersects(a: string, b: string): boolean {
    const first = this.colliders.get(a), second = this.colliders.get(b);
    if (!first || !second) throw new AssetError({ code: "ASSET_NOT_FOUND", reason: `collision bounds not registered for ${!first ? a : b}`, asset: { id: !first ? a : b } });
    return first.intersectsBox(second);
  }
  clear(): void { this.colliders.clear(); }
}

export class MaterialManager {
  constructor(private readonly pool: SceneModelPool) {}
  async inspect(id: string, type: "vehicle" | "environment" | "prop") {
    const result = await this.pool.inspect(id, type);
    return result.materials;
  }
}

/** One shared pool is important: concurrent vehicle/environment/prop users share one AssetLoader and GPU lifetime. */
export function createSceneAssetManagers(assets: AssetLoader) {
  const pool = new SceneModelPool(assets);
  const vehicles = new VehicleLoader(pool);
  const environments = new EnvironmentLoader(pool);
  const props = new PropLoader(pool);
  const characterLoader = new CharacterLoader(assets);
  const characterManager = new CharacterManager(characterLoader);
  const animationLoader = new AnimationLoader(assets);
  return {
    pool, vehicleLoader: vehicles, vehicleManager: new VehicleManager(vehicles),
    environmentLoader: environments, environmentManager: new EnvironmentManager(environments),
    propLoader: props, propManager: new PropManager(props), materialManager: new MaterialManager(pool),
    collisionManager: new CollisionManager(),
    // Stage-3 loaders/managers share this same central AssetLoader; AnimationManager is instantiated per character instance.
    characterLoader, characterManager, animationLoader,
  };
}
