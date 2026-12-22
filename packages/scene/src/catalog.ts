import type { CatalogEntry, Finish } from './types';

/**
 * Starter material library. Colours are sRGB; the renderer converts them.
 * Urdu names are first drafts and should be checked with a native reader.
 */
export const FINISHES: Finish[] = [
  // Wood
  { id: 'sheesham', kind: 'wood', name: 'Sheesham', nameUr: 'شیشم', color: '#7b4a2d', roughness: 0.55 },
  { id: 'walnut', kind: 'wood', name: 'Walnut', nameUr: 'اخروٹ', color: '#5a3a26', roughness: 0.5 },
  { id: 'teak', kind: 'wood', name: 'Teak', nameUr: 'ساگوان', color: '#9a6a3d', roughness: 0.55 },
  { id: 'light-oak', kind: 'wood', name: 'Light oak', nameUr: 'ہلکی بلوط', color: '#c49a6c', roughness: 0.6 },
  { id: 'white-lacquer', kind: 'paint', name: 'White lacquer', nameUr: 'سفید لیکر', color: '#efece6', roughness: 0.25 },
  { id: 'black-matte', kind: 'paint', name: 'Black matte', nameUr: 'کالا میٹ', color: '#2b2a29', roughness: 0.7 },
  // Fabric
  { id: 'velvet-maroon', kind: 'fabric', name: 'Maroon velvet', nameUr: 'عنابی مخمل', color: '#6e1f2b', roughness: 0.9 },
  { id: 'velvet-emerald', kind: 'fabric', name: 'Emerald velvet', nameUr: 'زمردی مخمل', color: '#1f5a46', roughness: 0.9 },
  { id: 'linen-beige', kind: 'fabric', name: 'Beige linen', nameUr: 'بادامی لینن', color: '#d8c8aa', roughness: 0.95 },
  { id: 'fabric-grey', kind: 'fabric', name: 'Grey', nameUr: 'سرمئی', color: '#8a8d90', roughness: 0.95 },
  { id: 'fabric-mustard', kind: 'fabric', name: 'Mustard', nameUr: 'سرسوں', color: '#c99a2e', roughness: 0.9 },
  { id: 'fabric-navy', kind: 'fabric', name: 'Navy', nameUr: 'گہرا نیلا', color: '#24324f', roughness: 0.9 },
  // Wall paint
  { id: 'paint-offwhite', kind: 'paint', name: 'Off-white', nameUr: 'ہلکا سفید', color: '#f1ece2', roughness: 0.9 },
  { id: 'paint-beige', kind: 'paint', name: 'Warm beige', nameUr: 'گرم بادامی', color: '#e3d3b8', roughness: 0.9 },
  { id: 'paint-sage', kind: 'paint', name: 'Sage green', nameUr: 'ہلکا سبز', color: '#b7c4a8', roughness: 0.9 },
  { id: 'paint-sky', kind: 'paint', name: 'Sky blue', nameUr: 'آسمانی', color: '#c9d9e3', roughness: 0.9 },
  { id: 'paint-terracotta', kind: 'paint', name: 'Terracotta', nameUr: 'مٹیالا سرخ', color: '#c97b5d', roughness: 0.9 },
  // Floor
  { id: 'floor-marble', kind: 'stone', name: 'White marble', nameUr: 'سفید ماربل', color: '#e8e6e1', roughness: 0.2 },
  { id: 'floor-terrazzo', kind: 'stone', name: 'Terrazzo', nameUr: 'چپس فرش', color: '#bdbab3', roughness: 0.45 },
  { id: 'floor-wood', kind: 'wood', name: 'Wooden floor', nameUr: 'لکڑی کا فرش', color: '#a57a52', roughness: 0.6 },
];

const WOODS = ['sheesham', 'walnut', 'teak', 'light-oak', 'white-lacquer', 'black-matte'];
const FABRICS = ['velvet-maroon', 'velvet-emerald', 'linen-beige', 'fabric-grey', 'fabric-mustard', 'fabric-navy'];
export const WALL_PAINTS = ['paint-offwhite', 'paint-beige', 'paint-sage', 'paint-sky', 'paint-terracotta'];
export const FLOOR_FINISHES = ['floor-marble', 'floor-terrazzo', 'floor-wood'];

