/* Parametric technical drawings (spec §20): side section, front view and plan, as SVG strings drawn from the site and the
   product. Monochrome lines on a light ground, hatched wall in section; red = physical clash, orange = condition,
   grey dashed = a value that was not entered (drawn at a placeholder size and labelled "?", never used by the engine).
   SCHEMATIC: no OBA CAD drawings exist in this project, so these are not production or installation drawings. */
import type { Product, Result, Site } from './types';
import { field } from './library';
import { stackFor } from './engine';
import { tt } from './i18n';

const K = (v: number | null | undefined, d: number) => (typeof v === 'number' && isFinite(v) ? { v, k: true } : { v: d, k: false });
const st = (r: Result | null, ...ids: string[]) => { const c = r?.checks.filter(c => ids.includes(c.id)) ?? []; return c.some(c => c.state === 'fail') ? 'clash' : c.some(c => c.state === 'cond') ? 'warn' : c.some(c => c.state === 'unknown') ? 'unk' : ''; };
const n = (x: number) => Math.round(x * 10) / 10;

/* a dimension: line with ticks, a letter and the value (or ?) */
function dim(x1: number, y1: number, x2: number, y2: number, label: string, known: boolean, cls = '') {
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, vert = Math.abs(x2 - x1) < Math.abs(y2 - y1);
  return `<g class="tdim ${known ? '' : 'unk'} ${cls}"><line x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}" marker-start="url(#ta)" marker-end="url(#ta)"/>`
    + `<text x="${n(vert ? mx + 6 : mx)}" y="${n(vert ? my : my - 6)}" ${vert ? '' : 'text-anchor="middle"'}>${label}${known ? ' ' + Math.round(Math.hypot(x2 - x1, y2 - y1)) : ' ?'}</text></g>`;
}
const DEFS = `<defs><marker id="ta" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="currentColor"/></marker>
<pattern id="th" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="10" class="thl"/></pattern></defs>`;
/* text is sized from the drawing's width, so labels read the same at any window size */
const wrap = (vb: string, body: string, title: string) => `<svg class="tsvg" viewBox="${vb}" role="img" aria-label="${title}" style="font-size:${Math.round(+vb.split(' ')[2] / 34)}px">${DEFS}${body}<text class="tnote" x="${vb.split(' ')[0]}" y="${+vb.split(' ')[1] + +vb.split(' ')[3] - 4}" dx="6">${tt('schematic')}</text></svg>`;

