/* Catalogue: roller fabrics from src/data/fabrics.json, venetian slats from src/data/blinds.json (generated from
   specs/jaluzi.json by tools/crop_slats.mjs), groups from src/data/categories.json.
   A group's `type` is the product it belongs to (stor = roller blind, jaluzi = venetian blind); its `light` model
   decides how it behaves:
     open    – openness-factor fabric (sheer, screen): the view stays visible, light glows through the weave
     diffuse – light-filtering, no view (plain): glows like a light panel, hides the room at night
     opaque  – blackout: no light through, room darkens, light leaks at the edges
     slat    – venetian slats: light and view depend on slat width, spacing and tilt angle
     louver  – vertical louvers: the same, turned on their vertical axis */
import fabrics from './fabrics.json';
import blinds from './blinds.json';
import verticals from './verticals.json';
import pleats from './pleats.json';
import cells from './cells.json';
import neowood from './neowood.json'; // last: series indices of the others stay as saved views keep them
import categories from './categories.json';
import measured from './measured.json';

export type LightModel = 'open' | 'diffuse' | 'opaque' | 'slat' | 'louver';
/* hard slats or louvers (no fabric weave, no roller tile) */
export const isSlatLike = (m: LightModel) => m === 'slat' || m === 'louver';
export interface Category {
  id: string;
  label: { tr: string; en: string };   // short name on the group buttons
  product: { tr: string; en: string }; // "Ürün" row of the spec table
  noun: { tr: string; en: string };    // used in captions ("the person behind the sheer fabric")
  light: LightModel;
  type: string;                        // product type: key into src/products
}
export interface Color {
  code: string; id: string; file: string; thumb: string; rgb: number[]; // file: full texture; thumb: swatch preview (tools/make_thumbs.mjs)
  name?: string; width?: string | null; // venetian: catalogue colour name, width range of this colour
  texPxPerMm?: number;                  // venetian: slat image pixels per mm of slat width
}
export interface Series {
  k: string; name: string; cat: string;
  // roller fabrics
  of?: number; ofKnown?: boolean; // openness factor %; ofKnown:false → shown as "tahmini"
  diff?: number; pat?: boolean;   // diffuse transmission of the yarn; pat: patterned sheer (mirrored full swatch)
  comp?: string | null; width?: string | null; weight?: string | null; thick?: string | null;
  roll?: string | null; fr?: string | null; ab?: string | null;
  // venetian slats
  slat?: number;                  // slat width, mm
  stack?: [number, number][];     // catalogue stack heights: [drop cm, stack cm]
  perforated?: boolean; blackout?: boolean;
  est?: string[];                 // values read off photos, shown as 'tahmini' (NEOWOOD: slat, stack)
  codesPending?: boolean;         // colour codes not yet given by Oba (NEOWOOD: "Renk 01…")
  woodgrain?: boolean;            // aluminium printed with a wood pattern (the wood group always has grain)
  profile?: 'flat' | 'curved' | 'grooved'; // vertical louvers: cross-section
  pleat?: number; wash?: string; cell?: boolean; // cell: honeycomb (double layer with air cells)
  // pleated: fold size (mm) and washing temperature (catalogue)
  patterned?: boolean;            // printed / brushed pattern that runs along the louver (keep its detail)
  colors: Color[];
}

export const CATEGORIES: Category[] = categories as Category[];
export const CAT: Record<string, Category> = Object.fromEntries(CATEGORIES.map(c => [c.id, c]));
export const TYPES = [...new Set(CATEGORIES.map(c => c.type))];

export const SERIES: Series[] = ([...fabrics, ...blinds, ...verticals, ...pleats, ...cells, ...neowood] as any[]).map(s => ({
  // id: series key + code in lower-case letters and digits only (codes like "TRU X-300"; '-' separates token fields)
  ...s, colors: s.colors.map((c: any) => { const id = s.k + '-' + String(c.code).toLowerCase().replace(/[^a-z0-9]/g, ''); return { ...c, id, file: 'tex/' + id + '.jpg', thumb: 'thumb/' + id + '.jpg' }; }),
}));
for (const s of SERIES) if (!CAT[s.cat]) throw new Error(`catalogue: ${s.name} has unknown category "${s.cat}"`);

export const lightModel = (s: Series) => CAT[s.cat].light;
export const typeOf = (s: Series) => CAT[s.cat].type;
/* thick slats (wood, Truwood, NEOWOOD): deeper stack, fabric ladder tape as a choice */
export const thickSlat = (s: { cat: string }) => s.cat === 'ahsap' || s.cat === 'truwood' || s.cat === 'neowood';

export const ID2: Record<string, [number, number]> = {};
SERIES.forEach((s, si) => s.colors.forEach((c, ci) => { ID2[c.id] = [si, ci]; }));
export const idOf = (sel: { series: number; color: number }) => SERIES[sel.series].colors[sel.color].id;
export function sampleById(id: string) { const p = ID2[id]; return p ? { s: SERIES[p[0]], c: SERIES[p[0]].colors[p[1]] } : null; }

/* lab/scan measurements per colour id (tools/scan_fabric.py --apply): openness factor and light transmission in %.
   Where a colour is measured, the site shows the measured value instead of the "estimated" catalogue figure. */
export interface Measured { of: number; tv: number; px_per_mm?: number; date?: string; method?: string }
export const MEASURED: Record<string, Measured> = measured as any;
