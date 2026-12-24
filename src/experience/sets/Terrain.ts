import * as THREE from 'three';
import type { WorldContext } from '../Experience';
import { GLOBE } from './SnowGlobe';
import { clamp, fbm2, lerp, mulberry32, smoothstep, TAU } from '../utils/math';
import { createRibbonGeometry, mergeStaticMeshes, roundedBox } from '../utils/geometry';

export const FLOOR_Y = GLOBE.interiorY + 0.01;
export const TOWN_RADIUS = 2.77;

export interface FlatSpot {
  x: number;
  z: number;
  r: number;
  y?: number;
}

export const TREE_POS = { x: -0.42, z: -0.15 } as const;
export const CHAPEL_POS = { x: -1.72, z: -0.78 } as const;
export const HOUSE_SPOTS = {
  confiserie: { x: 0.72, z: -1.22, rot: 0.12 },
  horlogerie: { x: 1.62, z: -0.45, rot: 0.5 },
  librairie: { x: 0.12, z: -1.86, rot: -0.08 },
  chocolat: { x: -1.42, z: 0.82, rot: -0.3 },
} as const;
export const POND = { x: 0.95, z: 0.88, rx: 0.92, rz: 0.58, rot: -0.2, y: FLOOR_Y + 0.032 } as const;

const PATH_POINTS: Array<[number, number]> = [
  [0.05, 2.5],
  [-0.55, 2.08],
  [-0.64, 1.62],
  [-0.26, 1.22],
  [-0.34, 0.72],
  [-0.42, 0.34],
];

const FLAT_SPOTS: FlatSpot[] = [
  { x: CHAPEL_POS.x, z: CHAPEL_POS.z, r: 0.48, y: FLOOR_Y + 0.03 },
  { x: HOUSE_SPOTS.confiserie.x, z: HOUSE_SPOTS.confiserie.z, r: 0.43, y: FLOOR_Y + 0.04 },
  { x: HOUSE_SPOTS.horlogerie.x, z: HOUSE_SPOTS.horlogerie.z, r: 0.4, y: FLOOR_Y + 0.04 },
  { x: HOUSE_SPOTS.librairie.x, z: HOUSE_SPOTS.librairie.z, r: 0.37, y: FLOOR_Y + 0.045 },
  { x: HOUSE_SPOTS.chocolat.x, z: HOUSE_SPOTS.chocolat.z, r: 0.36, y: FLOOR_Y + 0.04 },
  { x: TREE_POS.x, z: TREE_POS.z, r: 0.58, y: FLOOR_Y + 0.055 },
];

function pointSegmentDistance(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const vx = bx - ax;
  const vz = bz - az;
  const t = clamp(((px - ax) * vx + (pz - az) * vz) / (vx * vx + vz * vz || 1), 0, 1);
  return Math.hypot(px - (ax + vx * t), pz - (az + vz * t));
}

function pathDistance(x: number, z: number): number {
  let best = 999;
  for (let i = 0; i < PATH_POINTS.length - 1; i += 1) {
    const [ax, az] = PATH_POINTS[i];
    const [bx, bz] = PATH_POINTS[i + 1];
    best = Math.min(best, pointSegmentDistance(x, z, ax, az, bx, bz));
  }
  return best;
}

export function pondValue(x: number, z: number): number {
  const dx = x - POND.x;
  const dz = z - POND.z;
  const c = Math.cos(POND.rot);
  const s = Math.sin(POND.rot);
  const u = (dx * c + dz * s) / POND.rx;
  const v = (-dx * s + dz * c) / POND.rz;
  return Math.hypot(u, v);
}

export function terrainHeightAt(x: number, z: number): number {
  const r = Math.hypot(x, z);
  let h = FLOOR_Y + (fbm2(x * 0.95 + 13.2, z * 0.95 + 5.4, 17, 4) - 0.5) * 0.16;
  h += (fbm2(x * 3.5 + 1.3, z * 3.5 + 9.1, 53, 2) - 0.5) * 0.04;
  h += smoothstep(2.12, 2.78, r) * 0.2;
  h += Math.sin(Math.atan2(z, x) * 3 + 0.6) * smoothstep(1.8, 2.7, r) * 0.045;

  for (const spot of FLAT_SPOTS) {
    const d = Math.hypot(x - spot.x, z - spot.z);
    const target = spot.y ?? FLOOR_Y + 0.045;
    h = lerp(target, h, smoothstep(spot.r * 0.68, spot.r * 1.32, d));
  }

  const pDist = pathDistance(x, z);
  h = lerp(FLOOR_Y + 0.05, h, smoothstep(0.2, 0.5, pDist));

  const pv = pondValue(x, z);
  if (pv < 1.35) {
    h = lerp(FLOOR_Y + 0.012, h, smoothstep(0.86, 1.28, pv));
  }

  // Gentle bank around the pond so the ice sits in a hollow, not on a flat disc.
  if (pv >= 0.82 && pv < 1.45) {
    const bank = Math.sin(clamp((pv - 0.82) / 0.63, 0, 1) * Math.PI) * 0.025;
    h += bank;
  }
  return h;
}

