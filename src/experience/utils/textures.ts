import * as THREE from 'three';
import { TAU, clamp, hash2, lerp, mulberry32, valueNoise2 } from './math';

type Ctx = CanvasRenderingContext2D;

export interface WishTagInput {
  name: string;
  text: string;
  color?: string;
  /** Present only for visitor wishes that can be picked in the 3D scene. */
  id?: string;
}

export interface TextureSet {
  wood: THREE.CanvasTexture;
  slate: THREE.CanvasTexture;
  stone: THREE.CanvasTexture;
  cobble: THREE.CanvasTexture;
  ice: THREE.CanvasTexture;
  snowNormal: THREE.CanvasTexture;
  snowflake: THREE.CanvasTexture;
  glow: THREE.CanvasTexture;
  bokeh: THREE.CanvasTexture;
  star: THREE.CanvasTexture;
  moon: THREE.CanvasTexture;
  backdrop: THREE.CanvasTexture;
  windowPane: THREE.CanvasTexture;
  stained: THREE.CanvasTexture;
  rose: THREE.CanvasTexture;
  ringBand: THREE.CanvasTexture;
  plaque: THREE.CanvasTexture;
  dial: THREE.CanvasTexture;
  signs: Record<string, THREE.CanvasTexture>;
  makeWishTag(input: WishTagInput): THREE.CanvasTexture;
}

function makeCanvas(width: number, height: number): [HTMLCanvasElement, Ctx] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas is not available');
  return [canvas, ctx];
}

