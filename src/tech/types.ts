/* OBA Technical Studio — data model. Every technical value carries its own source and verification status (spec §24–25):
   a product can have a verified slat width and an unverified mounting depth at the same time. Unknown values are null,
   never 0 and never invented. All lengths are millimetres. */

export type Status = 'oba' | 'video' | 'industry' | 'prelim' | 'pending' | 'calc';
export interface F<T = number> { v: T | null; s: Status; src?: string; note?: string; date?: string }
export const pend = <T = number>(note?: string): F<T> => ({ v: null, s: 'pending', note });

export type Family = 'stor' | 'zebra' | 'plise' | 'jaluzi' | 'dikey';
export type MountId = 'ceiling' | 'wall' | 'recess' | 'frame' | 'sash' | 'bead' | 'concealed' | 'nodrill';
export const MOUNTS: MountId[] = ['ceiling', 'wall', 'recess', 'frame', 'sash', 'bead', 'concealed', 'nodrill'];
/* general mounting potential (spec §5): not an approval */
export type Potential = 'ok' | 'cond' | 'no' | 'model' | 'verify';

export type WindowType = 'fixed' | 'inward' | 'outward' | 'tilt' | 'tiltturn' | 'sliding' | 'balcony' | 'slidingdoor' | 'french'
  | 'floorceiling' | 'corner' | 'narrow' | 'showcase' | 'sloped' | 'roof' | 'glassbalcony' | 'partition' | 'beam' | 'deeprecess' | 'notop';
export const WINDOWS: WindowType[] = ['fixed', 'inward', 'outward', 'tilt', 'tiltturn', 'sliding', 'balcony', 'slidingdoor', 'french',
  'floorceiling', 'corner', 'narrow', 'showcase', 'sloped', 'roof', 'glassbalcony', 'partition', 'beam', 'deeprecess', 'notop'];

export type Surface = 'concrete' | 'brick' | 'hollowbrick' | 'aac' | 'drywall' | 'wood' | 'metal' | 'pvc' | 'alu' | 'suspended' | 'stretch' | 'reinforced' | 'unknown';
export const SURFACES: Surface[] = ['concrete', 'brick', 'hollowbrick', 'aac', 'drywall', 'wood', 'metal', 'pvc', 'alu', 'suspended', 'stretch', 'reinforced', 'unknown'];

/* the technical fields of spec §24 (all optional per product; missing = pending) */
export const SPEC_KEYS = [
  'minimumWidthMm', 'maximumWidthMm', 'minimumHeightMm', 'maximumHeightMm', 'maximumAreaM2', 'maximumWeightKg',
  'mechanismWidthMm', 'mechanismHeightMm', 'mechanismDepthMm', 'minimumRecessDepthMm', 'minimumMountingSurfaceHeightMm',
  'minimumGlazingBeadDepthMm', 'minimumGlazingBeadWidthMm', 'bracketWidthMm', 'bracketHeightMm', 'bracketDepthMm', 'bracketType',
  'bracketPartCode', 'bracketLoadCapacity', 'bracketSpacingRules', 'requiredBracketCountRules', 'fabricThicknessMm', 'tubeDiameterMm',
  'maximumRollDiameterMm', 'slatWidthMm', 'slatThicknessMm', 'slatRotationEnvelope', 'stackHeightRules', 'stackWidthRules',
  'recommendedPocketWidthMm', 'recommendedPocketHeightMm', 'serviceClearanceMm', 'bottomClearanceMm', 'sideClearanceMm',
  'motorCompatibility', 'moistureResistance', 'heatResistance', 'modelCode',
] as const;
export type SpecKey = typeof SPEC_KEYS[number];

export interface Txt { tr: string; en: string }
export interface Video { title: Txt; url: string | null; s: Status; note?: string }
export interface Product {
  productId: string; productFamily: Family; productName: Txt; material: Txt; mechanismType: Txt;
  /* in OBA's portfolio? 'oba' = listed on obaperdesan.com.tr or in a catalogue we hold; 'pending' = not confirmed */
  portfolio: F<boolean>;
  chain: boolean;            // operated by chain / cord (child safety)
  heavy: F<boolean>;         // heavy system (wood slats, large or double…) — surface checks
  freeHanging: boolean;      // hangs free (needs guides on a slope)
  mounts: Partial<Record<MountId, F<Potential>>>;
  specs: Partial<Record<SpecKey, F<any>>>;
  /* preliminary planning ranges (spec §6), mm — never used for a positive result */
  planRecess: F<[number, number]>; planPocket: F<[number, number]>;
  compatibleWindowTypes?: WindowType[];
  warnings: Txt[]; safety: Txt[];
  videos: Video[]; sources: string[];
  lastVerificationDate: string | null; dataVersion: number;
}

/* site and window, as entered (mm; null = not known) */
export interface Site {
  window: WindowType; mount: MountId; surface: Surface;
  winW: number | null; winH: number | null;          // window (or blind) width / height
  topClear: number | null;                           // B: window top → mounting surface / ceiling (usable)
  wallAbove: number | null;                          // usable wall height above the window
  ceilingH: number | null; floorToSill: number | null;
  recessW: number | null; recessH: number | null; recessD: number | null;   // F
  handleProj: number | null;                         // C input: handle projection from the frame face
  sillProj: number | null; radiatorProj: number | null; radiatorH: number | null;
  beadD: number | null; beadW: number | null;
  pocketW: number | null; pocketH: number | null; pocketL: number | null;  // G, H
  doorW: number | null;                              // passage width needed (balcony / sliding door)
  stackSide: 'left' | 'right' | 'both' | 'centre';
  motor: boolean;
}
export const emptySite = (): Site => ({
  window: 'inward', mount: 'wall', surface: 'unknown', winW: null, winH: null, topClear: null, wallAbove: null, ceilingH: null, floorToSill: null,
  recessW: null, recessH: null, recessD: null, handleProj: null, sillProj: null, radiatorProj: null, radiatorH: null, beadD: null, beadW: null,
  pocketW: null, pocketH: null, pocketL: null, doorW: null, stackSide: 'left', motor: false,
});

export type CheckState = 'pass' | 'cond' | 'fail' | 'unknown' | 'info';
export interface Check { id: string; state: CheckState; msg: Txt; have?: number | null; need?: number | null; basis?: Status }
export type Verdict = 'ok' | 'cond' | 'no' | 'verify';
export interface Result { product: Product; mount: MountId; verdict: Verdict; checks: Check[]; alternatives: { product: Product; mount: MountId; verdict: Verdict }[] }
