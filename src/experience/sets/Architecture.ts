import * as THREE from 'three';
import type { WorldContext } from '../Experience';
import {
  CHAPEL_POS,
  FLOOR_Y,
  HOUSE_SPOTS,
  terrainHeightAt,
} from './Terrain';
import {
  createPointedArchGeometry,
  mergeGeometries,
  mergeStaticMeshes,
  roundedBox,
  triangularPrism,
} from '../utils/geometry';
import { mulberry32, TAU } from '../utils/math';

const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);
const SNOW_CUBE = roundedBox(1, 1, 1, 0.2, 2);
const ROOF_PRISM = triangularPrism(1, 1, 1);

interface HouseMaterials {
  leafGreen: THREE.MeshStandardMaterial;
  burgundy: THREE.MeshStandardMaterial;
  navy: THREE.MeshStandardMaterial;
  brick: THREE.MeshStandardMaterial;
  brickDark: THREE.MeshStandardMaterial;
  iceSpike: THREE.MeshPhysicalMaterial;
  awningRed: THREE.MeshStandardMaterial;
  awningCocoa: THREE.MeshStandardMaterial;
  winterGreen: THREE.MeshStandardMaterial;
  berry: THREE.MeshStandardMaterial;
}

interface HouseSpec {
  key: keyof typeof HOUSE_SPOTS;
  sign: string;
  width: number;
  height: number;
  depth: number;
  facade: THREE.Material;
  roof: THREE.Material;
  trim: THREE.Material;
  shutter: THREE.Material;
  door: THREE.Material;
  awnings?: 'red' | 'cocoa';
  gablePane: THREE.Material;
  windowPanes: [THREE.Material, THREE.Material, THREE.Material];
  timber: boolean;
}

function box(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  material: THREE.Material,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0,
  cast = true,
): THREE.Mesh {
  const mesh = new THREE.Mesh(UNIT_BOX, material);
  mesh.scale.set(w, h, d);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function snowBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  material: THREE.Material,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0,
): THREE.Mesh {
  const mesh = new THREE.Mesh(SNOW_CUBE, material);
  mesh.scale.set(w, h, d);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function makeStripeTexture(a: string, b: string, stripeCount = 14): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable');
  for (let i = 0; i < stripeCount; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? a : b;
    const x = (i / stripeCount) * 512;
    ctx.fillRect(x, 0, 512 / stripeCount + 0.5, 128);
  }
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, 'rgba(255, 242, 204, 0.2)');
  grad.addColorStop(1, 'rgba(25, 13, 8, 0.28)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = 'rgba(40, 24, 15, 0.35)';
  for (let i = 0; i < stripeCount; i += 1) {
    ctx.fillRect((i / stripeCount) * 512 - 1, 0, 2, 128);
  }
  ctx.fillStyle = b;
  ctx.fillRect(0, 118, 512, 10);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}

function makeGableWindowGeometry(): THREE.ShapeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.5, 0);
  shape.lineTo(0, 1);
  shape.lineTo(0.5, 0);
  shape.closePath();
  return new THREE.ShapeGeometry(shape);
}
const GABLE_TRIANGLE = makeGableWindowGeometry();

/**
 * One reusable evergreen wreath in unit-radius space. Sharing three merged
 * geometries across the chapel and four shop doors keeps five detailed wreaths
 * (ring, irregular sprigs, berries, velvet bow) down to twenty draw calls.
 */