/* ── side section: wall on the left (outside), room on the right; mm, y down ── */
export function sideSection(s: Site, p: Product | null, r: Result | null): string {
  const recess = K(s.recessD, 150), handle = K(s.handleProj, 50), top = K(s.mount === 'wall' ? s.wallAbove : s.topClear, 250);
  const winH = K(s.winH, 1400), sill = K(s.sillProj, 40), rad = K(s.radiatorProj, 0);
  const mD = p ? K(field(p, 'mechanismDepthMm').v, 80) : { v: 80, k: false }, mH = p ? K(field(p, 'mechanismHeightMm').v, 90) : { v: 90, k: false };
  const pocketW = K(s.pocketW, 160), pocketH = K(s.pocketH, 140);
  const yTop = 0, yBot = winH.v, yCeil = -top.v - (s.mount === 'concealed' ? 0 : 0), frameX = -recess.v;
  const parts: string[] = [];
  // wall (hatched) above and below the opening, and the ceiling slab
  parts.push(`<rect class="twall" x="-420" y="${yCeil}" width="${420 - recess.v}" height="${-yCeil}" />`);
  parts.push(`<rect class="twall" x="-420" y="${yBot}" width="420" height="300"/>`);
  parts.push(`<rect class="twall" x="${-recess.v}" y="${yCeil}" width="${recess.v}" height="${-yCeil}"/>`);
  parts.push(`<rect class="tslab" x="-420" y="${yCeil - 160}" width="1500" height="160"/>`);
  if (s.mount === 'concealed') parts.push(`<rect class="tpocket ${st(r, 'pocketW', 'pocketH')}" x="0" y="${yCeil - pocketH.v}" width="${pocketW.v}" height="${pocketH.v}"/>`,
    dim(0, yCeil - pocketH.v - 24, pocketW.v, yCeil - pocketH.v - 24, 'G', pocketW.k), dim(pocketW.v + 20, yCeil - pocketH.v, pocketW.v + 20, yCeil, 'H', pocketH.k));
  // window frame, glass and handle
  parts.push(`<rect class="tframe" x="${frameX - 70}" y="${yTop}" width="70" height="${winH.v}"/><line class="tglass" x1="${frameX - 35}" y1="${yTop + 60}" x2="${frameX - 35}" y2="${yBot - 60}"/>`);
  parts.push(`<rect class="thandle ${st(r, 'handle', 'recessD')}" x="${frameX}" y="${yTop + winH.v * 0.55}" width="${handle.v}" height="22" rx="6"/>`);
  if (['tilt', 'tiltturn'].includes(s.window)) parts.push(`<line class="tswing" x1="${frameX - 35}" y1="${yBot}" x2="${frameX - 35 + winH.v * 0.12}" y2="${yTop}"/>`);
  // sill and radiator
  parts.push(`<rect class="tsill ${st(r, 'sill')}" x="${frameX - 40}" y="${yBot}" width="${recess.v + 40 + sill.v}" height="30"/>`);
  if (rad.v > 0) parts.push(`<rect class="trad ${st(r, 'sill')}" x="0" y="${yBot + 120}" width="${rad.v}" height="${K(s.radiatorH, 500).v}"/>`);
  // the mechanism and the blind
  let mx = 0, my = 0;
  if (s.mount === 'wall') { mx = 10; my = yTop - mH.v - 30; }
  else if (s.mount === 'ceiling') { mx = 20; my = yCeil; }
  else if (s.mount === 'concealed') { mx = (pocketW.v - mD.v) / 2; my = yCeil - pocketH.v + 10; }
  else if (s.mount === 'recess' || s.mount === 'frame') { mx = frameX + 2; my = yTop - Math.min(mH.v, 1e4) + (s.mount === 'frame' ? mH.v : 0); }
  else { mx = frameX - 30; my = yTop + 70; } // sash / bead / no-drill: on the sash
  const cls = st(r, 'recessD', 'pocketW', 'pocketH', 'slatTurn');
  parts.push(`<rect class="tmech ${mD.k && mH.k ? '' : 'unk'} ${cls}" x="${mx}" y="${my}" width="${mD.v}" height="${mH.v}" rx="4"/>`);
  const bx = mx + mD.v / 2, by0 = my + mH.v, by1 = s.mount === 'sash' || s.mount === 'bead' ? yBot - 70 : Math.max(yBot + 20, by0 + 200);
  parts.push(`<line class="tblind ${st(r, 'handle')}" x1="${bx}" y1="${by0}" x2="${bx}" y2="${by1}"/>`);
  const slat = p ? field(p, 'slatWidthMm').v : null;
  if (p?.productFamily === 'jaluzi' && typeof slat === 'number') parts.push(`<circle class="tenv ${st(r, 'slatTurn')}" cx="${bx}" cy="${by0 + 220}" r="${slat / 2}"/>`);
  const stack = p ? stackFor(p, s.winH) : { v: null };
  if (stack.v) parts.push(`<rect class="tstack ${st(r, 'opening')}" x="${bx - (slat ?? 50) / 2}" y="${by0}" width="${slat ?? 50}" height="${stack.v}"/>`, dim(bx + (slat ?? 50) / 2 + 40, by0, bx + (slat ?? 50) / 2 + 40, by0 + stack.v, 'I', true));
  // dimensions
  parts.push(dim(-recess.v, yTop - 40, 0, yTop - 40, 'F', recess.k), dim(frameX, yTop + winH.v * 0.55 - 20, frameX + handle.v, yTop + winH.v * 0.55 - 20, 'C', handle.k));
  if (s.mount !== 'concealed') parts.push(dim(-200, yCeil, -200, yTop, 'B', top.k, st(r, 'opening')));
  if (sill.v) parts.push(dim(0, yBot + 50, sill.v, yBot + 50, 'E', sill.k));
  const x0 = -440, y0 = yCeil - 200 - (s.mount === 'concealed' ? pocketH.v : 0), w = 1100, h = yBot + 360 - y0;
  return wrap(`${x0} ${y0} ${w} ${h}`, parts.join(''), tt('side'));
}

