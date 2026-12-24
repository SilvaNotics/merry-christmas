import * as THREE from 'three';
import type { WorldContext } from '../Experience';
import { GLOBE } from './SnowGlobe';
import { FLOOR_Y, POND, pondValue } from './Terrain';
import { clamp, lerp, mulberry32, smoothstep, TAU } from '../utils/math';

interface SmokeSource {
  origin: THREE.Vector3;
  phase: number;
}

function domeTopAt(radius: number): number {
  const rr = clamp(radius, 0, GLOBE.radius - 0.04);
  return GLOBE.sideY + Math.sqrt(Math.max(0, GLOBE.radius * GLOBE.radius - rr * rr)) - 0.035;
}

export class Weather {
  readonly group = new THREE.Group();
  readonly #snowCount: number;
  #snowPositions: Float32Array;
  #snowData: Float32Array;
  #snowGeometry: THREE.BufferGeometry;
  #snowMaterial: THREE.ShaderMaterial;

  #smokeSources: SmokeSource[] = [];
  #smokePerSource: number;
  #smokePositions: Float32Array;
  #smokeAlpha: Float32Array;
  #smokeSize: Float32Array;
  #smokeGeometry: THREE.BufferGeometry;
  #smokeData: Float32Array;
  #smokeMaterial: THREE.ShaderMaterial;

  #shakeEnergy = 0;
  #rng = mulberry32(12252359);
  #renderer: THREE.WebGLRenderer;
  #reduceMotion: boolean;

