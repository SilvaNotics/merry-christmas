import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import type { QualitySettings } from './quality';

export interface PostStack {
  render(dt: number, elapsed: number): void;
  setSize(width: number, height: number, pixelRatio?: number): void;
  setBloomEnabled(enabled: boolean): void;
  dispose(): void;
  readonly composer: EffectComposer;
}

const GradeShader = {
  name: 'WinterFilmGrade',
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uVignette: { value: 0.24 },
    uGrain: { value: 0.022 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uVignette;
    uniform float uGrain;
    varying vec2 vUv;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453123);
    }

    void main() {
      vec4 source = texture2D(tDiffuse, vUv);
      vec3 color = source.rgb;
      // A quiet split tone: bottle-green shadows, candle-warm highlights.
      // Keeps ivory snow and brass from collapsing into a single sepia heap.
      float luma = dot(color, vec3(0.2126, 0.7152, 0.0722));
      vec3 shadowTint = vec3(0.94, 1.02, 1.065);
      vec3 highlightTint = vec3(1.045, 1.0, 0.925);
      color *= mix(shadowTint, highlightTint, smoothstep(0.04, 0.82, luma));
      color = mix(vec3(luma), color, 1.12);
      color = pow(max(color, 0.0), vec3(1.015));
      vec2 p = (vUv - 0.5) * vec2(1.06, 0.96);
      float vignette = 1.0 - smoothstep(0.36, 0.79, length(p)) * uVignette;
      color *= vignette;
      float grain = hash(gl_FragCoord.xy + vec2(fract(uTime * 13.7) * 151.0, fract(uTime * 7.3) * 83.0)) - 0.5;
      color += grain * uGrain;
      gl_FragColor = vec4(color, 1.0);
    }
  `,
};

export function createPostStack(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  quality: QualitySettings,
): PostStack {
  const size = renderer.getSize(new THREE.Vector2());
  const target = new THREE.WebGLRenderTarget(Math.max(2, Math.floor(size.x)), Math.max(2, Math.floor(size.y)), {
    type: THREE.HalfFloatType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: true,
    samples: quality.msaaSamples,
  });
  target.texture.name = 'WinterSceneHDR';

  const composer = new EffectComposer(renderer, target);
  composer.setPixelRatio(quality.dpr);
  composer.setSize(Math.max(2, size.x), Math.max(2, size.y));

  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  let bloomPass: UnrealBloomPass | null = null;
  if (quality.bloom) {
    bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(2, size.x), Math.max(2, size.y)),
      quality.bloomStrength,
      quality.bloomRadius,
      1.1,
    );
    composer.addPass(bloomPass);
  }

  composer.addPass(new OutputPass());

  const gradePass = new ShaderPass(GradeShader);
  composer.addPass(gradePass);

  return {
    composer,
    render(dt: number, elapsed: number): void {
      gradePass.uniforms.uTime.value = elapsed;
      void dt;
      composer.render();
    },
    setSize(width: number, height: number, pixelRatio?: number): void {
      if (typeof pixelRatio === 'number') composer.setPixelRatio(pixelRatio);
      composer.setSize(Math.max(2, width), Math.max(2, height));
      if (bloomPass) bloomPass.resolution.set(Math.max(2, width), Math.max(2, height));
    },
    setBloomEnabled(enabled: boolean): void {
      if (bloomPass) bloomPass.enabled = enabled;
    },
    dispose(): void {
      renderPass.dispose();
      bloomPass?.dispose();
      gradePass.dispose();
      composer.dispose();
      target.dispose();
    },
  };
}
