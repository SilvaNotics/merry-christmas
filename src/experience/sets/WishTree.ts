import * as THREE from 'three';
import type { WorldContext } from '../Experience';
import type { WishTagInput } from '../utils/textures';
import { TREE_POS, terrainHeightAt } from './Terrain';
import {
  createRibbonGeometry,
  extrudedStar,
  makeBellGeometry,
  mergeGeometries,
  roundedBox,
} from '../utils/geometry';
import { clamp, lerp, mulberry32, TAU } from '../utils/math';

const UP = new THREE.Vector3(0, 1, 0);
const NEEDLE_GEO = new THREE.PlaneGeometry(1, 1);
NEEDLE_GEO.translate(0, 0.5, 0);
const TIP = new THREE.Vector3(0, 1, 0);
const CAP_GEO = new THREE.CylinderGeometry(1, 1.24, 1, 10);
const RING_GEO = new THREE.TorusGeometry(1, 0.27, 6, 18);
const TEARDROP_GEO = new THREE.LatheGeometry(
  [
    new THREE.Vector2(0, -1),
    new THREE.Vector2(0.2, -0.87),
    new THREE.Vector2(0.43, -0.52),
    new THREE.Vector2(0.5, -0.06),
    new THREE.Vector2(0.41, 0.39),
    new THREE.Vector2(0.2, 0.69),
    new THREE.Vector2(0, 0.82),
  ],
  18,
);
const SPHERE_GEO = new THREE.SphereGeometry(1, 20, 14);
const STAR_ORN_GEO = extrudedStar(1, 0.33, 0.3, 4);
const BELL_ORN_GEO = makeBellGeometry(1, 1);
/**
 * A soft, slightly lumpy pillow of snow rather than a faceted icosahedron.
 * The low-poly originals read as marshmallow chips in close-up; smooth
 * shading and a gentle directional swell make them sit like settled powder.
 */
function createSnowPillowGeometry(): THREE.BufferGeometry {
  const geometry = new THREE.SphereGeometry(1, 12, 8);
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const swell = 1 + 0.1 * Math.sin(x * 4.2 + y * 2.4) * Math.cos(z * 3.8 - y * 1.7);
    position.setXYZ(i, x * swell * 1.03, y * swell, z * swell * 1.02);
  }
  geometry.computeVertexNormals();
  return geometry;
}
const SNOW_CLUMP_GEO = createSnowPillowGeometry();
const GIFT_GEO = roundedBox(1, 1, 1, 0.15, 2);

interface CurveRecord {
  curve: THREE.CatmullRomCurve3;
  length: number;
  main: boolean;
}

interface Swing {
  pivot: THREE.Group;
  phase: number;
  amplitude: number;
}

interface FreshTag {
  pivot: THREE.Group;
  halo: THREE.Sprite;
  age: number;
}

function appendTaperedTube(
  target: THREE.BufferGeometry[],
  curve: THREE.CatmullRomCurve3,
  r0: number,
  r1: number,
  steps: number,
  radial = 5,
): void {
  for (let i = 0; i < steps; i += 1) {
    const t0 = i / steps;
    const t1 = (i + 1) / steps;
    const p0 = curve.getPointAt(t0);
    const p1 = curve.getPointAt(t1);
    const dir = p1.clone().sub(p0);
    const len = dir.length();
    if (len < 1e-5) continue;
    dir.divideScalar(len);
    const geometry = new THREE.CylinderGeometry(lerp(r0, r1, t1), lerp(r0, r1, t0), len, radial, 1, true);
    geometry.translate(0, len / 2, 0);
    geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, dir));
    geometry.translate(p0.x, p0.y, p0.z);
    target.push(geometry);
  }
}

function radiusAtHeight(y: number): number {
  const t = clamp((y - 0.22) / 2.0, 0, 1);
  return 0.955 * Math.pow(1 - t, 0.82) + 0.035;
}

export class WishTree {
  readonly group = new THREE.Group();
  readonly hotspotHits: THREE.Mesh[] = [];
  readonly hotspotCenter = new THREE.Vector3(0, 1.3, 0);
  readonly tagLayer = new THREE.Group();
  #maps: WorldContext['maps'];
  #materials: WorldContext['materials'];
  #reduceMotion: boolean;
  #bulbMaterial: THREE.ShaderMaterial;
  #starHalo: THREE.Sprite;
  #swings: Swing[] = [];
  #wishAnchors: THREE.Vector3[] = [];
  #frontWishAnchors: THREE.Vector3[] = [];
  #featuredWishAnchors: THREE.Vector3[] = [];
  #featuredCursor = 0;
  #usedWishAnchors = new Set<THREE.Vector3>();
  #freshTag: FreshTag | null = null;
  #wishTargets: THREE.Mesh[] = [];
  #lastWishPosition = new THREE.Vector3();
  #hasLastWish = false;
  #flare = 0;
  #wishCursor = 0;
  #tagCount = 0;
  #needleCount = 0;
  #ornamentCount = 0;
  #bulbCount = 0;
  #giftCount = 0;
  #snowClumps = 0;
  #branchCurves = 0;

