export type ShapeId = 'square' | 'squoval' | 'round' | 'oval' | 'almond' | 'coffin' | 'ballerina' | 'stiletto';
export type LengthId = 'short' | 'medium' | 'long' | 'xl';
export type BaseFinish = 'creme' | 'shimmer' | 'glitter' | 'matte' | 'chrome' | 'jelly';

/** A colour on the nail. shadeId links it to a real polish in the catalogue. */
export interface Paint {
  hex: string;
  shadeId?: string;
}

/** Points are normalised: x and y in 0..1 across the nail's bounding box. */
export type Pt = [number, number];

interface LayerBase {
  id: string;
  opacity: number; // 0..1
}

export type StrokeTool = 'path' | 'erase' | 'line' | 'parallel' | 'ellipse';

export interface StrokeLayer extends LayerBase {
  t: StrokeTool;
  paint: Paint;
  size: number; // in nail-width units (nail is 100 wide)
  pts: Pt[];
  fill?: boolean;
  mirror?: boolean;
}

export type StampKind = 'heart' | 'star' | 'dot' | 'flower' | 'moon' | 'sparkle' | 'lightning' | 'leaf' | 'butterfly' | 'bow' | 'cherry' | 'smiley';

export interface StampLayer extends LayerBase {
  t: 'stamp';
  kind: StampKind;
  paint: Paint;
  at: Pt;
  size: number; // nail-width units
  rot: number; // degrees
}

export type PatternKind =
  | 'french' | 'v-french' | 'half-moon' | 'ombre' | 'dots' | 'stripes' | 'pinstripe'
  | 'chevron' | 'checker' | 'glitter' | 'tip-glitter' | 'hearts' | 'stars' | 'marble' | 'leopard' | 'swirl';

export interface PatternLayer extends LayerBase {
  t: 'pattern';
  kind: PatternKind;
  paint: Paint;
  paint2?: Paint;
  scale: number; // 0.5..2
  seed: number;
}

export interface ImageLayer extends LayerBase {
  t: 'image';
  src: string; // data URL, downscaled
}

export type Layer = StrokeLayer | StampLayer | PatternLayer | ImageLayer;

export interface NailDesign {
  base: Paint;
  finish: BaseFinish;
  layers: Layer[];
}

export interface DesignData {
  v: 2;
  shape: ShapeId;
  length: LengthId;
  nails: NailDesign[]; // always 10: left thumb..pinky, right thumb..pinky
}

export const NAIL_NAMES = [
  'Left thumb', 'Left index', 'Left middle', 'Left ring', 'Left pinky',
  'Right thumb', 'Right index', 'Right middle', 'Right ring', 'Right pinky',
];

export const SHAPES: { id: ShapeId; label: string }[] = [
  { id: 'square', label: 'Square' },
  { id: 'squoval', label: 'Squoval' },
  { id: 'round', label: 'Round' },
  { id: 'oval', label: 'Oval' },
  { id: 'almond', label: 'Almond' },
  { id: 'coffin', label: 'Coffin' },
  { id: 'ballerina', label: 'Ballerina' },
  { id: 'stiletto', label: 'Stiletto' },
];

export const LENGTHS: { id: LengthId; label: string }[] = [
  { id: 'short', label: 'Short' },
  { id: 'medium', label: 'Medium' },
  { id: 'long', label: 'Long' },
  { id: 'xl', label: 'Extra Long' },
];

export const FINISHES: { id: BaseFinish; label: string }[] = [
  { id: 'creme', label: 'Glossy' },
  { id: 'jelly', label: 'Jelly' },
  { id: 'shimmer', label: 'Shimmer' },
  { id: 'glitter', label: 'Glitter' },
  { id: 'chrome', label: 'Chrome' },
  { id: 'matte', label: 'Matte' },
];

export const uid = () => Math.random().toString(36).slice(2, 10);

export const blankNail = (base: Paint = { hex: '#f2cfd0', shadeId: 'dnd-601' }): NailDesign => ({
  base: { ...base },
  finish: 'creme',
  layers: [],
});

export const blankDesign = (): DesignData => ({
  v: 2,
  shape: 'almond',
  length: 'medium',
  nails: Array.from({ length: 10 }, () => blankNail()),
});

export const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));

/** Index of the same finger on the other hand. */
export const mirrorIndex = (i: number) => (i < 5 ? i + 5 : i - 5);

/** Every catalogue shade used anywhere in a design (for the stylist's shopping list). */
export function shadesUsed(d: DesignData): string[] {
  const ids = new Set<string>();
  const add = (p?: Paint) => p?.shadeId && ids.add(p.shadeId);
  for (const n of d.nails) {
    add(n.base);
    for (const l of n.layers) {
      if ('paint' in l) add(l.paint);
      if (l.t === 'pattern') add(l.paint2);
    }
  }
  return [...ids];
}
