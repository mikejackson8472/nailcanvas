import type { DesignData, Layer, LengthId, NailDesign, PatternLayer, ShapeId, StampKind, StampLayer, StrokeLayer } from './types';

/** Nail drawing space: 100 units wide, height depends on length. */
export const NAIL_W = 100;
const HEIGHTS: Record<LengthId, number> = { short: 125, medium: 155, long: 195, xl: 235 };
export const nailH = (length: LengthId) => HEIGHTS[length];

// ---------- helpers ----------
export function rng(seed: number) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function shade(hex: string, amt: number) {
  // amt -1..1 : darken..lighten
  const [r, g, b] = hexToRgb(hex);
  const f = (c: number) => Math.round(amt >= 0 ? c + (255 - c) * amt : c * (1 + amt));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}
export function rgba(hex: string, a: number) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}
export const isLight = (hex: string) => {
  const [r, g, b] = hexToRgb(hex);
  return 0.299 * r + 0.587 * g + 0.114 * b > 170;
};

// ---------- nail outline ----------
export function nailPath(shape: ShapeId, h: number): Path2D {
  const w = NAIL_W;
  const p = new Path2D();
  const rb = w * 0.42; // cuticle curve depth
  p.moveTo(0, h - rb);
  p.ellipse(w / 2, h - rb, w / 2, rb, 0, Math.PI, 0, true);
  switch (shape) {
    case 'square': {
      const c = 6;
      p.lineTo(w, c);
      p.quadraticCurveTo(w, 0, w - c, 0);
      p.lineTo(c, 0);
      p.quadraticCurveTo(0, 0, 0, c);
      break;
    }
    case 'squoval': {
      const c = w * 0.26;
      p.lineTo(w, c);
      p.bezierCurveTo(w, c * 0.3, w - c * 0.3, 0, w - c, 0);
      p.lineTo(c, 0);
      p.bezierCurveTo(c * 0.3, 0, 0, c * 0.3, 0, c);
      break;
    }
    case 'round':
      p.lineTo(w, w / 2);
      p.arc(w / 2, w / 2, w / 2, 0, Math.PI, true);
      break;
    case 'oval': {
      const ry = Math.min(w * 0.75, h * 0.45);
      p.lineTo(w, ry);
      p.ellipse(w / 2, ry, w / 2, ry, 0, 0, Math.PI, true);
      break;
    }
    case 'almond': {
      const t = Math.min(h * 0.55, w * 1.15);
      p.lineTo(w, t);
      p.bezierCurveTo(w, t * 0.3, w * 0.64, 0, w / 2, 0);
      p.bezierCurveTo(w * 0.36, 0, 0, t * 0.3, 0, t);
      break;
    }
    case 'stiletto': {
      const t = Math.min(h * 0.68, w * 1.6);
      p.lineTo(w, t);
      p.quadraticCurveTo(w * 0.88, t * 0.3, w / 2, 0);
      p.quadraticCurveTo(w * 0.12, t * 0.3, 0, t);
      break;
    }
    case 'coffin': {
      const t = Math.min(h * 0.55, w * 1.15);
      p.lineTo(w, t);
      p.lineTo(w * 0.8, 3);
      p.quadraticCurveTo(w * 0.79, 0, w * 0.75, 0);
      p.lineTo(w * 0.25, 0);
      p.quadraticCurveTo(w * 0.21, 0, w * 0.2, 3);
      break;
    }
    case 'ballerina': {
      const t = Math.min(h * 0.55, w * 1.15);
      p.lineTo(w, t);
      p.quadraticCurveTo(w * 0.86, t * 0.3, w * 0.74, 0);
      p.lineTo(w * 0.26, 0);
      p.quadraticCurveTo(w * 0.14, t * 0.3, 0, t);
      break;
    }
  }
  p.closePath();
  return p;
}

// ---------- images ----------
const imgCache = new Map<string, HTMLImageElement>();
function getImage(src: string) {
  let img = imgCache.get(src);
  if (!img) {
    img = new Image();
    img.onload = () => window.dispatchEvent(new Event('nc:img'));
    img.src = src;
    imgCache.set(src, img);
  }
  return img.complete && img.naturalWidth ? img : null;
}