/* ── front view: opening, blind, stack; vertical: louvers, stack side and the door passage ── */
export function frontView(s: Site, p: Product | null, r: Result | null): string {
  const W = K(s.winW, 1400), H = K(s.winH, 1500), parts: string[] = [], over = s.mount === 'recess' || s.mount === 'frame' || s.mount === 'sash' || s.mount === 'bead' ? 0 : 60;
  parts.push(`<rect class="twall" x="-300" y="-400" width="${W.v + 600}" height="${H.v + 700}"/>`, `<rect class="tframe" x="0" y="0" width="${W.v}" height="${H.v}"/>`);
  const n2 = W.v > 1300 ? 2 : 1; for (let i = 1; i < n2; i++) parts.push(`<line class="tglass" x1="${W.v / n2 * i}" y1="0" x2="${W.v / n2 * i}" y2="${H.v}"/>`);
  const bx0 = -over, bx1 = W.v + over, top = -80 - over;
  if (p?.productFamily === 'dikey') {
    const slat = (field(p, 'slatWidthMm').v as number) ?? 89, nL = Math.ceil((bx1 - bx0) / (slat * 0.9));
    for (let i = 0; i < nL; i++) { const x = bx0 + i * (bx1 - bx0) / nL; parts.push(`<rect class="tlouv" x="${x}" y="${top + 40}" width="${(bx1 - bx0) / nL * 0.9}" height="${H.v + 80}"/>`); }
    parts.push(`<rect class="tmech" x="${bx0 - 20}" y="${top}" width="${bx1 - bx0 + 40}" height="40"/>`);
    if (['balcony', 'slidingdoor', 'french'].includes(s.window)) { const dw = K(s.doorW, 900); const dx = s.stackSide === 'left' ? W.v - dw.v : 0;
      parts.push(`<rect class="tdoor ${st(r, 'stack', 'door')}" x="${dx}" y="0" width="${dw.v}" height="${H.v}"/>`, dim(dx, H.v + 60, dx + dw.v, H.v + 60, tt('passage'), dw.k)); }
    parts.push(`<text class="tlbl" x="${s.stackSide === 'right' ? bx1 - 10 : bx0 + 10}" y="${top - 16}" ${s.stackSide === 'right' ? 'text-anchor="end"' : ''}>J ? (${tt('stack_' + s.stackSide)})</text>`);
  } else {
    parts.push(`<rect class="tmech" x="${bx0}" y="${top}" width="${bx1 - bx0}" height="70" rx="6"/>`);
    const stack = p ? stackFor(p, s.winH).v : null, drop = H.v * 0.45;
    parts.push(`<rect class="tcloth" x="${bx0 + 10}" y="${top + 70}" width="${bx1 - bx0 - 20}" height="${drop}"/>`);
    if (stack) parts.push(`<rect class="tstack ${st(r, 'opening')}" x="${bx0 + 10}" y="${top + 70}" width="${bx1 - bx0 - 20}" height="${stack}"/>`);
  }
  parts.push(dim(0, H.v + 120, W.v, H.v + 120, tt('width'), W.k), dim(W.v + 140, 0, W.v + 140, H.v, tt('height'), H.k));
  return wrap(`-360 -460 ${W.v + 720} ${H.v + 760}`, parts.join(''), tt('front'));
}

