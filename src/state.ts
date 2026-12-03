/* The single global state. sel.A / sel.B are the two selections (fabric or slat colour); `series` / `color` point
   at the side being edited. The product type of a side follows from its selection (CAT[series.cat].type). */
import { SERIES, CAT, typeOf } from './data/catalog';
import { MECH_COLORS, TAPE_COLORS, CASSETTES, BOTTOM_BARS, VALANCE_COLORS } from './data/options';
import { i18n } from './i18n';
import { ROOMS, type RoomId } from './data/scene';
import { fitCustom, type Custom } from './render/custom';

export interface Sel { series: number; color: number }
export type Side = 'A' | 'B' | 'K'; // K: back layer of the double roller blind
export const state = {
  hour: 15.5, facade: 270, season: 'yaz', weather: 'acik', blind: 0.55, view: 'in', lit: 'front', mech: 'kaset', mcol: 1, cord: 'pz', ccol: 0,
  tilt: 25, // venetian slat angle, degrees (> 0: room-side edge down)
  autoHw: true, // "Renk uyumu": hardware colours follow the fabric (ui/match.ts) until one is changed by hand
  ladder: 'ip', lcol: 0, // venetian ladder: 'ip' thin cord | 'bant' fabric tape; tape colour (TAPE_COLORS)
  motor: false, // motorised (D'elite): no chain/cord, a motor head on the headrail, moved by the remote (roller, venetian, vertical)
  vside: 'sol', // vertical blind: side the louvers stack on ('sol' left | 'sag' right)
  win: { w: 0, h: 0, mount: 'dis' as 'dis' | 'ic' | 'tavan' | 'yer' }, // window size in cm (0 = not given) and mounting
  room: 'living' as RoomId,
  custom: { w: 180, h: 140, sill: 85, n: 2, frame: 'beyaz' } as Custom, // "Kendi odan": the user's window (cm, sashes, frame colour) // the room photographed (data/scenes.json)
  wall: '', // wall colour '#rrggbb', '' = the photo's own
  ptop: 0, // pleated blind: top profile as a share of the pane (state.blind is the bottom profile)
  // double roller blind (stor only, not in compare mode): sel.A is the front (room side) sheer/screen, sel.K the back
  // (window side) blackout/plain; state.blind is the front layer's drop, bblind the back layer's
  dual: false, bblind: 0,
  kasa: '5001', etek: '2028',
  ada: false, acol: 0, tul: false, // tul: a representative sheer in front, under the Ada valance
  kapak: '', // roller without cassette: decorative side caps 'oval' | 'kare' ('' = plain brackets) // Ada Collection valance in front of the mechanism, and its colour (index into MECH_COLORS) // roller blind: closed cassette model and bottom bar (Oba aluminium rail catalogue codes)
  sel: { A: { series: 3, color: 1 }, B: { series: 3, color: 4 }, K: { series: 0, color: 0 } } as Record<Side, Sel>, side: 'A' as Side, cmp: false, split: 0.5,
  get series() { return this.sel[this.side].series }, set series(v) { this.sel[this.side].series = v },
  get color() { return this.sel[this.side].color }, set color(v) { this.sel[this.side].color = v },
};
try {
  const s = JSON.parse(localStorage.getItem('oba-isik') || 'null');
  const ok = x => x && SERIES[x.series] && SERIES[x.series].colors[x.color];
  if (s && s.sel) { if (ok(s.sel.A)) state.sel.A = { series: s.sel.A.series, color: s.sel.A.color }; if (ok(s.sel.B)) state.sel.B = { series: s.sel.B.series, color: s.sel.B.color }; }
  if (s && typeof s.mcol === 'number' && MECH_COLORS[s.mcol]) state.mcol = s.mcol;
  if (s && ['pz', 'mz', 'ip'].includes(s.cord) && typeof s.ccol === 'number' && s.ccol >= 0 && s.ccol < 5 && (s.ccol < 4 || s.cord === 'mz')) { state.cord = s.cord; state.ccol = s.ccol; }
  if (s && (s.mech === 'kaset' || s.mech === 'acik')) state.mech = s.mech;
  if (s && typeof s.tilt === 'number' && s.tilt >= -80 && s.tilt <= 80) state.tilt = s.tilt;
  if (s && (s.ladder === 'ip' || s.ladder === 'bant') && typeof s.lcol === 'number' && TAPE_COLORS[s.lcol]) { state.ladder = s.ladder; state.lcol = s.lcol; }
  if (s && typeof s.motor === 'boolean') state.motor = s.motor;
  if (s && s.sel && ok(s.sel.K)) state.sel.K = { series: s.sel.K.series, color: s.sel.K.color };
  if (s && typeof s.dual === 'boolean') state.dual = s.dual;
  if (s && CASSETTES.some(k => k.id === s.kasa)) state.kasa = s.kasa;
  if (s && BOTTOM_BARS.some(b => b.id === s.etek)) state.etek = s.etek;
  if (s && typeof s.ada === 'boolean') state.ada = s.ada;
  if (s && typeof s.tul === 'boolean') state.tul = s.tul;
  if (s && (s.kapak === '' || s.kapak === 'oval' || s.kapak === 'kare')) state.kapak = s.kapak;
  if (s && typeof s.acol === 'number' && VALANCE_COLORS.includes(MECH_COLORS[s.acol]?.id)) state.acol = s.acol;
  if (s && typeof s.bblind === 'number' && s.bblind >= 0 && s.bblind <= 1) state.bblind = s.bblind;
  if (s && (s.vside === 'sol' || s.vside === 'sag')) state.vside = s.vside;
  if (s && typeof s.ptop === 'number' && s.ptop >= 0 && s.ptop < 1) state.ptop = s.ptop;
  if (s && typeof s.autoHw === 'boolean') state.autoHw = s.autoHw;
  if (s && (ROOMS as string[]).includes(s.room)) state.room = s.room;
  if (s && s.custom && typeof s.custom === 'object') state.custom = fitCustom({ ...state.custom, ...s.custom });
  if (s && typeof s.wall === 'string' && /^(#[0-9a-f]{6})?$/i.test(s.wall)) state.wall = s.wall;
  if (s && s.win && +s.win.w >= 0 && +s.win.h >= 0 && ['dis', 'ic', 'tavan', 'yer'].includes(s.win.mount)) state.win = { w: +s.win.w | 0, h: +s.win.h | 0, mount: s.win.mount };
} catch (e) { }


/* products that can be motorised (Oba lists no types; the user chose roller, venetian and vertical) */
export const MOTOR_TYPES = ['stor', 'jaluzi', 'dikey'];
export const motorOn = () => state.motor && MOTOR_TYPES.includes(typeOf(SERIES[state.series]));

/* double roller blind: which fabric groups each layer takes (user's choice: sheer or screen in front, blackout or
   plain behind) */
export const frontCat = (cat: string) => CAT[cat].type === 'stor' && CAT[cat].light === 'open';
export const backCat = (cat: string) => CAT[cat].type === 'stor' && (CAT[cat].light === 'opaque' || CAT[cat].light === 'diffuse');
export const dualOn = () => state.dual && !state.cmp && frontCat(SERIES[state.sel.A.series].cat) && backCat(SERIES[state.sel.K.series].cat);
/* turning the double blind on puts a sheer in front and a blackout behind when the selections do not fit */
export function fitDual() {
  if (!frontCat(SERIES[state.sel.A.series].cat)) state.sel.A = { series: SERIES.findIndex(s => frontCat(s.cat)), color: 0 };
  if (!backCat(SERIES[state.sel.K.series].cat)) state.sel.K = { series: SERIES.findIndex(s => CAT[s.cat].light === 'opaque' && backCat(s.cat)), color: 0 };
}

export function withSide<T>(side: Side, fn: () => T): T { const keep = state.side; state.side = side; try { return fn(); } finally { state.side = keep; } }

export function save() {
  try {
    localStorage.setItem('oba-isik', JSON.stringify({ sel: state.sel, mech: state.mech, mcol: state.mcol, cord: state.cord, ccol: state.ccol, tilt: state.tilt, ladder: state.ladder, lcol: state.lcol, vside: state.vside, motor: state.motor, dual: state.dual, bblind: state.bblind, kasa: state.kasa, etek: state.etek, ada: state.ada, acol: state.acol, tul: state.tul, kapak: state.kapak, win: state.win, room: state.room, custom: state.custom, wall: state.wall, ptop: state.ptop, autoHw: state.autoHw }));
    localStorage.setItem('oba-lang', i18n.lang);
  } catch (e) { }
}
