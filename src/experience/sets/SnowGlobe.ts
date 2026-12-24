import * as THREE from 'three';
import type { WorldContext } from '../Experience';
import { TAU } from '../utils/math';

export const GLOBE = {
  radius: 2.86,
  sideY: 1.68,
  baseBottomY: -0.07,
  baseTopY: 1.02,
  interiorY: 1.09,
  centerY: 1.68,
  topY: 4.54,
} as const;

function makeGlassEnvironment(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas is not available');
  const bg = ctx.createLinearGradient(0, 0, 0, 512);
  bg.addColorStop(0, '#12302f');
  bg.addColorStop(0.42, '#0b1c1d');
  bg.addColorStop(1, '#030909');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 512);

  const cool = ctx.createLinearGradient(650, 0, 800, 0);
  cool.addColorStop(0, 'rgba(198, 224, 232, 0)');
  cool.addColorStop(0.32, 'rgba(198, 224, 232, 0.7)');
  cool.addColorStop(0.56, 'rgba(245, 251, 248, 1)');
  cool.addColorStop(0.76, 'rgba(198, 224, 232, 0.46)');
  cool.addColorStop(1, 'rgba(198, 224, 232, 0)');
  ctx.fillStyle = cool;
  ctx.fillRect(648, 32, 154, 352);
  ctx.fillStyle = 'rgba(6, 12, 13, 0.8)';
  ctx.fillRect(716, 32, 5, 352);

  const warm = ctx.createLinearGradient(140, 0, 240, 0);
  warm.addColorStop(0, 'rgba(255, 188, 100, 0)');
  warm.addColorStop(0.5, 'rgba(255, 188, 100, 0.55)');
  warm.addColorStop(1, 'rgba(255, 188, 100, 0)');
  ctx.fillStyle = warm;
  ctx.fillRect(140, 120, 102, 280);
  const core = ctx.createRadialGradient(190, 278, 0, 190, 278, 82);
  core.addColorStop(0, 'rgba(255, 236, 190, 1)');
  core.addColorStop(0.38, 'rgba(255, 194, 106, 0.6)');
  core.addColorStop(1, 'rgba(255, 180, 80, 0)');
  ctx.fillStyle = core;
  ctx.fillRect(108, 196, 164, 164);

  const top = ctx.createLinearGradient(0, 0, 0, 180);
  top.addColorStop(0, 'rgba(220, 232, 218, 0.4)');
  top.addColorStop(1, 'rgba(220, 232, 218, 0)');
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, 1024, 180);
  ctx.fillStyle = 'rgba(214, 186, 132, 0.1)';
  ctx.fillRect(0, 322, 1024, 3);
  ctx.fillStyle = 'rgba(190, 160, 110, 0.08)';
  ctx.fillRect(0, 360, 1024, 40);

  const texture = new THREE.CanvasTexture(canvas);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.needsUpdate = true;
  return texture;
}

