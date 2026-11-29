/* Window size → blind size, checked against the catalogue for the selected product (Ölçü section).
   Allowances are ASSUMPTIONS (common practice, not Oba's rule) and shown as "estimated":
   on the wall outside the window +5 cm each side (width +10, drop +10); inside the window width −1 cm, drop as is; from the
   ceiling width +10 and the drop as measured from the ceiling (the height box then asks for ceiling → below the sill); ceiling to
   floor width +10 and the room height −1 cm (clear of the floor). */
import { state, save } from '../state';
import { SERIES, typeOf, type Series, type Color } from '../data/catalog';
import { $, pressGroup } from '../util';
import { t } from '../i18n';
import { LOUVER_PITCH_RATIO } from '../light/slats';
import { STACK_MM } from '../products/vertical';

export const ALLOW = { dis: { w: 10, h: 10 }, ic: { w: -1, h: 0 }, tavan: { w: 10, h: 0 }, yer: { w: 10, h: -1 } };
const est = () => `<span class="est">${t('est')}</span>`;

/* the largest width (cm) a catalogue width text allows, and whether that largest one is "on demand" */
function maxWidth(text: string | null | undefined) {
  if (!text) return null;
  const nums = [...String(text).matchAll(/(\d+(?:[.,]\d+)?)/g)].map(m => parseFloat(m[1].replace(',', '.')));
  return nums.length ? { max: Math.max(...nums), onDemand: /talebe göre/.test(String(text)) } : null;
}
/* stack height (cm) from the catalogue table [drop, stack], only inside the table's range */
function stackFromTable(T: [number, number][], drop: number) {
  if (drop <= T[0][0]) return { cm: T[0][1], note: 'upTo' as const, d: T[0][0] };
  for (let i = 1; i < T.length; i++) if (drop <= T[i][0]) { const [d0, s0] = T[i - 1], [d1, s1] = T[i]; return { cm: s0 + (s1 - s0) * (drop - d0) / (d1 - d0), note: 'in' as const }; }
  return null; // longer than the table: not stated in the catalogue
}

export const blindSize = () => {
  const w = state.win.w, h = state.win.h, a = ALLOW[state.win.mount];
  return w > 0 && h > 0 ? { w: w + a.w, h: h + a.h } : null;
};
/* "120 × 180 cm" for the sample request and the caption */
export const sizeText = () => { const b = blindSize(); return b ? `${b.w} × ${b.h} cm` : ''; };

function rows(s: Series, c: Color, b: { w: number; h: number }): [string, string, 'ok' | 'warn' | 'info'][] {
  const out: [string, string, 'ok' | 'warn' | 'info'][] = [];
  const type = typeOf(s);
  const widthText = c.width !== undefined ? c.width : s.width;
  const mw = maxWidth(widthText);
  if (mw) {
    if (b.w > mw.max) out.push([t('sz_width'), t('sz_tooWide', { w: String(b.w), max: String(mw.max) }), 'warn']);
    else out.push([t('sz_width'), t(mw.onDemand && b.w > Math.min(...[...String(widthText).matchAll(/(\d+)/g)].map(m => +m[1])) ? 'sz_okDemand' : 'sz_ok', { cat: String(widthText) }), 'ok']);
  } else if (type !== 'dikey') out.push([t('sz_width'), t('sz_noWidth'), 'info']);
  if (type === 'jaluzi') {
    if (s.stack) { const st = stackFromTable(s.stack, b.h);
      out.push([t('sp_stack'), st ? (st.note === 'upTo' ? t('sz_stackUpTo', { d: String(st.d), s: String(st.cm) }) : `≈ ${Math.round(st.cm)} cm`) : t('sz_stackOut'), st ? 'ok' : 'info']); }
    else out.push([t('sp_stack'), t('sz_noStack'), 'info']);
  }
  if (type === 'dikey') {
    const pitch = (s.slat || 89) / 10 * LOUVER_PITCH_RATIO, n = Math.ceil(b.w / pitch);
    out.push([t('sz_louvers'), `${n} ${t('sz_pcs')} ${est()}`, 'info']);
    out.push([t('sz_vstack'), `≈ ${Math.round(n * STACK_MM / 10)} cm ${est()}`, 'info']);
  }
  return out;
}

export function buildSize() {
  pressGroup($('mount'), state.win.mount);
  // never rewrite a box while the user is typing in it (typing "1" of "120" must not clear it)
  for (const [id, v] of [['winW', state.win.w], ['winH', state.win.h]] as [string, number][]) if (document.activeElement !== $(id)) $(id).value = v || '';
  const b = blindSize(), res = $('sizeRes');
  if (!b) { res.innerHTML = `<p class="note">${t('sz_empty')}</p>`; return; }
  const s = SERIES[state.series], c = s.colors[state.color];
  const head = `<tr><th>${t('sz_blind')}</th><td><b>${b.w} × ${b.h} cm</b> ${est()}</td></tr>`;
  const a = ALLOW[state.win.mount], sg = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '±') + Math.abs(n);
  res.innerHTML = `<table class="spec">${head}${rows(s, c, b).map(([k, v, cls]) => `<tr class="sz-${cls}"><th>${k}</th><td>${v}</td></tr>`).join('')}</table>
    <p class="ok">${t('sz_allowShort', { w: sg(a.w), h: sg(a.h) })}</p>
    <p class="note">${t(({ dis: 'sz_allowDis', tavan: 'sz_allowTavan', yer: 'sz_allowYer', ic: 'sz_allowIc' } as const)[state.win.mount])}</p>`;
}

export function bindSize(onChange: () => void) {
  const read = () => {
    const w = Math.round(+$('winW').value), h = Math.round(+$('winH').value);
    state.win.w = w >= 20 && w <= 1000 ? w : 0; state.win.h = h >= 20 && h <= 600 ? h : 0;
    buildSize(); save(); onChange();
  };
  $('winW').addEventListener('input', read); $('winH').addEventListener('input', read);
  $('mount').addEventListener('click', ev => { const b = (ev.target as HTMLElement).closest('button'); if (!b) return; state.win.mount = b.dataset.v as 'dis' | 'ic' | 'tavan' | 'yer'; buildSize(); save(); onChange(); });
}