/**
 * Starter furniture. Sizes are typical Pakistani market sizes in metres
 * (width × depth × height) and should be checked against real pieces.
 */
export const CATALOG: CatalogEntry[] = [
  { id: 'sofa-3', name: '3-seat sofa', nameUr: 'تین نشستوں والا صوفہ', category: 'sofa', style: 'modern', width: 2.1, depth: 0.9, height: 0.85, finishes: WOODS, defaultFinish: 'walnut', fabrics: FABRICS, defaultFabric: 'fabric-grey' },
  { id: 'sofa-2', name: '2-seat sofa', nameUr: 'دو نشستوں والا صوفہ', category: 'sofa', style: 'modern', width: 1.6, depth: 0.85, height: 0.85, finishes: WOODS, defaultFinish: 'walnut', fabrics: FABRICS, defaultFabric: 'linen-beige' },
  { id: 'sofa-carved', name: 'Carved sofa', nameUr: 'نقش دار صوفہ', category: 'sofa', style: 'carved', width: 2.0, depth: 0.85, height: 1.05, finishes: WOODS, defaultFinish: 'sheesham', fabrics: FABRICS, defaultFabric: 'velvet-maroon' },
  { id: 'armchair', name: 'Armchair', nameUr: 'آرام کرسی', category: 'chair', style: 'modern', width: 0.8, depth: 0.8, height: 0.9, finishes: WOODS, defaultFinish: 'walnut', fabrics: FABRICS, defaultFabric: 'fabric-mustard' },
  { id: 'chair-carved', name: 'Carved chair', nameUr: 'نقش دار کرسی', category: 'chair', style: 'carved', width: 0.65, depth: 0.65, height: 1.1, finishes: WOODS, defaultFinish: 'sheesham', fabrics: FABRICS, defaultFabric: 'velvet-maroon' },
  { id: 'diwan', name: 'Diwan', nameUr: 'دیوان', category: 'diwan', style: 'traditional', width: 1.9, depth: 0.8, height: 0.45, finishes: WOODS, defaultFinish: 'sheesham', fabrics: FABRICS, defaultFabric: 'velvet-emerald' },
  { id: 'bed-king', name: 'King bed', nameUr: 'ڈبل بیڈ', category: 'bed', style: 'traditional', width: 1.95, depth: 2.15, height: 1.2, finishes: WOODS, defaultFinish: 'sheesham', fabrics: FABRICS, defaultFabric: 'linen-beige' },
  { id: 'bed-single', name: 'Single bed', nameUr: 'سنگل بیڈ', category: 'bed', style: 'modern', width: 1.05, depth: 2.05, height: 0.95, finishes: WOODS, defaultFinish: 'light-oak', fabrics: FABRICS, defaultFabric: 'fabric-navy' },
  { id: 'wardrobe-3', name: '3-door wardrobe', nameUr: 'تین دروازوں والی الماری', category: 'wardrobe', style: 'modern', width: 1.8, depth: 0.6, height: 2.1, finishes: WOODS, defaultFinish: 'white-lacquer' },
  { id: 'dining-6', name: '6-seat dining set', nameUr: 'چھ کرسیوں والا ڈائننگ سیٹ', category: 'dining', style: 'traditional', width: 2.6, depth: 1.9, height: 0.95, finishes: WOODS, defaultFinish: 'sheesham', fabrics: FABRICS, defaultFabric: 'linen-beige' },
  { id: 'tv-unit', name: 'TV unit', nameUr: 'ٹی وی یونٹ', category: 'tv-unit', style: 'modern', width: 1.8, depth: 0.45, height: 0.55, finishes: WOODS, defaultFinish: 'walnut' },
  { id: 'coffee-table', name: 'Centre table', nameUr: 'سینٹر ٹیبل', category: 'table', style: 'modern', width: 1.1, depth: 0.6, height: 0.42, finishes: WOODS, defaultFinish: 'walnut' },
  { id: 'side-table', name: 'Side table', nameUr: 'سائیڈ ٹیبل', category: 'side-table', style: 'minimal', width: 0.5, depth: 0.45, height: 0.55, finishes: WOODS, defaultFinish: 'teak' },
  { id: 'vanity-round', name: 'Round mirror dressing table', nameUr: 'گول آئینے والی ڈریسنگ ٹیبل', category: 'vanity', style: 'minimal', width: 0.9, depth: 0.45, height: 1.5, finishes: WOODS, defaultFinish: 'light-oak' },
  { id: 'vanity-wide', name: 'Double pedestal dressing table', nameUr: 'درازوں والی ڈریسنگ ٹیبل', category: 'vanity', style: 'modern', width: 1.5, depth: 0.55, height: 1.65, finishes: WOODS, defaultFinish: 'walnut' },
  { id: 'lamp-drum', name: 'Drum floor lamp', nameUr: 'گول فلور لیمپ', category: 'lamp', style: 'modern', width: 0.44, depth: 0.44, height: 1.65, finishes: WOODS, defaultFinish: 'teak' },
  { id: 'lamp-tower', name: 'Tower floor lamp', nameUr: 'ٹاور فلور لیمپ', category: 'lamp', style: 'minimal', width: 0.3, depth: 0.3, height: 1.25, finishes: WOODS, defaultFinish: 'walnut' },
  { id: 'rug', name: 'Rug', nameUr: 'قالین', category: 'rug', style: 'traditional', width: 2.4, depth: 1.7, height: 0.01, finishes: FABRICS, defaultFinish: 'velvet-maroon', flat: true },
];

