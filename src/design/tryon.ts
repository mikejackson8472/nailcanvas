import { fingerScale, NAIL_W, nailH, renderNail } from './render';
import { getShade } from '../data/polishes';
import type { DesignData } from './types';

/** A detected hand: 21 MediaPipe landmarks (normalised 0..1) and which hand it is. */
export interface TryOnHand {
  pts: { x: number; y: number }[];
  left: boolean; // the person's left hand
}

export interface TryOnOpts {
  size: number; // user width tweak, 1 = auto
  shift: number; // user position tweak along the finger, -0.6..0.6 (negative = toward cuticle)
  swap: boolean; // swap left/right designs
}

/** MediaPipe landmark ids per finger, thumb..pinky: [knuckle before the last joint, last joint (DIP/IP), fingertip]. */
const FINGERS: [number, number, number][] = [
  [2, 3, 4],
  [6, 7, 8],
  [10, 11, 12],
  [14, 15, 16],
  [18, 19, 20],
];

/**
 * How the nail sits on a fingertip, as fractions of the last finger segment (last joint → fingertip landmark).
 * The cuticle sits a little under halfway along it; the nail bed ends just short of the landmark,
 * which MediaPipe places at the very end of the fingertip pad.
 */
const CUTICLE_AT = 0.42;
const BED_END_AT = 0.92;
/** Nail plate width relative to finger width. */
const NAIL_OF_FINGER = 0.74;
/** Natural nail bed length in design units (the nail drawing is 100 units wide). */
const BED_UNITS = 102;

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Average brightness (0..1) of the photo around a point, used to match the nails to the photo's light. */
function brightnessNear(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  const s = Math.max(4, Math.round(r));
  const x0 = Math.round(clamp(x - s, 0, ctx.canvas.width - 1));
  const y0 = Math.round(clamp(y - s, 0, ctx.canvas.height - 1));
  const w = Math.max(1, Math.min(2 * s, ctx.canvas.width - x0));
  const h = Math.max(1, Math.min(2 * s, ctx.canvas.height - y0));
  const d = ctx.getImageData(x0, y0, w, h).data;
  let sum = 0;
  let n = 0;
  for (let i = 0; i < d.length; i += 16) {
    sum += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    n++;
  }
  return n ? sum / n / 255 : 0.6;
}

/** Overall brightness of the photo (light level of the scene). */
function sceneBrightness(photo: HTMLCanvasElement) {
  const t = document.createElement('canvas');
  t.width = t.height = 24;
  const c = t.getContext('2d')!;
  c.drawImage(photo, 0, 0, 24, 24);
  const d = c.getImageData(0, 0, 24, 24).data;
  let sum = 0;
  for (let i = 0; i < d.length; i += 4) sum += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
  return sum / (d.length / 4) / 255;
}

/**
 * Renders one nail as it should appear on the photo: lit to match the scene, rounded across its width,
 * with a soft cuticle edge, so it reads as polish on a nail rather than a sticker.
 */
function nailSprite(nail: DesignData['nails'][number], design: DesignData, w: number, light: number) {
  const src = document.createElement('canvas');
  // Sheer polishes let the nail and skin show through, as they do in real life.
  const sheer = getShade(nail.base.shadeId)?.finish === 'sheer' || nail.finish === 'jelly';
  renderNail(src, nail, design.shape, design.length, { width: w, dpr: 2, outline: false, baseAlpha: sheer ? 0.62 : 1 });
  const W = src.width;
  const H = src.height;
  const c = src.getContext('2d')!;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalCompositeOperation = 'source-atop';
  // Curvature: a nail is a shallow arch, so its sides fall into shade.
  const g = c.createLinearGradient(0, 0, W, 0);
  g.addColorStop(0, 'rgba(0,0,0,.30)');
  g.addColorStop(0.18, 'rgba(0,0,0,.08)');
  g.addColorStop(0.5, 'rgba(0,0,0,0)');
  g.addColorStop(0.82, 'rgba(0,0,0,.08)');
  g.addColorStop(1, 'rgba(0,0,0,.30)');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  // Match the photo's light: dim, warm-ish scenes pull the polish down.
  const dim = clamp((0.78 - light) * 0.75, 0, 0.42);
  if (dim > 0) {
    c.fillStyle = `rgba(40,28,24,${dim})`;
    c.fillRect(0, 0, W, H);
  }
  // Soft cuticle: fade the last few percent at the base so it tucks under the skin.
  c.globalCompositeOperation = 'destination-out';
  const base = c.createLinearGradient(0, H, 0, H - H * 0.16);
  base.addColorStop(0, 'rgba(0,0,0,1)');
  base.addColorStop(0.35, 'rgba(0,0,0,.55)');
  base.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = base;
  c.fillRect(0, 0, W, H);
  c.globalCompositeOperation = 'source-over';
  return src;
}

/** Draws the photo with the design's nails placed on each detected fingertip. */
export function drawTryOn(out: HTMLCanvasElement, photo: HTMLCanvasElement, hands: TryOnHand[], design: DesignData, o: TryOnOpts) {
  const ctx = out.getContext('2d', { willReadFrequently: true })!;
  out.width = photo.width;
  out.height = photo.height;
  ctx.drawImage(photo, 0, 0);
  const W = photo.width;
  const H = photo.height;
  const scene = sceneBrightness(photo);
  const designH = nailH(design.length);

  for (const hand of hands) {
    const p = hand.pts.map((l) => ({ x: l.x * W, y: l.y * H }));
    const palm = Math.hypot(p[5].x - p[17].x, p[5].y - p[17].y);
    const isLeft = o.swap ? !hand.left : hand.left;

    FINGERS.forEach(([, j, t], f) => {
      const nail = design.nails[(isLeft ? 0 : 5) + f];
      const dx = p[t].x - p[j].x;
      const dy = p[t].y - p[j].y;
      const seg = Math.hypot(dx, dy);
      if (seg < 3) return; // finger points straight at the camera
      const ux = dx / seg;
      const uy = dy / seg;

      // Width: finger width from the palm (stable even when the finger is foreshortened), nail is ~3/4 of it.
      const fingerW = palm * (f === 0 ? 0.3 : 0.25) * fingerScale[f];
      const w = Math.max(6, fingerW * NAIL_OF_FINGER * o.size);

      // Length along the finger comes from the photo itself, so fingers angled toward the camera get shorter nails.
      const cuticleAt = CUTICLE_AT + o.shift * 0.5;
      const bed = seg * (BED_END_AT - cuticleAt);
      const k = clamp(bed / ((BED_UNITS / NAIL_W) * w), 0.4, 1.35); // vertical squash for perspective
      const cx = p[j].x + dx * cuticleAt;
      const cy = p[j].y + dy * cuticleAt;

      const light = brightnessNear(ctx, p[t].x, p[t].y, w) * 0.5 + scene * 0.5;
      const sprite = nailSprite(nail, design, w, light);
      const h = (w * designH) / NAIL_W;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(Math.atan2(uy, ux) + Math.PI / 2); // nail tip points along the finger, toward the fingertip
      ctx.scale(1, k);
      // Soft contact shadow just around the edge, as a real nail casts almost none.
      ctx.shadowColor = 'rgba(0,0,0,.22)';
      ctx.shadowBlur = w * 0.05;
      ctx.shadowOffsetY = 0;
      ctx.drawImage(sprite, -w / 2, -h, w, h);
      ctx.restore();
    });
  }
}
