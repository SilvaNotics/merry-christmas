import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { WorldContext } from '../Experience';
import { mulberry32 } from '../utils/math';

const TABLE_Y = -0.08;

export class Stage {
  readonly group = new THREE.Group();
  readonly keyLight: THREE.DirectionalLight;
  readonly moonLight: THREE.DirectionalLight;
  readonly warmSpot: THREE.SpotLight;
  readonly environment: THREE.Texture;

  constructor(context: WorldContext) {
    this.group.name = 'Stage';
    const { maps, materials, quality, scene, renderer } = context;

    // --- studio environment for reflections (no HDRI download) ---
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const room = new RoomEnvironment();
    this.environment = pmrem.fromScene(room, 0.035).texture;
    scene.environment = this.environment;
    scene.environmentIntensity = 0.32;
    room.dispose();
    pmrem.dispose();

    // --- cyclorama wall ---
    const backdrop = new THREE.Mesh(
      new THREE.PlaneGeometry(34, 21),
      new THREE.MeshBasicMaterial({ map: maps.backdrop, fog: false }),
    );
    backdrop.position.set(0, 3.2, -8.2);
    backdrop.name = 'painted-backdrop';
    this.group.add(backdrop);

    // --- walnut table ---
    const table = new THREE.Group();
    table.name = 'walnut-table';
    const tableTop = new THREE.Mesh(new THREE.CircleGeometry(7.2, 96), materials.tableWood);
    tableTop.rotation.x = -Math.PI / 2;
    tableTop.position.y = TABLE_Y;
    tableTop.receiveShadow = true;
    table.add(tableTop);

    const tableBody = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 7.25, 0.34, 96, 1, true), materials.woodDark);
    tableBody.position.y = TABLE_Y - 0.17;
    table.add(tableBody);

    const tableLip = new THREE.Mesh(new THREE.TorusGeometry(7.18, 0.045, 10, 128), materials.brassAged);
    tableLip.rotation.x = Math.PI / 2;
    tableLip.position.y = TABLE_Y - 0.03;
    table.add(tableLip);
    this.group.add(table);

    // A soft additive pool on the wood, sitting beneath the brass base.
    const poolMaterial = new THREE.MeshBasicMaterial({
      map: maps.glow,
      color: '#e0a058',
      transparent: true,
      opacity: 0.25,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 8.6), poolMaterial);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(0.2, TABLE_Y + 0.006, 0.25);
    pool.renderOrder = 1;
    this.group.add(pool);

    // --- paper moon + warm halo, set well behind the glass ---
    const moonHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: maps.glow,
        color: '#d29e5d',
        opacity: 0.34,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
        fog: false,
      }),
    );
    moonHalo.position.set(2.0, 3.9, -5.72);
    moonHalo.scale.set(8.3, 8.3, 1);
    this.group.add(moonHalo);

    // A breath of warm dust in the room, well behind the glass. Two huge,
    // nearly transparent sprites give the dark green wall some air without
    // turning the stage milky or competing with the model.
    const hazeMaterial = (color: string, opacity: number): THREE.SpriteMaterial =>
      new THREE.SpriteMaterial({
        map: maps.glow,
        color,
        opacity,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
        fog: false,
      });
    const westHaze = new THREE.Sprite(hazeMaterial('#ae703c', 0.1));
    westHaze.position.set(-3.1, 3.05, -5.35);
    westHaze.scale.set(8.2, 7.4, 1);
    const floorHaze = new THREE.Sprite(hazeMaterial('#8d6a45', 0.065));
    floorHaze.position.set(-0.8, 0.45, -5.45);
    floorHaze.scale.set(10.6, 3.5, 1);
    this.group.add(westHaze, floorHaze);

    const moon = new THREE.Mesh(
      new THREE.PlaneGeometry(3.05, 3.05),
      new THREE.MeshBasicMaterial({
        map: maps.moon,
        transparent: true,
        alphaTest: 0.02,
        depthWrite: false,
        fog: false,
        toneMapped: true,
        color: new THREE.Color(0.88, 0.8, 0.68),
      }),
    );
    moon.position.set(2.0, 3.9, -5.58);
    moon.rotation.z = 0.06;
    moon.renderOrder = -2;
    this.group.add(moon);

    // --- a few out-of-focus lamps in the dark room ---
    const rng = mulberry32(811);
    const bokehPositions: Array<[number, number, number, number, string]> = [
      [-4.9, 4.3, -5.6, 0.72, '#c98e4f'],
      [-4.2, 2.6, -6.4, 0.45, '#d7b578'],
      [-5.5, 1.2, -6.8, 0.32, '#7d98a0'],
      [5.4, 4.75, -6.2, 0.52, '#d2a666'],
      [5.9, 2.3, -5.2, 0.38, '#a7c5c0'],
      [4.7, 0.85, -7.1, 0.44, '#d39a55'],
      [3.4, 5.25, -7.4, 0.26, '#e8cc92'],
      [-3.2, 5.4, -7.8, 0.2, '#bdd5d0'],
      [2.25, 5.45, -7.15, 0.25, '#cf9e5f'],
      [-4.75, 3.75, -7.4, 0.3, '#90adaf'],
    ];
    bokehPositions.forEach(([x, y, z, scale, color], index) => {
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: maps.bokeh,
          color,
          opacity: 0.042 + rng() * 0.062,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
          fog: false,
          rotation: rng() * Math.PI,
        }),
      );
      sprite.position.set(x, y, z);
      sprite.scale.setScalar(scale * 1.62);
      sprite.name = `bokeh-${index}`;
      this.group.add(sprite);
    });

    // --- lighting: warm key from camera-left, cold moon rim, quiet ambient ---
    const hemi = new THREE.HemisphereLight('#a7c6dd', '#4a2e1a', 0.4);
    this.group.add(hemi);

    this.keyLight = new THREE.DirectionalLight('#ffdda8', 1.58);
    this.keyLight.position.set(5.4, 8.2, 6.8);
    this.keyLight.target.position.set(0, 2.1, 0);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(quality.shadowMapSize, quality.shadowMapSize);
    this.keyLight.shadow.camera.left = -6.2;
    this.keyLight.shadow.camera.right = 6.2;
    this.keyLight.shadow.camera.top = 7.5;
    this.keyLight.shadow.camera.bottom = -2.4;
    this.keyLight.shadow.camera.near = 1;
    this.keyLight.shadow.camera.far = 26;
    this.keyLight.shadow.bias = -0.00025;
    this.keyLight.shadow.normalBias = 0.025;
    this.group.add(this.keyLight, this.keyLight.target);

    this.moonLight = new THREE.DirectionalLight('#88b6ee', 0.8);
    this.moonLight.position.set(-6.2, 6.8, -3.5);
    this.moonLight.target.position.set(0, 2.2, 0);
    this.group.add(this.moonLight, this.moonLight.target);

    this.warmSpot = new THREE.SpotLight('#ffd49a', 54, 24, 0.56, 0.85, 2);
    this.warmSpot.position.set(-3.2, 7.4, 7.4);
    this.warmSpot.target.position.set(0, 2.3, 0);
    this.warmSpot.castShadow = true;
    this.warmSpot.shadow.mapSize.set(Math.max(512, quality.shadowMapSize / 2), Math.max(512, quality.shadowMapSize / 2));
    this.warmSpot.shadow.camera.near = 1;
    this.warmSpot.shadow.camera.far = 22;
    this.warmSpot.shadow.bias = -0.00035;
    this.warmSpot.shadow.normalBias = 0.025;
    this.group.add(this.warmSpot, this.warmSpot.target);

    const rim = new THREE.PointLight('#73a5d6', 4.8, 16, 2);
    rim.position.set(-4.8, 4.2, -3.2);
    this.group.add(rim);

    const tableFill = new THREE.PointLight('#ffc080', 16, 12, 2);
    tableFill.position.set(0, 2.7, 6.2);
    this.group.add(tableFill);

  }

  audit(): Record<string, unknown> {
    return { type: 'stage', lights: 6, lampsPointLights: 0, interiorFill: 'additive pools and directionals' };
  }
}