// Three joinery families, with metric sizes for compact flats through larger drawing rooms.
// IDs are stable across language switches, exports, and preference sorting.
const collections = [
  ['Indus', 'سندھ', 'slat', 'modern', 'teak', 'linen-beige'],
  ['Lahore', 'لاہور', 'arch', 'carved', 'sheesham', 'velvet-maroon'],
  ['Hunza', 'ہنزہ', 'panel', 'minimal', 'light-oak', 'fabric-navy'],
] as const;
const ranges: [string, string, string, number[], number, number][] = [
  ['sofa-3', 'Sofa', 'صوفہ', [145, 185, 230], 88, 91],
  ['armchair', 'Lounge chair', 'آرام کرسی', [68, 76, 85], 78, 97],
  ['diwan', 'Diwan', 'دیوان', [155, 180, 210], 83, 72],
  ['bed-king', 'Bed', 'پلنگ', [100, 152, 183], 208, 115],
  ['wardrobe-3', 'Wardrobe', 'الماری', [110, 160, 220], 61, 210],
  ['dining-6', 'Dining set', 'کھانے کی میز', [215, 255, 295], 190, 95],
  ['tv-unit', 'Media console', 'ٹی وی میز', [135, 165, 205], 43, 52],
  ['coffee-table', 'Centre table', 'درمیانی میز', [75, 100, 125], 60, 44],
  ['side-table', 'Bedside table', 'بیڈ سائیڈ میز', [38, 48, 58], 41, 55],
  ['rug', 'Kilim', 'دری', [120, 160, 200], 0, 1],
];
for (const [base, label, ur, widths, depth, height] of ranges) {
  const template = CATALOG.find(e => e.id === base)!;
  for (const [family, familyUr, profile, style, wood, cloth] of collections) {
    for (const width of widths) {
      if (profile === 'arch' && width === widths[0] && ['armchair','bed-king','side-table','rug'].includes(base)) continue;
      CATALOG.push({
        ...template, id: base + '-' + profile + '-' + width, profile, style,
        name: family + ' ' + label + ' · ' + width + ' cm',
        nameUr: familyUr + ' ' + ur + ' · ' + width + ' سم',
        width: width / 100, depth: (depth || width * 1.5) / 100, height: height / 100,
        defaultFinish: template.flat ? cloth : wood, defaultFabric: template.fabrics ? cloth : undefined,
      });
    }
  }
}

const catalogById = new Map(CATALOG.map((e) => [e.id, e]));
const finishById = new Map(FINISHES.map((f) => [f.id, f]));

export function getEntry(id: string): CatalogEntry {
  const e = catalogById.get(id);
  if (!e) throw new Error(`Unknown catalogue entry: ${id}`);
  return e;
}

export function findEntry(id: string): CatalogEntry | undefined {
  return catalogById.get(id);
}

export function getFinish(id: string): Finish {
  return finishById.get(id) ?? FINISHES[0];
}