/* ── plan (from above): recess, frame, the inward sash's swing and the blind plane ── */
export function planView(s: Site, p: Product | null, r: Result | null): string {
  const W = K(s.winW, 1400), recess = K(s.recessD, 150), handle = K(s.handleProj, 50), parts: string[] = [];
  const mD = p ? K(field(p, 'mechanismDepthMm').v, 80) : { v: 80, k: false };
  parts.push(`<rect class="twall" x="-300" y="-400" width="300" height="${recess.v + 400}"/><rect class="twall" x="${W.v}" y="-400" width="300" height="${recess.v + 400}"/>`);
  parts.push(`<rect class="tframe" x="0" y="-70" width="${W.v}" height="70"/>`);
  const inward = ['inward', 'tiltturn', 'balcony', 'french'].includes(s.window), sash = W.v / (W.v > 1300 ? 2 : 1);
  if (inward) parts.push(`<path class="tswing ${st(r, 'opening')}" d="M0 0 L0 ${sash} A${sash} ${sash} 0 0 0 ${sash} 0"/>`);
  if (s.window === 'sliding' || s.window === 'slidingdoor') parts.push(`<line class="tswing" x1="${W.v * 0.1}" y1="-20" x2="${W.v * 0.6}" y2="-20" marker-end="url(#ta)"/>`);
  parts.push(`<rect class="thandle ${st(r, 'handle', 'recessD')}" x="${W.v - 120}" y="0" width="22" height="${handle.v}"/>`);
  const by = s.mount === 'recess' || s.mount === 'frame' ? recess.v * 0.5 : recess.v + mD.v / 2;
  parts.push(`<line class="tblind ${st(r, 'handle', 'recessD')}" x1="${s.mount === 'recess' ? 0 : -60}" y1="${by}" x2="${s.mount === 'recess' ? W.v : W.v + 60}" y2="${by}"/>`);
  parts.push(dim(-120, 0, -120, recess.v, 'F', recess.k), dim(W.v - 160, 0, W.v - 160, handle.v, 'C', handle.k));
  parts.push(`<text class="tlbl" x="${W.v / 2}" y="${-100}" text-anchor="middle">${tt('outside')}</text><text class="tlbl" x="${W.v / 2}" y="${Math.max(recess.v, inward ? sash : 0) + 80}" text-anchor="middle">${tt('room')}</text>`);
  const h = Math.max(recess.v, inward ? sash : 0) + 260;
  return wrap(`-340 -180 ${W.v + 680} ${h}`, parts.join(''), tt('plan'));
}

/* small "where to measure" sketches for the input fields */
export function hint(key: string): string {
  const L = (d: string) => `<svg class="thint" viewBox="0 0 64 44" aria-hidden="true"><rect class="twall" x="2" y="2" width="20" height="40"/><rect class="tframe" x="22" y="8" width="6" height="28"/>${d}</svg>`;
  const A = (x1: number, y1: number, x2: number, y2: number) => `<line class="thl2" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/><circle class="thd" cx="${x1}" cy="${y1}" r="1.6"/><circle class="thd" cx="${x2}" cy="${y2}" r="1.6"/>`;
  switch (key) {
    case 'recessD': return L(A(22, 40, 40, 40) + '<line class="thl" x1="40" y1="2" x2="40" y2="42"/>');
    case 'handleProj': return L('<rect class="thandle" x="28" y="20" width="8" height="4"/>' + A(28, 30, 36, 30));
    case 'topClear': case 'wallAbove': return L(A(46, 2, 46, 8) + '<line class="thl" x1="22" y1="2" x2="62" y2="2"/>');
    case 'sillProj': return L('<rect class="tsill" x="22" y="36" width="16" height="3"/>' + A(22, 42, 38, 42));
    case 'pocketW': case 'pocketH': return `<svg class="thint" viewBox="0 0 64 44" aria-hidden="true"><rect class="tslab" x="2" y="2" width="60" height="8"/><rect class="tpocket" x="24" y="2" width="20" height="14"/>${key === 'pocketW' ? A(24, 20, 44, 20) : A(48, 2, 48, 16)}</svg>`;
    case 'beadD': return L('<rect class="thandle" x="26" y="8" width="4" height="28"/>' + A(26, 40, 30, 40));
    default: return '';
  }
}
