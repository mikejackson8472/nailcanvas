import { getShade } from '../data/polishes';
import { PATTERNS, STAMPS } from './presets';
import { NAIL_W, renderNail } from './render';
import { FINISHES, LENGTHS, SHAPES, type DesignData, type NailDesign, type Paint } from './types';

const FINGER = ['Thumb', 'Index finger', 'Middle finger', 'Ring finger', 'Pinky'];

export const paintName = (p?: Paint) => {
  const s = getShade(p?.shadeId);
  return s ? `${s.brand} "${s.name}" (${s.hex})` : `custom colour ${p?.hex ?? ''}`;
};

/** Plain-English description of one nail, for the image model and for people. */
export function describeNail(n: NailDesign): string {
  const shade = getShade(n.base.shadeId);
  const finish = FINISHES.find((f) => f.id === n.finish)?.label.toLowerCase() ?? 'glossy';
  const parts = [`${paintName(n.base)}, ${shade?.finish === 'sheer' ? 'sheer ' : ''}${finish} finish`];
  const stamps = new Map<string, number>();
  let drawn = false;
  let photo = false;
  for (const l of n.layers) {
    if (l.t === 'pattern') {
      const label = PATTERNS.find((p) => p.id === l.kind)?.label.toLowerCase() ?? l.kind;
      parts.push(`${label} in ${paintName(l.paint)}${l.paint2 ? ` and ${paintName(l.paint2)}` : ''}`);
    } else if (l.t === 'stamp') {
      const key = `${STAMPS.find((s) => s.id === l.kind)?.label.toLowerCase() ?? l.kind}|${paintName(l.paint)}`;
      stamps.set(key, (stamps.get(key) ?? 0) + 1);
    } else if (l.t === 'image') photo = true;
    else if (l.t !== 'erase') drawn = true;
  }
  for (const [k, count] of stamps) {
    const [kind, colour] = k.split('|');
    parts.push(`${count} small ${kind} nail-art decal${count > 1 ? 's' : ''} in ${colour}`);
  }
  if (drawn) parts.push('hand-painted line art exactly as in the reference');
  if (photo) parts.push('custom printed artwork exactly as in the reference');
  return parts.join('; ');
}

/** The prompt sent with the photo and the reference chart. */
export function tryOnPrompt(d: DesignData, hands: { left: boolean; thumbOnLeftOfPhoto: boolean }[]): string {
  const shape = SHAPES.find((s) => s.id === d.shape)?.label ?? d.shape;
  const length = LENGTHS.find((l) => l.id === d.length)?.label ?? d.length;
  const lengthHint = {
    short: 'just past the fingertip',
    medium: 'extending about a third of a nail-bed length past the fingertip',
    long: 'extending about half a nail-bed length past the fingertip',
    xl: 'extending about a full nail-bed length past the fingertip',
  }[d.length];
  const handBlocks = hands.map((h, i) => {
    const base = h.left ? 0 : 5;
    const lines = FINGER.map((f, k) => `- ${f}: ${describeNail(d.nails[base + k])}`).join('\n');
    return `${hands.length > 1 ? `Hand ${i + 1}: the` : 'The'} person's ${h.left ? 'left' : 'right'} hand (its thumb is on the ${h.thumbOnLeftOfPhoto ? 'left' : 'right'} side of the photo), reference row "${h.left ? 'LEFT' : 'RIGHT'} HAND":\n${lines}`;
  });
  return [
    'Edit the first image, a photo of a real hand, so the person is wearing the manicure described below.',
    'The second image is a reference chart of the exact nail designs, one nail per finger from thumb to pinky. Copy each design onto the matching finger.',
    `Nail shape: ${shape}. Nail length: ${length}, ${lengthHint}, as salon nail extensions in that shape.`,
    ...handBlocks,
    'Requirements:',
    '- Change ONLY the fingernails. Keep the hand, fingers, skin tone, skin texture, pose, background, lighting, colours, camera angle and framing exactly the same.',
    '- Make it photorealistic: each nail follows the real nail\'s position, curvature and cuticle line, with soft natural highlights and reflections that match the photo\'s lighting. Polish must not look like a flat sticker.',
    '- Sheer polishes let the natural nail and skin tone show through slightly.',
    '- Do not add jewellery, text, watermarks or any other objects. Do not crop or zoom.',
  ].join('\n');
}

/** Reference chart: one labelled row of five nails per hand, thumb to pinky. Returns a PNG data URL. */
export function referenceChart(d: DesignData, hands: { left: boolean }[]): string {
  const nailW = 110;
  const gap = 34;
  const rowH = (nailW * (d.length === 'xl' ? 235 : d.length === 'long' ? 195 : d.length === 'medium' ? 155 : 125)) / NAIL_W;
  const labelH = 30;
  const W = gap + 5 * (nailW + gap);
  const H = hands.length * (rowH + labelH * 2 + gap) + gap;
  const out = document.createElement('canvas');
  out.width = W;
  out.height = H;
  const ctx = out.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#211a1f';
  ctx.textAlign = 'center';
  const tmp = document.createElement('canvas');
  hands.forEach((h, r) => {
    const y0 = gap + r * (rowH + labelH * 2 + gap);
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(`${h.left ? 'LEFT' : 'RIGHT'} HAND`, W / 2, y0 + 20);
    for (let k = 0; k < 5; k++) {
      const x = gap + k * (nailW + gap);
      renderNail(tmp, d.nails[(h.left ? 0 : 5) + k], d.shape, d.length, { width: nailW, dpr: 1 });
      ctx.drawImage(tmp, x, y0 + labelH, nailW, rowH);
      ctx.font = '16px sans-serif';
      ctx.fillText(FINGER[k].replace(' finger', ''), x + nailW / 2, y0 + labelH + rowH + 22);
    }
  });
  return out.toDataURL('image/png');
}