function createPolarTerrainGeometry(radius: number, rings: number, sectors: number): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  // Center point
  positions.push(0, terrainHeightAt(0, 0), 0);
  uvs.push(0.5, 0.5);
  for (let ring = 1; ring <= rings; ring += 1) {
    const t = ring / rings;
    const r = Math.sqrt(t) * radius;
    for (let sector = 0; sector < sectors; sector += 1) {
      const a = (sector / sectors) * TAU;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      positions.push(x, terrainHeightAt(x, z), z);
      uvs.push(x / radius * 0.5 + 0.5, z / radius * 0.5 + 0.5);
    }
  }
  // Center fan
  for (let s = 0; s < sectors; s += 1) {
    const next = (s + 1) % sectors;
    indices.push(0, 1 + next, 1 + s);
  }
  // Quads between rings
  for (let ring = 1; ring < rings; ring += 1) {
    const start = 1 + (ring - 1) * sectors;
    const nextStart = start + sectors;
    for (let s = 0; s < sectors; s += 1) {
      const n = (s + 1) % sectors;
      const a = start + s;
      const b = nextStart + s;
      const c = nextStart + n;
      const d = start + n;
      indices.push(a, d, b, b, d, c);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function createLampPost(
  context: WorldContext,
  glowMaterial: THREE.SpriteMaterial,
  poolMaterial: THREE.Material,
  withLight: boolean,
): THREE.Group {
  const { materials } = context;
  const lamp = new THREE.Group();
  lamp.name = 'victorian-lamp';

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.085, 0.075, 12), materials.iron);
  base.position.y = 0.037;
  const baseStep = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.055, 12), materials.ironSoft);
  baseStep.position.y = 0.095;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.026, 0.58, 10), materials.iron);
  pole.position.y = 0.4;
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.012, 6, 18), materials.brassAged);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.29;
  const poleTop = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), materials.brassAged);
  poleTop.position.y = 0.7;

  const armCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.66, 0),
    new THREE.Vector3(0.06, 0.73, 0),
    new THREE.Vector3(0.15, 0.72, 0),
    new THREE.Vector3(0.2, 0.68, 0),
  ]);
  const arm = new THREE.Mesh(new THREE.TubeGeometry(armCurve, 18, 0.012, 6, false), materials.iron);
  const scroll = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.012, 6, 20, Math.PI * 1.35), materials.iron);
  scroll.position.set(0.11, 0.68, 0);
  scroll.rotation.z = 0.25;

  const hanger = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.06, 6), materials.iron);
  hanger.position.set(0.2, 0.645, 0);
  const lanternY = 0.52;
  const lanternCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.06, 0.13, 6, 1, false),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 1.15, 0.55), toneMapped: false }),
  );
  lanternCore.position.set(0.2, lanternY, 0);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.07, 6), materials.iron);
  roof.position.set(0.2, lanternY + 0.1, 0);
  const lanternBase = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.062, 0.022, 6), materials.iron);
  lanternBase.position.set(0.2, lanternY - 0.075, 0);
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 6), materials.brass);
  finial.position.set(0.2, lanternY + 0.145, 0);
  const cornerGeo = new THREE.CylinderGeometry(0.005, 0.005, 0.145, 4);
  for (let i = 0; i < 3; i += 1) {
    const a = (i / 3) * Math.PI + 0.25;
    const post = new THREE.Mesh(cornerGeo, materials.iron);
    post.position.set(0.2 + Math.cos(a) * 0.055, lanternY, Math.sin(a) * 0.055);
    lamp.add(post);
  }
  base.castShadow = true;
  pole.castShadow = true;

  const halo = new THREE.Sprite(glowMaterial);
  halo.position.set(0.2, lanternY, 0);
  halo.scale.setScalar(0.64);
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 1.42), poolMaterial);
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.015;
  pool.renderOrder = 2;

  lamp.add(base, baseStep, pole, collar, poleTop, arm, scroll, hanger, lanternCore, roof, lanternBase, finial, halo, pool);

  if (withLight) {
    const light = new THREE.PointLight('#ffbd70', 1.25, 1.7, 2);
    light.position.set(0.2, lanternY, 0);
    lamp.add(light);
  }
  return lamp;
}