// ---------- stamps ----------
const STAMP_SVG: Partial<Record<StampKind, string>> = {
  heart: 'M12 21s-7.5-4.6-9.6-9.1C.9 8.6 2.9 4.5 6.7 4.5c2.2 0 3.7 1.3 5.3 3.3 1.6-2 3.1-3.3 5.3-3.3 3.8 0 5.8 4.1 4.3 7.4C19.5 16.4 12 21 12 21z',
  star: 'M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7.1L12 17.3 5.8 21l1.6-7.1L2 9.2l7.1-.6z',
  moon: 'M15 2.5a9.5 9.5 0 1 0 6.5 16.4A8 8 0 0 1 15 2.5z',
  sparkle: 'M12 1c.9 6.4 3.6 9.1 11 11-7.4 1.9-10.1 4.6-11 11-.9-6.4-3.6-9.1-11-11 7.4-1.9 10.1-4.6 11-11z',
  lightning: 'M13.5 1L3.5 14h7l-1.5 9 10.5-13.5h-7z',
  leaf: 'M3 21C3 10 10 3 21 3c0 11-7 18-18 18z',
  bow: 'M12 12L2 5.5v13zM12 12l10-6.5v13z',
};
const pathCache = new Map<string, Path2D>();
const svgPath = (d: string) => {
  let p = pathCache.get(d);
  if (!p) pathCache.set(d, (p = new Path2D(d)));
  return p;
};