  constructor(context: WorldContext, smokeSources: THREE.Vector3[] = []) {
    this.group.name = 'Weather';
    this.#renderer = context.renderer;
    this.#reduceMotion = context.reduceMotion;
    const { maps, quality } = context;
    const rng = this.#rng;

    // ---------------- interior 3D snowfall ----------------
    this.#snowCount = quality.snowCount;
    this.#snowPositions = new Float32Array(this.#snowCount * 3);
    this.#snowData = new Float32Array(this.#snowCount * 4);
    const sizes = new Float32Array(this.#snowCount);
    const phases = new Float32Array(this.#snowCount);
    for (let i = 0; i < this.#snowCount; i += 1) {
      const radius = Math.sqrt(rng()) * 2.5;
      const angle = rng() * TAU;
      const top = domeTopAt(radius);
      this.#snowPositions[i * 3] = Math.cos(angle) * radius;
      this.#snowPositions[i * 3 + 1] = lerp(FLOOR_Y + 0.04, top, rng());
      this.#snowPositions[i * 3 + 2] = Math.sin(angle) * radius;
      this.#snowData[i * 4] = 0.12 + rng() * 0.2;
      this.#snowData[i * 4 + 1] = 0.04 + rng() * 0.14;
      this.#snowData[i * 4 + 2] = rng() * TAU;
      this.#snowData[i * 4 + 3] = rng();
      sizes[i] = 0.01 + rng() * rng() * 0.037;
      phases[i] = rng() * TAU;
    }
    const snowGeometry = new THREE.BufferGeometry();
    snowGeometry.setAttribute('position', new THREE.BufferAttribute(this.#snowPositions, 3));
    snowGeometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    snowGeometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    snowGeometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 2.3, 0), 4);
    this.#snowGeometry = snowGeometry;
    this.#snowMaterial = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uMap: { value: maps.snowflake },
        uTime: { value: 0 },
        uViewportHeight: { value: 900 },
      },
      vertexShader: /* glsl */ `
        attribute float aSize;
        attribute float aPhase;
        uniform float uViewportHeight;
        varying float vPhase;
        void main() {
          vPhase = aPhase;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = max(1.5, aSize * uViewportHeight * projectionMatrix[1][1] * 0.5 / max(0.6, -mv.z));
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        uniform float uTime;
        varying float vPhase;
        void main() {
          vec2 p = gl_PointCoord - 0.5;
          float c = cos(vPhase + uTime * 0.32);
          float s = sin(vPhase + uTime * 0.32);
          vec2 uv = vec2(p.x * c - p.y * s, p.x * s + p.y * c) + 0.5;
          vec4 flake = texture2D(uMap, uv);
          if (flake.a < 0.035) discard;
          vec3 color = mix(vec3(0.76, 0.88, 0.96), vec3(1.0, 0.97, 0.9), flake.r);
          gl_FragColor = vec4(color * 0.96, flake.a * (0.48 + 0.2 * sin(vPhase + uTime * 0.8)));
        }
      `,
    });
    const snow = new THREE.Points(snowGeometry, this.#snowMaterial);
    snow.name = 'snowfall-inside-glass';
    snow.renderOrder = 7;
    snow.frustumCulled = false;
    this.group.add(snow);

    // ---------------- thin chimney smoke ----------------
    this.#smokeSources = smokeSources.map((origin, index) => ({ origin: origin.clone(), phase: index * 1.37 }));
    this.#smokePerSource = quality.tier === 'low' ? 5 : quality.tier === 'medium' ? 8 : 11;
    const smokeCount = Math.max(1, this.#smokeSources.length * this.#smokePerSource);
    this.#smokePositions = new Float32Array(smokeCount * 3);
    this.#smokeAlpha = new Float32Array(smokeCount);
    this.#smokeSize = new Float32Array(smokeCount);
    this.#smokeData = new Float32Array(smokeCount * 2);
    this.#smokePerSource = Math.ceil(smokeCount / Math.max(1, this.#smokeSources.length));
    const smokeGeometry = new THREE.BufferGeometry();
    smokeGeometry.setAttribute('position', new THREE.BufferAttribute(this.#smokePositions, 3));
    smokeGeometry.setAttribute('aAlpha', new THREE.BufferAttribute(this.#smokeAlpha, 1));
    smokeGeometry.setAttribute('aSize', new THREE.BufferAttribute(this.#smokeSize, 1));
    smokeGeometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 2.5, 0), 4);
    this.#smokeGeometry = smokeGeometry;
    let cursor = 0;
    for (let s = 0; s < this.#smokeSources.length; s += 1) {
      for (let p = 0; p < this.#smokePerSource; p += 1) {
        if (cursor >= smokeCount) break;
        this.#smokeData[cursor * 2] = (p / this.#smokePerSource + rng() * 0.04) % 1;
        this.#smokeData[cursor * 2 + 1] = rng() * TAU;
        cursor += 1;
      }
    }
    this.#smokeMaterial = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uViewportHeight: { value: 900 } },
      vertexShader: /* glsl */ `
        attribute float aAlpha;
        attribute float aSize;
        uniform float uViewportHeight;
        varying float vAlpha;
        void main() {
          vAlpha = aAlpha;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = max(1.5, aSize * uViewportHeight * projectionMatrix[1][1] * 0.5 / max(0.6, -mv.z));
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vAlpha;
        void main() {
          vec2 p = gl_PointCoord - 0.5;
          float d = length(p);
          float a = smoothstep(0.5, 0.08, d) * vAlpha;
          if (a < 0.008) discard;
          gl_FragColor = vec4(vec3(0.65, 0.71, 0.72), a);
        }
      `,
    });
    const smoke = new THREE.Points(smokeGeometry, this.#smokeMaterial);
    smoke.name = 'chimney-smoke';
    smoke.frustumCulled = false;
    smoke.renderOrder = 6;
    this.group.add(smoke);
  }

  shake(energy: number): void {
    this.#shakeEnergy = Math.max(this.#shakeEnergy, energy);
  }

  update(dt: number, elapsed: number, _camera: THREE.Camera): void {
    this.#renderer.getDrawingBufferSize(this.#tmpSize);
    const viewportHeight = this.#tmpSize.y;
    this.#snowMaterial.uniforms.uViewportHeight.value = viewportHeight;
    this.#snowMaterial.uniforms.uTime.value = elapsed;
    this.#smokeMaterial.uniforms.uViewportHeight.value = viewportHeight;

    const rng = this.#rng;
    const shake = this.#shakeEnergy;
    this.#shakeEnergy *= Math.exp(-dt * 1.7);
    const speedScale = this.#reduceMotion ? 0.55 : 1;
    const pos = this.#snowPositions;
    const data = this.#snowData;
    for (let i = 0; i < this.#snowCount; i += 1) {
      const i3 = i * 3;
      const i4 = i * 4;
      let x = pos[i3];
      let y = pos[i3 + 1];
      let z = pos[i3 + 2];
      const fall = data[i4];
      const drift = data[i4 + 1];
      const phase = data[i4 + 2];
      y -= fall * speedScale * dt;
      x += Math.cos(elapsed * 0.55 + phase) * drift * dt;
      z += Math.sin(elapsed * 0.48 + phase * 1.3) * drift * 0.8 * dt;
      if (!this.#reduceMotion && shake > 0.005) {
        x += Math.cos(phase * 2.1 + elapsed * 4.4) * shake * 0.52 * dt;
        z += Math.sin(phase * 1.7 + elapsed * 3.7) * shake * 0.52 * dt;
        y += Math.sin(elapsed * 5.2 + phase) * shake * 0.08 * dt;
      }
      const r = Math.hypot(x, z);
      if (y < FLOOR_Y + 0.025 || r > 2.64) {
        const nr = Math.sqrt(rng()) * 2.5;
        const na = rng() * TAU;
        x = Math.cos(na) * nr;
        z = Math.sin(na) * nr;
        y = domeTopAt(nr) - rng() * 0.45;
        if (pondValue(x, z) < 1) y = Math.max(y, POND.y + 0.1);
      }
      pos[i3] = x;
      pos[i3 + 1] = y;
      pos[i3 + 2] = z;
    }
    (this.#snowGeometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;

    // smoke puffs rise, bend and dissolve
    let cursor = 0;
    for (let s = 0; s < this.#smokeSources.length; s += 1) {
      const source = this.#smokeSources[s];
      for (let p = 0; p < this.#smokePerSource; p += 1) {
        if (cursor >= this.#smokeAlpha.length) break;
        const t = (this.#smokeData[cursor * 2] + elapsed * 0.115) % 1;
        const phase = this.#smokeData[cursor * 2 + 1] + source.phase;
        const rise = t * 0.62;
        const sway = t * t * 0.18 + 0.03;
        this.#smokePositions[cursor * 3] = source.origin.x + Math.sin(phase + elapsed * 0.25) * sway;
        this.#smokePositions[cursor * 3 + 1] = source.origin.y + 0.025 + rise;
        this.#smokePositions[cursor * 3 + 2] = source.origin.z + Math.cos(phase * 1.1 + elapsed * 0.19) * sway * 0.7;
        this.#smokeAlpha[cursor] = clamp(smoothstep(0, 0.13, t) * (1 - t) * (1 - t) * 0.2, 0, 0.28);
        this.#smokeSize[cursor] = lerp(0.035, 0.16, t);
        cursor += 1;
      }
    }
    (this.#smokeGeometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    (this.#smokeGeometry.getAttribute('aAlpha') as THREE.BufferAttribute).needsUpdate = true;
    (this.#smokeGeometry.getAttribute('aSize') as THREE.BufferAttribute).needsUpdate = true;
  }

  audit(): Record<string, unknown> {
    return {
      type: 'weather',
      snowflakes: this.#snowCount,
      smokeSources: this.#smokeSources.length,
      smokePuffs: this.#smokeAlpha.length,
    };
  }

  #tmpSize = new THREE.Vector2();
}

void TAU;