/**
 * The piazza's human-scaled mascot: three turned snowballs, a plaid scarf,
 * twig arms, a slightly crooked top hat with holly, and a robin perched on
 * his right hand. Deliberately small in the world (about 0.65 units) and
 * hand-detailed rather than a generic two-sphere snowman.
 */
function createSnowman(context: WorldContext): THREE.Group {
  const { materials } = context;
  const snowman = new THREE.Group();
  snowman.name = 'snowman-and-robin';

  const sphereGeometry = new THREE.SphereGeometry(1, 20, 14);
  const coal = new THREE.MeshStandardMaterial({ color: '#1d1917', roughness: 0.62 });
  const carrot = new THREE.MeshStandardMaterial({ color: '#d26d2e', roughness: 0.58 });
  const twig = new THREE.MeshStandardMaterial({ color: '#533826', roughness: 0.88 });
  const hatMat = new THREE.MeshStandardMaterial({ color: '#201e1c', roughness: 0.7, metalness: 0.04 });
  const holly = new THREE.MeshStandardMaterial({ color: '#254f3d', roughness: 0.8 });
  const hollyBerry = new THREE.MeshStandardMaterial({ color: '#b23931', roughness: 0.46 });

  const add = (
    parent: THREE.Object3D,
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    x: number,
    y: number,
    z: number,
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  // Three slightly squashed snowballs, sinking a hair into the drift.
  const base = add(snowman, sphereGeometry, materials.snowSoft, 0, 0.123, -0.004);
  base.scale.set(0.154, 0.137, 0.144);
  base.rotation.y = 0.35;
  const torso = add(snowman, sphereGeometry, materials.snowSoft, 0, 0.314, 0.006);
  torso.scale.set(0.108, 0.107, 0.103);
  const head = add(snowman, sphereGeometry, materials.snowSoft, 0, 0.477, 0.008);
  head.scale.set(0.083, 0.083, 0.079);
  head.rotation.y = -0.12;

  // Coal eyes, carrot nose and a stitched smile. Positions follow the head
  // sphere so every feature sits on the surface instead of floating.
  const eyeGeo = new THREE.SphereGeometry(1, 8, 6);
  for (const side of [-1, 1]) {
    const eye = add(snowman, eyeGeo, coal, side * 0.027, 0.501, 0.078);
    eye.scale.setScalar(0.0093);
    eye.castShadow = false;
  }
  for (const [dx, dy, r] of [
    [-0.027, -0.024, 0.0042],
    [-0.014, -0.029, 0.0046],
    [0, -0.031, 0.0048],
    [0.014, -0.029, 0.0046],
    [0.027, -0.024, 0.0042],
  ] as const) {
    const z = 0.008 + Math.sqrt(Math.max(0.0001, 0.079 * 0.079 - dx * dx - dy * dy));
    const dot = add(snowman, eyeGeo, coal, dx, 0.477 + dy, z);
    dot.scale.setScalar(r);
    dot.castShadow = false;
  }
  const nose = add(snowman, new THREE.ConeGeometry(0.0125, 0.066, 10), carrot, 0, 0.479, 0.087);
  nose.rotation.x = Math.PI / 2;
  nose.rotation.z = -0.04;

  // Three coal buttons.
  for (const [dy, dz] of [
    [-0.022, 0.105],
    [0.008, 0.108],
    [0.038, 0.101],
  ] as const) {
    const button = add(snowman, eyeGeo, coal, 0.002, 0.314 + dy, 0.006 + dz);
    button.scale.setScalar(0.0115);
    button.castShadow = false;
  }

  // Plaid wool scarf: a real wrapped torus plus two hanging tails.
  const scarfCanvas = document.createElement('canvas');
  scarfCanvas.width = 64;
  scarfCanvas.height = 64;
  const scarfCtx = scarfCanvas.getContext('2d');
  if (scarfCtx) {
    scarfCtx.fillStyle = '#8b2b2a';
    scarfCtx.fillRect(0, 0, 64, 64);
    scarfCtx.fillStyle = 'rgba(236, 205, 150, 0.86)';
    scarfCtx.fillRect(24, 0, 7, 64);
    scarfCtx.fillRect(0, 14, 64, 3);
    scarfCtx.fillRect(0, 42, 64, 3);
    scarfCtx.fillStyle = 'rgba(59, 24, 22, 0.42)';
    scarfCtx.fillRect(8, 0, 4, 64);
    scarfCtx.fillRect(46, 22, 4, 64);
  }
  const scarfTexture = new THREE.CanvasTexture(scarfCanvas);
  scarfTexture.colorSpace = THREE.SRGBColorSpace;
  scarfTexture.wrapS = scarfTexture.wrapT = THREE.RepeatWrapping;
  scarfTexture.repeat.set(2.5, 1);
  scarfTexture.needsUpdate = true;
  const scarfMat = new THREE.MeshStandardMaterial({ map: scarfTexture, roughness: 0.86 });
  const scarf = add(snowman, new THREE.TorusGeometry(0.064, 0.023, 8, 22), scarfMat, 0, 0.416, 0.006);
  scarf.rotation.x = Math.PI / 2;
  const tailA = add(snowman, new THREE.BoxGeometry(0.052, 0.165, 0.016), scarfMat, 0.048, 0.334, 0.089);
  tailA.rotation.set(-0.08, 0.1, -0.17);
  const tailB = add(snowman, new THREE.BoxGeometry(0.046, 0.125, 0.014), scarfMat, 0.012, 0.352, 0.096);
  tailB.rotation.set(-0.1, 0.05, 0.11);

  // Twig arms with two smaller offshoots each.
  const armGeo = new THREE.CylinderGeometry(0.0065, 0.009, 0.25, 6);
  const twigGeo = new THREE.CylinderGeometry(0.004, 0.0055, 0.12, 5);
  for (const side of [-1, 1]) {
    const arm = add(snowman, armGeo, twig, side * 0.17, 0.378, 0.0);
    arm.rotation.z = side * -1.03;
    arm.rotation.x = side * 0.1;
    const forkA = add(snowman, twigGeo, twig, side * 0.213, 0.403, 0.013);
    forkA.rotation.z = side * -0.34;
    forkA.rotation.x = 0.18;
    const forkB = add(snowman, twigGeo, twig, side * 0.247, 0.425, -0.012);
    forkB.rotation.z = side * -1.72;
  }

  // Crooked top hat with a red band and a sprig of holly.
  const hat = new THREE.Group();
  hat.name = 'top-hat';
  hat.position.set(0.012, 0.553, 0.004);
  hat.rotation.z = -0.085;
  snowman.add(hat);
  const brim = add(hat, new THREE.CylinderGeometry(0.087, 0.087, 0.013, 22), hatMat, 0, 0.002, 0);
  brim.scale.z = 0.94;
  add(hat, new THREE.CylinderGeometry(0.055, 0.061, 0.105, 22), hatMat, 0, 0.059, 0);
  add(hat, new THREE.CylinderGeometry(0.0615, 0.0625, 0.021, 22, 1, true), materials.ribbon, 0, 0.033, 0);
  for (const side of [-1, 1]) {
    const leaf = add(hat, new THREE.SphereGeometry(0.022, 8, 6), holly, side * 0.027 - 0.022, 0.039, 0.057);
    leaf.scale.set(0.45, 1.55, 0.2);
    leaf.rotation.set(0.12, side * 0.15, side * 0.72);
    leaf.castShadow = false;
  }
  for (let i = 0; i < 3; i += 1) {
    const berry = add(
      hat,
      new THREE.SphereGeometry(0.0085, 7, 5),
      hollyBerry,
      -0.026 + i * 0.014,
      0.038 + (i % 2) * 0.01,
      0.063,
    );
    berry.castShadow = false;
  }

  // A winter robin resting on the snowman's right twig, facing the street.
  const robin = new THREE.Group();
  robin.name = 'robin-on-twig';
  robin.position.set(0.268, 0.438, 0.006);
  robin.rotation.y = 0.35;
  snowman.add(robin);
  const breast = add(robin, sphereGeometry, new THREE.MeshStandardMaterial({ color: '#b55c35', roughness: 0.74 }), 0, 0.026, 0.008);
  breast.scale.set(0.021, 0.027, 0.026);
  const back = add(robin, sphereGeometry, new THREE.MeshStandardMaterial({ color: '#64553f', roughness: 0.82 }), 0, 0.036, -0.009);
  back.scale.set(0.022, 0.023, 0.022);
  const tail = add(robin, new THREE.BoxGeometry(0.018, 0.011, 0.06), new THREE.MeshStandardMaterial({ color: '#4f4334', roughness: 0.85 }), 0, 0.025, -0.042);
  tail.rotation.x = -0.3;
  const beak = add(robin, new THREE.ConeGeometry(0.007, 0.025, 6), new THREE.MeshStandardMaterial({ color: '#c3934e', roughness: 0.55 }), 0, 0.037, 0.028);
  beak.rotation.x = Math.PI / 2;
  const robinEye = add(robin, eyeGeo, coal, 0.013, 0.044, 0.011);
  robinEye.scale.setScalar(0.0042);
  robinEye.castShadow = false;

  return snowman;
}

export class Terrain {
  readonly group = new THREE.Group();
  readonly hotspotHits: THREE.Mesh[] = [];
  readonly hotspotPoints = { pond: new THREE.Vector3(POND.x, POND.y + 0.04, POND.z) };
  #sparkleMaterial: THREE.ShaderMaterial;
  #sparkleCount = 0;
  #garlandMaterial: THREE.ShaderMaterial | null = null;
  #garlandBulbCount = 0;
  #mergedSourceMeshes = 0;
  #mergedBuckets = 0;

  constructor(context: WorldContext) {
    this.group.name = 'SnowTerrain';
    const { materials, maps, quality } = context;
    const rings = quality.tier === 'low' ? 26 : 42;
    const sectors = quality.tier === 'low' ? 72 : 112;
    const terrainGeometry = createPolarTerrainGeometry(TOWN_RADIUS, rings, sectors);
    const terrain = new THREE.Mesh(terrainGeometry, materials.snow);
    terrain.name = 'sculpted-snow';
    terrain.receiveShadow = true;
    terrain.castShadow = true;
    this.group.add(terrain);

    // Dark turned base floor, visible only in hairline gaps around the snow.
    const baseFloor = new THREE.Mesh(new THREE.CircleGeometry(2.87, 64), materials.woodDark);
    baseFloor.rotation.x = -Math.PI / 2;
    baseFloor.position.y = GLOBE.baseTopY + 0.006;
    this.group.add(baseFloor);

    // ---------------- frozen pond ----------------
    const pondShape = new THREE.Shape();
    pondShape.absellipse(0, 0, POND.rx, POND.rz, 0, TAU, false);
    const pondGeometry = new THREE.ShapeGeometry(pondShape, 48);
    const pondMatrix = new THREE.Matrix4()
      .makeTranslation(POND.x, POND.y, POND.z)
      .multiply(new THREE.Matrix4().makeRotationY(POND.rot))
      .multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2));
    pondGeometry.applyMatrix4(pondMatrix);
    const pond = new THREE.Mesh(pondGeometry, materials.ice);
    pond.name = 'frozen-pond';
    pond.receiveShadow = true;
    this.group.add(pond);

    const bankShape = new THREE.Shape();
    bankShape.absellipse(0, 0, POND.rx + 0.08, POND.rz + 0.075, 0, TAU, false);
    const hole = new THREE.Path();
    hole.absellipse(0, 0, POND.rx + 0.005, POND.rz + 0.004, 0, TAU, true);
    bankShape.holes.push(hole);
    const bankGeometry = new THREE.ShapeGeometry(bankShape, 48);
    const bankMatrix = new THREE.Matrix4()
      .makeTranslation(POND.x, POND.y - 0.012, POND.z)
      .multiply(new THREE.Matrix4().makeRotationY(POND.rot))
      .multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2));
    bankGeometry.applyMatrix4(bankMatrix);
    const bank = new THREE.Mesh(bankGeometry, materials.snowSoft);
    bank.receiveShadow = true;
    bank.castShadow = true;
    this.group.add(bank);

    // Snow pebbles and icy chunks around the pond edge.
    const rng = mulberry32(555);
    const pebbleGeo = new THREE.IcosahedronGeometry(0.035, 1);
    for (let i = 0; i < 26; i += 1) {
      const a = (i / 26) * TAU + rng() * 0.18;
      const lx = Math.cos(a) * (POND.rx + 0.07);
      const lz = Math.sin(a) * (POND.rz + 0.07);
      const c = Math.cos(POND.rot);
      const s = Math.sin(POND.rot);
      const x = POND.x + lx * c - lz * s;
      const z = POND.z + lx * s + lz * c;
      const pebble = new THREE.Mesh(pebbleGeo, i % 4 === 0 ? materials.stoneCool : materials.snowSoft);
      pebble.position.set(x, terrainHeightAt(x, z) + 0.036, z);
      pebble.scale.set(0.9 + rng() * 1.6, 0.4 + rng() * 0.45, 0.7 + rng() * 1.1);
      pebble.rotation.set(rng() * 0.5, rng() * TAU, rng() * 0.4);
      pebble.castShadow = true;
      pebble.receiveShadow = true;
      this.group.add(pebble);
    }

    // ---------------- cobblestone path ----------------
    const curve = new THREE.CatmullRomCurve3(
      PATH_POINTS.map(([x, z], index) => new THREE.Vector3(x, FLOOR_Y + 0.055 + index * 0.0005, z)),
      false,
      'catmullrom',
      0.35,
    );
    const samples = curve.getPoints(56);
    for (const p of samples) p.y = terrainHeightAt(p.x, p.z) + 0.021;
    const pathNormals = samples.map(() => new THREE.Vector3(0, 1, 0));
    const pathGeometry = createRibbonGeometry(samples, pathNormals, 0.6);
    const path = new THREE.Mesh(pathGeometry, materials.cobble);
    path.name = 'cobble-path';
    path.receiveShadow = true;
    this.group.add(path);
    // Fewer, smaller snow lumps along the path so the cobbles stay readable.
    for (let i = 0; i < 34; i += 1) {
      const idx = 3 + Math.floor(rng() * (samples.length - 6));
      const p = samples[idx];
      const next = samples[Math.min(samples.length - 1, idx + 1)];
      const prev = samples[Math.max(0, idx - 1)];
      const tx = next.x - prev.x;
      const tz = next.z - prev.z;
      const len = Math.hypot(tx, tz) || 1;
      const side = (rng() > 0.5 ? 1 : -1) * (0.25 + rng() * 0.08);
      const x = p.x + (-tz / len) * side;
      const z = p.z + (tx / len) * side;
      const lump = new THREE.Mesh(new THREE.IcosahedronGeometry(0.03 + rng() * 0.035, 1), materials.snowSoft);
      lump.position.set(x, terrainHeightAt(x, z) + 0.015, z);
      lump.scale.set(1.4, 0.38, 0.8);
      lump.rotation.y = rng() * TAU;
      lump.receiveShadow = true;
      this.group.add(lump);
    }

    // ---------------- low snow-capped wall along the back rim ----------------
    const wallRadius = 2.43;
    for (let i = 0; i < 13; i += 1) {
      if (i === 4 || i === 9) continue;
      const a = ((196 + (i / 12) * 145) * Math.PI) / 180;
      const x = Math.cos(a) * wallRadius;
      const z = Math.sin(a) * wallRadius;
      const y = terrainHeightAt(x, z);
      const block = new THREE.Mesh(roundedBox(0.42, 0.22, 0.15, 0.025, 1), materials.stoneCool);
      block.position.set(x, y + 0.1, z);
      block.rotation.y = -a - Math.PI / 2;
      block.rotation.z = Math.sin(a * 4.1) * 0.012;
      block.castShadow = true;
      block.receiveShadow = true;
      const cap = new THREE.Mesh(roundedBox(0.45, 0.065, 0.18, 0.035, 2), materials.snowSoft);
      cap.position.set(x, y + 0.238, z);
      cap.rotation.y = block.rotation.y;
      cap.castShadow = true;
      cap.receiveShadow = true;
      this.group.add(block, cap);
    }
    for (const aDeg of [196, 341]) {
      const a = (aDeg * Math.PI) / 180;
      const x = Math.cos(a) * wallRadius;
      const z = Math.sin(a) * wallRadius;
      const y = terrainHeightAt(x, z);
      const post = new THREE.Mesh(roundedBox(0.22, 0.36, 0.22, 0.03, 1), materials.stoneCool);
      post.position.set(x, y + 0.17, z);
      post.rotation.y = -a;
      post.castShadow = true;
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 8), materials.snowSoft);
      ball.position.set(x, y + 0.4, z);
      ball.scale.y = 0.72;
      ball.castShadow = true;
      this.group.add(post, ball);
    }

    // ---------------- lamps ----------------
    const poolMaterial = new THREE.MeshBasicMaterial({
      map: maps.glow,
      color: '#ffac56',
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const lampSpots: Array<[number, number, number]> = [
      [-1.08, 1.46, 0.04],
      [-0.1, 1.86, -0.08],
      [1.95, 0.68, -0.13],
    ];
    lampSpots.forEach(([x, z, rot]) => {
      // The luminous core, halo sprite and additive snow pool carry the
      // lighting; real point lights here cost more than they showed.
      const lamp = createLampPost(context, materials.glowWarm, poolMaterial, false);
      lamp.position.set(x, terrainHeightAt(x, z), z);
      lamp.rotation.y = rot;
      this.group.add(lamp);
    });

    // ---------------- fairy-light strings between the street lamps ----------------
    // Each string is tied to a lamp arm tip, with a true catenary sag. The
    // second span crosses above the frozen pond, so it is kept high enough
    // for the skaters' top hat to pass beneath. Bulbs are one additive Points
    // draw call, with the same warm/amber/ice/ruby vocabulary as the fir.
    const upAxis = new THREE.Vector3(0, 1, 0);
    const anchors = lampSpots.map(([x, z, rot]) => {
      const armTip = new THREE.Vector3(0.2, 0.69, 0).applyAxisAngle(upAxis, rot);
      return new THREE.Vector3(x + armTip.x, terrainHeightAt(x, z) + armTip.y, z + armTip.z);
    });
    const garlandSpans = [
      { a: anchors[0], b: anchors[1], sag: 0.1, bulbs: 14 },
      { a: anchors[1], b: anchors[2], sag: 0.115, bulbs: 23 },
    ];
    const garlandPositions: number[] = [];
    const garlandColors: number[] = [];
    const garlandPhases: number[] = [];
    const garlandPalette: Array<[number, number, number]> = [
      [1, 0.78, 0.44],
      [1, 0.78, 0.44],
      [1, 0.62, 0.28],
      [0.72, 0.85, 1],
      [1, 0.3, 0.22],
    ];
    for (const span of garlandSpans) {
      const controlPoints: THREE.Vector3[] = [];
      for (let i = 0; i <= 20; i += 1) {
        const t = i / 20;
        const p = span.a.clone().lerp(span.b, t);
        p.y -= span.sag * 4 * t * (1 - t);
        controlPoints.push(p);
      }
      const wire = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(controlPoints), 32, 0.0055, 4, false),
        materials.ironSoft,
      );
      wire.name = 'lamp-fairy-string';
      wire.castShadow = false;
      this.group.add(wire);

      const bulbCount = quality.tier === 'low' ? Math.floor(span.bulbs * 0.55) : span.bulbs;
      for (let i = 0; i < bulbCount; i += 1) {
        const t = (i + 0.5) / bulbCount;
        const x = lerp(span.a.x, span.b.x, t);
        const y = lerp(span.a.y, span.b.y, t) - span.sag * 4 * t * (1 - t) - 0.015;
        const z = lerp(span.a.z, span.b.z, t);
        garlandPositions.push(x, y, z);
        const color = garlandPalette[Math.floor(rng() * garlandPalette.length)];
        garlandColors.push(color[0], color[1], color[2]);
        garlandPhases.push(rng() * TAU);
      }
    }
    this.#garlandBulbCount = garlandPositions.length / 3;
    if (garlandPositions.length > 0) {
      const garlandGeometry = new THREE.BufferGeometry();
      garlandGeometry.setAttribute('position', new THREE.Float32BufferAttribute(garlandPositions, 3));
      garlandGeometry.setAttribute('aColor', new THREE.Float32BufferAttribute(garlandColors, 3));
      garlandGeometry.setAttribute('aPhase', new THREE.Float32BufferAttribute(garlandPhases, 1));
      this.#garlandMaterial = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uTime: { value: 0 }, uPixelRatio: { value: quality.dpr } },
        vertexShader: /* glsl */ `
          attribute vec3 aColor;
          attribute float aPhase;
          uniform float uTime;
          uniform float uPixelRatio;
          varying vec3 vColor;
          varying float vTw;
          void main() {
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            float tw = 0.7 + 0.3 * sin(uTime * (1.35 + fract(aPhase) * 1.5) + aPhase);
            vTw = tw;
            vColor = aColor;
            gl_Position = projectionMatrix * mv;
            gl_PointSize = (4.0 + tw * 1.7 + step(0.8, fract(aPhase * 2.3)) * 1.15) * uPixelRatio * (14.5 / max(1.0, -mv.z));
          }
        `,
        fragmentShader: /* glsl */ `
          varying vec3 vColor;
          varying float vTw;
          void main() {
            vec2 p = gl_PointCoord - 0.5;
            float d = length(p);
            float core = smoothstep(0.16, 0.03, d);
            float halo = smoothstep(0.5, 0.07, d) * 0.66;
            float alpha = (core + halo) * vTw;
            if (alpha < 0.01) discard;
            gl_FragColor = vec4(vColor * 1.95, alpha);
          }
        `,
      });
      const garlandLights = new THREE.Points(garlandGeometry, this.#garlandMaterial);
      garlandLights.name = 'lamp-garland-lights';
      garlandLights.frustumCulled = false;
      garlandLights.renderOrder = 8;
      this.group.add(garlandLights);
    }

    // ---------------- snowman and robin on the front-right apron ----------------
    const snowman = createSnowman(context);
    snowman.position.set(2.07, terrainHeightAt(2.07, 1.43) - 0.008, 1.43);
    snowman.rotation.y = -0.14;
    this.group.add(snowman);

    // ---------------- scattered snow sparkles ----------------
    const sparkleCount = quality.sparkleCount;
    this.#sparkleCount = sparkleCount;
    const sparklePositions: number[] = [];
    const sparklePhases: number[] = [];
    let attempts = 0;
    while (sparklePositions.length / 3 < sparkleCount && attempts < sparkleCount * 6) {
      attempts += 1;
      const r = Math.sqrt(rng()) * 2.62;
      const a = rng() * TAU;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      if (pondValue(x, z) < 1.06) continue;
      sparklePositions.push(x, terrainHeightAt(x, z) + 0.012, z);
      sparklePhases.push(rng() * TAU);
    }
    const sparkleGeo = new THREE.BufferGeometry();
    sparkleGeo.setAttribute('position', new THREE.Float32BufferAttribute(sparklePositions, 3));
    sparkleGeo.setAttribute('aPhase', new THREE.Float32BufferAttribute(sparklePhases, 1));
    this.#sparkleMaterial = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uPixelRatio: { value: quality.dpr } },
      vertexShader: /* glsl */ `
        attribute float aPhase;
        uniform float uTime;
        uniform float uPixelRatio;
        varying float vAlpha;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          float twinkle = pow(0.5 + 0.5 * sin(uTime * (0.75 + fract(aPhase * 1.7) * 1.5) + aPhase), 7.0);
          vAlpha = twinkle;
          gl_PointSize = (1.0 + twinkle * 3.2) * uPixelRatio * (10.0 / max(1.0, -mv.z));
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vAlpha;
        void main() {
          vec2 p = gl_PointCoord - 0.5;
          float d = length(p);
          float star = smoothstep(0.5, 0.05, d);
          gl_FragColor = vec4(vec3(1.0, 0.91, 0.72) * (0.75 + vAlpha), star * (0.07 + vAlpha * 0.85));
        }
      `,
    });
    const sparkles = new THREE.Points(sparkleGeo, this.#sparkleMaterial);
    sparkles.name = 'snow-sparkles';
    sparkles.frustumCulled = false;
    this.group.add(sparkles);

    // Fold pebbles, path drifts, wall blocks, lamps and the snowman by
    // material. Terrain meshes are all static; points, sprites and additive
    // pools are left alone. This turns dozens of small prop draws into a few.
    const terrainMerge = mergeStaticMeshes(this.group);
    this.#mergedSourceMeshes = terrainMerge.sourceMeshes;
    this.#mergedBuckets = terrainMerge.mergedMeshes;

    // The fir's warm halo spilling onto the cobbles and snow apron, restoring
    // the glow once carried by a costly real point light.
    const firPool = new THREE.Mesh(
      new THREE.PlaneGeometry(2.5, 1.7),
      new THREE.MeshBasicMaterial({
        map: maps.glow,
        color: '#ffb265',
        transparent: true,
        opacity: 0.17,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    firPool.rotation.x = -Math.PI / 2;
    firPool.position.set(TREE_POS.x, terrainHeightAt(TREE_POS.x, TREE_POS.z + 0.1) + 0.035, TREE_POS.z + 0.12);
    firPool.renderOrder = 2;
    firPool.name = 'fir-warm-pool';
    this.group.add(firPool);

    const pondHit = new THREE.Mesh(
      new THREE.CylinderGeometry(1, 1, 0.22, 24),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    pondHit.position.copy(this.hotspotPoints.pond);
    pondHit.scale.set(POND.rx * 0.95, 1, POND.rz * 0.95);
    pondHit.rotation.y = POND.rot;
    pondHit.name = 'hit-frozen-pond';
    pondHit.userData.hotspot = 'pond';
    this.hotspotHits.push(pondHit);
    this.group.add(pondHit);
  }

  update(_dt: number, elapsed: number): void {
    this.#sparkleMaterial.uniforms.uTime.value = elapsed;
    if (this.#garlandMaterial) this.#garlandMaterial.uniforms.uTime.value = elapsed;
  }

  audit(): Record<string, unknown> {
    return {
      type: 'terrain',
      lamps: 3,
      pond: 1,
      sparkles: this.#sparkleCount,
      garlands: 2,
      garlandBulbs: this.#garlandBulbCount,
      snowman: 1,
      robin: 1,
      mergedSourceMeshes: this.#mergedSourceMeshes,
      mergedBuckets: this.#mergedBuckets,
    };
  }
}
