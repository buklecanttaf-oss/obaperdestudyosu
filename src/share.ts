/* Share link: the whole view as one #token.
   v1-{A}-{B|x}-{hhmm}-{facade}-{season}-{sky}-{blind%}-{mech}{colour}-{view}-{lang}-{split%}-{cord}{colour}-t{tilt+90}-{i|b}{tape colour}-v{l|r}-w{en}x{boy}{d|i}-c{rrggbb|x}-p{top%}-m{0|1}
   A and B are fabric or slat-colour ids. New fields go at the END so old links keep opening. */
import { state } from './state';
import { clamp } from './util';
import { ID2, idOf } from './data/catalog';
import { MECH_COLORS, TAPE_COLORS, cordColOk } from './data/options';
import { i18n } from './i18n';

/* links point at wherever the site is open now (local, a preview host or the live domain) */
export const SHARE_BASE = () => location.origin + location.pathname;

export function token() {
  const m = Math.round(state.hour * 60);
  return ['v1', idOf(state.sel.A), state.cmp ? idOf(state.sel.B) : 'x', String(Math.floor(m / 60)).padStart(2, '0') + String(m % 60).padStart(2, '0'),
    state.facade, state.season, state.weather, Math.round(state.blind * 100), state.mech + state.mcol, state.view, i18n.lang, Math.round(state.split * 100), state.cord + state.ccol, 't' + (Math.round(state.tilt) + 90), (state.ladder === 'bant' ? 'b' : 'i') + state.lcol, state.vside === 'sag' ? 'vr' : 'vl', 'w' + state.win.w + 'x' + state.win.h + (state.win.mount === 'ic' ? 'i' : 'd'), 'c' + (state.wall ? state.wall.slice(1).toLowerCase() : 'x'), 'p' + Math.round(state.ptop * 100), 'm' + (state.motor ? 1 : 0)].join('-');
}
export function applyToken(tok: string) {
  const p = String(tok || '').replace(/^#/, '').split('-'); if (p[0] !== 'v1') return false;
  let i = 1; const take = () => p[i++];
  const fab = () => { const k = take(); if (k === 'x') return null; const id = k + '-' + take(); return ID2[id] ? { series: ID2[id][0], color: ID2[id][1] } : undefined; };
  const A = fab(), B = fab(); if (!A) return false;
  const hm = take(), fa = +take(), se = take(), we = take(), bl = +take(), me = take() || '', vi = take(), la = take(), sp = +take(), co = take() || '', ti = take() || '', la2 = take() || '', vs = take() || '', wi = take() || '', wc = take() || '', pt = take() || '', mo = take() || '';
  const cm = /^(pz|mz|ip)(\d)$/.exec(co); if (cm && cordColOk(cm[1], +cm[2])) { state.cord = cm[1]; state.ccol = +cm[2]; }
  state.sel.A = A; if (B) { state.sel.B = B; } state.cmp = !!B; state.side = state.cmp ? state.side : 'A';
  if (/^\d{4}$/.test(hm)) state.hour = clamp(+hm.slice(0, 2) + (+hm.slice(2)) / 60, 5, 23);
  if ([0, 90, 180, 270].includes(fa)) state.facade = fa;
  if (se === 'yaz' || se === 'kis') state.season = se;
  if (we === 'acik' || we === 'bulutlu') state.weather = we;
  if (bl >= 0 && bl <= 100) state.blind = bl / 100;
  const mm = /^(kaset|acik)(\d)$/.exec(me); if (mm && MECH_COLORS[+mm[2]]) { state.mech = mm[1]; state.mcol = +mm[2]; }
  if (vi === 'in' || vi === 'out') state.view = vi;
  if (la === 'tr' || la === 'en') i18n.lang = la;
  if (sp >= 8 && sp <= 92) state.split = sp / 100;
  const tm = /^t(\d{1,3})$/.exec(ti); if (tm && +tm[1] >= 10 && +tm[1] <= 170) state.tilt = +tm[1] - 90;
  const lm = /^([ib])(\d)$/.exec(la2); if (lm && TAPE_COLORS[+lm[2]]) { state.ladder = lm[1] === 'b' ? 'bant' : 'ip'; state.lcol = +lm[2]; }
  if (vs === 'vl' || vs === 'vr') state.vside = vs === 'vr' ? 'sag' : 'sol';
  const cm2 = /^c([0-9a-f]{6}|x)$/i.exec(wc); if (cm2) state.wall = cm2[1] === 'x' ? '' : '#' + cm2[1].toLowerCase();
  const pm = /^p(\d{1,2})$/.exec(pt); if (pm) state.ptop = +pm[1] / 100;
  if (mo === 'm0' || mo === 'm1') state.motor = mo === 'm1';
  const wm = /^w(\d{1,4})x(\d{1,4})([di])$/.exec(wi); if (wm) state.win = { w: +wm[1] <= 1000 ? +wm[1] : 0, h: +wm[2] <= 600 ? +wm[2] : 0, mount: wm[3] === 'i' ? 'ic' : 'dis' };
  return true;
}

let hashTimer = 0;
export const hash = { last: '' };
export function queueHash() {
  clearTimeout(hashTimer); hashTimer = window.setTimeout(() => { const tk = token(); if (tk === hash.last) return; hash.last = tk;
    try { if (location.hash !== '#' + tk) location.replace('#' + tk); } catch (e) { } }, 400);
}
