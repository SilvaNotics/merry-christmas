import * as THREE from 'three';
import { cloneRepeat, type TextureSet } from '../utils/textures';

export interface MaterialLibrary {
  wood: THREE.MeshPhysicalMaterial;
  tableWood: THREE.MeshStandardMaterial;
  woodDark: THREE.MeshStandardMaterial;
  bark: THREE.MeshStandardMaterial;
  snow: THREE.MeshPhysicalMaterial;
  snowSoft: THREE.MeshPhysicalMaterial;
  ice: THREE.MeshPhysicalMaterial;
  cobble: THREE.MeshStandardMaterial;
  slate: THREE.MeshStandardMaterial;
  slateWarm: THREE.MeshStandardMaterial;
  slateGreen: THREE.MeshStandardMaterial;
  stone: THREE.MeshStandardMaterial;
  stoneWarm: THREE.MeshStandardMaterial;
  stoneCool: THREE.MeshStandardMaterial;
  plasterCream: THREE.MeshStandardMaterial;
  plasterRose: THREE.MeshStandardMaterial;
  plasterOchre: THREE.MeshStandardMaterial;
  plasterSage: THREE.MeshStandardMaterial;
  plasterBlue: THREE.MeshStandardMaterial;
  timber: THREE.MeshStandardMaterial;
  timberLight: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  brassAged: THREE.MeshStandardMaterial;
  brassDark: THREE.MeshStandardMaterial;
  brassBand: THREE.MeshStandardMaterial;
  iron: THREE.MeshStandardMaterial;
  ironSoft: THREE.MeshStandardMaterial;
  needle: THREE.MeshStandardMaterial;
  ribbon: THREE.MeshPhysicalMaterial;
  ribbonGold: THREE.MeshPhysicalMaterial;
  redLacquer: THREE.MeshPhysicalMaterial;
  windowWarm: THREE.MeshStandardMaterial;
  windowAmber: THREE.MeshStandardMaterial;
  windowDim: THREE.MeshStandardMaterial;
  glassRuby: THREE.MeshPhysicalMaterial;
  glassEmerald: THREE.MeshPhysicalMaterial;
  glassGold: THREE.MeshPhysicalMaterial;
  glassSapphire: THREE.MeshPhysicalMaterial;
  glassPearl: THREE.MeshPhysicalMaterial;
  starGold: THREE.MeshStandardMaterial;
  stained: THREE.MeshStandardMaterial;
  roseWindow: THREE.MeshStandardMaterial;
  paper: THREE.MeshStandardMaterial;
  dial: THREE.MeshStandardMaterial;
  brassFine: THREE.MeshStandardMaterial;
  glowWarm: THREE.SpriteMaterial;
  glowAmber: THREE.SpriteMaterial;
  glowCool: THREE.SpriteMaterial;
  glowGold: THREE.SpriteMaterial;
  glowWindow: THREE.SpriteMaterial;
}

function standard(color: string | number, roughness: number, metalness = 0): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function plaster(color: string, roughness = 0.9): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0 });
}

function glassMaterial(color: string, roughness = 0.06, opacity = 0.88): THREE.MeshPhysicalMaterial {
  // A touch of self-colour keeps ruby, emerald and sapphire reading as glass
  // even on the shadow side of the fir; without it the transparent shader
  // washed toward grey at diorama scale.
  return new THREE.MeshPhysicalMaterial({
    color,
    emissive: new THREE.Color(color),
    emissiveIntensity: 0.16,
    roughness,
    metalness: 0.08,
    transparent: true,
    opacity,
    clearcoat: 1,
    clearcoatRoughness: 0.035,
    ior: 1.5,
    iridescence: 0.22,
    iridescenceIOR: 1.32,
    iridescenceThicknessRange: [120, 380],
    envMapIntensity: 2.0,
  });
}

function windowMaterial(maps: TextureSet, intensity: number, color: string): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    map: maps.windowPane,
    emissive: new THREE.Color(color),
    emissiveMap: maps.windowPane,
    emissiveIntensity: intensity,
    roughness: 0.5,
    metalness: 0,
  });
}

function glowMaterial(map: THREE.Texture, color: string, opacity: number): THREE.SpriteMaterial {
  return new THREE.SpriteMaterial({
    map,
    color,
    opacity,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: true,
    toneMapped: false,
  });
}

