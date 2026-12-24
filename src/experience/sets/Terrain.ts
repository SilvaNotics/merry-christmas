import * as THREE from 'three';
import type { WorldContext } from '../Experience';
import { GLOBE } from './SnowGlobe';
import { clamp, fbm2, lerp, mulberry32, smoothstep, TAU } from '../utils/math';
import { createRibbonGeometry, roundedBox } from '../utils/geometry';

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
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 1.06), poolMaterial);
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

export class Terrain {
  readonly group = new THREE.Group();
  #sparkleMaterial: THREE.ShaderMaterial;
  #sparkleCount = 0;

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
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const lampSpots: Array<[number, number, number]> = [
      [-1.08, 1.46, 0.04],
      [-0.1, 1.86, -0.08],
      [1.95, 0.68, -0.13],
    ];
    lampSpots.forEach(([x, z, rot], index) => {
      const lamp = createLampPost(context, materials.glowWarm, poolMaterial, quality.tier !== 'low' || index === 0);
      lamp.position.set(x, terrainHeightAt(x, z), z);
      lamp.rotation.y = rot;
      this.group.add(lamp);
    });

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
  }

  update(_dt: number, elapsed: number): void {
    this.#sparkleMaterial.uniforms.uTime.value = elapsed;
  }

  audit(): Record<string, unknown> {
    return { type: 'terrain', lamps: 3, pond: 1, sparkles: this.#sparkleCount };
  }
}