/** Draws a stamp centred on 0,0 at the given size (units). */
export function drawStampShape(ctx: CanvasRenderingContext2D, kind: StampKind, size: number, color: string) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  const s = size / 24;
  const d = STAMP_SVG[kind];
  if (d) {
    ctx.scale(s, s);
    ctx.translate(-12, -12);
    ctx.fill(svgPath(d));
    if (kind === 'bow') {
      ctx.beginPath();
      ctx.arc(12, 12, 2.6, 0, Math.PI * 2);
      ctx.fillStyle = shade(color.startsWith('#') ? color : '#888888', -0.25);
      ctx.fill();
    }
  } else if (kind === 'dot') {
    ctx.beginPath();
    ctx.arc(0, 0, size / 2, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'flower') {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * size * 0.26, Math.sin(a) * size * 0.26, size * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.14, 0, Math.PI * 2);
    ctx.fillStyle = '#f6d36b';
    ctx.fill();
  } else if (kind === 'butterfly') {
    for (const sx of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(sx * size * 0.22, -size * 0.12, size * 0.22, size * 0.28, sx * -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(sx * size * 0.17, size * 0.2, size * 0.15, size * 0.2, sx * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(33,26,31,.75)';
    ctx.beginPath();
    ctx.ellipse(0, 0, size * 0.04, size * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'cherry') {
    ctx.lineWidth = size * 0.05;
    ctx.strokeStyle = '#4c7a3a';
    ctx.beginPath();
    ctx.moveTo(-size * 0.2, size * 0.15);
    ctx.quadraticCurveTo(-size * 0.05, -size * 0.3, size * 0.15, -size * 0.42);
    ctx.moveTo(size * 0.22, size * 0.2);
    ctx.quadraticCurveTo(size * 0.2, -size * 0.2, size * 0.15, -size * 0.42);
    ctx.stroke();
    for (const [x, y] of [[-size * 0.2, size * 0.25], [size * 0.22, size * 0.3]]) {
      ctx.beginPath();
      ctx.arc(x, y, size * 0.19, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'smiley') {
    ctx.beginPath();
    ctx.arc(0, 0, size / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(33,26,31,.8)';
    ctx.strokeStyle = 'rgba(33,26,31,.8)';
    for (const sx of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(sx * size * 0.15, -size * 0.1, size * 0.05, size * 0.08, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.lineWidth = size * 0.06;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, size * 0.02, size * 0.25, 0.2 * Math.PI, 0.8 * Math.PI);
    ctx.stroke();
  }
  ctx.restore();
}

// ---------- layers ----------
function drawStroke(ctx: CanvasRenderingContext2D, l: StrokeLayer, h: number) {
  const pts = l.pts.map(([x, y]) => [x * NAIL_W, y * h] as const);
  if (!pts.length) return;
  ctx.save();
  ctx.globalAlpha = l.opacity;
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.lineWidth = l.size;
  ctx.strokeStyle = ctx.fillStyle = l.paint.hex;
  if (l.t === 'erase') ctx.globalCompositeOperation = 'destination-out';
  const A = pts[0];
  const Z = pts[pts.length - 1];
  ctx.beginPath();
  if (l.t === 'path' || l.t === 'erase') {
    ctx.moveTo(A[0], A[1]);
    if (pts.length === 1) ctx.lineTo(A[0] + 0.01, A[1]);
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i - 1];
      const q = pts[i];
      ctx.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
    }
    ctx.lineTo(Z[0], Z[1]);
    ctx.stroke();
  } else if (l.t === 'line') {
    ctx.moveTo(A[0], A[1]);
    ctx.lineTo(Z[0], Z[1]);
    ctx.stroke();
  } else if (l.t === 'parallel') {
    const dx = Z[0] - A[0];
    const dy = Z[1] - A[1];
    const len = Math.hypot(dx, dy) || 1;
    const gap = Math.max(l.size * 2.4, 8);
    for (let i = -2; i <= 2; i++) {
      const ox = (-dy / len) * i * gap;
      const oy = (dx / len) * i * gap;
      ctx.moveTo(A[0] + ox, A[1] + oy);
      ctx.lineTo(Z[0] + ox, Z[1] + oy);
    }
    ctx.stroke();
  } else if (l.t === 'ellipse') {
    ctx.ellipse((A[0] + Z[0]) / 2, (A[1] + Z[1]) / 2, Math.abs(A[0] - Z[0]) / 2 || 0.5, Math.abs(A[1] - Z[1]) / 2 || 0.5, 0, 0, Math.PI * 2);
    if (l.fill) ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawStamp(ctx: CanvasRenderingContext2D, l: StampLayer, h: number) {
  ctx.save();
  ctx.globalAlpha = l.opacity;
  ctx.translate(l.at[0] * NAIL_W, l.at[1] * h);
  ctx.rotate((l.rot * Math.PI) / 180);
  drawStampShape(ctx, l.kind, l.size, l.paint.hex);
  ctx.restore();
}

function drawPattern(ctx: CanvasRenderingContext2D, l: PatternLayer, h: number, shape: ShapeId) {
  const w = NAIL_W;
  const c1 = l.paint.hex;
  const c2 = l.paint2?.hex ?? c1;
  const s = l.scale || 1;
  const r = rng(l.seed);
  ctx.save();
  ctx.globalAlpha = l.opacity;
  ctx.fillStyle = c1;
  ctx.strokeStyle = c1;
  const pointy = shape === 'stiletto' || shape === 'almond';
  const tipD = h * (pointy ? 0.3 : 0.2) * s;
  switch (l.kind) {
    case 'french':
      ctx.beginPath();
      ctx.moveTo(-5, -5);
      ctx.lineTo(w + 5, -5);
      ctx.lineTo(w + 5, tipD + 10);
      ctx.quadraticCurveTo(w / 2, tipD - 18, -5, tipD + 10);
      ctx.fill();
      break;
    case 'v-french':
      ctx.beginPath();
      ctx.moveTo(-5, -5);
      ctx.lineTo(w + 5, -5);
      ctx.lineTo(w + 5, tipD - 6);
      ctx.lineTo(w / 2, tipD + 16);
      ctx.lineTo(-5, tipD - 6);
      ctx.fill();
      break;
    case 'half-moon':
      ctx.beginPath();
      ctx.ellipse(w / 2, h + 2, w * 0.42, h * 0.2 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'ombre': {
      const g = ctx.createLinearGradient(0, 0, 0, h * 0.9);
      g.addColorStop(0, c1);
      g.addColorStop(1, l.paint2 ? c2 : rgba(c1, 0));
      ctx.fillStyle = g;
      ctx.fillRect(-5, -5, w + 10, h + 10);
      break;
    }
    case 'dots': {
      const gap = 18 * s;
      let row = 0;
      for (let y = gap / 2; y < h; y += gap, row++) {
        for (let x = row % 2 ? gap / 2 : 0; x < w + gap; x += gap) {
          ctx.fillStyle = (row + Math.round(x / gap)) % 2 && l.paint2 ? c2 : c1;
          ctx.beginPath();
          ctx.arc(x, y, 4 * s, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }
    case 'stripes': {
      const gap = 18 * s;
      ctx.lineWidth = 6 * s;
      let i = 0;
      for (let x = -h; x < w + h; x += gap, i++) {
        ctx.strokeStyle = i % 2 && l.paint2 ? c2 : c1;
        ctx.beginPath();
        ctx.moveTo(x, h + 5);
        ctx.lineTo(x + h * 0.6, -5);
        ctx.stroke();
      }
      break;
    }
    case 'pinstripe':
      ctx.lineWidth = 2.2 * s;
      ctx.beginPath();
      ctx.moveTo(w / 2, -5);
      ctx.lineTo(w / 2, h + 5);
      ctx.stroke();
      if (l.paint2) {
        ctx.strokeStyle = c2;
        ctx.beginPath();
        ctx.moveTo(w / 2 - 7 * s, -5);
        ctx.lineTo(w / 2 - 7 * s, h + 5);
        ctx.moveTo(w / 2 + 7 * s, -5);
        ctx.lineTo(w / 2 + 7 * s, h + 5);
        ctx.stroke();
      }
      break;
    case 'chevron': {
      const gap = 22 * s;
      ctx.lineWidth = 5 * s;
      ctx.lineJoin = 'miter';
      let i = 0;
      for (let y = 0; y < h + gap; y += gap, i++) {
        ctx.strokeStyle = i % 2 && l.paint2 ? c2 : c1;
        ctx.beginPath();
        ctx.moveTo(-5, y + 14 * s);
        ctx.lineTo(w / 2, y);
        ctx.lineTo(w + 5, y + 14 * s);
        ctx.stroke();
      }
      break;
    }
    case 'checker': {
      const sq = 16 * s;
      for (let y = 0, j = 0; y < h; y += sq, j++)
        for (let x = 0, i = 0; x < w; x += sq, i++) {
          if ((i + j) % 2 === 0) {
            ctx.fillStyle = c1;
            ctx.fillRect(x, y, sq, sq);
          } else if (l.paint2) {
            ctx.fillStyle = c2;
            ctx.fillRect(x, y, sq, sq);
          }
        }
      break;
    }
    case 'glitter':
    case 'tip-glitter': {
      const n = Math.round(260 * s);
      for (let i = 0; i < n; i++) {
        let y = r() * h;
        if (l.kind === 'tip-glitter') {
          y = Math.pow(r(), 2.2) * h * 0.75;
        }
        const x = r() * w;
        const size = (0.8 + r() * 2.2) * s;
        ctx.fillStyle = r() < 0.5 ? c1 : r() < 0.5 ? c2 : shade(c1.startsWith('#') ? c1 : '#cccccc', 0.55);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(r() * Math.PI);
        ctx.fillRect(-size / 2, -size / 2, size, size);
        ctx.restore();
      }
      break;
    }
    case 'hearts':
    case 'stars': {
      const n = Math.round(9 / s);
      for (let i = 0; i < n; i++) {
        ctx.save();
        ctx.translate(8 + r() * (w - 16), 8 + r() * (h - 16));
        ctx.rotate((r() - 0.5) * 0.8);
        drawStampShape(ctx, l.kind === 'hearts' ? 'heart' : r() < 0.6 ? 'star' : 'sparkle', (9 + r() * 8) * s, r() < 0.5 || !l.paint2 ? c1 : c2);
        ctx.restore();
      }
      break;
    }
    case 'marble': {
      ctx.lineCap = 'round';
      for (let i = 0; i < 7; i++) {
        ctx.strokeStyle = i % 3 === 0 && l.paint2 ? c2 : c1;
        ctx.globalAlpha = l.opacity * (0.35 + r() * 0.5);
        ctx.lineWidth = (0.6 + r() * 2.4) * s;
        ctx.beginPath();
        let x = r() * w;
        let y = -5;
        ctx.moveTo(x, y);
        while (y < h + 5) {
          const nx = x + (r() - 0.5) * 50;
          const ny = y + 18 + r() * 30;
          ctx.quadraticCurveTo(x + (r() - 0.5) * 60, (y + ny) / 2, nx, ny);
          x = nx;
          y = ny;
        }
        ctx.stroke();
      }
      break;
    }
    case 'leopard': {
      const n = Math.round(16 / s);
      for (let i = 0; i < n; i++) {
        const x = r() * w;
        const y = r() * h;
        const rad = (5 + r() * 4) * s;
        if (l.paint2) {
          ctx.fillStyle = c2;
          ctx.beginPath();
          ctx.ellipse(x, y, rad * 0.7, rad * 0.55, r(), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.lineWidth = 2.6 * s;
        ctx.lineCap = 'round';
        let a = r() * Math.PI * 2;
        for (let k = 0; k < 3; k++) {
          const len = 0.9 + r() * 0.8;
          ctx.beginPath();
          ctx.ellipse(x, y, rad, rad * 0.8, 0, a, a + len);
          ctx.stroke();
          a += len + 0.35 + r() * 0.4;
        }
      }
      break;
    }
    case 'swirl': {
      ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        ctx.strokeStyle = i % 2 && l.paint2 ? c2 : c1;
        ctx.lineWidth = (5 + r() * 4) * s;
        const x0 = r() * w;
        const amp = 18 + r() * 22;
        const ph = r() * 6;
        ctx.beginPath();
        for (let y = -5; y <= h + 5; y += 3) {
          const x = x0 + Math.sin(y / (22 * s) + ph) * amp;
          if (y === -5) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      break;
    }
  }
  ctx.restore();
}

export function drawLayer(ctx: CanvasRenderingContext2D, l: Layer, h: number, shape: ShapeId) {
  if (l.t === 'stamp') return drawStamp(ctx, l, h);
  if (l.t === 'pattern') return drawPattern(ctx, l, h, shape);
  if (l.t === 'image') {
    const img = getImage(l.src);
    if (!img) return;
    const sc = Math.max(NAIL_W / img.width, h / img.height);
    ctx.save();
    ctx.globalAlpha = l.opacity;
    ctx.drawImage(img, (NAIL_W - img.width * sc) / 2, (h - img.height * sc) / 2, img.width * sc, img.height * sc);
    ctx.restore();
    return;
  }
  drawStroke(ctx, l, h);
  if (l.mirror) {
    ctx.save();
    ctx.translate(NAIL_W, 0);
    ctx.scale(-1, 1);
    drawStroke(ctx, l, h);
    ctx.restore();
  }
}

// ---------- base ----------
function drawBase(ctx: CanvasRenderingContext2D, n: NailDesign, h: number, alpha = 1) {
  const c = n.base.hex;
  const w = NAIL_W;
  ctx.globalAlpha = alpha;
  if (n.finish === 'chrome') {
    const g = ctx.createLinearGradient(0, 0, w, h * 0.3);
    g.addColorStop(0, shade(c, -0.35));
    g.addColorStop(0.3, shade(c, 0.55));
    g.addColorStop(0.5, shade(c, -0.1));
    g.addColorStop(0.72, shade(c, 0.4));
    g.addColorStop(1, shade(c, -0.4));
    ctx.fillStyle = g;
  } else if (n.finish === 'jelly') {
    const g = ctx.createRadialGradient(w / 2, h * 0.45, 5, w / 2, h * 0.5, h * 0.7);
    g.addColorStop(0, rgba(c, 0.55));
    g.addColorStop(1, rgba(c, 0.95));
    ctx.fillStyle = '#f3e4de';
    ctx.fillRect(-5, -5, w + 10, h + 10);
    ctx.fillStyle = g;
  } else {
    ctx.fillStyle = c;
  }
  ctx.fillRect(-5, -5, w + 10, h + 10);
  if (n.finish === 'shimmer' || n.finish === 'glitter') {
    const r = rng(7 + h);
    const count = n.finish === 'glitter' ? 320 : 500;
    for (let i = 0; i < count; i++) {
      const sz = n.finish === 'glitter' ? 0.8 + r() * 2.4 : 0.5 + r() * 0.9;
      const roll = r();
      ctx.fillStyle =
        roll < 0.4 ? `rgba(255,255,255,${0.2 + r() * 0.5})` : roll < 0.75 ? shade(c, n.finish === 'glitter' ? 0.6 : 0.35) : shade(c, -0.2);
      ctx.fillRect(r() * w, r() * h, sz, sz);
    }
  }
}

// ---------- full nail ----------
let artCanvas: HTMLCanvasElement | null = null;

export interface RenderOpts {
  /** width in CSS pixels */
  width: number;
  dpr?: number;
  extra?: Layer | null;
  outline?: boolean;
  /** Opacity of the base polish (try-on uses this so sheer shades show the skin underneath). */
  baseAlpha?: number;
}

/** Renders a nail into a canvas, resizing the canvas to fit. */
export function renderNail(canvas: HTMLCanvasElement, n: NailDesign, shape: ShapeId, length: LengthId, o: RenderOpts) {
  const h = nailH(length);
  const dpr = o.dpr ?? Math.min(window.devicePixelRatio || 1, 2);
  const scale = (o.width / NAIL_W) * dpr;
  const pw = Math.ceil(NAIL_W * scale) + 2;
  const ph = Math.ceil(h * scale) + 2;
  if (canvas.width !== pw || canvas.height !== ph) {
    canvas.width = pw;
    canvas.height = ph;
  }
  canvas.style.width = `${o.width}px`;
  canvas.style.height = `${(o.width * h) / NAIL_W}px`;
  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, pw, ph);
  ctx.setTransform(scale, 0, 0, scale, 1, 1);
  const path = nailPath(shape, h);

  // Art layer (separate so the eraser only removes art, not polish)
  if (!artCanvas) artCanvas = document.createElement('canvas');
  artCanvas.width = pw;
  artCanvas.height = ph;
  const a = artCanvas.getContext('2d')!;
  a.setTransform(scale, 0, 0, scale, 1, 1);
  for (const l of n.layers) drawLayer(a, l, h, shape);
  if (o.extra) drawLayer(a, o.extra, h, shape);

  ctx.save();
  ctx.clip(path);
  drawBase(ctx, n, h, o.baseAlpha ?? 1);
  ctx.globalAlpha = 1;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(artCanvas, 0, 0);
  ctx.setTransform(scale, 0, 0, scale, 1, 1);
  if (n.finish !== 'matte') {
    // top-coat gloss
    const g = ctx.createLinearGradient(0, 0, 0, h * 0.75);
    g.addColorStop(0, 'rgba(255,255,255,.5)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(NAIL_W * 0.27, h * 0.42, NAIL_W * 0.09, h * 0.34, -0.04, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = 'rgba(255,255,255,.06)';
    ctx.fillRect(0, 0, NAIL_W, h);
  }
  ctx.restore();
  if (o.outline !== false) {
    ctx.lineWidth = 1.4 / (scale / dpr);
    ctx.strokeStyle = 'rgba(33,26,31,.22)';
    ctx.stroke(path);
  }
}

/** Renders a whole design to a PNG data URL (two hands), e.g. for sharing. */
export function renderDesignImage(d: DesignData, nailWidth = 60): string {
  const h = (nailH(d.length) * nailWidth) / NAIL_W;
  const gap = nailWidth * 0.35;
  const W = nailWidth * 10 + gap * 11 + gap * 2;
  const H = h + gap * 2;
  const out = document.createElement('canvas');
  out.width = W * 2;
  out.height = H * 2;
  const ctx = out.getContext('2d')!;
  ctx.scale(2, 2);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);
  const tmp = document.createElement('canvas');
  handOrder.forEach((idx, pos) => {
    renderNail(tmp, d.nails[idx], d.shape, d.length, { width: nailWidth, dpr: 2 });
    const x = gap + pos * (nailWidth + gap) + (pos >= 5 ? gap * 2 : 0);
    ctx.drawImage(tmp, x, gap, nailWidth, h);
  });
  return out.toDataURL('image/png');
}

/** Display order across the screen: left hand pinky→thumb, then right hand thumb→pinky. */
export const handOrder = [4, 3, 2, 1, 0, 5, 6, 7, 8, 9];
/** Relative finger nail widths, by nail index within a hand (thumb..pinky). */
export const fingerScale = [1.18, 0.98, 1.04, 0.94, 0.78];