function toTexture(
  canvas: HTMLCanvasElement,
  options: { srgb?: boolean; repeat?: boolean; anisotropy?: number; repeatX?: number; repeatY?: number } = {},
): THREE.CanvasTexture {
  const { srgb = true, repeat = true, anisotropy = 8, repeatX = 1, repeatY = 1 } = options;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.anisotropy = anisotropy;
  texture.wrapS = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  texture.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.needsUpdate = true;
  return texture;
}

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawFourStar(ctx: Ctx, cx: number, cy: number, outer: number, inner: number): void {
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const a = -Math.PI / 2 + (i * Math.PI) / 4;
    const r = i % 2 === 0 ? outer : inner;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawStarField(ctx: Ctx, width: number, height: number, count: number, seed: number, maxAlpha = 0.55): void {
  const rng = mulberry32(seed);
  for (let i = 0; i < count; i += 1) {
    const x = rng() * width;
    const y = rng() * height;
    const r = 0.45 + rng() * 1.15;
    ctx.fillStyle = `rgba(238, 220, 181, ${(0.14 + rng() * maxAlpha).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    if (i % 13 === 0) {
      ctx.strokeStyle = `rgba(238, 220, 181, ${(0.1 + rng() * 0.22).toFixed(3)})`;
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(x - r * 3.5, y);
      ctx.lineTo(x + r * 3.5, y);
      ctx.moveTo(x, y - r * 3.5);
      ctx.lineTo(x, y + r * 3.5);
      ctx.stroke();
    }
  }
}

/* ------------------------------------------------------------------ */
/* Walnut grain                                                        */
/* ------------------------------------------------------------------ */

function createWoodTexture(anisotropy: number): THREE.CanvasTexture {
  const width = 768;
  const height = 384;
  const [canvas, ctx] = makeCanvas(width, height);
  const pixels = ctx.createImageData(width, height);
  for (let y = 0; y < height; y += 1) {
    const v = y / height;
    for (let x = 0; x < width; x += 1) {
      const u = x / width;
      const broad = valueNoise2(u * 2.2, v * 5.2, 31);
      const slow = Math.sin((v * 20 + broad * 1.35 + 0.1 * Math.sin(u * TAU)) * TAU);
      const fine = Math.sin((v * 96 + broad * 3.1 + u * 2.2) * TAU);
      const fibre = valueNoise2(u * 58, v * 7, 67);
      let tone = 0.46 + slow * 0.14 + fine * 0.035 + (fibre - 0.5) * 0.22;
      tone = clamp(tone, 0, 1);
      // A pair of soft knots keeps the grain from looking printed.
      const dx = (u - 0.69) * 1.6;
      const dy = (v - 0.62) * 0.86;
      const dKnot = Math.sqrt(dx * dx + dy * dy);
      const knot = Math.exp(-dKnot * 20) * Math.sin((dKnot * 34 - 0.8) * TAU) * 0.15;
      tone = clamp(tone + knot, 0, 1);
      const r = lerp(26, 112, tone);
      const g = lerp(15, 70, tone * 0.94);
      const b = lerp(9, 40, tone * 0.9);
      const i = (y * width + x) * 4;
      pixels.data[i] = Math.round(r);
      pixels.data[i + 1] = Math.round(g);
      pixels.data[i + 2] = Math.round(b);
      pixels.data[i + 3] = 255;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  // Satin pores, sparse enough to read as a finish rather than dirt.
  const rng = mulberry32(794);
  ctx.globalCompositeOperation = 'multiply';
  for (let i = 0; i < 520; i += 1) {
    const x = rng() * width;
    const y = rng() * height;
    const length = 12 + rng() * 70;
    ctx.strokeStyle = `rgba(15, 8, 5, ${0.05 + rng() * 0.09})`;
    ctx.lineWidth = 0.6 + rng() * 0.8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + length, y + Math.sin(x * 0.02) * 2.4);
    ctx.stroke();
  }
  ctx.globalCompositeOperation = 'source-over';
  const texture = toTexture(canvas, { anisotropy, repeatX: 1, repeatY: 1 });
  return texture;
}

/* ------------------------------------------------------------------ */
/* Snow height -> normal map                                           */
/* ------------------------------------------------------------------ */

function createSnowNormal(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const heights = new Float32Array(size * size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const u = x / size;
      const v = y / size;
      heights[y * size + x] =
        (valueNoise2(u * 7, v * 7, 213) - 0.5) * 0.62 +
        (valueNoise2(u * 19, v * 19, 431) - 0.5) * 0.27 +
        (valueNoise2(u * 53, v * 53, 887) - 0.5) * 0.11;
    }
  }
  const [canvas, ctx] = makeCanvas(size, size);
  const image = ctx.createImageData(size, size);
  const strength = 7.2;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const left = heights[y * size + ((x - 1 + size) % size)];
      const right = heights[y * size + ((x + 1) % size)];
      const up = heights[((y - 1 + size) % size) * size + x];
      const down = heights[((y + 1) % size) * size + x];
      let nx = (left - right) * strength;
      let ny = (up - down) * strength;
      let nz = 1;
      const len = Math.hypot(nx, ny, nz);
      nx /= len;
      ny /= len;
      nz /= len;
      const i = (y * size + x) * 4;
      image.data[i] = Math.round((nx * 0.5 + 0.5) * 255);
      image.data[i + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      image.data[i + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  return toTexture(canvas, { srgb: false, anisotropy, repeatX: 4, repeatY: 4 });
}

/* ------------------------------------------------------------------ */
/* Masonry, slate, cobbles                                             */
/* ------------------------------------------------------------------ */

function createStoneTexture(anisotropy: number, seed: number): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = makeCanvas(size, size);
  ctx.fillStyle = '#393b36';
  ctx.fillRect(0, 0, size, size);
  const rng = mulberry32(seed);
  const rows = 5;
  const rowH = size / rows;
  for (let r = 0; r < rows; r += 1) {
    const cols = 3 + (r % 2);
    const offset = r % 2 === 0 ? 0 : rowH * 0.52;
    for (let c = -1; c <= cols; c += 1) {
      const x = (c * size) / cols + offset + (rng() - 0.5) * 7;
      const w = size / cols + (rng() - 0.5) * 9;
      const y = r * rowH + 2 + (rng() - 0.5) * 3;
      const h = rowH - 5;
      const light = 42 + rng() * 17;
      const warm = rng() * 8;
      const grad = ctx.createLinearGradient(x, y, x + w * 0.35, y + h);
      grad.addColorStop(0, `hsl(${42 + warm}, 8%, ${light + 12}%)`);
      grad.addColorStop(1, `hsl(${46 + warm}, 11%, ${light - 5}%)`);
      roundRect(ctx, x, y, w, h, 3.5);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(21, 24, 22, 0.56)';
      ctx.lineWidth = 3;
      ctx.stroke();
      // pitted face
      for (let i = 0; i < 12; i += 1) {
        ctx.fillStyle = `rgba(20, 20, 17, ${0.05 + rng() * 0.1})`;
        ctx.beginPath();
        ctx.arc(x + rng() * w, y + rng() * h, 0.6 + rng() * 2.1, 0, TAU);
        ctx.fill();
      }
      if (rng() > 0.7) {
        ctx.strokeStyle = 'rgba(19, 21, 19, 0.3)';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        let cx = x + w * (0.2 + rng() * 0.6);
        let cy = y + 2;
        ctx.moveTo(cx, cy);
        for (let k = 0; k < 4; k += 1) {
          cx += (rng() - 0.5) * 9;
          cy += h / 4;
          ctx.lineTo(cx, cy);
        }
        ctx.stroke();
      }
    }
  }
  // Weathering wash + tiny lichen patches.
  const wash = ctx.createLinearGradient(0, 0, 0, size);
  wash.addColorStop(0, 'rgba(240, 222, 186, 0.08)');
  wash.addColorStop(1, 'rgba(13, 19, 18, 0.2)');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 24; i += 1) {
    ctx.fillStyle = `rgba(99, 105, 67, ${0.02 + rng() * 0.06})`;
    ctx.beginPath();
    ctx.ellipse(rng() * size, rng() * size, 4 + rng() * 16, 2 + rng() * 8, rng() * TAU, 0, TAU);
    ctx.fill();
  }
  return toTexture(canvas, { anisotropy, repeatX: 2, repeatY: 2 });
}

function createSlateTexture(anisotropy: number, seed: number): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = makeCanvas(size, size);
  ctx.fillStyle = '#0d1719';
  ctx.fillRect(0, 0, size, size);
  const rng = mulberry32(seed);
  const rows = 8;
  const rowH = size / rows;
  for (let r = 0; r < rows; r += 1) {
    const count = 7;
    const offset = r % 2 === 0 ? 0 : (size / count) * 0.5;
    for (let c = -1; c <= count; c += 1) {
      const x = c * (size / count) + offset + 1;
      const y = r * rowH + 1;
      const w = size / count - 2.4;
      const h = rowH - 3;
      const l = 18 + rng() * 10;
      const hue = 188 + rng() * 16;
      const grad = ctx.createLinearGradient(x, y, x + w * 0.3, y + h);
      grad.addColorStop(0, `hsl(${hue}, 19%, ${l + 9}%)`);
      grad.addColorStop(0.62, `hsl(${hue}, 21%, ${l + 2}%)`);
      grad.addColorStop(1, `hsl(${hue}, 24%, ${l - 4}%)`);
      roundRect(ctx, x, y, w, h, 2.4);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(3, 8, 10, 0.72)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.strokeStyle = `rgba(139, 170, 169, ${0.04 + rng() * 0.08})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + 3, y + 2.6);
      ctx.lineTo(x + w - 3, y + 2.6);
      ctx.stroke();
    }
  }
  return toTexture(canvas, { anisotropy, repeatX: 2, repeatY: 2 });
}

function createCobbleTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = makeCanvas(size, size);
  ctx.fillStyle = '#222b2a';
  ctx.fillRect(0, 0, size, size);
  const rng = mulberry32(925);
  const rows = 7;
  const rowH = size / rows;
  for (let r = 0; r < rows; r += 1) {
    const cols = 6;
    const offset = r % 2 === 0 ? 0 : size / cols / 2;
    for (let c = -1; c <= cols; c += 1) {
      const cx = c * (size / cols) + offset + (rng() - 0.5) * 18 + size / cols / 2;
      const cy = r * rowH + rowH / 2 + (rng() - 0.5) * 8;
      const rx = size / cols / 2 - 5 + (rng() - 0.5) * 8;
      const ry = rowH / 2 - 5 + (rng() - 0.5) * 7;
      const grad = ctx.createRadialGradient(cx - rx * 0.3, cy - ry * 0.4, 1, cx, cy, rx * 1.15);
      const l = 26 + rng() * 15;
      grad.addColorStop(0, `hsl(${194 + rng() * 14}, 5%, ${l + 17}%)`);
      grad.addColorStop(0.7, `hsl(${194 + rng() * 10}, 7%, ${l}%)`);
      grad.addColorStop(1, `hsl(195, 9%, ${l - 8}%)`);
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, (rng() - 0.5) * 0.22, 0, TAU);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(5, 10, 10, 0.72)';
      ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(218, 224, 210, 0.12)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(cx - 1, cy - 1, rx - 4, ry - 4, 0, Math.PI * 1.08, Math.PI * 1.6);
      ctx.stroke();
    }
  }
  // Frost trapped between the stones.
  for (let i = 0; i < 70; i += 1) {
    ctx.fillStyle = `rgba(219, 229, 225, ${0.05 + rng() * 0.13})`;
    ctx.beginPath();
    ctx.ellipse(rng() * size, rng() * size, 3 + rng() * 12, 1 + rng() * 3, rng() * TAU, 0, TAU);
    ctx.fill();
  }
  return toTexture(canvas, { anisotropy, repeatX: 1, repeatY: 4 });
}

/* ------------------------------------------------------------------ */
/* Ice                                                                 */
/* ------------------------------------------------------------------ */

function createIceTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = makeCanvas(size, size);
  const bg = ctx.createRadialGradient(270, 235, 30, 256, 256, 360);
  bg.addColorStop(0, '#7aa8ae');
  bg.addColorStop(0.48, '#426f79');
  bg.addColorStop(1, '#193944');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);
  const rng = mulberry32(404);
  // Frozen veils.
  for (let i = 0; i < 15; i += 1) {
    ctx.fillStyle = `rgba(210, 234, 233, ${0.025 + rng() * 0.055})`;
    ctx.beginPath();
    ctx.ellipse(rng() * size, rng() * size, 30 + rng() * 110, 12 + rng() * 44, rng() * TAU, 0, TAU);
    ctx.fill();
  }
  // Long skate arcs; some are nearly transparent, as if polished into the ice.
  ctx.lineCap = 'round';
  for (let i = 0; i < 38; i += 1) {
    const cx = size * (0.34 + rng() * 0.32);
    const cy = size * (0.36 + rng() * 0.3);
    const rx = 22 + rng() * 166;
    const ry = 10 + rng() * 88;
    const start = rng() * TAU;
    const span = 0.4 + rng() * 1.8;
    ctx.strokeStyle = `rgba(229, 247, 246, ${0.08 + rng() * 0.26})`;
    ctx.lineWidth = 0.7 + rng() * 1.1;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, -0.3 + rng() * 0.6, start, start + span);
    ctx.stroke();
  }
  // Hairline fractures.
  for (let i = 0; i < 12; i += 1) {
    let x = rng() * size;
    let y = rng() * size;
    ctx.strokeStyle = `rgba(234, 248, 246, ${0.14 + rng() * 0.22})`;
    ctx.lineWidth = 0.55 + rng() * 0.8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let k = 0; k < 5; k += 1) {
      x += (rng() - 0.5) * 46;
      y += 10 + rng() * 28;
      ctx.lineTo(x, y);
      if (rng() > 0.55) {
        ctx.moveTo(x, y);
        ctx.lineTo(x + (rng() - 0.5) * 35, y + (rng() - 0.2) * 26);
        ctx.moveTo(x, y);
      }
    }
    ctx.stroke();
  }
  // Bright edge where snow meets ice.
  const edge = ctx.createRadialGradient(256, 256, 150, 256, 256, 268);
  edge.addColorStop(0, 'rgba(230, 243, 241, 0)');
  edge.addColorStop(1, 'rgba(230, 243, 241, 0.38)');
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, size, size);
  return toTexture(canvas, { anisotropy, repeat: false });
}

/* ------------------------------------------------------------------ */
/* Sprites                                                             */
/* ------------------------------------------------------------------ */

function createGlowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.13, 'rgba(255,238,195,0.8)');
  grad.addColorStop(0.36, 'rgba(255,208,126,0.28)');
  grad.addColorStop(0.68, 'rgba(255,185,92,0.07)');
  grad.addColorStop(1, 'rgba(255,180,80,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return toTexture(canvas, { repeat: false });
}