  constructor(context: WorldContext) {
    this.group.name = 'WishFir';
    this.#maps = context.maps;
    this.#materials = context.materials;
    this.#reduceMotion = context.reduceMotion;
    const { materials, quality } = context;
    const rng = mulberry32(20261225);
    const treeBaseY = terrainHeightAt(TREE_POS.x, TREE_POS.z) - 0.012;
    this.group.position.set(TREE_POS.x, treeBaseY, TREE_POS.z);

    const tubeParts: THREE.BufferGeometry[] = [];
    const allCurves: CurveRecord[] = [];
    const mainCurves: CurveRecord[] = [];
    const ornamentAnchors: THREE.Vector3[] = [];
    const snowAnchors: THREE.Vector3[] = [];
    const treeHeight = 2.34;

    // ---------------- trunk spine and roots ----------------
    const spine = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(0, 0.02, 0),
        new THREE.Vector3(0.018, 0.65, 0.008),
        new THREE.Vector3(-0.01, 1.36, 0.02),
        new THREE.Vector3(0.016, 1.98, -0.008),
        new THREE.Vector3(0.0, treeHeight, 0),
      ],
      false,
      'centripetal',
      0.5,
    );
    appendTaperedTube(tubeParts, spine, 0.065, 0.021, 10, 10);
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * TAU + rng() * 0.4;
      const reach = 0.14 + rng() * 0.08;
      const rootCurve = new THREE.CatmullRomCurve3(
        [
          new THREE.Vector3(Math.cos(a) * 0.035, 0.1, Math.sin(a) * 0.035),
          new THREE.Vector3(Math.cos(a) * reach * 0.55, 0.035, Math.sin(a) * reach * 0.55),
          new THREE.Vector3(Math.cos(a) * reach, 0.008, Math.sin(a) * reach),
        ],
        false,
        'centripetal',
      );
      appendTaperedTube(tubeParts, rootCurve, 0.036, 0.006, 3, 6);
    }

    // ---------------- branch skeleton ----------------
    const whorls = quality.tier === 'low' ? 13 : 16;
    for (let w = 0; w < whorls; w += 1) {
      const t = (w + 0.5) / whorls;
      const y0 = lerp(0.22, 2.19, t);
      const count = w === 0 ? 7 : 6 + (rng() > 0.55 ? 1 : 0);
      const phase = w * 2.3999632 + (rng() - 0.5) * 0.35;
      for (let j = 0; j < count; j += 1) {
        if (w > 1 && w < whorls - 2 && rng() < 0.045) continue;
        const a = phase + (j / count) * TAU + (rng() - 0.5) * 0.2;
        const dx = Math.cos(a);
        const dz = Math.sin(a);
        const dir = new THREE.Vector3(dx, 0, dz);
        const env = 0.82 + rng() * 0.24;
        const L = (0.955 * Math.pow(1 - t, 0.82) + 0.045) * env;
        const lift = t > 0.6 ? Math.pow((t - 0.6) / 0.4, 1.35) * 0.18 : 0.015;
        const droop = lerp(0.19, 0.01, t) * (0.8 + rng() * 0.4);
        const start = new THREE.Vector3(dx * 0.025, y0 + (rng() - 0.5) * 0.045, dz * 0.025);
        const p1 = start.clone().addScaledVector(dir, L * 0.22).addScaledVector(UP, lift * 0.16 + 0.012);
        const p2 = start.clone().addScaledVector(dir, L * 0.53).addScaledVector(UP, lift * 0.44 - droop * 0.5);
        const p3 = start.clone().addScaledVector(dir, L * 0.81).addScaledVector(UP, lift * 0.8 - droop);
        const p4 = start
          .clone()
          .addScaledVector(dir, L * 0.98)
          .addScaledVector(UP, lift - droop * 0.8 + (rng() - 0.5) * 0.025);
        const curve = new THREE.CatmullRomCurve3([start, p1, p2, p3, p4], false, 'centripetal', 0.5);
        const record: CurveRecord = { curve, length: curve.getLength(), main: true };
        allCurves.push(record);
        mainCurves.push(record);
        appendTaperedTube(tubeParts, curve, lerp(0.029, 0.009, t) * (0.82 + rng() * 0.25), 0.0038, 5, 5);

        // Tags need camera-facing boughs. Collect every forward-pointing
        // branch plus one per whorl, then sort by visibility below; a single
        // arbitrary branch per whorl could leave all but two tags buried in
        // foliage behind the front sprays.
        if (t < 0.72 && (dz > 0.2 || j === Math.floor(count / 2))) {
          this.#wishAnchors.push(curve.getPointAt(0.72 + rng() * 0.12));
        }
        if (j % 2 === 0) {
          const anchor = curve.getPointAt(0.55 + rng() * 0.32);
          ornamentAnchors.push(anchor);
          if (w < whorls - 2) snowAnchors.push(curve.getPointAt(0.38 + rng() * 0.45));
        }

        // secondary twigs turn the branch into a feathery fir spray
        const twigCount = t > 0.9 ? 1 : rng() > 0.18 ? 3 : 2;
        for (let k = 0; k < twigCount; k += 1) {
          const s0 = lerp(0.22, 0.8, rng());
          const base = curve.getPointAt(s0);
          const tangent = curve.getTangentAt(s0).normalize();
          const sideVec = new THREE.Vector3().crossVectors(tangent, UP);
          if (sideVec.lengthSq() < 1e-5) sideVec.set(-dz, 0, dx);
          sideVec.normalize();
          const sideSign = k % 2 === 0 ? 1 : -1;
          const twigDir = tangent
            .clone()
            .multiplyScalar(0.54)
            .addScaledVector(sideVec, sideSign * (0.58 + rng() * 0.19))
            .addScaledVector(UP, lerp(0.22, -0.08, t) + (rng() - 0.5) * 0.14)
            .normalize();
          const twigLen = L * (0.3 + rng() * 0.23) * (1 - s0 * 0.28);
          if (twigLen < 0.055) continue;
          const end = base.clone().addScaledVector(twigDir, twigLen).addScaledVector(UP, -0.01 - droop * 0.05);
          const mid = base
            .clone()
            .addScaledVector(twigDir, twigLen * 0.52)
            .addScaledVector(UP, 0.018 - t * 0.025);
          const curve2 = new THREE.CatmullRomCurve3([base, mid, end], false, 'centripetal', 0.5);
          const rec2: CurveRecord = { curve: curve2, length: curve2.getLength(), main: false };
          allCurves.push(rec2);
          appendTaperedTube(tubeParts, curve2, lerp(0.011, 0.004, t), 0.0019, 3, 4);
        }
      }
    }

    // ---------------- leader shoots at the crown ----------------
    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * TAU + 0.5;
      const y = 2.14 + i * 0.045;
      const start = new THREE.Vector3(Math.cos(a) * 0.015, y, Math.sin(a) * 0.015);
      const curve = new THREE.CatmullRomCurve3(
        [start, new THREE.Vector3(Math.cos(a) * 0.055, y + 0.08, Math.sin(a) * 0.055), new THREE.Vector3(Math.cos(a) * 0.055, 2.34, Math.sin(a) * 0.055)],
        false,
        'centripetal',
      );
      const rec: CurveRecord = { curve, length: curve.getLength(), main: false };
      allCurves.push(rec);
      appendTaperedTube(tubeParts, curve, 0.009, 0.002, 3, 4);
    }

    const branchesGeometry = mergeGeometries(tubeParts, false);
    tubeParts.forEach((g) => g.dispose());
    if (branchesGeometry) {
      const branches = new THREE.Mesh(branchesGeometry, materials.bark);
      branches.name = 'fir-branches';
      branches.castShadow = true;
      branches.receiveShadow = true;
      this.group.add(branches);
    }
    this.#branchCurves = allCurves.length;

    // ---------------- needles (instanced blades) ----------------
    const targetNeedles = quality.needleCount;
    const totalLength = allCurves.reduce((sum, item) => sum + item.length, 0);
    const density = targetNeedles / totalLength;
    const needles = new THREE.InstancedMesh(NEEDLE_GEO, materials.needle, targetNeedles);
    needles.name = 'fir-needles';
    const needlePalette = ['#173928', '#1d4b34', '#235c3d', '#2e6845', '#417754', '#1a5039'].map((c) => new THREE.Color(c));
    const frostPalette = ['#78998a', '#88a699', '#9bb3a6', '#677f70'].map((c) => new THREE.Color(c));
    const dummy = new THREE.Object3D();
    const pos = new THREE.Vector3();
    const tangent = new THREE.Vector3();
    const side = new THREE.Vector3();
    const upB = new THREE.Vector3();
    const radial = new THREE.Vector3();
    const direction = new THREE.Vector3();
    const qAlign = new THREE.Quaternion();
    const qRoll = new THREE.Quaternion();
    const color = new THREE.Color();
    let written = 0;

    const placeNeedle = (record: CurveRecord): void => {
      const s = Math.min(0.999, 0.015 + rng() * 0.985);
      record.curve.getPointAt(s, pos);
      record.curve.getTangentAt(s, tangent);
      side.crossVectors(tangent, UP);
      if (side.lengthSq() < 1e-5) side.set(1, 0, 0);
      side.normalize();
      upB.crossVectors(side, tangent).normalize();
      if (upB.y < 0) upB.negate();
      const phi = rng() * TAU;
      radial.copy(side).multiplyScalar(Math.cos(phi)).addScaledVector(upB, Math.sin(phi));
      direction
        .copy(tangent)
        .multiplyScalar(0.36)
        .addScaledVector(radial, 0.92)
        .addScaledVector(UP, 0.12)
        .normalize();
      qAlign.setFromUnitVectors(TIP, direction);
      qRoll.setFromAxisAngle(TIP, rng() * TAU);
      dummy.quaternion.multiplyQuaternions(qAlign, qRoll);
      dummy.position.copy(pos).addScaledVector(radial, 0.009 + rng() * 0.013);
      const length = lerp(0.038, 0.085, rng() * rng());
      const width = length * lerp(0.11, 0.17, rng());
      dummy.scale.set(width, length, 1);
      dummy.updateMatrix();
      needles.setMatrixAt(written, dummy.matrix);

      const tY = clamp(pos.y / treeHeight, 0, 1);
      if (rng() < 0.065 + (s > 0.86 ? 0.085 : 0)) {
        color.copy(frostPalette[Math.floor(rng() * frostPalette.length)]);
      } else {
        const index = Math.floor(clamp(tY * 0.45 + rng() * 0.7, 0, 0.999) * needlePalette.length);
        color.copy(needlePalette[index]);
      }
      const light = 0.76 + rng() * 0.42 - (tY < 0.16 ? 0.08 : 0);
      color.multiplyScalar(light);
      needles.setColorAt(written, color);
      written += 1;
    };

    for (const record of allCurves) {
      if (written >= targetNeedles) break;
      const amount = Math.min(targetNeedles - written, Math.floor(record.length * density));
      for (let i = 0; i < amount; i += 1) placeNeedle(record);
    }
    let guard = 0;
    while (written < targetNeedles && guard < targetNeedles * 3) {
      guard += 1;
      placeNeedle(allCurves[Math.floor(rng() * allCurves.length)]);
    }
    this.#needleCount = written;
    needles.count = written;
    needles.instanceMatrix.needsUpdate = true;
    if (needles.instanceColor) needles.instanceColor.needsUpdate = true;
    needles.castShadow = quality.tier !== 'low';
    needles.computeBoundingSphere();
    this.group.add(needles);

    // ---------------- snow resting on the sprays ----------------
    const clumpCount = quality.tier === 'low' ? 70 : quality.tier === 'medium' ? 100 : 138;
    const clumps = new THREE.InstancedMesh(SNOW_CLUMP_GEO, materials.snowSoft, clumpCount);
    clumps.name = 'snow-on-boughs';
    for (let i = 0; i < clumpCount; i += 1) {
      const record = mainCurves[Math.floor(rng() * mainCurves.length)];
      const p = record.curve.getPointAt(0.28 + rng() * 0.62);
      dummy.position.set(p.x + (rng() - 0.5) * 0.05, p.y + 0.028 + rng() * 0.022, p.z + (rng() - 0.5) * 0.05);
      dummy.rotation.set((rng() - 0.5) * 0.18, rng() * TAU, (rng() - 0.5) * 0.2);
      dummy.scale.set(0.046 + rng() * 0.058, 0.013 + rng() * 0.016, 0.032 + rng() * 0.047);
      dummy.updateMatrix();
      clumps.setMatrixAt(i, dummy.matrix);
    }
    clumps.instanceMatrix.needsUpdate = true;
    clumps.castShadow = false;
    clumps.receiveShadow = true;
    this.group.add(clumps);
    this.#snowClumps = clumpCount;

    // ---------------- ribbons and bead chains ----------------
    const ribbonPoints: THREE.Vector3[] = [];
    const ribbonNormals: THREE.Vector3[] = [];
    const ribbonStart = 0.34;
    const ribbonEnd = 2.08;
    const ribbonSamples = 110;
    for (let i = 0; i < ribbonSamples; i += 1) {
      const u = i / (ribbonSamples - 1);
      const y = lerp(ribbonStart, ribbonEnd, u);
      const a = 2.35 + u * TAU * 2.35 + Math.sin(u * 17) * 0.04;
      const r = radiusAtHeight(y) + 0.055 + Math.sin(u * 36) * 0.012;
      ribbonPoints.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
      ribbonNormals.push(new THREE.Vector3(Math.cos(a), 0.24, Math.sin(a)).normalize());
    }
    const ribbon = new THREE.Mesh(createRibbonGeometry(ribbonPoints, ribbonNormals, 0.05), materials.ribbon);
    ribbon.name = 'velvet-tree-ribbon';
    ribbon.castShadow = true;
    this.group.add(ribbon);

    const beadCount = quality.tier === 'low' ? 62 : 96;
    const beads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.013, 8, 6), materials.brass, beadCount);
    beads.name = 'brass-bead-garland';
    for (let i = 0; i < beadCount; i += 1) {
      const u = i / (beadCount - 1);
      const y = lerp(0.27, 2.12, u);
      const a = 4.1 - u * TAU * 3.45 + Math.sin(u * 24) * 0.035;
      const r = radiusAtHeight(y) + 0.085;
      dummy.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(rng() > 0.8 ? 0.76 : 1);
      dummy.updateMatrix();
      beads.setMatrixAt(i, dummy.matrix);
    }
    beads.instanceMatrix.needsUpdate = true;
    this.group.add(beads);

    // ---------------- bulbs: three loose strands of warm light ----------------
    const bulbCount = quality.tier === 'low' ? 96 : quality.tier === 'medium' ? 124 : 154;
    this.#bulbCount = bulbCount;
    const bulbPos = new Float32Array(bulbCount * 3);
    const bulbColor = new Float32Array(bulbCount * 3);
    const bulbPhase = new Float32Array(bulbCount);
    const warm = [1.0, 0.78, 0.44];
    const amber = [1.0, 0.58, 0.23];
    const ice = [0.68, 0.86, 1.0];
    const ruby = [1.0, 0.27, 0.2];
    for (let i = 0; i < bulbCount; i += 1) {
      const u = i / (bulbCount - 1);
      const y = lerp(0.27, 2.19, u) + Math.sin(i * 1.73) * 0.024;
      const strand = i % 3;
      const a = u * TAU * 5.05 + strand * 2.09 + Math.sin(i * 0.41) * 0.055;
      // Sit outside the needle tips so the lights read as a strand rather
      // than disappearing inside the green mass at overview distance.
      const r = radiusAtHeight(y) + 0.13 + (rng() - 0.5) * 0.07;
      bulbPos[i * 3] = Math.cos(a) * r;
      bulbPos[i * 3 + 1] = y;
      bulbPos[i * 3 + 2] = Math.sin(a) * r;
      const pick = rng();
      const c = pick < 0.65 ? warm : pick < 0.86 ? amber : pick < 0.95 ? ice : ruby;
      bulbColor[i * 3] = c[0];
      bulbColor[i * 3 + 1] = c[1];
      bulbColor[i * 3 + 2] = c[2];
      bulbPhase[i] = rng() * TAU;
    }
    const bulbGeometry = new THREE.BufferGeometry();
    bulbGeometry.setAttribute('position', new THREE.BufferAttribute(bulbPos, 3));
    bulbGeometry.setAttribute('aColor', new THREE.BufferAttribute(bulbColor, 3));
    bulbGeometry.setAttribute('aPhase', new THREE.BufferAttribute(bulbPhase, 1));
    this.#bulbMaterial = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: quality.dpr },
        uBoost: { value: 1 },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aColor;
        attribute float aPhase;
        uniform float uTime;
        uniform float uPixelRatio;
        uniform float uBoost;
        varying vec3 vColor;
        varying float vTw;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          float tw = 0.72 + 0.28 * sin(uTime * (1.05 + fract(aPhase) * 1.6) + aPhase);
          vTw = tw;
          vColor = aColor;
          gl_Position = projectionMatrix * mv;
          gl_PointSize = (3.7 + tw * 2.1 + step(0.8, fract(aPhase * 2.3)) * 1.15) * uPixelRatio * uBoost * (14.5 / max(1.0, -mv.z));
        }
      `,
      fragmentShader: /* glsl */ `
          varying vec3 vColor;
          varying float vTw;
          uniform float uBoost;
        void main() {
          vec2 p = gl_PointCoord - 0.5;
          float d = length(p);
          float core = smoothstep(0.17, 0.035, d);
          float halo = smoothstep(0.5, 0.08, d) * 0.68;
          float alpha = (core + halo) * vTw;
          if (alpha < 0.01) discard;
          gl_FragColor = vec4(vColor * (1.55 + 0.35 * uBoost), alpha);
        }
      `,
    });
    const bulbs = new THREE.Points(bulbGeometry, this.#bulbMaterial);
    bulbs.name = 'tree-lights';
    bulbs.frustumCulled = false;
    bulbs.renderOrder = 8;
    this.group.add(bulbs);

    // ---------------- glass baubles, drops, bells, stars, pearl beads ----------------
    const shuffled = ornamentAnchors.slice();
    for (let i = shuffled.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    const ornamentTarget = quality.tier === 'low' ? 30 : quality.tier === 'medium' ? 34 : 39;
    const glass = [
      materials.glassRuby,
      materials.glassGold,
      materials.glassEmerald,
      materials.glassPearl,
      materials.glassRuby,
      materials.glassGold,
      materials.glassSapphire,
      materials.glassPearl,
    ];
    const stringGeo = new THREE.CylinderGeometry(1, 1, 1, 5);
    for (let i = 0; i < ornamentTarget; i += 1) {
      const anchor = (shuffled[i % shuffled.length] ?? new THREE.Vector3(0.4, 1.2, 0.2)).clone();
      anchor.x += (rng() - 0.5) * 0.03;
      anchor.z += (rng() - 0.5) * 0.03;
      const pivot = new THREE.Group();
      pivot.position.copy(anchor);
      const stringLen = 0.07 + rng() * 0.1;
      const string = new THREE.Mesh(stringGeo, materials.brassAged);
      string.scale.set(0.0029, stringLen, 0.0029);
      string.position.y = -stringLen / 2;
      pivot.add(string);
      const hang = new THREE.Group();
      hang.position.y = -stringLen;
      pivot.add(hang);

      const material = glass[i % glass.length];
      const cap = new THREE.Mesh(CAP_GEO, materials.brass);
      const ring = new THREE.Mesh(RING_GEO, materials.brass);
      cap.castShadow = false;
      ring.castShadow = false;

      if (i % 11 === 5) {
        // little golden bell
        const bell = new THREE.Mesh(BELL_ORN_GEO, materials.ribbonGold);
        bell.scale.setScalar(0.068);
        bell.position.y = -0.068;
        bell.castShadow = true;
        hang.add(bell);
        const clapper = new THREE.Mesh(SPHERE_GEO, materials.brass);
        clapper.scale.setScalar(0.018);
        clapper.position.y = -0.118;
        hang.add(clapper);
        cap.scale.set(0.016, 0.022, 0.016);
        cap.position.y = -0.006;
        ring.scale.setScalar(0.017);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.01;
        hang.add(cap, ring);
      } else if (i % 9 === 4) {
        // pressed-glass star
        const star = new THREE.Mesh(STAR_ORN_GEO, i % 2 === 0 ? materials.starGold : material);
        const size = 0.062 + rng() * 0.022;
        star.scale.setScalar(size);
        star.position.y = -size;
        star.rotation.y = (rng() - 0.5) * 0.7;
        star.position.z = 0.02;
        hang.add(star);
        cap.scale.set(size * 0.24, size * 0.32, size * 0.24);
        cap.position.y = -size * 0.08;
        ring.scale.setScalar(size * 0.3);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.008;
        hang.add(cap, ring);
      } else if (i % 5 === 2) {
        // long teardrop
        const size = 0.057 + rng() * 0.033;
        const drop = new THREE.Mesh(TEARDROP_GEO, material);
        drop.scale.setScalar(size);
        drop.position.y = -size * 0.82;
        drop.castShadow = false;
        hang.add(drop);
        cap.scale.set(size * 0.27, size * 0.28, size * 0.27);
        cap.position.y = -size * 0.03;
        ring.scale.setScalar(size * 0.27);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.009;
        hang.add(cap, ring);
      } else {
        const size = 0.059 + rng() * 0.031;
        const bauble = new THREE.Mesh(SPHERE_GEO, material);
        bauble.scale.set(size, size * 1.035, size);
        bauble.position.y = -size * 1.08;
        bauble.castShadow = false;
        hang.add(bauble);
        // raised decorative band around the equator
        const band = new THREE.Mesh(RING_GEO, materials.glassPearl === material ? materials.brass : materials.ribbonGold);
        band.scale.set(size * 1.012, size * 1.012, size * 1.012);
        band.rotation.x = Math.PI / 2;
        band.position.y = -size * 1.08;
        hang.add(band);
        cap.scale.set(size * 0.28, size * 0.3, size * 0.28);
        cap.position.y = -size * 0.045;
        ring.scale.setScalar(size * 0.28);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.004;
        hang.add(cap, ring);
      }
      this.group.add(pivot);
      this.#swings.push({ pivot, phase: rng() * TAU, amplitude: 0.012 + rng() * 0.018 });
    }
    this.#ornamentCount = ornamentTarget;

    // ---------------- extruded star on top ----------------
    const star = new THREE.Mesh(extrudedStar(0.19, 0.06, 0.07, 4), materials.starGold);
    star.name = 'fir-top-star';
    star.position.y = 2.44;
    star.rotation.y = -0.08;
    star.castShadow = true;
    this.group.add(star);
    const starHalo = new THREE.Sprite(materials.glowGold);
    starHalo.position.set(0, 2.44, -0.03);
    starHalo.scale.set(0.72, 0.72, 1);
    this.group.add(starHalo);
    this.#starHalo = starHalo;
    // ---------------- gifts under the tree ----------------
    const paperRed = new THREE.MeshPhysicalMaterial({ color: '#8f2d2a', roughness: 0.55, sheen: 0.55, sheenColor: new THREE.Color('#e5a483'), clearcoat: 0.15 });
    const paperIvory = new THREE.MeshPhysicalMaterial({ color: '#d6c5a5', roughness: 0.62, sheen: 0.5, sheenColor: new THREE.Color('#fff2d7') });
    const paperGreen = new THREE.MeshPhysicalMaterial({ color: '#2e5341', roughness: 0.58, sheen: 0.45, sheenColor: new THREE.Color('#97b5a3') });
    const paperBlue = new THREE.MeshPhysicalMaterial({ color: '#385a70', roughness: 0.5, sheen: 0.45, sheenColor: new THREE.Color('#b1d4e1') });
    const paperGold = new THREE.MeshPhysicalMaterial({ color: '#aa874d', roughness: 0.42, metalness: 0.25, sheen: 0.45, sheenColor: new THREE.Color('#ffe3a2') });
    const giftSpecs: Array<{ x: number; z: number; w: number; h: number; d: number; rot: number; paper: THREE.Material; ribbon: THREE.Material }> = [
      { x: 0.31, z: 0.21, w: 0.17, h: 0.125, d: 0.145, rot: 0.28, paper: paperRed, ribbon: materials.ribbonGold },
      { x: -0.26, z: 0.3, w: 0.15, h: 0.1, d: 0.13, rot: -0.24, paper: paperIvory, ribbon: materials.ribbon },
      { x: 0.4, z: -0.02, w: 0.115, h: 0.14, d: 0.11, rot: 0.62, paper: paperGreen, ribbon: materials.ribbonGold },
      { x: -0.34, z: 0.0, w: 0.125, h: 0.085, d: 0.105, rot: -0.52, paper: paperBlue, ribbon: materials.ribbon },
      { x: 0.11, z: 0.4, w: 0.2, h: 0.105, d: 0.145, rot: 0.14, paper: paperGold, ribbon: materials.ribbon },
      { x: -0.13, z: -0.34, w: 0.14, h: 0.1, d: 0.12, rot: 0.3, paper: paperRed, ribbon: materials.ribbonGold },
    ];
    for (const spec of giftSpecs) {
      const gift = new THREE.Group();
      const worldX = TREE_POS.x + spec.x;
      const worldZ = TREE_POS.z + spec.z;
      const ground = terrainHeightAt(worldX, worldZ) - treeBaseY;
      gift.position.set(spec.x, ground, spec.z);
      gift.rotation.y = spec.rot;
      const body = new THREE.Mesh(GIFT_GEO, spec.paper);
      body.scale.set(spec.w, spec.h, spec.d);
      body.position.y = spec.h / 2;
      body.castShadow = true;
      body.receiveShadow = true;
      gift.add(body);
      const bandV = new THREE.Mesh(UNIT_BOX_GIFT, spec.ribbon);
      bandV.scale.set(spec.w * 0.16, spec.h + 0.008, spec.d + 0.008);
      bandV.position.y = spec.h / 2 + 0.003;
      gift.add(bandV);
      const bandH = new THREE.Mesh(UNIT_BOX_GIFT, spec.ribbon);
      bandH.scale.set(spec.w + 0.008, spec.h * 0.15, spec.d + 0.008);
      bandH.position.y = spec.h * 0.5;
      gift.add(bandH);
      // bow loops and knot
      for (const side of [-1, 1]) {
        const loop = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.011, 6, 16, Math.PI * 1.7), spec.ribbon);
        loop.position.set(side * 0.025, spec.h + 0.028, 0);
        loop.rotation.set(0, 0, side * 0.7);
        loop.scale.z = 0.6;
        gift.add(loop);
      }
      const knot = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), spec.ribbon);
      knot.position.y = spec.h + 0.026;
      gift.add(knot);
      snowBoxTree(gift, spec.w * 0.55, 0.025, spec.d * 0.5, 0.02, spec.h + 0.015, 0.02, materials.snowSoft);
      this.group.add(gift);
      this.#giftCount += 1;
    }

    this.group.add(this.tagLayer);
    // Hang user-facing tags on the camera-facing boughs first. The old random
    // anchor order could bury a new wish behind the tree with no feedback.
    this.#wishAnchors.sort((a, b) => this.#wishScore(b) - this.#wishScore(a));
    this.#frontWishAnchors = this.#wishAnchors.filter((anchor) => anchor.z > 0.08);
    this.#featuredWishAnchors = this.#wishAnchors
      .filter((anchor) => anchor.y >= 1.2 && anchor.z >= 0.3)
      .sort((a, b) => this.#featuredScore(b) - this.#featuredScore(a));
    this.addWishTag({ name: 'A passer-by', text: 'May every winter night keep a light on.', color: '#9d332d' }, false);
    this.addWishTag({ name: 'From the valley', text: 'May the first snow bring you joy all year.', color: '#2f5f48' }, false);

    const firHit = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.82, 2.2, 12),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    firHit.position.set(0, 1.25, 0);
    firHit.name = 'hit-wishing-fir';
    firHit.userData.hotspot = 'fir';
    this.hotspotHits.push(firHit);
    this.group.add(firHit);

    void rng;
  }

  #wishScore(anchor: THREE.Vector3): number {
    return anchor.z - Math.abs(anchor.x) * 0.45 - Math.abs(anchor.y - 1.25) * 0.1;
  }

  #featuredScore(anchor: THREE.Vector3): number {
    return anchor.z * 1.4 - Math.abs(anchor.x) * 0.32 - Math.abs(anchor.y - 1.68) * 0.2;
  }

  #releaseFreshTag(): void {
    if (!this.#freshTag) return;
    const fresh = this.#freshTag;
    fresh.halo.removeFromParent();
    fresh.halo.material.dispose();
    fresh.pivot.scale.setScalar(1);
    this.#freshTag = null;
  }

  #takeWishAnchor(featured: boolean): THREE.Vector3 | null {
    if (featured) {
      while (this.#featuredCursor < this.#featuredWishAnchors.length) {
        const candidate = this.#featuredWishAnchors[this.#featuredCursor];
        this.#featuredCursor += 1;
        if (!this.#usedWishAnchors.has(candidate)) return candidate;
      }
    }
    while (this.#wishCursor < this.#wishAnchors.length) {
      const candidate = this.#wishAnchors[this.#wishCursor];
      this.#wishCursor += 1;
      if (!this.#usedWishAnchors.has(candidate)) return candidate;
    }
    if (this.#wishAnchors.length === 0) return null;
    const fallback = this.#wishAnchors[this.#wishCursor % this.#wishAnchors.length];
    this.#wishCursor += 1;
    return fallback;
  }

  addWishTag(input: WishTagInput, highlight = false, prominent = highlight): boolean {
    const anchor = this.#takeWishAnchor(prominent);
    if (!anchor) return false;
    this.#usedWishAnchors.add(anchor);
    if (highlight) this.#releaseFreshTag();
    const texture = this.#maps.makeWishTag(input);
    const material = new THREE.MeshStandardMaterial({
      map: texture,
      roughness: 0.86,
      metalness: 0,
      side: THREE.DoubleSide,
      transparent: false,
      alphaTest: 0.01,
    });
    const pivot = new THREE.Group();
    pivot.position.copy(anchor);
    const stringLen = 0.09 + (this.#wishCursor % 3) * 0.028;
    // Hanging a tag forward of the needles (on a slanted ribbon) keeps both
    // visitor wishes and fresh tags readable; the old flush-with-bark knot
    // buried them behind the next whorl in three-quarter views.
    const lead = prominent ? 0.55 : 0.2;
    const stringSpan = Math.hypot(stringLen, lead);
    const string = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0032, 0.0032, stringSpan, 5),
      this.#materials.ribbonGold,
    );
    string.position.set(0, -stringLen / 2, lead / 2);
    string.rotation.x = -Math.atan2(lead, stringLen);
    pivot.add(string);
    // Larger than the first pass so the paper is readable at overview scale.
    const tagWidth = 0.42;
    const tagHeight = 0.21;
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(tagWidth, tagHeight), material);
    plane.position.set(0, -stringLen - tagHeight / 2 - 0.01, lead);
    const faceAngle = ((this.#wishCursor * 0.618) % 1 - 0.5) * 0.75;
    // A freshly hung wish faces the viewer almost squarely so the ink reads;
    // older tags keep a little natural turn on the bough.
    plane.rotation.y = prominent ? faceAngle * 0.22 : faceAngle;
    plane.rotation.z = ((this.#wishCursor * 0.414) % 1 - 0.5) * (prominent ? 0.03 : 0.08);
    plane.castShadow = true;
    pivot.add(plane);
    if (input.id) {
      plane.userData.hotspot = 'wish';
      plane.userData.wishId = input.id;
      this.#wishTargets.push(plane);
    }
    const hole = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.003, 5, 12), this.#materials.brass);
    hole.position.set(-tagWidth * 0.2, -stringLen - 0.008, lead + 0.002);
    hole.rotation.y = plane.rotation.y;
    pivot.add(hole);
    this.tagLayer.add(pivot);
    this.#swings.push({ pivot, phase: this.#wishCursor * 1.37, amplitude: 0.035 });
    this.#tagCount += 1;

    if (highlight) {
      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.#maps.glow,
          color: '#ffd07a',
          transparent: true,
          opacity: 0.5,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      halo.position.copy(plane.position);
      // Sit just behind the paper so the opaque tag keeps its crisp ink and
      // the additive glow reads as a halo around its edges rather than a veil.
      halo.position.z -= 0.1;
      halo.scale.set(0.72, 0.56, 1);
      pivot.add(halo);
      this.#freshTag = { pivot, halo, age: 0 };
    }

    this.group.updateWorldMatrix(true, true);
    plane.getWorldPosition(this.#lastWishPosition);
    this.#hasLastWish = true;
    return true;
  }

  flare(amount = 1): void {
    this.#flare = Math.max(this.#flare, clamp(amount, 0, 1.5));
  }

  getWishHitTargets(): THREE.Mesh[] {
    return this.#wishTargets;
  }

  getWishPosition(id: string): THREE.Vector3 | null {
    const plane = this.#wishTargets.find((mesh) => mesh.userData.wishId === id);
    if (!plane) return null;
    this.group.updateWorldMatrix(true, true);
    return plane.getWorldPosition(new THREE.Vector3());
  }

  /** Unhang a visitor tag and free only the GPU resources owned by that tag. */
  removeWishTag(id: string): boolean {
    const index = this.#wishTargets.findIndex((mesh) => mesh.userData.wishId === id);
    if (index < 0) return false;
    const [plane] = this.#wishTargets.splice(index, 1);
    const pivot = plane.parent;
    if (!pivot) return false;
    if (this.#freshTag?.pivot === pivot) this.#releaseFreshTag();
    pivot.removeFromParent();
    for (const child of [...pivot.children]) {
      if (child instanceof THREE.Mesh) {
        if (child === plane) {
          const material = child.material as THREE.MeshStandardMaterial;
          material.map?.dispose();
          material.dispose();
        }
        child.geometry.dispose();
      }
    }
    this.#swings = this.#swings.filter((swing) => swing.pivot !== pivot);
    this.#tagCount = Math.max(0, this.#tagCount - 1);
    return true;
  }

  getLastWishPosition(): THREE.Vector3 | null {
    return this.#hasLastWish ? this.#lastWishPosition.clone() : null;
  }

  update(dt: number, elapsed: number): void {
    this.#bulbMaterial.uniforms.uTime.value = elapsed;
    this.#flare = Math.max(0, this.#flare - dt * 0.55);
    this.#bulbMaterial.uniforms.uBoost.value = 1 + this.#flare * 0.85;
    this.#starHalo.scale.setScalar(0.72 + this.#flare * 0.24);

    if (this.#freshTag) {
      const fresh = this.#freshTag;
      fresh.age += dt;
      const t = Math.min(1, fresh.age / 0.48);
      const pop = 0.55 + 0.45 * (1 - Math.pow(1 - t, 3));
      const settle = Math.min(1, fresh.age / 3.6);
      fresh.pivot.scale.setScalar(pop * (1 + 0.028 * Math.sin(fresh.age * 5.2) * (1 - settle)));
      const glow = Math.pow(1 - settle, 1.5);
      fresh.halo.material.opacity = 0.14 + glow * 0.56;
      fresh.halo.scale.set(0.7 + glow * 0.22, 0.54 + glow * 0.18, 1);
      if (fresh.age > 3.8) this.#releaseFreshTag();
    }

    if (this.#reduceMotion) return;
    for (const swing of this.#swings) {
      swing.pivot.rotation.z = Math.sin(elapsed * 0.62 + swing.phase) * swing.amplitude;
      swing.pivot.rotation.x = Math.cos(elapsed * 0.47 + swing.phase * 1.3) * swing.amplitude * 0.45;
    }
  }

  audit(): Record<string, unknown> {
    return {
      type: 'wish-fir',
      needles: this.#needleCount,
      ornaments: this.#ornamentCount,
      bulbs: this.#bulbCount,
      gifts: this.#giftCount,
      snowClumps: this.#snowClumps,
      branches: this.#branchCurves,
      wishTags: this.#tagCount,
      interactiveWishTags: this.#wishTargets.length,
      visibleWishAnchors: this.#frontWishAnchors.length,
      featuredWishAnchors: this.#featuredWishAnchors.length,
      lastWishWorld: this.#hasLastWish ? this.#lastWishPosition.toArray() : null,
    };
  }
}

const UNIT_BOX_GIFT = new THREE.BoxGeometry(1, 1, 1);

function snowBoxTree(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  material: THREE.Material,
): void {
  const snow = new THREE.Mesh(SNOW_CLUMP_GEO, material);
  snow.scale.set(w, h, d);
  snow.position.set(x, y, z);
  parent.add(snow);
}
