/* Fabric catalogue: series and colours from src/data/fabrics.json, groups from src/data/categories.json.
   A new fabric group is a new entry in categories.json; its `light` model decides how it behaves:
     open    – openness-factor fabric (sheer, screen): the view stays visible, light glows through the weave
     diffuse – light-filtering, no view (plain): glows like a light panel, hides the room at night
     opaque  – blackout: no light through, room darkens, light leaks at the edges */
import fabrics from './fabrics.json';
import categories from './categories.json';

export type LightModel = 'open' | 'diffuse' | 'opaque';
export interface Category {
  id: string;
  label: { tr: string; en: string };   // short name on the group buttons
  product: { tr: string; en: string }; // "Ürün" row of the spec table
  noun: { tr: string; en: string };    // used in captions ("the person behind the sheer fabric")
  light: LightModel;
}
export interface Color { code: string; id: string; file: string; rgb: number[] }
export interface Series {
  k: string; name: string; cat: string;
  of: number; ofKnown: boolean;   // openness factor %; ofKnown:false → shown as "tahmini"
  diff?: number; pat?: boolean;   // diffuse transmission of the yarn; pat: patterned sheer (mirrored full swatch)
  comp: string | null; width: string | null; weight: string | null; thick: string | null;
  roll: string | null; fr: string | null; ab: string | null;
  colors: Color[];
}

export const CATEGORIES: Category[] = categories as Category[];
export const CAT: Record<string, Category> = Object.fromEntries(CATEGORIES.map(c => [c.id, c]));

export const SERIES: Series[] = (fabrics as any[]).map(s => ({
  ...s, colors: s.colors.map((c: any) => { const id = s.k + '-' + c.code; return { code: c.code, id, file: 'tex/' + id + '.jpg', rgb: c.rgb }; }),
}));
for (const s of SERIES) if (!CAT[s.cat]) throw new Error(`fabrics.json: ${s.name} has unknown category "${s.cat}"`);

export const lightModel = (s: Series) => CAT[s.cat].light;

export const ID2: Record<string, [number, number]> = {};
SERIES.forEach((s, si) => s.colors.forEach((c, ci) => { ID2[c.id] = [si, ci]; }));
export const idOf = (sel: { series: number; color: number }) => SERIES[sel.series].colors[sel.color].id;
export function sampleById(id: string) { const p = ID2[id]; return p ? { s: SERIES[p[0]], c: SERIES[p[0]].colors[p[1]] } : null; }