function createBokehTexture(): THREE.CanvasTexture {
  // Out-of-focus room lights: a broad, feathered lens disc. The earlier
  // seven-sided hard-edged aperture read as a paper cut-out at our scale;
  // a real defocused lamp melts into the dark before its edge is seen.
  const size = 192;
  const [canvas, ctx] = makeCanvas(size, size);
  const centre = size / 2;
  const fill = ctx.createRadialGradient(centre - 14, centre - 16, 2, centre, centre, centre);
  fill.addColorStop(0, 'rgba(255,255,255,0.52)');
  fill.addColorStop(0.46, 'rgba(255,255,255,0.47)');
  fill.addColorStop(0.7, 'rgba(255,255,255,0.41)');
  fill.addColorStop(0.85, 'rgba(255,255,255,0.25)');
  fill.addColorStop(0.94, 'rgba(255,255,255,0.07)');
  fill.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = fill;
  ctx.fillRect(0, 0, size, size);
  // A faint off-centre hotspot gives the disc the unevenness of real glass.
  const hotspot = ctx.createRadialGradient(centre - 24, centre - 20, 0, centre - 24, centre - 20, centre * 0.46);
  hotspot.addColorStop(0, 'rgba(255,255,255,0.12)');
  hotspot.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = hotspot;
  ctx.fillRect(0, 0, size, size);
  return toTexture(canvas, { repeat: false });
}

function createStarTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128, 128);
  const glow = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  glow.addColorStop(0, 'rgba(255,246,215,0.95)');
  glow.addColorStop(0.16, 'rgba(255,220,154,0.42)');
  glow.addColorStop(0.5, 'rgba(255,200,120,0.05)');
  glow.addColorStop(1, 'rgba(255,200,120,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = 'rgba(255,249,229,0.96)';
  drawFourStar(ctx, 64, 64, 42, 3.6);
  ctx.fill();
  ctx.save();
  ctx.translate(64, 64);
  ctx.rotate(Math.PI / 4);
  ctx.translate(-64, -64);
  ctx.fillStyle = 'rgba(255,240,205,0.6)';
  drawFourStar(ctx, 64, 64, 25, 2.5);
  ctx.fill();
  ctx.restore();
  return toTexture(canvas, { repeat: false });
}

function createSnowflakeTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128, 128);
  ctx.translate(64, 64);
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255,255,255,0.96)';
  for (let arm = 0; arm < 6; arm += 1) {
    ctx.save();
    ctx.rotate((arm * TAU) / 6);
    ctx.shadowColor = 'rgba(215,235,255,0.5)';
    ctx.shadowBlur = 4;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -48);
    ctx.stroke();
    for (const [t, len] of [
      [0.46, 13],
      [0.7, 10],
      [0.88, 6],
    ] as const) {
      const y = -48 * t;
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(len * 0.66, y - len * 0.58);
      ctx.moveTo(0, y);
      ctx.lineTo(-len * 0.66, y - len * 0.58);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.96)';
  ctx.beginPath();
  for (let i = 0; i < 6; i += 1) {
    const a = (i * TAU) / 6 + Math.PI / 6;
    const x = Math.cos(a) * 5.2;
    const y = Math.sin(a) * 5.2;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  return toTexture(canvas, { repeat: false });
}

/* ------------------------------------------------------------------ */
/* Stage and moon                                                      */
/* ------------------------------------------------------------------ */