function buildWreathKit(): { foliage: THREE.BufferGeometry; berries: THREE.BufferGeometry; bow: THREE.BufferGeometry } {
  const foliageParts: THREE.BufferGeometry[] = [];
  const berryParts: THREE.BufferGeometry[] = [];
  const bowParts: THREE.BufferGeometry[] = [];

  foliageParts.push(new THREE.TorusGeometry(0.93, 0.23, 8, 28));
  for (let i = 0; i < 14; i += 1) {
    const a = (i / 14) * TAU + 0.11;
    const leaf = new THREE.ConeGeometry(0.13, 0.5 + (i % 3) * 0.055, 5);
    leaf.translate(0, 0.82, 0.035 + (i % 2) * 0.05);
    leaf.rotateZ(a - Math.PI / 2);
    leaf.rotateX(((i % 3) - 1) * 0.17);
    foliageParts.push(leaf);
    const side = i % 2 === 0 ? 1 : -1;
    const sprig = new THREE.ConeGeometry(0.095, 0.38, 5);
    sprig.translate(0, 0.95, 0.07);
    sprig.rotateZ(a - Math.PI / 2 + side * 0.56);
    sprig.rotateX(side * 0.12);
    foliageParts.push(sprig);
  }
  for (let i = 0; i < 9; i += 1) {
    const a = (i / 9) * TAU + 0.5;
    const berry = new THREE.SphereGeometry(0.082, 8, 6);
    berry.translate(Math.cos(a) * 0.98 + (i % 2 === 0 ? 0.04 : -0.04), Math.sin(a) * 0.98, 0.17);
    berryParts.push(berry);
  }
  for (const side of [-1, 1]) {
    const loop = new THREE.SphereGeometry(0.28, 10, 8);
    loop.scale(1, 0.52, 0.36);
    loop.rotateZ(side * 0.48);
    loop.translate(side * 0.25, -1.05, 0.16);
    bowParts.push(loop);
    const tail = new THREE.ConeGeometry(0.1, 0.46, 4);
    tail.rotateZ(Math.PI + side * 0.24);
    tail.translate(side * 0.14, -1.38, 0.12);
    bowParts.push(tail);
  }
  const knot = new THREE.SphereGeometry(0.15, 10, 8);
  knot.scale(1.05, 0.82, 0.72);
  knot.translate(0, -1.04, 0.24);
  bowParts.push(knot);

  const merge = (parts: THREE.BufferGeometry[], label: string): THREE.BufferGeometry => {
    const merged = mergeGeometries(parts);
    if (!merged) throw new Error(`Unable to merge wreath ${label}`);
    return merged;
  };
  return {
    foliage: merge(foliageParts, 'foliage'),
    berries: merge(berryParts, 'berries'),
    bow: merge(bowParts, 'bow'),
  };
}
const WREATH_KIT = buildWreathKit();

export class Architecture {
  readonly group = new THREE.Group();
  readonly smokePoints: THREE.Vector3[] = [];
  #houseCount = 0;
  #windowCount = 0;
  #meshCount = 0;
  #sourceMeshCount = 0;
  #mergedMeshCount = 0;
  #leftAloneCount = 0;
  #wreathCount = 0;
  #windowLight: THREE.PointLight;

