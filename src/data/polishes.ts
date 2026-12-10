// Polish catalogue: real shade names from major salon brands.
// Hex values are close approximations for on-screen preview only —
// brands do not publish exact colour values, and screens vary.
// Stylists can optionally mark which shades they stock (stylist_inventory).

export type Family =
  | 'white' | 'nude' | 'pink' | 'red' | 'coral' | 'orange' | 'yellow'
  | 'green' | 'blue' | 'purple' | 'brown' | 'gray' | 'black' | 'metallic' | 'glitter';

export type ShadeFinish = 'creme' | 'sheer' | 'shimmer' | 'glitter' | 'metallic';

export interface Shade {
  id: string;
  brand: string;
  line?: string;
  name: string;
  code?: string;
  hex: string;
  finish: ShadeFinish;
  family: Family;
}

type Row = [name: string, hex: string, family: Family, finish?: ShadeFinish, code?: string];

function brand(brandName: string, prefix: string, rows: Row[], line?: string): Shade[] {
  return rows.map(([name, hex, family, finish = 'creme', code]) => ({
    id: `${prefix}-${(code ?? name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`,
    brand: brandName,
    line,
    name,
    code,
    hex,
    finish,
    family,
  }));
}

export const SHADES: Shade[] = [
  ...brand('OPI', 'opi', [
    ['Funny Bunny', '#f4efe6', 'white', 'sheer'],
    ['Alpine Snow', '#fbfbf8', 'white'],
    ['Bubble Bath', '#f2d3cf', 'nude', 'sheer'],
    ['Put It in Neutral', '#e9c9c0', 'nude', 'sheer'],
    ['Samoan Sand', '#e2c4b0', 'nude'],
    ['Dulce de Leche', '#d9b39b', 'nude'],
    ['Tickle My France-y', '#e6c2bb', 'nude'],
    ['Bare My Soul', '#d2a798', 'nude'],
    ['Passion', '#efc4c5', 'pink', 'sheer'],
    ['Mod About You', '#f2b8c6', 'pink'],
    ['Sweet Heart', '#f6d6d9', 'pink', 'sheer'],
    ['Pink-ing of You', '#ef9db6', 'pink'],
    ['Strawberry Margarita', '#e8475f', 'red'],
    ['Big Apple Red', '#b8182a', 'red'],
    ['Got the Blues for Red', '#99101f', 'red'],
    ['I’m Not Really a Waitress', '#a5122b', 'red', 'shimmer'],
    ['Chick Flick Cherry', '#7e1a2c', 'red', 'shimmer'],
    ['Malaga Wine', '#6d1427', 'red'],
    ['Cajun Shrimp', '#e45a4a', 'coral'],
    ['Hot & Spicy', '#e0583a', 'orange'],
    ['Mimosas for Mr. & Mrs.', '#f0a089', 'coral'],
    ['Lucky Lucky Lavender', '#b9a6d4', 'purple'],
    ['Do You Lilac It?', '#c6b2d8', 'purple'],
    ['Purple with a Purpose', '#5a2b66', 'purple'],
    ['Lincoln Park After Dark', '#3a1f33', 'purple'],
    ['Russian Navy', '#1f2a4a', 'blue', 'shimmer'],
    ['Less Is Norse', '#8aa6c1', 'blue'],
    ['Gelato on My Mind', '#c7d8e3', 'blue'],
    ['Suzi Shops & Island Hops', '#3a87b8', 'blue'],
    ['Tiramisu for Two', '#8a6a5c', 'brown'],
    ['You Don’t Know Jacques!', '#6d5b4c', 'brown', 'shimmer'],
    ['My Very First Knockwurst', '#7b4a3a', 'brown'],
    ['Black Onyx', '#121112', 'black'],
    ['This Gown Needs a Crown', '#c9a24a', 'glitter', 'glitter'],
  ]),
  ...brand('Essie', 'essie', [
    ['Blanc', '#fbfaf6', 'white'],
    ['Marshmallow', '#f5efe8', 'white', 'sheer'],
    ['Ballet Slippers', '#f4d5d6', 'pink', 'sheer'],
    ['Mademoiselle', '#f0cdd0', 'pink', 'sheer'],
    ['Fiji', '#f6c6cf', 'pink'],
    ['Lady Like', '#c99aa0', 'nude'],
    ['Topless & Barefoot', '#dbbbaa', 'nude'],
    ['Sand Tropez', '#c7ab9b', 'nude'],
    ['Not Just a Pretty Face', '#ebbfc2', 'pink', 'sheer'],
    ['Spin the Bottle', '#f0d2d8', 'pink', 'sheer'],
    ['Muchi, Muchi', '#ec9bae', 'pink'],
    ['Bikini So Teeny', '#5d7ec6', 'blue', 'shimmer'],
    ['Watermelon', '#e2425d', 'pink'],
    ['Geranium', '#e65244', 'coral'],
    ['Russian Roulette', '#b4182c', 'red'],
    ['Forever Yummy', '#d01f3c', 'red'],
    ['Bordeaux', '#5c1628', 'red'],
    ['Wicked', '#4a1121', 'red'],
    ['Lilacism', '#c4b4dd', 'purple'],
    ['Bahama Mama', '#6a2753', 'purple'],
    ['Butler Please', '#2a4ea8', 'blue'],
    ['Mint Candy Apple', '#a6e0cc', 'green'],
    ['Turquoise & Caicos', '#3cc1c0', 'blue'],
    ['Chinchilly', '#9a9087', 'gray'],
    ['Smokin Hot', '#5b5350', 'gray'],
    ['Licorice', '#101010', 'black'],
    ['Good as Gold', '#c6a35a', 'metallic', 'metallic'],
    ['Penny Talk', '#b5714d', 'metallic', 'metallic'],
  ]),
  ...brand('DND', 'dnd', [
    ['Snow Flake', '#fbfbfb', 'white', 'creme', '448'],
    ['Wedding Veil', '#f3e8e2', 'white', 'sheer', '863'],
    ['Ballet Pink', '#f2cfd0', 'pink', 'sheer', '601'],
    ['Perfect Nude', '#e3bba5', 'nude', 'creme', '867'],
    ['Bare Neutral', '#e6c2b6', 'nude', 'sheer', '2345'],
    ['Nude Escape', '#d9b3a3', 'nude', 'creme', '864'],
    ['Sandy Nude', '#d6b49b', 'nude', 'creme', '858'],
    ['Tie The Knot', '#efd7d4', 'nude', 'sheer', '861'],
    ['Pink Glaze', '#f1c8cf', 'pink', 'sheer', '877'],
    ['Italian Pink', '#e7aab7', 'pink', 'creme', '592'],
    ['Princess Pink', '#f2a9c0', 'pink', 'creme', '589'],
    ['Cotton Candy', '#f3b5c3', 'pink', 'creme', '807'],
    ['Whirly Pop', '#e8668f', 'pink', 'creme', '726'],
    ['Hot Pink Patrol', '#e7317a', 'pink', 'creme', '681'],
    ['Pink Grapefruit', '#f07f7d', 'coral', 'creme', '718'],
    ['Peach Fuzz', '#f3b394', 'coral', 'creme', '555'],
    ['Warming Rose', '#c27b7d', 'pink', 'creme', '708'],
    ['Magical Mauve', '#a77b8a', 'purple', 'creme', '494'],
    ['DND Red', '#c1121f', 'red', 'creme', '563'],
    ['Lady in Red', '#b01528', 'red', 'creme', '632'],
    ['Winter Wine', '#6a1a2a', 'red', 'creme', '752'],
    ['Cherry Mocha', '#5b1e2a', 'brown', 'creme', '751'],
    ['Hazelnut', '#8a5a40', 'brown', 'creme', '607'],
    ['Red Rock, AZ', '#a2432f', 'orange', 'creme', '566'],
    ['Spring Leaf', '#9cc28a', 'green', 'creme', '435'],
    ['Nude Sparkle', '#dcbca8', 'nude', 'shimmer', '511'],
    ['Firework Star', '#c9c3c9', 'glitter', 'glitter', '402'],
    ['Pink Aura', '#f1b9cf', 'pink', 'shimmer', '918'],
  ], 'Gel & Lacquer Duo'),
  ...brand('CND', 'cnd', [
    ['Studio White', '#fbfbfa', 'white'],
    ['Cream Puff', '#f5f1ea', 'white'],
    ['White Gloves', '#ffffff', 'white'],
    ['All Frothed Up', '#f1e7dc', 'white', 'sheer'],
    ['Negligee', '#f0d9d4', 'nude', 'sheer'],
    ['Clearly Pink', '#f2d2d4', 'pink', 'sheer'],
    ['Backyard Nuptials', '#f3d6d6', 'pink', 'sheer'],
    ['Romantique', '#efd3cf', 'nude', 'sheer'],
    ['Uncovered', '#dcb7a6', 'nude'],
    ['Field Fox', '#b39588', 'nude'],
    ['Cashmere Wrap', '#c8a593', 'nude'],
    ['Love Letter', '#e48a9f', 'pink'],
    ['Blush Pink', '#f39cb5', 'pink'],
    ['Tinted Love', '#c73554', 'pink'],
    ['Wildfire', '#c11a23', 'red'],
    ['Red Carpet', '#c8102e', 'red'],
    ['Decadence', '#5c1424', 'red'],
    ['Lobster Roll', '#e4473d', 'coral'],
    ['Maple Leaves', '#b5532a', 'orange'],
    ['Yellow Taxi', '#f6c624', 'yellow'],
    ['Shamrock Green', '#1e9a55', 'green'],
    ['Gilded Sage', '#b0b88c', 'green'],
    ['Frosted Seaglass', '#86aaa6', 'green'],
    ['Lazuli Blue', '#1f4fb5', 'blue'],
    ['Black Pool', '#141414', 'black'],
    ['Black Tuxedo', '#0d0d0d', 'black'],
  ], 'Shellac / Vinylux'),
  ...brand('Gelish', 'gelish', [
    ['Sheek White', '#fafafa', 'white'],
    ['Simple Sheer', '#f0dcd8', 'nude', 'sheer'],
    ['Ambience', '#ead1cd', 'nude', 'sheer'],
    ['Prim-Rose and Proper', '#ecc1c4', 'pink', 'sheer'],
    ['Forever Beauty', '#e9b8bd', 'pink'],
    ['Need a Tan', '#cfa48f', 'nude'],
    ['Rose-y Cheeks', '#e398a6', 'pink'],
    ['Pink Smoothie', '#f3a0bc', 'pink'],
    ['Big Bang Watermelon', '#ec4f6a', 'pink'],
    ['Bear-y Juicy', '#e8734f', 'coral'],
    ['Simply Irresistible', '#c5162a', 'red'],
    ['Cold Brew Cutie', '#6e4a3a', 'brown'],
    ['Blue Crush Rush', '#2c6ad1', 'blue'],
    ['All The Queen’s Bling', '#6c3f8f', 'purple', 'shimmer'],
    ['Black Shadow', '#121212', 'black'],
  ], 'Soak-Off Gel'),
  ...brand('Kiara Sky', 'kiara', [
    ['Busy As A Bee', '#c8b8e0', 'purple'],
    ['Lavender Feels', '#b7a1d6', 'purple'],
    ['Moonlit Lilac', '#a996c4', 'purple'],
    ['Plum-Thing Special', '#5f2b52', 'purple'],
    ['Talk Flirty To Me', '#e8719b', 'pink'],
    ['Romance Novel', '#c9758a', 'pink'],
    ['Beet You To It!', '#8c1e3e', 'red'],
    ['California Dreaming', '#f2a277', 'coral'],
    ['Pistachio Pop', '#bcd7a2', 'green'],
    ['Don’t Lettuce Down', '#7fb35d', 'green'],
    ['Perfect Lawn', '#3e8a43', 'green'],
    ['In My Teals', '#1f8a8a', 'blue'],
    ['Muted Blue', '#7d93ad', 'blue'],
    ['Shady', '#5a5a5f', 'gray'],
  ], 'Gel Pro'),
  ...brand('Sally Hansen', 'sally', [
    ['Pink Cloud', '#f3c9d3', 'pink', 'sheer'],
    ['Well Well Well', '#f5eee8', 'white', 'sheer'],
    ['Red Eye', '#a8162b', 'red'],
    ['Blacky O', '#141214', 'black'],
  ]),
  ...brand('Revlon', 'revlon', [
    ['Cherries in the Snow', '#c1173f', 'red'],
  ]),
];

