import { getShade } from '../data/polishes';
import type { BaseFinish, NailDesign, Paint, PatternKind, StampKind } from './types';
import { uid } from './types';

/** Paint from a catalogue shade id (falls back to grey if missing). */
export const P = (shadeId: string): Paint => {
  const s = getShade(shadeId);
  return { hex: s?.hex ?? '#999999', shadeId: s?.id };
};

export const PATTERNS: { id: PatternKind; label: string; twoTone?: boolean }[] = [
  { id: 'french', label: 'French tip' },
  { id: 'v-french', label: 'V French' },
  { id: 'half-moon', label: 'Half moon' },
  { id: 'ombre', label: 'Ombré', twoTone: true },
  { id: 'dots', label: 'Polka dots', twoTone: true },
  { id: 'stripes', label: 'Stripes', twoTone: true },
  { id: 'pinstripe', label: 'Pinstripe', twoTone: true },
  { id: 'chevron', label: 'Chevron', twoTone: true },
  { id: 'checker', label: 'Checker', twoTone: true },
  { id: 'glitter', label: 'Glitter', twoTone: true },
  { id: 'tip-glitter', label: 'Glitter fade', twoTone: true },
  { id: 'hearts', label: 'Hearts', twoTone: true },
  { id: 'stars', label: 'Stars', twoTone: true },
  { id: 'marble', label: 'Marble', twoTone: true },
  { id: 'leopard', label: 'Leopard', twoTone: true },
  { id: 'swirl', label: 'Swirls', twoTone: true },
];

export const STAMPS: { id: StampKind; label: string }[] = [
  { id: 'heart', label: 'Heart' },
  { id: 'star', label: 'Star' },
  { id: 'sparkle', label: 'Sparkle' },
  { id: 'dot', label: 'Dot' },
  { id: 'flower', label: 'Flower' },
  { id: 'moon', label: 'Moon' },
  { id: 'butterfly', label: 'Butterfly' },
  { id: 'bow', label: 'Bow' },
  { id: 'cherry', label: 'Cherry' },
  { id: 'leaf', label: 'Leaf' },
  { id: 'lightning', label: 'Bolt' },
  { id: 'smiley', label: 'Smiley' },
];

const nail = (base: string, finish: BaseFinish = 'creme', ...layers: NailDesign['layers']): NailDesign => ({
  base: P(base),
  finish,
  layers,
});
const pat = (kind: PatternKind, c1: string, c2?: string, scale = 1, opacity = 1) => ({
  id: uid(),
  t: 'pattern' as const,
  kind,
  paint: P(c1),
  paint2: c2 ? P(c2) : undefined,
  scale,
  opacity,
  seed: Math.floor(Math.random() * 1e6),
});
const stamp = (kind: StampKind, c: string, x: number, y: number, size: number, rot = 0) => ({
  id: uid(),
  t: 'stamp' as const,
  kind,
  paint: P(c),
  at: [x, y] as [number, number],
  size,
  rot,
  opacity: 1,
});

/** Builds 10 nails; `accent(i)` gets ring fingers (3 and 8). */
function set(main: (i: number) => NailDesign, accent?: (i: number) => NailDesign): NailDesign[] {
  return Array.from({ length: 10 }, (_, i) => (accent && (i === 3 || i === 8) ? accent(i) : main(i)));
}

export interface Theme {
  id: string;
  label: string;
  blurb: string;
  build: () => NailDesign[];
}

export const THEMES: Theme[] = [
  {
    id: 'classic-french',
    label: 'Classic French',
    blurb: 'Sheer pink with crisp white tips',
    build: () => set(() => nail('dnd-601', 'creme', pat('french', 'dnd-448'))),
  },
  {
    id: 'clean-girl',
    label: 'Milky Clean Girl',
    blurb: 'Glossy milky nude, every nail',
    build: () => set(() => nail('opi-funny-bunny', 'jelly')),
  },
  {
    id: 'red-classic',
    label: 'Red Carpet',
    blurb: 'Timeless true red',
    build: () => set(() => nail('opi-big-apple-red')),
  },
  {
    id: 'valentine',
    label: 'Sweetheart',
    blurb: 'Red & pink with heart accents',
    build: () =>
      set(
        (i) => nail(i % 2 ? 'cnd-wildfire' : 'dnd-601'),
        () => nail('dnd-601', 'creme', stamp('heart', 'cnd-wildfire', 0.5, 0.5, 34)),
      ),
  },
  {
    id: 'galaxy',
    label: 'Galaxy',
    blurb: 'Navy shimmer with scattered stars',
    build: () =>
      set(
        () => nail('opi-russian-navy', 'shimmer', pat('stars', 'opi-alpine-snow', 'opi-this-gown-needs-a-crown', 0.8)),
        () => nail('opi-russian-navy', 'creme', pat('glitter', 'opi-alpine-snow', 'opi-this-gown-needs-a-crown', 1.4)),
      ),
  },
  {
    id: 'sunset',
    label: 'Sunset Ombré',
    blurb: 'Coral melting into yellow',
    build: () => set(() => nail('cnd-yellow-taxi', 'creme', pat('ombre', 'opi-cajun-shrimp', 'cnd-yellow-taxi'))),
  },
  {
    id: 'holiday',
    label: 'Holiday Wine',
    blurb: 'Deep wine with gold glitter accents',
    build: () =>
      set(
        () => nail('dnd-752'),
        () => nail('dnd-752', 'creme', pat('glitter', 'essie-good-as-gold', 'opi-this-gown-needs-a-crown', 1.5)),
      ),
  },
  {
    id: 'leopard',
    label: 'Leopard Glam',
    blurb: 'Nude base, leopard accents',
    build: () =>
      set(
        () => nail('dnd-867'),
        () => nail('dnd-867', 'creme', pat('leopard', 'opi-black-onyx', 'dnd-607')),
      ),
  },
  {
    id: 'glazed',
    label: 'Glazed Chrome',
    blurb: 'Pearly white chrome',
    build: () => set(() => nail('cnd-cream-puff', 'chrome')),
  },
  {
    id: 'garden',
    label: 'Spring Garden',
    blurb: 'Pastels with little flowers',
    build: () =>
      set(
        (i) => nail(i % 2 ? 'kiara-pistachio-pop' : 'kiara-busy-as-a-bee'),
        () => nail('cnd-cream-puff', 'creme', stamp('flower', 'kiara-talk-flirty-to-me', 0.35, 0.4, 26), stamp('flower', 'kiara-busy-as-a-bee', 0.65, 0.65, 22)),
      ),
  },
  {
    id: 'black-gold',
    label: 'Black & Gold',
    blurb: 'Black with gold pinstripes',
    build: () =>
      set(
        () => nail('opi-black-onyx', 'creme', pat('pinstripe', 'essie-good-as-gold')),
        () => nail('opi-black-onyx', 'creme', pat('glitter', 'essie-good-as-gold', 'opi-this-gown-needs-a-crown', 1.6)),
      ),
  },
  {
    id: 'checker',
    label: 'Retro Checker',
    blurb: 'Lilac with checkerboard accents',
    build: () =>
      set(
        () => nail('opi-do-you-lilac-it'),
        () => nail('cnd-cream-puff', 'creme', pat('checker', 'opi-do-you-lilac-it')),
      ),
  },
];
