import * as THREE from 'three';
import type { ExperienceWorld, WorldContext, WorldShotPose } from './Experience';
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

  addWishTag(input: WishTagInput): boolean {
    return this.tree.addWishTag(input);
  }

  handleTap(raycaster: THREE.Raycaster): 'shake' | 'none' {
    const hits = raycaster.intersectObjects(this.globe.hitMeshes, false);
    return hits.length > 0 ? 'shake' : 'none';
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

declare module './Experience' {
  interface ExperienceWorld {
    addWishTag?(input: WishTagInput): boolean;
  }
}
