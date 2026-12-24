import type { Experience } from '../experience/Experience';

const POSTCARD_WIDTH = 1600;
const POSTCARD_HEIGHT = 1000;
const PAPER = '#eee2ca';
const INK = '#273c32';
const VERMILION = '#9d342d';
const BRASS = '#a67b3d';

function drawCover(
  ctx: CanvasRenderingContext2D,
  image: CanvasImageSource & { width: number; height: number },
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  const sw = image.width;
  const sh = image.height;
  const sourceAspect = sw / sh;
  const targetAspect = w / h;
  if (sourceAspect >= 1.15) {
    // Landscape: crop centrally to fill the printed frame.
    let sx = 0;
    let sy = 0;
    let cw = sw;
    let ch = sh;
    if (sourceAspect > targetAspect) {
      cw = sh * targetAspect;
      sx = (sw - cw) / 2;
    } else {
      ch = sw / targetAspect;
      sy = (sh - ch) * 0.46;
    }
    ctx.drawImage(image, sx, sy, cw, ch, x, y, w, h);
  } else {
    // Portrait: contain the tall frame so the whole cloche remains in the print.
    ctx.fillStyle = '#071310';
    ctx.fillRect(x, y, w, h);
    const scale = Math.min(w / sw, h / sh);
    const dw = sw * scale;
    const dh = sh * scale;
    ctx.drawImage(image, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  }
}

function drawStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, outer: number, inner: number, color: string): void {
  ctx.save();
  ctx.fillStyle = color;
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
  ctx.fill();
  ctx.restore();
}

function drawPaperGrain(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  let seed = 0x1f2e3d4c;
  const rnd = (): number => {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    return (seed >>> 0) / 4294967295;
  };
  for (let i = 0; i < 6500; i += 1) {
    ctx.fillStyle = rnd() > 0.5 ? `rgba(62, 48, 29, ${0.025 + rnd() * 0.035})` : `rgba(255, 250, 231, ${0.04 + rnd() * 0.04})`;
    const size = 0.6 + rnd() * 1.6;
    ctx.fillRect(rnd() * width, rnd() * height, size, size);
  }
  // a faint letterpress impression on the left edge
  const wash = ctx.createLinearGradient(0, 0, 110, 0);
  wash.addColorStop(0, 'rgba(114, 82, 42, 0.075)');
  wash.addColorStop(1, 'rgba(114, 82, 42, 0)');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, 110, height);
}

function drawCaption(ctx: CanvasRenderingContext2D): void {
  const baseline = 934;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = INK;
  ctx.font = '400 60px Italiana, Georgia, serif';
  ctx.fillText('Merry Christmas', 82, baseline + 8);
  ctx.fillStyle = 'rgba(39, 60, 50, 0.68)';
  ctx.font = '400 19px Karla, "Helvetica Neue", sans-serif';
  ctx.fillText('May the winter night keep a light, and the way home keep its snow.', 84, baseline + 31);

  ctx.textAlign = 'right';
  ctx.fillStyle = BRASS;
  ctx.font = '400 76px Italiana, Georgia, serif';
  ctx.fillText('25', 1518, baseline + 6);
  ctx.fillStyle = 'rgba(39, 60, 50, 0.66)';
  ctx.font = '500 17px Karla, sans-serif';
  ctx.fillText('XII · MMXXVI', 1516, baseline + 28);
  drawStar(ctx, 1398, baseline - 26, 14, 3.2, VERMILION);
  drawStar(ctx, 1375, baseline - 7, 6, 1.5, BRASS);
}

export async function makePostcardCanvas(experience: Experience | null): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas');
  canvas.width = POSTCARD_WIDTH;
  canvas.height = POSTCARD_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D is unavailable');

  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, POSTCARD_WIDTH, POSTCARD_HEIGHT);
  drawPaperGrain(ctx, POSTCARD_WIDTH, POSTCARD_HEIGHT);

  // Letterpress border
  ctx.strokeStyle = 'rgba(39, 60, 50, 0.5)';
  ctx.lineWidth = 3;
  ctx.strokeRect(29, 29, POSTCARD_WIDTH - 58, POSTCARD_HEIGHT - 58);
  ctx.strokeStyle = 'rgba(39, 60, 50, 0.17)';
  ctx.lineWidth = 1;
  ctx.strokeRect(40, 40, POSTCARD_WIDTH - 80, POSTCARD_HEIGHT - 80);
  for (const [x, y] of [
    [29, 29],
    [POSTCARD_WIDTH - 29, 29],
    [29, POSTCARD_HEIGHT - 29],
    [POSTCARD_WIDTH - 29, POSTCARD_HEIGHT - 29],
  ]) {
    drawStar(ctx, x, y, 13, 3.5, VERMILION);
  }

  // Artwork window
  const ax = 120;
  const ay = 58;
  const aw = 1360;
  const ah = 770;
  ctx.save();
  ctx.fillStyle = '#071310';
  ctx.fillRect(ax, ay, aw, ah);
  if (experience) {
    const live = experience.getPostcardCanvas() as HTMLCanvasElement;
    drawCover(ctx, live, ax, ay, aw, ah);
  } else {
    const image = new Image();
    image.src = './fallback-poster.jpg';
    await image.decode().catch(() => undefined);
    if (image.naturalWidth > 0) {
      drawCover(ctx, image as unknown as HTMLCanvasElement, ax, ay, aw, ah);
    } else {
      ctx.fillStyle = '#102c25';
      ctx.fillRect(ax, ay, aw, ah);
      drawStar(ctx, ax + aw / 2, ay + ah / 2, 112, 28, BRASS);
    }
  }
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.strokeRect(ax, ay, aw, ah);
  ctx.strokeStyle = 'rgba(238, 226, 202, 0.6)';
  ctx.lineWidth = 1;
  ctx.strokeRect(ax + 8, ay + 8, aw - 16, ah - 16);

  // Tiny caption beneath the artwork
  ctx.fillStyle = 'rgba(39, 60, 50, 0.55)';
  ctx.font = '500 15px Karla, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('THE TWENTY-FIFTH HOUR · A WINTER CLOCHE', ax + 2, ay + ah + 25);
  ctx.textAlign = 'right';
  ctx.fillText('No. 25', ax + aw - 2, ay + ah + 25);

  drawCaption(ctx);
  return canvas;
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Unable to encode the postcard'));
    }, 'image/png');
  });
}

export async function downloadPostcard(experience: Experience | null): Promise<void> {
  const canvas = await makePostcardCanvas(experience);
  const blob = await canvasToBlob(canvas);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'the-twenty-fifth-hour-postcard.png';
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2500);
}