  constructor(context: WorldContext) {
    this.group.name = 'MiniatureTown';
    const { materials, maps, quality } = context;

    const hMaterials: HouseMaterials = {
      leafGreen: new THREE.MeshStandardMaterial({ color: '#385443', roughness: 0.76 }),
      burgundy: new THREE.MeshStandardMaterial({ color: '#5c272b', roughness: 0.72 }),
      navy: new THREE.MeshStandardMaterial({ color: '#233a44', roughness: 0.72 }),
      brick: new THREE.MeshStandardMaterial({ color: '#734435', roughness: 0.9 }),
      brickDark: new THREE.MeshStandardMaterial({ color: '#4d2e27', roughness: 0.9 }),
      iceSpike: new THREE.MeshPhysicalMaterial({
        color: '#d7e8e7',
        roughness: 0.1,
        metalness: 0.03,
        transparent: true,
        opacity: 0.82,
        clearcoat: 1,
        envMapIntensity: 1.7,
      }),
      awningRed: new THREE.MeshStandardMaterial({
        map: makeStripeTexture('#bd4d3e', '#e9d8b5', 16),
        roughness: 0.86,
        side: THREE.DoubleSide,
      }),
      awningCocoa: new THREE.MeshStandardMaterial({
        map: makeStripeTexture('#5b3323', '#d6ba88', 16),
        roughness: 0.86,
        side: THREE.DoubleSide,
      }),
      winterGreen: new THREE.MeshStandardMaterial({ color: '#224f3e', roughness: 0.84 }),
      berry: new THREE.MeshStandardMaterial({ color: '#a4312d', roughness: 0.5 }),
    };

    this.#buildChapel(context, hMaterials, quality.tier === 'low');
    this.#buildHouse(context, hMaterials, {
      key: 'confiserie',
      sign: 'confiserie',
      width: 0.62,
      height: 0.9,
      depth: 0.52,
      facade: materials.plasterCream,
      roof: materials.slate,
      trim: materials.timber,
      shutter: hMaterials.leafGreen,
      door: hMaterials.burgundy,
      awnings: 'red',
      gablePane: materials.windowWarm,
      windowPanes: [materials.windowWarm, materials.windowAmber, materials.windowWarm],
      timber: true,
    });
    this.#buildHouse(context, hMaterials, {
      key: 'horlogerie',
      sign: 'horlogerie',
      width: 0.58,
      height: 0.82,
      depth: 0.5,
      facade: materials.plasterRose,
      roof: materials.slateWarm,
      trim: materials.timber,
      shutter: hMaterials.navy,
      door: hMaterials.navy,
      gablePane: materials.windowDim,
      windowPanes: [materials.windowAmber, materials.windowWarm, materials.windowDim],
      timber: true,
    });
    this.#buildHouse(context, hMaterials, {
      key: 'librairie',
      sign: 'librairie',
      width: 0.54,
      height: 0.76,
      depth: 0.48,
      facade: materials.plasterBlue,
      roof: materials.slateGreen,
      trim: materials.timber,
      shutter: hMaterials.burgundy,
      door: materials.timberLight,
      gablePane: materials.windowWarm,
      windowPanes: [materials.windowWarm, materials.windowWarm, materials.windowAmber],
      timber: true,
    });
    this.#buildHouse(context, hMaterials, {
      key: 'chocolat',
      sign: 'chocolat',
      width: 0.54,
      height: 0.73,
      depth: 0.46,
      facade: materials.plasterSage,
      roof: materials.slate,
      trim: materials.timberLight,
      shutter: materials.plasterOchre,
      door: hMaterials.burgundy,
      awnings: 'cocoa',
      gablePane: materials.windowWarm,
      windowPanes: [materials.windowAmber, materials.windowWarm, materials.windowWarm],
      timber: true,
    });

    const windowLight = new THREE.PointLight('#ffb764', 1.25, 2.6, 2);
    windowLight.position.set(0.9, 1.75, -0.1);
    this.group.add(windowLight);
    this.#windowLight = windowLight;

    const mergeReport = mergeStaticMeshes(this.group);
    this.#sourceMeshCount = mergeReport.sourceMeshes;
    this.#mergedMeshCount = mergeReport.mergedMeshes;
    this.#leftAloneCount = mergeReport.leftAlone;
    this.group.traverse((node) => {
      if ((node as THREE.Mesh).isMesh) this.#meshCount += 1;
    });
  }

  #buildChapel(context: WorldContext, hm: HouseMaterials, low: boolean): void {
    const { materials, maps } = context;
    const chapel = new THREE.Group();
    chapel.name = 'gothic-chapel';
    const x = CHAPEL_POS.x;
    const z = CHAPEL_POS.z;
    chapel.position.set(x, terrainHeightAt(x, z) - 0.006, z);
    chapel.rotation.y = 0.32;

    const P = 0.055;
    // plinth and nave
    box(chapel, 0.68, 0.085, 0.92, materials.stoneWarm, 0, 0.042, -0.04);
    box(chapel, 0.58, 0.6, 0.82, materials.stone, 0, P + 0.3, -0.04);
    // front step
    box(chapel, 0.68, 0.025, 0.08, materials.stoneWarm, 0, P + 0.13, 0.45, 0, 0, 0, false);

    // steep roof, gables and snow
    const roofY = P + 0.6;
    const roofH = 0.36;
    const roof = new THREE.Mesh(ROOF_PRISM, materials.slate);
    roof.scale.set(0.65, roofH, 0.96);
    roof.position.set(0, roofY, -0.04);
    roof.castShadow = true;
    roof.receiveShadow = true;
    chapel.add(roof);
    const gable = new THREE.Mesh(GABLE_TRIANGLE, materials.stoneWarm);
    gable.scale.set(0.59, roofH, 1);
    gable.position.set(0, roofY, 0.445);
    chapel.add(gable);
    const backGable = new THREE.Mesh(GABLE_TRIANGLE, materials.stoneWarm);
    backGable.scale.set(0.59, roofH, 1);
    backGable.position.set(0, roofY, -0.525);
    backGable.rotation.y = Math.PI;
    chapel.add(backGable);

    // snow slabs on the nave roof
    const halfSpan = 0.35;
    const roofLen = Math.hypot(halfSpan, roofH) + 0.045;
    const roofAngle = Math.atan2(roofH, halfSpan);
    for (const side of [-1, 1]) {
      snowBox(
        chapel,
        roofLen,
        0.04,
        0.995,
        materials.snowSoft,
        side * (halfSpan / 2 + Math.sin(roofAngle) * 0.03),
        roofY + roofH / 2 + Math.cos(roofAngle) * 0.032,
        -0.04,
        0,
        0,
        -side * roofAngle,
      );
    }
    snowBox(chapel, 0.09, 0.07, 0.98, materials.snowSoft, 0, roofY + roofH + 0.035, -0.04);

    // buttresses and pinnacles
    for (const side of [-1, 1]) {
      for (const bz of [-0.34, 0.16]) {
        box(chapel, 0.075, 0.42, 0.085, materials.stoneCool, side * 0.335, P + 0.21, bz);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.13, 4), materials.stoneCool);
        cap.position.set(side * 0.335, P + 0.48, bz);
        cap.rotation.y = Math.PI / 4;
        cap.castShadow = true;
        chapel.add(cap);
        snowBox(chapel, 0.07, 0.035, 0.07, materials.snowSoft, side * 0.335, P + 0.55, bz);
      }
    }

    // front door, a pointed wooden arch inside a stone surround
    const doorFrame = new THREE.Mesh(createPointedArchGeometry(0.185, 0.325, 0.55), materials.stoneWarm);
    doorFrame.position.set(0.04, P + 0.01, 0.392);
    chapel.add(doorFrame);
    const door = new THREE.Mesh(createPointedArchGeometry(0.135, 0.285, 0.56), materials.timberLight);
    door.position.set(0.04, P + 0.012, 0.398);
    chapel.add(door);
    const doorGlow = new THREE.Mesh(
      new THREE.SphereGeometry(0.017, 8, 6),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(2.1, 1.35, 0.62), toneMapped: false }),
    );
    doorGlow.position.set(0.085, P + 0.15, 0.414);
    chapel.add(doorGlow);
    this.#addWreath(chapel, hm, materials.ribbon, 0.04, P + 0.185, 0.44, 0.058);

    // rose window above the door
    const roseY = roofY + 0.135;
    const rose = new THREE.Mesh(new THREE.CircleGeometry(0.105, 32), materials.roseWindow);
    rose.position.set(0.04, roseY, 0.452);
    chapel.add(rose);
    const roseFrame = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.022, 8, 36), materials.stoneWarm);
    roseFrame.position.set(0.04, roseY, 0.455);
    chapel.add(roseFrame);

    // gothic side lancets, with a stone border just behind the glass
    const lancetX = 0.294;
    for (const side of [-1, 1]) {
      for (const ly of [0.33, 0.64]) {
        const border = new THREE.Mesh(createPointedArchGeometry(0.145, 0.315, 0.5), materials.stoneWarm);
        border.position.set(side * (lancetX + 0.004), ly, -0.045);
        border.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
        chapel.add(border);
        const glass = new THREE.Mesh(createPointedArchGeometry(0.112, 0.27, 0.5), materials.stained);
        glass.position.set(side * (lancetX + 0.011), ly, -0.045);
        glass.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
        chapel.add(glass);
      }
    }

    // bell tower on the left of the front gable
    const towerX = -0.235;
    const towerZ = 0.22;
    box(chapel, 0.292, 0.085, 0.292, materials.stoneWarm, towerX, 0.043, towerZ);
    box(chapel, 0.245, 1.26, 0.245, materials.stone, towerX, P + 0.63, towerZ);
    // belfry opening + louvres
    box(chapel, 0.115, 0.18, 0.025, materials.timber, towerX, P + 1.05, towerZ + 0.125);
    for (let i = 0; i < 4; i += 1) {
      box(chapel, 0.125, 0.015, 0.04, materials.timberLight, towerX, P + 0.99 + i * 0.04, towerZ + 0.137);
    }
    // tiny belfry clock face
    const towerClock = new THREE.Mesh(new THREE.CircleGeometry(0.052, 20), materials.dial);
    towerClock.position.set(towerX, P + 0.78, towerZ + 0.126);
    chapel.add(towerClock);
    const towerClockRim = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.01, 6, 20), materials.brass);
    towerClockRim.position.set(towerX, P + 0.78, towerZ + 0.13);
    chapel.add(towerClockRim);
    box(chapel, 0.07, 0.012, 0.012, materials.brassDark, towerX, P + 0.797, towerZ + 0.137, 0, 0, 0.4);
    box(chapel, 0.034, 0.012, 0.012, materials.brassDark, towerX + 0.012, P + 0.79, towerZ + 0.138, 0, 0, -1.2);
    // tower front lancet
    const towerGlass = new THREE.Mesh(createPointedArchGeometry(0.075, 0.16, 0.55), materials.windowWarm);
    towerGlass.position.set(towerX, P + 0.32, towerZ + 0.125);
    chapel.add(towerGlass);

    // spire, snow ridge and cross
    const spireBase = P + 1.26;
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.195, 0.56, 4), materials.slate);
    spire.position.set(towerX, spireBase + 0.28, towerZ);
    spire.rotation.y = Math.PI / 4;
    spire.castShadow = true;
    chapel.add(spire);
    const spireSnow = new THREE.Mesh(new THREE.ConeGeometry(0.152, 0.35, 4), materials.snowSoft);
    spireSnow.position.set(towerX, spireBase + 0.33, towerZ);
    spireSnow.rotation.y = Math.PI / 4;
    spireSnow.castShadow = true;
    chapel.add(spireSnow);
    box(chapel, 0.014, 0.16, 0.014, materials.brass, towerX, spireBase + 0.61, towerZ);
    box(chapel, 0.105, 0.013, 0.013, materials.brass, towerX, spireBase + 0.64, towerZ);
    const crossDot = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 6), materials.brass);
    crossDot.position.set(towerX, spireBase + 0.69, towerZ);
    chapel.add(crossDot);

    // warm halo in the doorway
    const halo = new THREE.Sprite(materials.glowWarm);
    halo.position.set(0.06, P + 0.22, 0.49);
    halo.scale.setScalar(0.55);
    chapel.add(halo);

    if (!low) {
      const chapelLight = new THREE.PointLight('#ffb25f', 1.0, 1.7, 2);
      chapelLight.position.set(0.04, 0.85, 0.1);
      chapel.add(chapelLight);
    }

    // snow caps on the gable edge and a few icicles
    snowBox(chapel, 0.62, 0.045, 0.075, materials.snowSoft, 0, roofY + 0.012, 0.452);
    const rng = mulberry32(918);
    for (let i = 0; i < 8; i += 1) {
      const ix = -0.25 + (i / 7) * 0.5 + (rng() - 0.5) * 0.03;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.05 + rng() * 0.055, 5), hm.iceSpike);
      spike.position.set(ix, roofY + roofH * (1 - Math.abs(ix) / halfSpan) - 0.025, 0.46);
      spike.rotation.x = Math.PI;
      chapel.add(spike);
    }
    // a tiny snow drift tucked against the side wall
    snowBox(chapel, 0.12, 0.09, 0.62, materials.snowSoft, -0.345, 0.1, 0.12, 0, 0, 0.1);

    this.group.add(chapel);
    this.#windowCount += 3;
    chapel.updateMatrixWorld(true);
  }

  #buildHouse(context: WorldContext, hm: HouseMaterials, spec: HouseSpec): void {
    const { materials, maps } = context;
    const spot = HOUSE_SPOTS[spec.key];
    const house = new THREE.Group();
    house.name = `townhouse-${spec.key}`;
    house.position.set(spot.x, terrainHeightAt(spot.x, spot.z) - 0.012, spot.z);
    house.rotation.y = spot.rot;

    const P = 0.085;
    const w = spec.width;
    const h = spec.height;
    const d = spec.depth;
    const roofY = P + h;
    const roofH = w * 0.57;
    const halfSpan = w / 2 + 0.045;
    const angle = Math.atan2(roofH, halfSpan);
    const roofLen = Math.hypot(halfSpan, roofH) + 0.055;

    // stone plinth and plaster body
    box(house, w + 0.045, 0.105, d + 0.045, materials.stoneWarm, 0, 0.052, 0);
    box(house, w, h, d, spec.facade, 0, P + h / 2, 0);

    // roof prism, gables, snow panels and ridge
    const roofPrism = new THREE.Mesh(ROOF_PRISM, spec.roof);
    roofPrism.scale.set(w + 0.1, roofH, d + 0.11);
    roofPrism.position.set(0, roofY, 0);
    roofPrism.castShadow = true;
    roofPrism.receiveShadow = true;
    house.add(roofPrism);

    const frontGable = new THREE.Mesh(GABLE_TRIANGLE, spec.facade);
    frontGable.scale.set(w, roofH, 1);
    frontGable.position.set(0, roofY + 0.002, d / 2 + 0.059);
    house.add(frontGable);
    const rearGable = new THREE.Mesh(GABLE_TRIANGLE, spec.facade);
    rearGable.scale.set(w, roofH, 1);
    rearGable.position.set(0, roofY + 0.002, -d / 2 - 0.059);
    rearGable.rotation.y = Math.PI;
    house.add(rearGable);

    for (const side of [-1, 1]) {
      snowBox(
        house,
        roofLen,
        0.044,
        d + 0.18,
        materials.snowSoft,
        side * (halfSpan / 2 + Math.sin(angle) * 0.038),
        roofY + roofH / 2 + Math.cos(angle) * 0.04,
        0.005,
        0,
        0,
        -side * angle,
      );
    }
    snowBox(house, 0.095, 0.075, d + 0.19, materials.snowSoft, 0, roofY + roofH + 0.045, 0.005);

    // facade timbering, kept to the frame and floor belt so it never hides windows
    const zBeam = d / 2 + 0.012;
    if (spec.timber) {
      box(house, w - 0.03, 0.024, 0.024, spec.trim, 0, P + 0.4, zBeam);
      for (const side of [-1, 1]) {
        box(house, 0.024, h - 0.03, 0.024, spec.trim, side * (w / 2 - 0.014), P + h / 2, zBeam);
      }
      // gable king post and two collar beams
      const zGable = d / 2 + 0.064;
      box(house, 0.018, roofH * 0.82, 0.022, spec.trim, 0, roofY + roofH * 0.53, zGable);
      box(house, w * 0.55, 0.018, 0.022, spec.trim, 0, roofY + roofH * 0.65, zGable);
      for (const side of [-1, 1]) {
        box(
          house,
          Math.hypot(halfSpan, roofH) * 0.8,
          0.018,
          0.022,
          spec.trim,
          side * halfSpan * 0.31,
          roofY + roofH * 0.42,
          zGable,
          0,
          0,
          -side * angle,
        );
      }
    } else {
      box(house, w + 0.03, 0.028, 0.032, spec.trim, 0, P + 0.39, zBeam);
      box(house, w + 0.04, 0.032, 0.036, spec.trim, 0, P + h - 0.012, zBeam);
    }

    // upper window row: three windows with different lived-in light
    const upperY = P + h - 0.14;
    const upperH = Math.min(0.185, h - 0.34);
    const upperW = w * 0.176;
    for (let i = 0; i < 3; i += 1) {
      const wx = (i - 1) * w * 0.31;
      const paneMat = spec.windowPanes[i];
      this.#addWindow(house, context, hm, {
        x: wx,
        y: upperY,
        z: d / 2 + 0.01,
        w: upperW,
        h: upperH,
        pane: paneMat,
        trim: spec.trim,
        shutters: i === 1 ? spec.shutter : undefined,
        flowerBox: i === 2 && spec.key === 'confiserie',
      });
      this.#windowCount += 1;
    }

    // gable window
    const gableY = roofY + roofH * 0.34;
    this.#addWindow(house, context, hm, {
      x: 0,
      y: gableY,
      z: d / 2 + 0.064,
      w: w * 0.155,
      h: roofH * 0.36,
      pane: spec.gablePane,
      trim: spec.trim,
    });
    this.#windowCount += 1;

    // ground-floor shop window and arched door
    const shopW = w * 0.49;
    const shopH = 0.225;
    const shopX = -w * 0.145;
    const doorX = w * 0.27;
    this.#addWindow(house, context, hm, {
      x: shopX,
      y: P + 0.185,
      z: d / 2 + 0.01,
      w: shopW,
      h: shopH,
      pane: materials.windowAmber,
      trim: spec.trim,
      mullionCols: 2,
    });
    this.#windowCount += 1;
    this.#addDoor(house, hm, doorX, P, d / 2 + 0.013, w * 0.175, 0.265, spec.door, spec.trim);
    this.#addWreath(house, hm, materials.ribbon, doorX, P + 0.17, d / 2 + 0.064, Math.min(0.056, w * 0.088));

    // shop sign, slightly proud of the timber belt
    const signY = P + 0.452;
    const signW = w * 0.79;
    const signH = 0.1;
    box(house, signW + 0.035, signH + 0.03, 0.024, materials.brassAged, 0, signY, d / 2 + 0.036);
    const signMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: maps.signs[spec.sign],
      roughness: 0.55,
      metalness: 0.08,
      emissive: new THREE.Color('#bd9258'),
      emissiveMap: maps.signs[spec.sign],
      emissiveIntensity: 0.12,
    });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(signW, signH), signMat);
    sign.position.set(0, signY, d / 2 + 0.05);
    house.add(sign);
    for (const side of [-1, 1]) {
      box(house, 0.009, 0.075, 0.009, materials.brassAged, side * signW * 0.37, signY + signH / 2 + 0.038, d / 2 + 0.035);
    }

    // striped awning over the shop window
    if (spec.awnings) {
      const awningMat = spec.awnings === 'red' ? hm.awningRed : hm.awningCocoa;
      const aw = shopW + 0.055;
      const ad = 0.135;
      const ay = P + 0.318;
      const az = d / 2 + 0.074;
      const awning = new THREE.Mesh(UNIT_BOX, awningMat);
      awning.scale.set(aw, 0.012, ad);
      awning.position.set(shopX, ay, az);
      awning.rotation.x = 0.48;
      awning.castShadow = true;
      house.add(awning);
      box(house, aw, 0.045, 0.01, awningMat, shopX, ay - 0.036, az + ad / 2 - 0.005, 0, 0, 0, true);
    }

    // chimneys
    const chimneySides = spec.key === 'confiserie' ? [1] : spec.key === 'librairie' ? [-1] : [spec.key === 'chocolat' ? -1 : 1];
    for (const side of chimneySides) {
      const cx = side * w * 0.22;
      const cz = -d * 0.12;
      const cy = roofY + roofH * 0.55;
      box(house, 0.09, 0.34, 0.09, hm.brick, cx, cy + 0.09, cz);
      box(house, 0.115, 0.035, 0.115, materials.stoneWarm, cx, cy + 0.275, cz);
      snowBox(house, 0.13, 0.045, 0.13, materials.snowSoft, cx, cy + 0.315, cz, 0, 0.12, 0);
      // second smaller stack
      box(house, 0.07, 0.26, 0.075, hm.brickDark, cx + side * 0.055, cy + 0.05, cz - 0.065);
      snowBox(house, 0.1, 0.04, 0.1, materials.snowSoft, cx + side * 0.055, cy + 0.19, cz - 0.065, 0, -0.1, 0);
      const localTop = new THREE.Vector3(cx, cy + 0.35, cz);
      house.updateMatrixWorld(true);
      this.smokePoints.push(localTop.applyMatrix4(house.matrixWorld));
    }

    // icicles hanging from the front edge of both snow slopes
    const rng = mulberry32(120 + this.#houseCount * 17);
    for (let i = 0; i < 7; i += 1) {
      const ix = -halfSpan * 0.82 + (i / 6) * halfSpan * 1.64 + (rng() - 0.5) * 0.03;
      const eaveY = roofY + roofH * (1 - Math.abs(ix) / halfSpan);
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.045 + rng() * 0.06, 5), hm.iceSpike);
      spike.position.set(ix, eaveY - 0.04, d / 2 + 0.06);
      spike.rotation.x = Math.PI;
      house.add(spike);
    }

    // warm halo around the lit upper windows
    const halo = new THREE.Sprite(materials.glowWindow);
    halo.position.set(0, upperY, d / 2 + 0.14);
    halo.scale.set(w * 1.05, upperH * 2.4, 1);
    house.add(halo);

    // Warm window light pooled on the snow in front of the shop. The plane
    // sits a few millimetres above the flat building pad and fades through
    // the same radial glow texture as the street lamps.
    const spill = new THREE.Mesh(
      new THREE.PlaneGeometry(w * 1.95, 0.92),
      new THREE.MeshBasicMaterial({
        map: maps.glow,
        color: '#ffac60',
        transparent: true,
        opacity: 0.22,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    spill.rotation.x = -Math.PI / 2;
    spill.position.set(0.01, 0.035, d / 2 + 0.34);
    spill.renderOrder = 2;
    spill.name = 'window-light-spill';
    house.add(spill);

    // a drift of snow against the front plinth
    snowBox(house, w * 0.72, 0.07, 0.14, materials.snowSoft, 0.04, 0.045, d / 2 + 0.035, 0, 0, 0.02);

    this.group.add(house);
    this.#houseCount += 1;
  }

  #addWindow(
    parent: THREE.Object3D,
    context: WorldContext,
    hm: HouseMaterials,
    options: {
      x: number;
      y: number;
      z: number;
      w: number;
      h: number;
      pane: THREE.Material;
      trim: THREE.Material;
      shutters?: THREE.Material;
      flowerBox?: boolean;
      mullionCols?: number;
    },
  ): void {
    const { materials } = context;
    const { x, y, z, w, h, pane, trim, shutters, flowerBox, mullionCols = 1 } = options;
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const paneMesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), pane);
    paneMesh.position.z = 0.006;
    g.add(paneMesh);
    const t = 0.014;
    const fd = 0.03;
    box(g, w + t * 2, t, fd, trim, 0, h / 2 + t / 2, 0.01);
    box(g, w + t * 2, t, fd, trim, 0, -h / 2 - t / 2, 0.01);
    box(g, t, h, fd, trim, -w / 2 - t / 2, 0, 0.01);
    box(g, t, h, fd, trim, w / 2 + t / 2, 0, 0.01);
    box(g, w + 0.05, 0.018, 0.045, materials.stoneWarm, 0, -h / 2 - t - 0.006, 0.018, 0, 0, 0, false);
    // mullions
    const bar = Math.max(0.006, w * 0.055);
    for (let c = 1; c <= mullionCols; c += 1) {
      const bx = -w / 2 + (c / (mullionCols + 1)) * w;
      box(g, bar, h, 0.014, trim, bx, 0, 0.022, 0, 0, 0, false);
    }
    if (h > 0.15) box(g, w, bar, 0.014, trim, 0, h * 0.08, 0.022, 0, 0, 0, false);

    if (shutters) {
      const sw = w * 0.36;
      for (const side of [-1, 1]) {
        box(g, sw, h + 0.02, 0.018, shutters, side * (w / 2 + t + sw / 2 + 0.008), 0, 0.016, 0, 0, side * 0.015);
        for (let i = 0; i < 3; i += 1) {
          box(g, sw * 0.72, 0.012, 0.019, materials.timber, side * (w / 2 + t + sw / 2 + 0.008), -h * 0.3 + i * h * 0.3, 0.028, 0, 0, 0, false);
        }
      }
    }
    if (flowerBox) {
      box(g, w + 0.028, 0.035, 0.066, materials.timberLight, 0, -h / 2 - 0.045, 0.06);
      snowBox(g, w + 0.006, 0.018, 0.06, materials.snowSoft, 0, -h / 2 - 0.016, 0.06);
      for (let i = 0; i < 3; i += 1) {
        const bx = -w * 0.3 + i * w * 0.3;
        const sprig = new THREE.Mesh(new THREE.ConeGeometry(0.027, 0.07, 6), hm.winterGreen);
        sprig.position.set(bx, -h / 2 - 0.02, 0.062);
        sprig.rotation.z = (i - 1) * 0.3;
        g.add(sprig);
        const berry = new THREE.Mesh(new THREE.SphereGeometry(0.01, 6, 5), hm.berry);
        berry.position.set(bx + 0.013, -h / 2 + 0.012, 0.084);
        g.add(berry);
      }
    }
    parent.add(g);
  }

  #addDoor(
    parent: THREE.Object3D,
    hm: HouseMaterials,
    x: number,
    floorY: number,
    z: number,
    width: number,
    height: number,
    doorMat: THREE.Material,
    trim: THREE.Material,
  ): void {
    const g = new THREE.Group();
    g.position.set(x, floorY, z);
    const outer = new THREE.Mesh(createPointedArchGeometry(width * 1.28, height * 1.08, 0.62), trim);
    outer.position.z = 0;
    g.add(outer);
    const inner = new THREE.Mesh(createPointedArchGeometry(width, height, 0.64), doorMat);
    inner.position.z = 0.009;
    g.add(inner);
    // two raised lower panels and a brass handle
    box(g, width * 0.34, height * 0.34, 0.012, doorMat, -width * 0.21, height * 0.22, 0.02, 0, 0, 0, false);
    box(g, width * 0.34, height * 0.34, 0.012, doorMat, width * 0.21, height * 0.22, 0.02, 0, 0, 0, false);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(width * 0.07, 8, 6), hm.iceSpike);
    knob.position.set(width * 0.27, height * 0.45, 0.032);
    g.add(knob);
    box(g, width * 1.55, 0.028, 0.1, hm.brickDark, 0, 0.015, 0.03, 0, 0, 0, true);
    parent.add(g);
  }

  #addWreath(
    parent: THREE.Object3D,
    hm: HouseMaterials,
    ribbon: THREE.Material,
    x: number,
    y: number,
    z: number,
    radius: number,
  ): void {
    const group = new THREE.Group();
    group.name = 'evergreen-door-wreath';
    group.position.set(x, y, z);
    group.scale.setScalar(radius);
    const foliage = new THREE.Mesh(WREATH_KIT.foliage, hm.winterGreen);
    foliage.castShadow = true;
    const berries = new THREE.Mesh(WREATH_KIT.berries, hm.berry);
    const bow = new THREE.Mesh(WREATH_KIT.bow, ribbon);
    bow.castShadow = true;
    group.add(foliage, berries, bow);
    parent.add(group);
    this.#wreathCount += 1;
  }

  update(_dt: number, elapsed: number): void {
    // A barely measurable breathing of the shared village bounce light.
    this.#windowLight.intensity = 1.22 + Math.sin(elapsed * 0.7) * 0.1 + Math.sin(elapsed * 1.9 + 0.6) * 0.04;
  }

  audit(): Record<string, unknown> {
    return {
      type: 'architecture',
      chapel: 1,
      houses: this.#houseCount,
      windows: this.#windowCount,
      wreaths: this.#wreathCount,
      meshes: this.#meshCount,
      sourceMeshes: this.#sourceMeshCount,
      mergedBuckets: this.#mergedMeshCount,
      leftAloneMeshes: this.#leftAloneCount,
      smokePoints: this.smokePoints.length,
    };
  }
}

void FLOOR_Y;
void TAU;
