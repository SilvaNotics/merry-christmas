import * as THREE from 'three';
import type { EffectHotspot, ExperienceWorld, SceneHit, SceneHotspot, WorldContext, WorldShotPose } from './Experience';
import type { WishTagInput } from './utils/textures';
import { Architecture } from './sets/Architecture';
import { Skaters } from './sets/Skaters';
import { SnowGlobe } from './sets/SnowGlobe';
import { Stage } from './sets/Stage';
import { Terrain } from './sets/Terrain';
import { Weather } from './sets/Weather';
import { WishTree } from './sets/WishTree';

const SHOTS: WorldShotPose[] = [
  { position: [0.72, 2.82, 12.25], target: [0, 2.32, 0] },
  { position: [0.35, 3.08, 8.55], target: [-0.24, 2.42, -0.08] },
  { position: [2.72, 1.98, 8.65], target: [0.86, 1.52, 0.72] },
  { position: [-1.9, 2.26, 8.9], target: [-0.72, 1.78, -0.42] },
];

export class World implements ExperienceWorld {
  readonly group = new THREE.Group();
  readonly stage: Stage;
  readonly globe: SnowGlobe;
  readonly terrain: Terrain;
  readonly architecture: Architecture;
  readonly tree: WishTree;
  readonly skaters: Skaters;
  readonly weather: Weather;
  #context: WorldContext;

  constructor(context: WorldContext) {
    this.#context = context;
    this.group.name = 'WinterWindowWorld';
    this.stage = new Stage(context);
    this.globe = new SnowGlobe(context);
    this.terrain = new Terrain(context);
    this.architecture = new Architecture(context);
    this.tree = new WishTree(context);
    this.skaters = new Skaters(context);
    this.weather = new Weather(context, this.architecture.smokePoints);
    this.group.add(
      this.stage.group,
      this.globe.group,
      this.terrain.group,
      this.architecture.group,
      this.skaters.group,
      this.tree.group,
      this.weather.group,
    );
  }

  getShotPose(index: number): WorldShotPose {
    return SHOTS[index] ?? SHOTS[0];
  }

  shake(energy: number): void {
    this.weather.shake(energy);
  }

  addWishTag(input: WishTagInput, options: { highlight?: boolean; prominent?: boolean } = {}): boolean {
    return this.tree.addWishTag(input, options.highlight ?? true, options.prominent ?? true);
  }

  getLastWishPosition(): THREE.Vector3 | null {
    return this.tree.getLastWishPosition();
  }

  removeWishTag(id: string): boolean {
    return this.tree.removeWishTag(id);
  }

  getWishWorldPosition(id: string): THREE.Vector3 | null {
    return this.tree.getWishPosition(id);
  }

  windKey(): void {
    this.globe.windKey();
  }

  getHotspotWorldPosition(kind: SceneHotspot): THREE.Vector3 | null {
    if (kind === 'crystal' || kind === 'key' || kind === 'dial') {
      return this.globe.hotspotPoints[kind].clone();
    }
    if (kind === 'pond') return this.terrain.hotspotPoints.pond.clone();
    if (kind === 'fir') {
      this.tree.group.updateWorldMatrix(true, false);
      return this.tree.group.localToWorld(this.tree.hotspotCenter.clone());
    }
    return null;
  }

  handleTap(raycaster: THREE.Raycaster): SceneHit {
    // Interior pieces take priority over the enclosing glass so that the
    // crystal, key, dial, fir and pond can all answer a tap even though the
    // bell-jar target would otherwise always be hit first.
    const interior = [
      ...this.tree.getWishHitTargets(),
      ...this.globe.hitMeshes.filter((mesh) => mesh.userData.hotspot !== 'glass'),
      ...this.terrain.hotspotHits,
      ...this.tree.hotspotHits,
    ];
    const interiorHits = raycaster.intersectObjects(interior, false);
    for (const hit of interiorHits) {
      const kind = hit.object.userData.hotspot as SceneHotspot | undefined;
      if (!kind) continue;
      if (kind === 'wish') {
        const wishId = hit.object.userData.wishId;
        if (typeof wishId === 'string') return { kind: 'wish', wishId };
        continue;
      }
      return { kind };
    }
    const glass = this.globe.hitMeshes.filter((mesh) => mesh.userData.hotspot === 'glass');
    return { kind: raycaster.intersectObjects(glass, false).length > 0 ? 'glass' : 'none' };
  }

  triggerHotspot(kind: EffectHotspot): void {
    switch (kind) {
      case 'crystal':
        this.globe.triggerStarlight();
        this.tree.flare(1.25);
        this.weather.shake(0.65);
        break;
      case 'key':
        this.globe.windKey();
        break;
      case 'dial':
        this.globe.triggerDial();
        break;
      case 'fir':
        this.tree.flare(1.15);
        this.weather.shake(0.4);
        break;
      case 'pond':
        this.skaters.boost(1);
        break;
    }
  }

  update(dt: number, elapsed: number, camera: THREE.Camera): void {
    this.globe.update(dt, elapsed);
    this.terrain.update(dt, elapsed);
    this.architecture.update(dt, elapsed);
    this.tree.update(dt, elapsed);
    this.skaters.update(dt, elapsed);
    this.weather.update(dt, elapsed, camera);
  }

  audit(): Record<string, unknown> {
    const sets = {
      stage: this.stage.audit(),
      globe: this.globe.audit(),
      terrain: this.terrain.audit(),
      architecture: this.architecture.audit(),
      tree: this.tree.audit(),
      skaters: this.skaters.audit(),
      weather: this.weather.audit(),
    };
    return { sets, quality: this.#context.quality.tier };
  }
}