const GlassShader = {
  name: 'BellJarGlass',
  uniforms: {
    uEnv: { value: null as THREE.Texture | null },
    uTime: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec3 vWorldNormal;
    varying vec3 vWorldPosition;
    varying vec2 vUv;
    void main() {
      vUv = uv;
      vec4 worldPosition = modelMatrix * vec4(position, 1.0);
      vWorldPosition = worldPosition.xyz;
      vWorldNormal = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * worldPosition;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D uEnv;
    uniform float uTime;
    varying vec3 vWorldNormal;
    varying vec3 vWorldPosition;
    varying vec2 vUv;
    const float TAU = 6.28318530718;
    const float PI = 3.14159265359;
    void main() {
      vec3 n = normalize(vWorldNormal) * (gl_FrontFacing ? 1.0 : -1.0);
      vec3 viewDir = normalize(cameraPosition - vWorldPosition);
      float ndv = max(dot(n, viewDir), 0.0);
      float fresnel = pow(1.0 - ndv, 3.1);
      vec3 reflection = reflect(-viewDir, n);
      vec2 envUv = vec2(atan(reflection.z, reflection.x) / TAU + 0.5, asin(clamp(reflection.y, -1.0, 1.0)) / PI + 0.5);
      vec3 env = texture2D(uEnv, envUv).rgb;

      float key = pow(max(dot(reflection, normalize(vec3(0.56, 0.52, 0.64))), 0.0), 46.0);
      float secondary = pow(max(dot(reflection, normalize(vec3(0.24, 0.76, 0.58))), 0.0), 90.0);
      float warm = pow(max(dot(reflection, normalize(vec3(-0.74, 0.24, 0.48))), 0.0), 28.0);
      float rim = pow(1.0 - ndv, 5.2);

      vec3 color = env * (0.46 + fresnel * 1.25);
      color += vec3(0.82, 0.9, 0.96) * key * 0.72;
      color += vec3(0.92, 0.97, 1.0) * secondary * 0.55;
      color += vec3(1.0, 0.67, 0.34) * warm * 0.44;
      color += vec3(0.65, 0.8, 0.88) * rim * 0.52;
      color *= 0.9 + 0.06 * sin(uTime * 0.42 + envUv.x * 7.0);
      float alpha = clamp(0.018 + fresnel * 0.74 + key * 0.34 + secondary * 0.25 + warm * 0.15 + rim * 0.26, 0.0, 0.94);
      gl_FragColor = vec4(color, alpha);
    }
  `,
};

function starShape(outer: number, inner: number, points = 4): THREE.Shape {
  const shape = new THREE.Shape();
  for (let i = 0; i < points * 2; i += 1) {
    const a = -Math.PI / 2 + (i * Math.PI) / points;
    const r = i % 2 === 0 ? outer : inner;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

export class SnowGlobe {
  readonly group = new THREE.Group();
  readonly hitMeshes: THREE.Mesh[] = [];
  readonly glass: THREE.Mesh;
  readonly hotspotPoints: { crystal: THREE.Vector3; key: THREE.Vector3; dial: THREE.Vector3 };

  #glassMaterial: THREE.ShaderMaterial;
  #meridianCradle: THREE.Group;
  #horizonBezel: THREE.Group;
  #crystal: THREE.Mesh;
  #crystalGlint: THREE.Sprite;
  #keyGroup: THREE.Group;
  #crystalFlash = 0;
  #keySpin = 0;
  #dialWhirl = 0;
  #dialExtra = 0;
  #hourHand = new THREE.Group();
  #minuteHand = new THREE.Group();
  #secondHand = new THREE.Group();
  #dialTime = 0;

  constructor(context: WorldContext) {
    this.group.name = 'BrassWinterOrrery';
    const { materials, quality, maps } = context;
    const mapQuality = quality.tier === 'low' ? 72 : 112;

    // ---------------- turned walnut base ----------------
    const profile: Array<[number, number]> = [
      [0, -0.07],
      [2.96, -0.07],
      [3.1, -0.035],
      [3.16, 0.055],
      [3.15, 0.17],
      [3.08, 0.26],
      [3.035, 0.34],
      [3.045, 0.4],
      [3.1, 0.47],
      [3.125, 0.54],
      [3.125, 0.85],
      [3.08, 0.94],
      [2.96, 0.995],
      [2.86, 1.02],
      [0, 1.02],
    ];
    const baseGeometry = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), mapQuality);
    const base = new THREE.Mesh(baseGeometry, materials.wood);
    base.name = 'walnut-plinth';
    base.castShadow = true;
    base.receiveShadow = true;
    this.group.add(base);

    const makeTorus = (radius: number, tube: number, y: number, material: THREE.Material, name: string): THREE.Mesh => {
      const mesh = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 10, mapQuality), material);
      mesh.rotation.x = Math.PI / 2;
      mesh.position.y = y;
      mesh.name = name;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.group.add(mesh);
      return mesh;
    };

    makeTorus(3.13, 0.042, 0.035, materials.brassAged, 'foot-band');
    makeTorus(3.04, 0.025, 0.405, materials.brass, 'waist-band');
    makeTorus(3.1, 0.034, 0.9, materials.brass, 'upper-band');
    makeTorus(2.9, 0.05, 1.015, materials.brass, 'glass-seat');

    const beadGeometry = new THREE.SphereGeometry(0.028, 8, 6);
    const beadCount = quality.tier === 'low' ? 48 : 84;
    const beads = new THREE.InstancedMesh(beadGeometry, materials.brass, beadCount);
    beads.name = 'brass-beads';
    const matrix = new THREE.Matrix4();
    for (let i = 0; i < beadCount; i += 1) {
      const a = (i / beadCount) * TAU;
      matrix.makeTranslation(Math.cos(a) * 3.125, 0.5, Math.sin(a) * 3.125);
      beads.setMatrixAt(i, matrix);
    }
    beads.instanceMatrix.needsUpdate = true;
    this.group.add(beads);

    // ---------------- clock dial on the front of the plinth ----------------
    const dialGroup = new THREE.Group();
    dialGroup.name = 'front-dial';
    dialGroup.position.set(0, 0.64, 3.125);
    const dialBack = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.36, 0.055, 48), materials.brassAged);
    dialBack.rotation.x = Math.PI / 2;
    dialBack.position.z = -0.02;
    dialGroup.add(dialBack);
    const dialFace = new THREE.Mesh(new THREE.CircleGeometry(0.3, 48), materials.dial);
    dialFace.position.z = 0.012;
    dialGroup.add(dialFace);
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.322, 0.03, 10, 64), materials.brass);
    bezel.position.z = 0.026;
    bezel.castShadow = true;
    dialGroup.add(bezel);

    const handMaterial = materials.brassDark.clone();
    handMaterial.transparent = true;
    handMaterial.opacity = 0.6;
    const hourBar = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.158, 0.016), materials.brassDark);
    hourBar.position.y = 0.064;
    const hourTip = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.075, 4), materials.brassDark);
    hourTip.position.y = 0.16;
    hourTip.rotation.y = Math.PI / 4;
    this.#hourHand.add(hourBar, hourTip);
    this.#hourHand.position.z = 0.035;

    const minuteBar = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.235, 0.014), handMaterial);
    minuteBar.position.y = 0.1;
    const minuteTip = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.062, 4), materials.brassDark);
    minuteTip.position.y = 0.235;
    minuteTip.rotation.y = Math.PI / 4;
    this.#minuteHand.add(minuteBar, minuteTip);
    this.#minuteHand.position.z = 0.047;

    const secondBar = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.272, 0.008), materials.brass);
    secondBar.position.y = 0.088;
    const secondStar = new THREE.Mesh(
      new THREE.ExtrudeGeometry(starShape(0.052, 0.014, 4), { depth: 0.012, bevelEnabled: false }),
      materials.brass,
    );
    secondStar.position.y = 0.25;
    secondStar.position.z = -0.006;
    this.#secondHand.add(secondBar, secondStar);
    this.#secondHand.position.z = 0.058;

    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.055, 24), materials.brass);
    hub.rotation.x = Math.PI / 2;
    hub.position.z = 0.07;
    dialGroup.add(this.#hourHand, this.#minuteHand, this.#secondHand, hub);

    for (let i = 0; i < 4; i += 1) {
      const a = Math.PI / 4 + (i * Math.PI) / 2;
      const screw = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), materials.brass);
      screw.position.set(Math.cos(a) * 0.35, Math.sin(a) * 0.35, 0.03);
      dialGroup.add(screw);
    }
    this.group.add(dialGroup);

    // ---------------- brass plaque ----------------
    const plaqueFrame = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.185, 0.035), materials.brassAged);
    plaqueFrame.position.set(0, 0.14, 3.168);
    plaqueFrame.castShadow = true;
    this.group.add(plaqueFrame);
    const plaque = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.172), materials.brassFine);
    plaque.position.set(0, 0.14, 3.188);
    this.group.add(plaque);
    for (const x of [-0.42, 0.42]) {
      const screw = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), materials.brass);
      screw.position.set(x, 0.14, 3.193);
      this.group.add(screw);
    }

    // ---------------- clockwork winding key (right side) ----------------
    const keyGroup = new THREE.Group();
    keyGroup.name = 'winding-key';
    keyGroup.position.set(3.07, 0.57, 0.32);
    keyGroup.rotation.y = -0.12;
    const keyHub = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.12, 24), materials.brassAged);
    keyHub.rotation.z = Math.PI / 2;
    const keyShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.34, 16), materials.brass);
    keyShaft.rotation.z = Math.PI / 2;
    keyShaft.position.x = 0.21;
    const keyHandle = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.028, 10, 28), materials.brass);
    keyHandle.rotation.y = Math.PI / 2;
    keyHandle.position.x = 0.39;
    const keyPin = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), materials.brass);
    keyPin.position.x = 0.39;
    keyGroup.add(keyHub, keyShaft, keyHandle, keyPin);
    this.group.add(keyGroup);
    this.#keyGroup = keyGroup;

    // ---------------- meridian arch above the glass ----------------
    const cradle = new THREE.Group();
    cradle.name = 'meridian-cradle';
    const archRadius = 3.14;
    const archCenterY = 1.02;
    const archGeometry = new THREE.TorusGeometry(archRadius, 0.052, 12, 144, Math.PI);
    const arch = new THREE.Mesh(archGeometry, materials.brassAged);
    arch.name = 'meridian-arch';
    arch.position.set(0, archCenterY, 0.035);
    arch.castShadow = true;
    cradle.add(arch);

    const tickGeometry = new THREE.BoxGeometry(0.085, 0.036, 0.09);
    const tickCount = quality.tier === 'low' ? 24 : 48;
    const ticks = new THREE.InstancedMesh(tickGeometry, materials.brass, tickCount);
    ticks.name = 'meridian-ticks';
    const dummy = new THREE.Object3D();
    for (let i = 0; i < tickCount; i += 1) {
      const a = (i / (tickCount - 1)) * Math.PI;
      const major = i % 4 === 0;
      dummy.position.set(Math.cos(a) * archRadius, archCenterY + Math.sin(a) * archRadius, 0.035);
      dummy.rotation.set(0, 0, a);
      dummy.scale.set(major ? 1.55 : 0.85, major ? 1.15 : 0.8, 1);
      dummy.updateMatrix();
      ticks.setMatrixAt(i, dummy.matrix);
    }
    ticks.instanceMatrix.needsUpdate = true;
    cradle.add(ticks);

    for (const side of [-1, 1]) {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 12), materials.brass);
      cap.position.set(side * archRadius, archCenterY, 0.035);
      cap.scale.y = 0.76;
      cap.castShadow = true;
      cradle.add(cap);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.28), materials.brassAged);
      foot.position.set(side * 3.1, 0.93, 0.04);
      foot.castShadow = true;
      cradle.add(foot);
    }
    this.group.add(cradle);
    this.#meridianCradle = cradle;

    // ---------------- engraved horizon ring ----------------
    const horizonRadius = 3.16;
    // Sits low, like the rim of an armillary cradle. At eye height it used to
    // slice straight through the fir and every upper window; down here it
    // frames the ice and plinth while the town skyline can breathe.
    const horizonY = 1.62;
    const horizonGeometry = new THREE.CylinderGeometry(horizonRadius, horizonRadius, 0.112, 128, 1, true);
    const horizonBezel = new THREE.Group();
    horizonBezel.name = 'horizon-bezel';
    horizonBezel.position.set(0, horizonY, 0);
    const horizon = new THREE.Mesh(horizonGeometry, materials.brassBand);
    horizon.name = 'horizon-ring';
    horizon.rotation.y = 0.03;
    horizonBezel.add(horizon);
    for (const dy of [-0.058, 0.058]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(horizonRadius, 0.022, 8, 128), materials.brass);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = dy;
      horizonBezel.add(rim);
    }
    this.group.add(horizonBezel);
    this.#horizonBezel = horizonBezel;

    // ---------------- the glass bell jar ----------------
    const glassProfile: THREE.Vector2[] = [new THREE.Vector2(GLOBE.radius, 1.02), new THREE.Vector2(GLOBE.radius, GLOBE.sideY)];
    const steps = 28;
    for (let i = 1; i <= steps; i += 1) {
      const theta = (i / steps) * (Math.PI / 2);
      glassProfile.push(new THREE.Vector2(GLOBE.radius * Math.cos(theta), GLOBE.sideY + GLOBE.radius * Math.sin(theta)));
    }
    const glassGeometry = new THREE.LatheGeometry(glassProfile, mapQuality);
    const glassEnv = makeGlassEnvironment();
    this.#glassMaterial = new THREE.ShaderMaterial({
      ...GlassShader,
      uniforms: {
        uEnv: { value: glassEnv },
        uTime: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    this.glass = new THREE.Mesh(glassGeometry, this.#glassMaterial);
    this.glass.name = 'glass-bell-jar';
    this.glass.renderOrder = 12;
    this.group.add(this.glass);

    // ---------------- crystal finial at the crown ----------------
    const capBase = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.095, 24), materials.brassAged);
    capBase.position.y = GLOBE.topY + 0.035;
    capBase.castShadow = true;
    this.group.add(capBase);
    const capRing = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.028, 10, 36), materials.brass);
    capRing.rotation.x = Math.PI / 2;
    capRing.position.y = GLOBE.topY + 0.1;
    this.group.add(capRing);
    const crystal = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.135, 0),
      new THREE.MeshPhysicalMaterial({
        color: '#e9eee9',
        roughness: 0.035,
        metalness: 0.02,
        transparent: true,
        opacity: 0.74,
        clearcoat: 1,
        iridescence: 0.45,
        envMapIntensity: 2.0,
      }),
    );
    crystal.name = 'crystal-finial';
    crystal.position.y = GLOBE.topY + 0.22;
    crystal.rotation.set(0.35, 0.5, 0.2);
    crystal.castShadow = true;
    this.group.add(crystal);
    this.#crystal = crystal;
    const glint = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: maps.star,
        color: '#fff2d6',
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    glint.name = 'crystal-glint';
    glint.position.set(0.045, GLOBE.topY + 0.245, 0.075);
    glint.scale.set(0.44, 0.44, 1);
    this.group.add(glint);
    this.#crystalGlint = glint;
    const finialTip = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 8), materials.brass);
    finialTip.position.y = GLOBE.topY + 0.39;
    this.group.add(finialTip);

    // ---------------- invisible ray targets ----------------
    const hiddenMaterial = new THREE.MeshBasicMaterial({ visible: false });
    const domeTarget = new THREE.Mesh(
      new THREE.SphereGeometry(GLOBE.radius, 28, 14, 0, TAU, 0, Math.PI / 2),
      hiddenMaterial,
    );
    domeTarget.position.y = GLOBE.sideY;
    domeTarget.name = 'hit-dome';
    domeTarget.userData.hotspot = 'glass';
    const wallTarget = new THREE.Mesh(
      new THREE.CylinderGeometry(GLOBE.radius, GLOBE.radius, 0.7, 24, 1, true),
      hiddenMaterial,
    );
    wallTarget.position.y = 1.36;
    wallTarget.name = 'hit-wall';
    wallTarget.userData.hotspot = 'glass';

    this.hotspotPoints = {
      crystal: new THREE.Vector3(0, GLOBE.topY + 0.22, 0),
      key: new THREE.Vector3(3.34, 0.57, 0.34),
      dial: new THREE.Vector3(0, 0.64, 3.15),
    };
    const crystalHit = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 8), hiddenMaterial);
    crystalHit.position.copy(this.hotspotPoints.crystal);
    crystalHit.name = 'hit-crystal';
    crystalHit.userData.hotspot = 'crystal';
    const keyHit = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 8), hiddenMaterial);
    keyHit.position.copy(this.hotspotPoints.key);
    keyHit.name = 'hit-winding-key';
    keyHit.userData.hotspot = 'key';
    const dialHit = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 8), hiddenMaterial);
    dialHit.position.copy(this.hotspotPoints.dial);
    dialHit.name = 'hit-dial';
    dialHit.userData.hotspot = 'dial';
    this.hitMeshes.push(domeTarget, wallTarget, crystalHit, keyHit, dialHit);
    this.group.add(domeTarget, wallTarget, crystalHit, keyHit, dialHit);
  }

  triggerStarlight(): void {
    this.#crystalFlash = 1;
  }

  triggerDial(): void {
    this.#dialWhirl = 1;
  }

  windKey(): void {
    this.#keySpin = 1;
  }

  update(dt: number, elapsed: number): void {
    this.#glassMaterial.uniforms.uTime.value = elapsed;
    this.#crystalFlash = Math.max(0, this.#crystalFlash - dt * 0.42);
    this.#keySpin = Math.max(0, this.#keySpin - dt * 0.32);
    this.#dialWhirl = Math.max(0, this.#dialWhirl - dt * 0.32);
    // Clockwork life: the meridian cradle breathes through a shallow arc,
    // the engraved horizon bezel turns like an astrolabe, and the faceted
    // finial slowly catches the room light. None of this moves the scene.
    this.#meridianCradle.rotation.y = Math.sin(elapsed * 0.12) * 0.055;
    this.#horizonBezel.rotation.y += dt * 0.018;
    this.#crystal.rotation.y += dt * (0.12 + this.#crystalFlash * 2.7);
    this.#keyGroup.rotation.x += dt * this.#keySpin * 11;
    const glintPulse = 0.5 + 0.5 * Math.sin(elapsed * 1.15 + 0.4);
    this.#crystalGlint.material.opacity = Math.min(1, 0.3 + glintPulse * 0.26 + this.#crystalFlash * 0.42);
    const glintSize = 0.42 + glintPulse * 0.12 + this.#crystalFlash * 0.48;
    this.#crystalGlint.scale.set(glintSize, glintSize, 1);
    this.#dialTime += dt;
    this.#dialExtra += dt * (0.001 + this.#dialWhirl * 15);
    const baseHour = -0.48;
    const baseMinute = 0.55;
    this.#hourHand.rotation.z = baseHour - this.#dialTime * (TAU / 3600) - this.#dialExtra;
    this.#minuteHand.rotation.z = baseMinute - this.#dialTime * (TAU / 450) - this.#dialExtra;
    this.#secondHand.rotation.z = this.#dialTime * (TAU / 60) + this.#dialExtra;
  }

  audit(): Record<string, unknown> {
    return {
      type: 'snow-globe',
      rings: 2,
      baseSegments: 15,
      glass: 'fresnel-shader',
      hotspots: ['crystal', 'key', 'dial'],
      moving: { meridianCradle: 'sway', horizonBezel: 'rotate', crystal: 'rotate', crystalGlint: 'pulse' },
    };
  }
}
