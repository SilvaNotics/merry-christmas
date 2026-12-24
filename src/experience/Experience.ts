import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createMaterials, type MaterialLibrary } from './materials/factory';
import { createPostStack, type PostStack } from './post';
import { fitQualityToViewport, resolveQuality, type QualitySettings } from './quality';
import { createTextureSet, type TextureSet } from './utils/textures';
import type { WishTagInput } from './utils/textures';
import { clamp, easeInOutCubic } from './utils/math';

export const SHOT_COUNT = 4;
export type SceneHotspot = 'glass' | 'wish' | 'crystal' | 'key' | 'dial' | 'fir' | 'pond';
export type EffectHotspot = Exclude<SceneHotspot, 'glass' | 'wish'>;
export interface SceneHit {
  kind: SceneHotspot | 'none';
  wishId?: string;
}

export interface WorldShotPose {
  position: [number, number, number];
  target: [number, number, number];
}

export interface WorldContext {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  quality: QualitySettings;
  maps: TextureSet;
  materials: MaterialLibrary;
  reduceMotion: boolean;
  isMobile: boolean;
}

export interface ExperienceWorld {
  readonly group: THREE.Group;
  getShotPose(index: number): WorldShotPose;
  update(dt: number, elapsed: number, camera: THREE.Camera): void;
  shake?(energy: number): void;
  handleTap?(raycaster: THREE.Raycaster): SceneHit;
  triggerHotspot?(kind: EffectHotspot): void;
  getHotspotWorldPosition?(kind: SceneHotspot): THREE.Vector3 | null;
  addWishTag?(input: WishTagInput, options?: { highlight?: boolean; prominent?: boolean }): boolean;
  removeWishTag?(id: string): boolean;
  getWishWorldPosition?(id: string): THREE.Vector3 | null;
  getLastWishPosition?(): THREE.Vector3 | null;
  windKey?(): void;
  onQualityChanged?(quality: QualitySettings): void;
  audit?(): Record<string, unknown>;
  dispose?(): void;
}

export type WorldFactory = (context: WorldContext) => ExperienceWorld | Promise<ExperienceWorld>;

interface CameraTween {
  startedAt: number;
  duration: number;
  fromPosition: THREE.Vector3;
  toPosition: THREE.Vector3;
  fromTarget: THREE.Vector3;
  toTarget: THREE.Vector3;
}

export class Experience {
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  readonly renderer: THREE.WebGLRenderer;
  readonly controls: OrbitControls;
  readonly maps: TextureSet;
  readonly materials: MaterialLibrary;
  readonly world: ExperienceWorld;

  #container: HTMLElement;
  #post: PostStack;
  #quality: QualitySettings;
  #reduceMotion: boolean;
  #isMobile: boolean;
  #hoveredHotspot: SceneHotspot | 'none' = 'none';
  #bloomEnabled: boolean;
  #shotIndex = 0;
  #tween: CameraTween | null = null;
  #started = false;
  #disposed = false;
  #clock = new THREE.Clock();
  #elapsed = 0;
  #lastAspect = 0;
  #lastInteraction = 0;
  #frames = 0;
  #fpsWindowStart = 0;
  #performanceStart = 0;
  #fps = 60;
  #slowWindows = 0;
  #shakeCount = 0;
  #rafId: number | null = null;
  #resizeObserver: ResizeObserver;
  #pointerStart: { x: number; y: number; time: number; id: number } | null = null;
  #raycaster = new THREE.Raycaster();
  #ndc = new THREE.Vector2();

  private constructor(
    container: HTMLElement,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    renderer: THREE.WebGLRenderer,
    controls: OrbitControls,
    post: PostStack,
    maps: TextureSet,
    materials: MaterialLibrary,
    world: ExperienceWorld,
    quality: QualitySettings,
    reduceMotion: boolean,
    isMobile: boolean,
  ) {
    this.#container = container;
    this.scene = scene;
    this.camera = camera;
    this.renderer = renderer;
    this.controls = controls;
    this.#post = post;
    this.maps = maps;
    this.materials = materials;
    this.world = world;
    this.#quality = quality;
    this.#reduceMotion = reduceMotion;
    this.#isMobile = isMobile;
    this.#bloomEnabled = quality.bloom;

    this.#resizeObserver = new ResizeObserver(() => this.#onResize());
    this.#resizeObserver.observe(container);

    this.#bindInput();
    this.#onResize();
    this.setShot(0, { immediate: true });
  }