export const BRANDS = Array.from(new Set(SHADES.map((s) => s.brand)));

export const FAMILIES: { id: Family; label: string; swatch: string }[] = [
  { id: 'white', label: 'White', swatch: '#fafafa' },
  { id: 'nude', label: 'Nude', swatch: '#dcb7a6' },
  { id: 'pink', label: 'Pink', swatch: '#f2a9c0' },
  { id: 'red', label: 'Red', swatch: '#c1121f' },
  { id: 'coral', label: 'Coral', swatch: '#f07f7d' },
  { id: 'orange', label: 'Orange', swatch: '#e0583a' },
  { id: 'yellow', label: 'Yellow', swatch: '#f6c624' },
  { id: 'green', label: 'Green', swatch: '#3e8a43' },
  { id: 'blue', label: 'Blue', swatch: '#2c6ad1' },
  { id: 'purple', label: 'Purple', swatch: '#6c3f8f' },
  { id: 'brown', label: 'Brown', swatch: '#8a5a40' },
  { id: 'gray', label: 'Gray', swatch: '#8a8a8a' },
  { id: 'black', label: 'Black', swatch: '#121212' },
  { id: 'metallic', label: 'Metallic', swatch: '#c6a35a' },
  { id: 'glitter', label: 'Glitter', swatch: '#c9c3c9' },
];

const byId = new Map(SHADES.map((s) => [s.id, s]));
export const getShade = (id?: string) => (id ? byId.get(id) : undefined);
export const shadeLabel = (s: Shade) => `${s.brand} · ${s.name}${s.code ? ` #${s.code}` : ''}`;