function createBackdropTexture(anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(1600, 1000);
  const rng = mulberry32(2501);
  const bg = ctx.createLinearGradient(0, 0, 1600, 1000);
  bg.addColorStop(0, '#071715');
  bg.addColorStop(0.48, '#0d211c');
  bg.addColorStop(1, '#06100f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1600, 1000);

  // A giant, soft backlight behind where the cloche will sit.
  const halo = ctx.createRadialGradient(810, 435, 20, 810, 435, 620);
  halo.addColorStop(0, 'rgba(194, 142, 82, 0.3)');
  halo.addColorStop(0.34, 'rgba(103, 95, 66, 0.17)');
  halo.addColorStop(0.7, 'rgba(15, 39, 33, 0.02)');
  halo.addColorStop(1, 'rgba(6, 16, 15, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, 1600, 1000);

  // Fluted, lacquered wall panels at the edges — dimmed by the spotlights.
  for (const side of [0, 1]) {
    for (let i = 0; i < 14; i += 1) {
      const x = side === 0 ? 40 + i * 35 : 1600 - 40 - i * 35;
      const grad = ctx.createLinearGradient(x - 14, 0, x + 14, 0);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(0.5, `rgba(176, 154, 104, ${0.05 + (1 - i / 14) * 0.075})`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(x - 14, 80, 28, 900);
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.fillRect(x + 13, 80, 3, 900);
    }
  }

  // A barely-there horizontal dado line, like a dim studio wall.
  ctx.strokeStyle = 'rgba(188, 159, 104, 0.13)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 690);
  ctx.lineTo(1600, 690);
  ctx.stroke();

  // A great architectural arch cut from light.
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = 'rgba(218, 188, 126, 0.17)';
  ctx.beginPath();
  ctx.moveTo(270, 1000);
  ctx.lineTo(270, 500);
  ctx.bezierCurveTo(270, 120, 1330, 120, 1330, 500);
  ctx.lineTo(1330, 1000);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(218, 188, 126, 0.085)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(310, 1000);
  ctx.lineTo(310, 510);
  ctx.bezierCurveTo(310, 170, 1290, 170, 1290, 510);
  ctx.lineTo(1290, 1000);
  ctx.stroke();

  drawStarField(ctx, 1600, 760, 165, 81, 0.42);

  // Paper grain: slight light/dark speckle across the wall.
  for (let i = 0; i < 5000; i += 1) {
    const x = rng() * 1600;
    const y = rng() * 1000;
    ctx.fillStyle = rng() > 0.5 ? `rgba(244, 231, 198, ${rng() * 0.028})` : `rgba(0,0,0,${rng() * 0.035})`;
    ctx.fillRect(x, y, 1.2 + rng() * 1.8, 1 + rng() * 1.5);
  }
  const vignette = ctx.createRadialGradient(800, 480, 300, 800, 500, 1000);
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(0.7, 'rgba(0,0,0,0.25)');
  vignette.addColorStop(1, 'rgba(0,0,0,0.64)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, 1600, 1000);
  return toTexture(canvas, { anisotropy, repeat: false });
}

function createMoonTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = makeCanvas(size, size);
  const rng = mulberry32(1212);
  ctx.save();
  ctx.beginPath();
  ctx.arc(256, 256, 224, 0, TAU);
  ctx.clip();
  const grad = ctx.createRadialGradient(198, 180, 14, 256, 256, 248);
  grad.addColorStop(0, '#fff4d7');
  grad.addColorStop(0.38, '#f3daaa');
  grad.addColorStop(0.76, '#dfbd83');
  grad.addColorStop(1, '#b68a55');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  // Subtle maria and embossed paper folds.
  for (let i = 0; i < 18; i += 1) {
    const x = 60 + rng() * 392;
    const y = 60 + rng() * 392;
    const r = 12 + rng() * 52;
    const m = ctx.createRadialGradient(x, y, 0, x, y, r);
    m.addColorStop(0, `rgba(104, 77, 45, ${0.06 + rng() * 0.08})`);
    m.addColorStop(1, 'rgba(104, 77, 45, 0)');
    ctx.fillStyle = m;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  ctx.strokeStyle = 'rgba(110, 81, 49, 0.08)';
  for (let i = 0; i < 22; i += 1) {
    ctx.lineWidth = 0.8 + rng() * 2.4;
    ctx.beginPath();
    const y = rng() * size;
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(150, y + rng() * 30 - 15, 380, y + rng() * 30 - 15, size, y);
    ctx.stroke();
  }
  // Crater rims.
  for (let i = 0; i < 22; i += 1) {
    const x = 80 + rng() * 352;
    const y = 80 + rng() * 352;
    const r = 2 + rng() * 9;
    ctx.strokeStyle = `rgba(112, 81, 49, ${0.06 + rng() * 0.08})`;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = 'rgba(110, 78, 45, 0.055)';
    ctx.beginPath();
    ctx.arc(x + r * 0.2, y + r * 0.25, r * 0.82, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  // Very faint paper fibres.
  for (let i = 0; i < 1100; i += 1) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,250,230,0.06)' : 'rgba(70,50,28,0.05)';
    ctx.fillRect(40 + rng() * 432, 40 + rng() * 432, 1.1, 2 + rng() * 3);
  }
  return toTexture(canvas, { anisotropy, repeat: false });
}

/* ------------------------------------------------------------------ */
/* Window, stained glass, rose window                                  */
/* ------------------------------------------------------------------ */

function createWindowPaneTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128, 160);
  const grad = ctx.createLinearGradient(0, 0, 0, 160);
  grad.addColorStop(0, '#f8e0a4');
  grad.addColorStop(0.52, '#ffc873');
  grad.addColorStop(1, '#e99541');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 160);
  const glow = ctx.createRadialGradient(62, 108, 4, 62, 108, 76);
  glow.addColorStop(0, 'rgba(255, 244, 200, 0.8)');
  glow.addColorStop(1, 'rgba(255, 230, 170, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 128, 160);
  // curtains and little silhouettes, kept soft so mullions stay readable
  ctx.fillStyle = 'rgba(104, 48, 28, 0.27)';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(28, 0);
  ctx.bezierCurveTo(15, 44, 25, 88, 13, 160);
  ctx.lineTo(0, 160);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(128, 0);
  ctx.lineTo(100, 0);
  ctx.bezierCurveTo(113, 44, 103, 88, 115, 160);
  ctx.lineTo(128, 160);
  ctx.closePath();
  ctx.fill();
  // lamp globe and table shadow
  ctx.fillStyle = 'rgba(255, 247, 214, 0.66)';
  ctx.beginPath();
  ctx.arc(66, 106, 12, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(70, 38, 24, 0.42)';
  ctx.fillRect(56, 118, 22, 2.5);
  ctx.fillRect(66, 120, 2.5, 24);
  ctx.fillRect(54, 143, 26, 2);
  ctx.fillStyle = 'rgba(57, 31, 19, 0.34)';
  ctx.beginPath();
  ctx.moveTo(24, 160);
  ctx.quadraticCurveTo(42, 132, 58, 160);
  ctx.closePath();
  ctx.fill();
  return toTexture(canvas, { repeat: false });
}

function archPath(ctx: Ctx, x: number, w: number, bottom: number, spring: number, apex: number): void {
  ctx.beginPath();
  ctx.moveTo(x, bottom);
  ctx.lineTo(x, spring);
  ctx.quadraticCurveTo(x, apex + (spring - apex) * 0.2, x + w / 2, apex);
  ctx.quadraticCurveTo(x + w, apex + (spring - apex) * 0.2, x + w, spring);
  ctx.lineTo(x + w, bottom);
  ctx.closePath();
}

function createStainedGlassTexture(anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(384, 640);
  ctx.fillStyle = '#0a1312';
  ctx.fillRect(0, 0, 384, 640);
  const rng = mulberry32(1884);
  const palette = ['#b8342d', '#df9b36', '#306c86', '#27705b', '#e0c06a', '#7d2730', '#d8aa52', '#3c5b88'];
  ctx.save();
  archPath(ctx, 24, 336, 620, 355, 34);
  ctx.clip();
  const bg = ctx.createLinearGradient(0, 0, 0, 640);
  bg.addColorStop(0, '#2d5d70');
  bg.addColorStop(0.5, '#1a3f42');
  bg.addColorStop(1, '#131d1a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 384, 640);
  // Jigsaw quatrefoils in the head of the window.
  const cols = 6;
  const rows = 10;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      if (r < 2 && (c === 0 || c === cols - 1)) continue;
      const x = c * 64 + (r % 2) * 24 - 18;
      const y = 60 + r * 53;
      const w = 72 + rng() * 8;
      const h = 60 + rng() * 7;
      const col = palette[Math.floor(rng() * palette.length)];
      ctx.globalAlpha = 0.48 + rng() * 0.38;
      ctx.fillStyle = col;
      roundRect(ctx, x, y, w, h, 9);
      ctx.fill();
      ctx.globalAlpha = 0.085;
      ctx.fillStyle = '#fff4ca';
      ctx.beginPath();
      ctx.ellipse(x + w * 0.35, y + h * 0.25, w * 0.24, h * 0.16, -0.3, 0, TAU);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  // Lead came and stone mullions.
  ctx.strokeStyle = '#07100f';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(192, 30);
  ctx.lineTo(192, 630);
  ctx.moveTo(0, 332);
  ctx.lineTo(384, 332);
  ctx.stroke();
  ctx.lineWidth = 3;
  for (let r = 0; r < rows; r += 1) {
    const y = 88 + r * 53;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(384, y);
    ctx.stroke();
  }
  for (let c = 0; c <= cols; c += 1) {
    ctx.beginPath();
    ctx.moveTo(c * 64 - 10, 56);
    ctx.lineTo(c * 64 - 10, 640);
    ctx.stroke();
  }
  // Rose in the upper light.
  ctx.fillStyle = '#0b1614';
  ctx.beginPath();
  ctx.arc(192, 186, 83, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#b78b4b';
  ctx.lineWidth = 4;
  ctx.stroke();
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * TAU;
    ctx.save();
    ctx.translate(192, 186);
    ctx.rotate(a);
    ctx.fillStyle = palette[(i * 3) % palette.length];
    ctx.globalAlpha = 0.86;
    ctx.beginPath();
    ctx.ellipse(0, -43, 15, 34, 0, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#0b1513';
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = '#dfb65b';
  ctx.beginPath();
  ctx.arc(192, 186, 14, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#fff0bd';
  ctx.beginPath();
  ctx.arc(192, 186, 5, 0, TAU);
  ctx.fill();
  ctx.restore();
  // Stone edge, kept dark and narrow.
  ctx.strokeStyle = '#5d5646';
  ctx.lineWidth = 7;
  archPath(ctx, 17, 350, 628, 351, 28);
  ctx.stroke();
  return toTexture(canvas, { anisotropy, repeat: false });
}

function createRoseWindowTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 384;
  const [canvas, ctx] = makeCanvas(size, size);
  ctx.clearRect(0, 0, size, size);
  ctx.translate(192, 192);
  const palette = ['#bb3c2e', '#e2aa48', '#2d718b', '#2e735c', '#dcc577', '#81313a'];
  ctx.fillStyle = '#0a1413';
  ctx.beginPath();
  ctx.arc(0, 0, 188, 0, TAU);
  ctx.fill();
  for (let ring = 0; ring < 2; ring += 1) {
    const count = ring === 0 ? 12 : 24;
    for (let i = 0; i < count; i += 1) {
      ctx.save();
      ctx.rotate((i / count) * TAU + (ring ? Math.PI / count : 0));
      ctx.fillStyle = palette[(i + ring * 2) % palette.length];
      ctx.globalAlpha = 0.82 + (i % 3) * 0.04;
      ctx.beginPath();
      const y0 = ring === 0 ? -142 : -84;
      const y1 = ring === 0 ? -36 : -26;
      const rx = ring === 0 ? 19 : 11;
      ctx.ellipse(0, (y0 + y1) / 2, rx, (y1 - y0) / 2, 0, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#07110f';
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.restore();
    }
  }
  for (const radius of [178, 150, 92, 34]) {
    ctx.strokeStyle = '#b4884c';
    ctx.lineWidth = radius === 178 ? 10 : 5;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, TAU);
    ctx.stroke();
  }
  ctx.fillStyle = '#d9ae54';
  ctx.beginPath();
  ctx.arc(0, 0, 28, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#fff1c2';
  ctx.beginPath();
  ctx.arc(0, 0, 9, 0, TAU);
  ctx.fill();
  return toTexture(canvas, { anisotropy, repeat: false });
}

/* ------------------------------------------------------------------ */
/* Signage, plaque, dial, instrument bands                             */
/* ------------------------------------------------------------------ */

function createSignTexture(text: string, bg: string, fg: string, accent: string, anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(640, 180);
  roundRect(ctx, 4, 4, 632, 172, 10);
  const grad = ctx.createLinearGradient(0, 0, 0, 180);
  grad.addColorStop(0, bg);
  grad.addColorStop(1, '#160f0d');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  roundRect(ctx, 13, 13, 614, 154, 7);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(244, 221, 175, 0.35)';
  ctx.lineWidth = 1.2;
  roundRect(ctx, 22, 22, 596, 136, 4);
  ctx.stroke();
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '400 82px Italiana, Georgia, serif';
  ctx.fillText(text, 320, 94);
  ctx.fillStyle = accent;
  drawFourStar(ctx, 52, 90, 15, 3.2);
  ctx.fill();
  drawFourStar(ctx, 588, 90, 15, 3.2);
  ctx.fill();
  return toTexture(canvas, { anisotropy, repeat: false });
}

function createPlaqueTexture(anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(768, 208);
  const bg = ctx.createLinearGradient(0, 0, 768, 208);
  bg.addColorStop(0, '#5e4527');
  bg.addColorStop(0.22, '#c49b5e');
  bg.addColorStop(0.48, '#826235');
  bg.addColorStop(0.72, '#b48a50');
  bg.addColorStop(1, '#4a371f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 768, 208);
  ctx.strokeStyle = 'rgba(26, 18, 9, 0.72)';
  ctx.lineWidth = 7;
  roundRect(ctx, 14, 14, 740, 180, 6);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(245, 219, 165, 0.3)';
  ctx.lineWidth = 1.6;
  roundRect(ctx, 25, 25, 718, 158, 3);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#20170d';
  ctx.font = '400 108px Italiana, Georgia, serif';
  ctx.fillText('XXV', 320, 108);
  ctx.font = '400 37px Italiana, Georgia, serif';
  ctx.fillStyle = 'rgba(27, 19, 10, 0.9)';
  ctx.fillText('MMXXVI', 566, 92);
  ctx.fillStyle = 'rgba(30, 21, 11, 0.72)';
  ctx.fillRect(478, 90, 1.5, 64);
  ctx.fillStyle = 'rgba(27, 19, 10, 0.86)';
  drawFourStar(ctx, 566, 149, 15, 3.4);
  ctx.fill();
  ctx.save();
  ctx.translate(322, 108);
  ctx.rotate(-0.45);
  ctx.strokeStyle = 'rgba(255, 238, 202, 0.22)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-170, 57);
  ctx.lineTo(24, 57);
  ctx.stroke();
  ctx.restore();
  return toTexture(canvas, { anisotropy, repeat: false });
}

function createDialTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = makeCanvas(size, size);
  ctx.translate(256, 256);
  ctx.fillStyle = '#211a11';
  ctx.beginPath();
  ctx.arc(0, 0, 252, 0, TAU);
  ctx.fill();
  const rim = ctx.createLinearGradient(-220, -220, 220, 220);
  rim.addColorStop(0, '#c6a266');
  rim.addColorStop(0.35, '#5d4628');
  rim.addColorStop(0.64, '#b48b51');
  rim.addColorStop(1, '#382a1a');
  ctx.strokeStyle = rim;
  ctx.lineWidth = 20;
  ctx.beginPath();
  ctx.arc(0, 0, 234, 0, TAU);
  ctx.stroke();
  const face = ctx.createRadialGradient(-40, -54, 20, 0, 0, 230);
  face.addColorStop(0, '#f5ebd3');
  face.addColorStop(0.58, '#dfcfac');
  face.addColorStop(1, '#a9926c');
  ctx.fillStyle = face;
  ctx.beginPath();
  ctx.arc(0, 0, 213, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(48, 40, 28, 0.52)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 60; i += 1) {
    const a = (i / 60) * TAU;
    const major = i % 5 === 0;
    const outer = 195;
    const inner = major ? 172 : 184;
    ctx.lineWidth = major ? 4 : 1.5;
    ctx.beginPath();
    ctx.moveTo(Math.sin(a) * inner, -Math.cos(a) * inner);
    ctx.lineTo(Math.sin(a) * outer, -Math.cos(a) * outer);
    ctx.stroke();
  }
  const roman = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  ctx.fillStyle = '#2a241a';
  ctx.font = '400 58px Italiana, Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * TAU;
    ctx.save();
    ctx.rotate(a);
    ctx.fillText(roman[i], 0, -136);
    ctx.restore();
  }
  ctx.strokeStyle = 'rgba(53, 42, 27, 0.46)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 86, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = 'rgba(72, 50, 28, 0.76)';
  ctx.font = '400 25px Karla, sans-serif';
  ctx.fillText('XXV', 0, 48);
  ctx.fillStyle = '#b18a4e';
  drawFourStar(ctx, 0, 0, 17, 3.6);
  ctx.fill();
  return toTexture(canvas, { anisotropy, repeat: false });
}

function createRingBandTexture(anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(2048, 128);
  const bg = ctx.createLinearGradient(0, 0, 0, 128);
  bg.addColorStop(0, '#755a36');
  bg.addColorStop(0.18, '#caa66d');
  bg.addColorStop(0.5, '#917044');
  bg.addColorStop(0.82, '#c29a60');
  bg.addColorStop(1, '#544024');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 2048, 128);
  ctx.fillStyle = 'rgba(28, 19, 10, 0.76)';
  ctx.fillRect(0, 10, 2048, 2);
  ctx.fillRect(0, 116, 2048, 2);
  ctx.fillRect(0, 47, 2048, 1.5);
  ctx.fillRect(0, 78, 2048, 1.5);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '400 29px Italiana, Georgia, serif';
  for (let i = 0; i < 72; i += 1) {
    const x = (i / 72) * 2048;
    if (i % 6 === 0) {
      ctx.fillStyle = 'rgba(29, 20, 11, 0.82)';
      ctx.fillText(String(i * 5), (x + 16) % 2048, 28);
      ctx.fillRect(x - 1, 58, 2, 27);
      ctx.beginPath();
      ctx.arc(x, 64, 3.4, 0, TAU);
      ctx.fill();
    } else {
      ctx.fillRect(x, 56, 1.5, i % 3 === 0 ? 22 : 12);
    }
  }
  for (let i = 0; i < 18; i += 1) {
    drawFourStar(ctx, (i / 18) * 2048 + 56, 88, 6, 1.5);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255, 235, 190, 0.17)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 17);
  ctx.lineTo(2048, 17);
  ctx.stroke();
  return toTexture(canvas, { anisotropy, repeatX: 1, repeatY: 1 });
}

/* ------------------------------------------------------------------ */
/* Wish tag                                                            */
/* ------------------------------------------------------------------ */

function wrapText(ctx: Ctx, text: string, maxWidth: number, maxLines: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const char of Array.from(text)) {
    const test = line + char;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = char;
      if (lines.length === maxLines - 1) break;
    } else {
      line = test;
    }
  }
  const consumed = lines.join('').length;
  const remaining = Array.from(text).slice(consumed).join('');
  if (remaining) {
    let tail = remaining;
    while (ctx.measureText(tail + '…').width > maxWidth && tail.length > 1) tail = tail.slice(0, -1);
    lines.push(tail + (consumed + remaining.length > consumed ? '…' : ''));
  }
  return lines.slice(0, maxLines);
}

function createWishTagTexture(input: WishTagInput, anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 256);
  const color = input.color ?? '#a3382f';
  roundRect(ctx, 4, 4, 504, 248, 12);
  const paper = ctx.createLinearGradient(0, 0, 512, 256);
  paper.addColorStop(0, '#f6ecd6');
  paper.addColorStop(1, '#e4d2ad');
  ctx.fillStyle = paper;
  ctx.fill();
  ctx.strokeStyle = 'rgba(84, 58, 29, 0.36)';
  ctx.lineWidth = 3;
  roundRect(ctx, 15, 15, 482, 226, 7);
  ctx.stroke();
  ctx.fillStyle = '#1d2c25';
  ctx.beginPath();
  ctx.arc(62, 64, 11, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(78, 55, 30, 0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(62, 64, 17, 0, TAU);
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#1b2b23';
  ctx.font = '400 44px Italiana, Georgia, serif';
  const lines = wrapText(ctx, input.text, 350, 3);
  lines.forEach((line, index) => ctx.fillText(line, 104, 46 + index * 54));
  ctx.fillStyle = 'rgba(41, 49, 38, 0.66)';
  ctx.font = '500 20px Karla, "Helvetica Neue", sans-serif';
  ctx.fillText(`— ${input.name || 'A passer-by'}`, 106, 211);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(444, 197, 28, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(247, 228, 188, 0.88)';
  ctx.save();
  ctx.translate(444, 197);
  drawFourStar(ctx, 0, 0, 14, 3);
  ctx.fill();
  ctx.restore();
  return toTexture(canvas, { anisotropy, repeat: false });
}

/* ------------------------------------------------------------------ */
/* Factory                                                             */
/* ------------------------------------------------------------------ */

export function createTextureSet(anisotropy = 8): TextureSet {
  return {
    wood: createWoodTexture(anisotropy),
    slate: createSlateTexture(anisotropy, 280),
    stone: createStoneTexture(anisotropy, 511),
    cobble: createCobbleTexture(anisotropy),
    ice: createIceTexture(anisotropy),
    snowNormal: createSnowNormal(anisotropy),
    snowflake: createSnowflakeTexture(),
    glow: createGlowTexture(),
    bokeh: createBokehTexture(),
    star: createStarTexture(),
    moon: createMoonTexture(anisotropy),
    backdrop: createBackdropTexture(anisotropy),
    windowPane: createWindowPaneTexture(),
    stained: createStainedGlassTexture(anisotropy),
    rose: createRoseWindowTexture(anisotropy),
    ringBand: createRingBandTexture(anisotropy),
    plaque: createPlaqueTexture(anisotropy),
    dial: createDialTexture(anisotropy),
    signs: {
      confiserie: createSignTexture('CONFISERIE', '#4b201b', '#f1d39a', '#b74b39', anisotropy),
      horlogerie: createSignTexture('HORLOGERIE', '#1c322d', '#ecd19a', '#b89557', anisotropy),
      librairie: createSignTexture('LIBRAIRIE', '#2a3038', '#e9d29d', '#bc5a43', anisotropy),
      chocolat: createSignTexture('CHOCOLAT', '#3e2a1d', '#efd7a4', '#bb8f50', anisotropy),
    },
    makeWishTag: (input) => createWishTagTexture(input, anisotropy),
  };
}

export function cloneRepeat(texture: THREE.Texture, repeatX: number, repeatY: number): THREE.Texture {
  const clone = texture.clone();
  clone.wrapS = THREE.RepeatWrapping;
  clone.wrapT = THREE.RepeatWrapping;
  clone.repeat.set(repeatX, repeatY);
  clone.needsUpdate = true;
  return clone;
}

export { hash2 };