export function createMaterials(maps: TextureSet): MaterialLibrary {
  const wood = new THREE.MeshPhysicalMaterial({
    color: '#ffffff',
    map: cloneRepeat(maps.wood, 2, 1),
    roughness: 0.42,
    metalness: 0,
    clearcoat: 0.55,
    clearcoatRoughness: 0.28,
    envMapIntensity: 0.7,
  });

  const tableWood = new THREE.MeshStandardMaterial({
    color: '#a1876e',
    map: cloneRepeat(maps.wood, 4, 1.4),
    roughness: 0.62,
    metalness: 0,
    envMapIntensity: 0.12,
  });

  const slate = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: maps.slate,
    bumpMap: maps.slate,
    bumpScale: 0.035,
    roughness: 0.64,
    metalness: 0.05,
    envMapIntensity: 0.8,
  });
  const slateWarm = slate.clone();
  slateWarm.color.set('#b07f72');
  slateWarm.map = cloneRepeat(maps.slate, 2, 2);
  const slateGreen = slate.clone();
  slateGreen.color.set('#7d9a83');

  const stone = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: maps.stone,
    bumpMap: maps.stone,
    bumpScale: 0.032,
    roughness: 0.86,
    metalness: 0,
    envMapIntensity: 0.5,
  });
  const stoneWarm = stone.clone();
  stoneWarm.color.set('#d6c1a0');
  stoneWarm.map = cloneRepeat(maps.stone, 1.5, 1.5);
  const stoneCool = stone.clone();
  stoneCool.color.set('#aebbb5');

  const snow = new THREE.MeshPhysicalMaterial({
    color: '#d5dfdc',
    roughness: 0.84,
    metalness: 0,
    normalMap: maps.snowNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    sheen: 0.45,
    sheenColor: new THREE.Color('#c8dce7'),
    sheenRoughness: 0.8,
    clearcoat: 0.08,
    clearcoatRoughness: 0.45,
    envMapIntensity: 0.45,
  });

  const snowSoft = new THREE.MeshPhysicalMaterial({
    color: '#dbe4e0',
    roughness: 0.9,
    metalness: 0,
    sheen: 0.5,
    sheenColor: new THREE.Color('#d9e8f0'),
    sheenRoughness: 0.8,
    envMapIntensity: 0.42,
  });

  const ice = new THREE.MeshPhysicalMaterial({
    color: '#e9f4f2',
    map: maps.ice,
    emissive: new THREE.Color('#174a59'),
    emissiveMap: maps.ice,
    emissiveIntensity: 0.48,
    roughness: 0.045,
    metalness: 0.12,
    clearcoat: 1,
    clearcoatRoughness: 0.025,
    ior: 1.31,
    specularIntensity: 1,
    envMapIntensity: 2.05,
  });

  const cobbleMap = cloneRepeat(maps.cobble, 1, 1.25);
  const cobble = new THREE.MeshStandardMaterial({
    color: '#d7d8cb',
    map: cobbleMap,
    bumpMap: cobbleMap,
    bumpScale: 0.022,
    roughness: 0.78,
    metalness: 0.02,
    envMapIntensity: 0.55,
  });

  const brass = standard('#c39b5e', 0.27, 1);
  brass.envMapIntensity = 1.35;
  const brassAged = standard('#8d6c3f', 0.42, 0.94);
  brassAged.envMapIntensity = 1.05;
  const brassDark = standard('#3e2e1c', 0.55, 0.86);
  const iron = standard('#151d1d', 0.42, 0.84);
  const ironSoft = standard('#303b39', 0.62, 0.52);
  const timber = standard('#372318', 0.76, 0);
  timber.map = cloneRepeat(maps.wood, 2, 1);
  const timberLight = standard('#72523a', 0.78, 0);
  const woodDark = standard('#2a1c14', 0.6, 0.03);
  const bark = new THREE.MeshStandardMaterial({
    color: '#876346',
    map: cloneRepeat(maps.wood, 1, 3),
    roughness: 0.94,
    metalness: 0,
    envMapIntensity: 0.25,
  });

  const needle = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.77,
    metalness: 0,
    side: THREE.DoubleSide,
    envMapIntensity: 0.42,
  });

  const ribbon = new THREE.MeshPhysicalMaterial({
    color: '#5e1b22',
    roughness: 0.6,
    metalness: 0.02,
    sheen: 1,
    sheenColor: new THREE.Color('#e69c82'),
    sheenRoughness: 0.42,
    clearcoat: 0.12,
    clearcoatRoughness: 0.5,
    side: THREE.DoubleSide,
  });

  const ribbonGold = new THREE.MeshPhysicalMaterial({
    color: '#b48c4c',
    roughness: 0.34,
    metalness: 0.62,
    sheen: 0.45,
    sheenColor: new THREE.Color('#f5dfab'),
    side: THREE.DoubleSide,
  });

  const redLacquer = new THREE.MeshPhysicalMaterial({
    color: '#8d2c27',
    roughness: 0.22,
    metalness: 0.08,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.25,
  });

  const starGold = new THREE.MeshStandardMaterial({
    color: '#f0cc7f',
    roughness: 0.18,
    metalness: 0.92,
    emissive: new THREE.Color('#c18434'),
    emissiveIntensity: 0.32,
    envMapIntensity: 1.5,
  });

  const windowWarm = windowMaterial(maps, 1.35, '#ffd18a');
  const windowAmber = windowMaterial(maps, 1.0, '#ffb25d');
  const windowDim = new THREE.MeshStandardMaterial({
    color: '#586462',
    roughness: 0.35,
    metalness: 0.2,
    envMapIntensity: 0.9,
  });

  const stained = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: maps.stained,
    emissive: new THREE.Color('#ffd18a'),
    emissiveMap: maps.stained,
    emissiveIntensity: 1.15,
    roughness: 0.25,
    metalness: 0.05,
    envMapIntensity: 0.8,
  });

  const roseWindow = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: maps.rose,
    emissive: new THREE.Color('#ffd79a'),
    emissiveMap: maps.rose,
    emissiveIntensity: 1.4,
    roughness: 0.2,
    metalness: 0.05,
    transparent: true,
    alphaTest: 0.08,
    envMapIntensity: 0.8,
  });

  const brassBand = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: maps.ringBand,
    roughness: 0.36,
    metalness: 0.78,
    envMapIntensity: 1.15,
    side: THREE.DoubleSide,
  });

  const dial = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: maps.dial,
    roughness: 0.45,
    metalness: 0.22,
    emissive: new THREE.Color('#9d7543'),
    emissiveMap: maps.dial,
    emissiveIntensity: 0.08,
    envMapIntensity: 0.8,
  });

  const brassFine = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: maps.plaque,
    roughness: 0.34,
    metalness: 0.7,
    envMapIntensity: 1.1,
  });

  return {
    wood,
    tableWood,
    woodDark,
    bark,
    snow,
    snowSoft,
    ice,
    cobble,
    slate,
    slateWarm,
    slateGreen,
    stone,
    stoneWarm,
    stoneCool,
    plasterCream: plaster('#d9cdb4'),
    plasterRose: plaster('#b77d70'),
    plasterOchre: plaster('#cda664'),
    plasterSage: plaster('#7e9884'),
    plasterBlue: plaster('#879ea1'),
    timber,
    timberLight,
    brass,
    brassAged,
    brassDark,
    brassBand,
    iron,
    ironSoft,
    needle,
    ribbon,
    ribbonGold,
    redLacquer,
    windowWarm,
    windowAmber,
    windowDim,
    glassRuby: glassMaterial('#b3262e', 0.055, 0.9),
    glassEmerald: glassMaterial('#13694f', 0.06, 0.9),
    glassGold: glassMaterial('#d4a64d', 0.06, 0.9),
    glassSapphire: glassMaterial('#2b6da6', 0.06, 0.9),
    glassPearl: glassMaterial('#f2e9d5', 0.16, 0.95),
    starGold,
    stained,
    roseWindow,
    paper: standard('#e7dbc2', 0.9, 0),
    dial,
    brassFine,
    glowWarm: glowMaterial(maps.glow, '#ffc676', 0.48),
    glowAmber: glowMaterial(maps.glow, '#ff9c45', 0.42),
    glowCool: glowMaterial(maps.glow, '#99b9e7', 0.28),
    glowGold: glowMaterial(maps.glow, '#f7d897', 0.45),
    glowWindow: glowMaterial(maps.glow, '#ffbc68', 0.22),
  };
}