  static async mount(container: HTMLElement, worldFactory: WorldFactory): Promise<Experience> {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isMobile = container.clientWidth <= 720;
    const resolvedQuality = resolveQuality({
      search: window.location.search,
      dpr: window.devicePixelRatio || 1,
      reducedMotion: reduceMotion,
      mobile: isMobile,
      deviceMemory: (navigator as Navigator & { deviceMemory?: number }).deviceMemory,
      hardwareConcurrency: navigator.hardwareConcurrency,
    });
    const quality = fitQualityToViewport(resolvedQuality, container.clientWidth, container.clientHeight);

    const renderer = new THREE.WebGLRenderer({
      antialias: false,
      alpha: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.95;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = quality.softShadows ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    // Lights and almost all geometry are static. Render the two shadow maps
    // once instead of re-drawing every caster twice on every frame.
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    renderer.info.autoReset = false;
    renderer.domElement.className = 'scene-canvas';
    renderer.domElement.setAttribute('aria-hidden', 'true');
    container.replaceChildren(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#06100f');
    scene.fog = new THREE.FogExp2('#06100f', 0.022);

    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 90);
    camera.position.set(0.7, 2.8, 11.2);

    const maps = createTextureSet(Math.min(16, renderer.capabilities.getMaxAnisotropy()));
    const materials = createMaterials(maps);

    renderer.setPixelRatio(Math.min(quality.dpr, 1));
    renderer.setSize(Math.max(2, container.clientWidth), Math.max(2, container.clientHeight), false);

    const context: WorldContext = {
      scene,
      camera,
      renderer,
      quality,
      maps,
      materials,
      reduceMotion,
      isMobile,
    };
    const world = await worldFactory(context);
    scene.add(world.group);
    scene.updateMatrixWorld(true);

    const post = createPostStack(renderer, scene, camera, quality);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.065;
    controls.enablePan = false;
    controls.rotateSpeed = 0.55;
    controls.zoomSpeed = 0.65;
    controls.minDistance = 5.4;
    controls.maxDistance = 32;
    controls.minPolarAngle = 1.0;
    controls.maxPolarAngle = 1.62;
    controls.minAzimuthAngle = -0.9;
    controls.maxAzimuthAngle = 0.9;
    controls.autoRotate = false;
    controls.autoRotateSpeed = 0.22;
    controls.target.set(0, 2.25, 0);

    const experience = new Experience(
      container,
      scene,
      camera,
      renderer,
      controls,
      post,
      maps,
      materials,
      world,
      quality,
      reduceMotion,
      isMobile,
    );

    world.onQualityChanged?.(quality);
    experience.#renderOnce(0);
    return experience;
  }

  get isRunning(): boolean {
    return this.#started && !this.#disposed;
  }

  get isReducedMotion(): boolean {
    return this.#reduceMotion;
  }

  getQuality(): QualitySettings {
    return { ...this.#quality };
  }

  getRenderer(): THREE.WebGLRenderer {
    return this.renderer;
  }

  getShotIndex(): number {
    return this.#shotIndex;
  }

  /** True while a scripted camera move is still in flight. */
  isTransitioning(): boolean {
    return this.#tween !== null;
  }

  getPostcardCanvas(): HTMLCanvasElement {
    this.#post.render(0, this.#elapsed);
    return this.renderer.domElement;
  }

  start(): void {
    if (this.#started || this.#disposed) return;
    this.#started = true;
    this.#lastInteraction = performance.now();
    this.#fpsWindowStart = performance.now();
    this.#performanceStart = performance.now();
    this.#clock.start();
    this.#tick();
  }

  stop(): void {
    this.#started = false;
    if (this.#rafId !== null) {
      window.cancelAnimationFrame(this.#rafId);
      this.#rafId = null;
    }
    this.#clock.stop();
  }

  dispose(): void {
    if (this.#disposed) return;
    this.#disposed = true;
    this.stop();
    this.#resizeObserver.disconnect();
    this.#unbindInput();
    this.controls.dispose();
    this.world.dispose?.();
    this.#post.dispose();
    this.scene.clear();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  setShot(index: number, options: { immediate?: boolean } = {}): void {
    const next = clamp(Math.round(index), 0, SHOT_COUNT - 1);
    this.#shotIndex = next;
    window.dispatchEvent(new CustomEvent('experience:shot', { detail: { index: next } }));
    const pose = this.world.getShotPose(next);
    const target = new THREE.Vector3(...pose.target);
    const position = new THREE.Vector3(...pose.position);
    const fit = this.#fitFactor();
    position.sub(target).multiplyScalar(fit).add(target);

    this.controls.autoRotate = false;
    this.#lastInteraction = performance.now();
    window.dispatchEvent(new CustomEvent('experience:interact'));

    const immediate = options.immediate === true || this.#reduceMotion;
    if (immediate) {
      this.#tween = null;
      this.camera.position.copy(position);
      this.controls.target.copy(target);
      this.controls.enabled = true;
      this.controls.update();
      return;
    }

    this.controls.enabled = false;
    this.#tween = {
      startedAt: performance.now(),
      duration: 900,
      fromPosition: this.camera.position.clone(),
      toPosition: position,
      fromTarget: this.controls.target.clone(),
      toTarget: target,
    };
  }

  /** Ease to the tag that was just hung, keeping its readable front face in view. */
  focusLastWish(): boolean {
    const point = this.world.getLastWishPosition?.();
    if (!point) return false;
    this.#shotIndex = 1;
    window.dispatchEvent(new CustomEvent('experience:shot', { detail: { index: 1 } }));
    this.controls.autoRotate = false;
    this.#lastInteraction = performance.now();
    window.dispatchEvent(new CustomEvent('experience:interact'));

    const fit = Math.max(1, Math.min(1.5, 0.95 / Math.max(0.2, this.camera.aspect)));
    // Look down from just above the horizon bezel: a level camera puts the
    // new tag dead-centre behind the brass ring in the foreground.
    const position = point.clone().add(new THREE.Vector3(0.22, 0.92, 4.55).multiplyScalar(fit));
    if (this.#reduceMotion) {
      this.#tween = null;
      this.camera.position.copy(position);
      this.controls.target.copy(point);
      this.controls.enabled = true;
      this.controls.update();
      return true;
    }
    this.controls.enabled = false;
    this.#tween = {
      startedAt: performance.now(),
      duration: 850,
      fromPosition: this.camera.position.clone(),
      toPosition: position,
      fromTarget: this.controls.target.clone(),
      toTarget: point,
    };
    return true;
  }

  /** Client-space centre of a known hotspot, used for hover hit-testing tests. */
  getHotspotScreenPoint(kind: SceneHotspot): { x: number; y: number } | null {
    const point = this.world.getHotspotWorldPosition?.(kind);
    if (!point) return null;
    const projected = point.clone().project(this.camera);
    const rect = this.renderer.domElement.getBoundingClientRect();
    return {
      x: rect.left + (projected.x * 0.5 + 0.5) * rect.width,
      y: rect.top + (-projected.y * 0.5 + 0.5) * rect.height,
    };
  }

  /** Client-space centre of a visitor wish tag, used for hover hit-testing tests. */
  getWishScreenPoint(id: string): { x: number; y: number } | null {
    const point = this.world.getWishWorldPosition?.(id);
    if (!point) return null;
    const projected = point.clone().project(this.camera);
    const rect = this.renderer.domElement.getBoundingClientRect();
    return {
      x: rect.left + (projected.x * 0.5 + 0.5) * rect.width,
      y: rect.top + (-projected.y * 0.5 + 0.5) * rect.height,
    };
  }

  windKey(): void {
    this.world.windKey?.();
  }

  #activateHotspot(kind: EffectHotspot | 'wish', wishId: string | null = null): void {
    if (kind !== 'wish') this.world.triggerHotspot?.(kind);
    window.dispatchEvent(new CustomEvent('experience:hotspot', { detail: { hotspot: kind, wishId } }));
  }

  shake(energy = 1): void {
    this.world.shake?.(clamp(energy, 0.4, 2));
    this.#shakeCount += 1;
    window.dispatchEvent(new CustomEvent('experience:interact'));
    window.dispatchEvent(new CustomEvent('experience:shake', { detail: { count: this.#shakeCount, energy } }));
  }

  getShakeCount(): number {
    return this.#shakeCount;
  }

  markInteracted(): void {
    this.#lastInteraction = performance.now();
    this.controls.autoRotate = false;
    window.dispatchEvent(new CustomEvent('experience:interact'));
  }

  audit(): Record<string, unknown> {
    return {
      tier: this.#quality.tier,
      dpr: this.#quality.dpr,
      bloom: this.#bloomEnabled,
      fps: Math.round(this.#fps),
      shot: this.#shotIndex,
      shakes: this.#shakeCount,
      hoveredHotspot: this.#hoveredHotspot,
      drawCalls: this.renderer.info.render.calls,
      triangles: this.renderer.info.render.triangles,
      geometries: this.renderer.info.memory.geometries,
      textures: this.renderer.info.memory.textures,
      world: this.world.audit?.() ?? {},
    };
  }

  #fitFactor(): number {
    const aspect = this.camera.aspect || 1;
    return clamp(1.02 / aspect, 1, 2.24);
  }

  #onResize(): void {
    if (this.#disposed) return;
    const width = Math.max(2, this.#container.clientWidth);
    const height = Math.max(2, this.#container.clientHeight);
    const aspect = width / height;
    const aspectChanged = Math.abs(aspect - this.#lastAspect) / Math.max(0.01, this.#lastAspect || aspect) > 0.12;
    this.#lastAspect = aspect;

    this.renderer.setPixelRatio(Math.min(this.#quality.dpr, window.devicePixelRatio || 1));
    this.renderer.setSize(width, height, false);
    this.#post.setSize(width, height, Math.min(this.#quality.dpr, window.devicePixelRatio || 1));
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();

    if (aspectChanged && !this.#tween) {
      const pose = this.world.getShotPose(this.#shotIndex);
      const target = new THREE.Vector3(...pose.target);
      const position = new THREE.Vector3(...pose.position);
      position.sub(target).multiplyScalar(this.#fitFactor()).add(target);
      this.camera.position.copy(position);
      this.controls.target.copy(target);
      this.controls.update();
    }
  }

  #bindInput(): void {
    const canvas = this.renderer.domElement;
    this.controls.addEventListener('start', this.#onControlStart);
    canvas.addEventListener('pointerdown', this.#onPointerDown);
    canvas.addEventListener('pointerup', this.#onPointerUp);
    canvas.addEventListener('pointercancel', this.#onPointerCancel);
    canvas.addEventListener('pointermove', this.#onPointerMove);
    canvas.addEventListener('pointerleave', this.#onPointerLeave);
    canvas.addEventListener('wheel', this.#onWheel, { passive: true });
    canvas.addEventListener('webglcontextlost', this.#onContextLost);
    document.addEventListener('visibilitychange', this.#onVisibility);
  }

  #unbindInput(): void {
    const canvas = this.renderer.domElement;
    this.controls.removeEventListener('start', this.#onControlStart);
    canvas.removeEventListener('pointerdown', this.#onPointerDown);
    canvas.removeEventListener('pointerup', this.#onPointerUp);
    canvas.removeEventListener('pointercancel', this.#onPointerCancel);
    canvas.removeEventListener('pointermove', this.#onPointerMove);
    canvas.removeEventListener('pointerleave', this.#onPointerLeave);
    canvas.removeEventListener('wheel', this.#onWheel);
    canvas.removeEventListener('webglcontextlost', this.#onContextLost);
    document.removeEventListener('visibilitychange', this.#onVisibility);
  }

  #onControlStart = (): void => {
    this.markInteracted();
  };

  #onWheel = (): void => {
    this.markInteracted();
  };

  #onPointerDown = (event: PointerEvent): void => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    this.#pointerStart = { x: event.clientX, y: event.clientY, time: performance.now(), id: event.pointerId };
    this.#clearHover();
    this.markInteracted();
  };

  #onPointerUp = (event: PointerEvent): void => {
    const start = this.#pointerStart;
    this.#pointerStart = null;
    if (!start || start.id !== event.pointerId) return;
    const distance = Math.hypot(event.clientX - start.x, event.clientY - start.y);
    const elapsed = performance.now() - start.time;
    if (distance > 6 || elapsed > 520) return;

    const rect = this.renderer.domElement.getBoundingClientRect();
    this.#ndc.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
    this.#raycaster.setFromCamera(this.#ndc, this.camera);
    const hit = this.world.handleTap?.(this.#raycaster) ?? { kind: 'none' as const };
    if (hit.kind === 'glass') this.shake(1);
    else if (hit.kind !== 'none') this.#activateHotspot(hit.kind, hit.wishId ?? null);
    if (event.pointerType === 'mouse') this.#updateHover(event.clientX, event.clientY);
  };

  #onPointerCancel = (): void => {
    this.#pointerStart = null;
  };

  #onPointerMove = (event: PointerEvent): void => {
    if (event.pointerType !== 'mouse' || this.#pointerStart) return;
    this.#updateHover(event.clientX, event.clientY);
  };

  #onPointerLeave = (): void => {
    this.#clearHover();
  };

  #updateHover(clientX: number, clientY: number): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.#ndc.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.#raycaster.setFromCamera(this.#ndc, this.camera);
    const hit = this.world.handleTap?.(this.#raycaster) ?? { kind: 'none' as const };
    const hotspot = hit.kind;
    if (hotspot !== this.#hoveredHotspot) {
      this.#hoveredHotspot = hotspot;
      this.renderer.domElement.style.cursor = hotspot === 'none' ? 'grab' : 'pointer';
    }
    window.dispatchEvent(
      new CustomEvent('experience:hover', {
        detail: { hotspot, wishId: hit.wishId ?? null, x: clientX, y: clientY },
      }),
    );
  }

  #clearHover(): void {
    this.#hoveredHotspot = 'none';
    this.renderer.domElement.style.cursor = '';
    window.dispatchEvent(
      new CustomEvent('experience:hover', { detail: { hotspot: 'none', wishId: null, x: 0, y: 0 } }),
    );
  }

  #onContextLost = (event: Event): void => {
    event.preventDefault();
    this.stop();
    window.dispatchEvent(new CustomEvent('experience:contextlost'));
  };

  #onVisibility = (): void => {
    if (!this.#started) return;
    if (document.hidden) {
      this.#clock.stop();
      window.dispatchEvent(new CustomEvent('experience:paused'));
    } else {
      this.#clock.start();
      window.dispatchEvent(new CustomEvent('experience:resumed'));
    }
  };

  #renderOnce(dt: number): void {
    this.renderer.info.reset();
    this.#post.render(dt, this.#elapsed);
  }

  #tick = (): void => {
    if (!this.#started || this.#disposed) return;
    this.#rafId = window.requestAnimationFrame(this.#tick);

    const dt = Math.min(0.05, this.#clock.getDelta());
    this.#elapsed += dt;
    const now = performance.now();

    if (this.#tween) {
      const t = clamp((now - this.#tween.startedAt) / this.#tween.duration, 0, 1);
      const e = easeInOutCubic(t);
      this.camera.position.lerpVectors(this.#tween.fromPosition, this.#tween.toPosition, e);
      this.controls.target.lerpVectors(this.#tween.fromTarget, this.#tween.toTarget, e);
      this.camera.lookAt(this.controls.target);
      if (t >= 1) {
        this.#tween = null;
        this.controls.enabled = true;
        this.controls.update();
      }
    } else if (
      !this.#reduceMotion &&
      now - this.#lastInteraction > 12_000 &&
      this.controls.enabled &&
      !this.controls.autoRotate
    ) {
      this.controls.autoRotate = true;
    }

    this.controls.update(dt);
    this.world.update(dt, this.#elapsed, this.camera);
    this.#renderOnce(dt);

    // Performance guard: lower pixel density after a slow two-second window,
    // then switch off bloom if the frame budget is still not met.
    this.#frames += 1;
    if (now - this.#fpsWindowStart > 2000) {
      this.#fps = (this.#frames * 1000) / (now - this.#fpsWindowStart);
      this.#frames = 0;
      this.#fpsWindowStart = now;
      if (now - this.#performanceStart > 2500 && this.#fps < 29 && !this.#reduceMotion) {
        this.#slowWindows += 1;
        if (this.#slowWindows >= 1) {
          this.#slowWindows = 0;
          if (this.#quality.dpr > 0.69) {
            this.#quality.dpr = Math.max(0.66, this.#quality.dpr * 0.8);
            this.#onResize();
            this.world.onQualityChanged?.(this.#quality);
          } else if (this.#bloomEnabled) {
            this.#bloomEnabled = false;
            this.#post.setBloomEnabled(false);
          }
        }
      } else {
        this.#slowWindows = 0;
      }
    }
  };
}

declare global {
  interface Window {
    __EXPERIENCE__?: Experience;
  }
}
