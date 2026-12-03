/* "Kolay kontrol": the compatibility check for anyone, one plain question per screen (user: make the technical data easy for an
   ordinary person). Same site data and engine as the detailed check, so both stay in step; only the words and the layout differ. */
import type { Check, Family, MountId, Result, Site, Surface, Verdict, WindowType } from './types';
import { tt, tx } from './i18n';
import { hint } from './draw';
import { bindVideos, videoCard, videoFor } from './videos';
import { rank } from './engine';

export interface EasyCtx {
  site: Site; scope(): string; setScope(v: string): void; results(): Result[]; fields(): (keyof Site)[];
  save(): void; redraw(): void; expert(productId: string): void; report(r: Result[]): void;
}
let step = 0, unsure = false;
export const easyStart = (n = 0) => { step = n; };

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const WIN: WindowType[] = ['inward', 'tiltturn', 'sliding', 'balcony', 'slidingdoor', 'fixed', 'floorceiling', 'roof'];
const MNT = ['wall', 'recess', 'ceiling', 'sash', 'unsure'] as const;
const FAMS: (Family | 'all')[] = ['stor', 'zebra', 'plise', 'jaluzi', 'dikey', 'all'];
const SKIP: (keyof Site)[] = ['pocketW', 'pocketH', 'pocketL', 'beadD', 'beadW'];
const SURF: Surface[] = ['concrete', 'brick', 'aac', 'drywall', 'suspended', 'wood', 'pvc', 'unknown'];
/* which of the person's own answers a check waits for; an 'unknown' check whose answers are all given waits on OBA's product data */
const NEEDS: Record<string, (keyof Site)[]> = {
  recessD: ['recessD', 'handleProj'], handle: ['handleProj', 'recessD'], opening: ['wallAbove', 'topClear'], sill: ['sillProj', 'radiatorProj'],
  door: ['doorW'], stack: ['doorW'], recessW: ['recessW'], maximumWidthMm: ['winW'], minimumWidthMm: ['winW'], maximumHeightMm: ['winH'], minimumHeightMm: ['winH'],
  surface: ['surface'],
};
const waitsOnYou = (c: Check, s: Site) => (NEEDS[c.id] ?? []).some(k => s[k] === null || s[k] === 'unknown') && !/doğrulanmadı|üretim sınırı/.test(c.msg.tr);

/* small line drawings, window seen from the room (DIN-style dashed triangles point to the hinge) */
const svg = (b: string) => `<svg viewBox="0 0 64 56" aria-hidden="true" class="ezic">${b}</svg>`;
const F = (x: number, y: number, w: number, h: number) => `<rect class="ezf" x="${x}" y="${y}" width="${w}" height="${h}" rx="1.5"/>`;
const WICON: Record<string, string> = {
  inward: svg(F(16, 6, 32, 44) + '<path class="ezd" d="M46 8L18 28L46 48"/><rect class="ezh" x="42" y="26" width="3" height="7" rx="1"/>'),
  tiltturn: svg(F(16, 6, 32, 44) + '<path class="ezd" d="M46 8L18 28L46 48M18 48L32 8L46 48"/><rect class="ezh" x="42" y="26" width="3" height="7" rx="1"/>'),
  sliding: svg(F(6, 10, 52, 36) + '<line class="ezl" x1="32" y1="10" x2="32" y2="46"/><path class="eza" d="M38 28h14m-4-4l4 4-4 4"/>'),
  balcony: svg(F(18, 2, 28, 52) + '<path class="ezd" d="M44 4L20 28L44 52"/><rect class="ezh" x="40" y="26" width="3" height="7" rx="1"/>'),
  slidingdoor: svg(F(4, 2, 56, 52) + '<line class="ezl" x1="32" y1="2" x2="32" y2="54"/><path class="eza" d="M38 28h14m-4-4l4 4-4 4"/>'),
  fixed: svg(F(10, 8, 44, 40) + '<path class="ezl" d="M18 40L28 18M26 42L36 20"/>'),
  floorceiling: svg('<line class="ezl" x1="2" y1="2" x2="62" y2="2"/><line class="ezl" x1="2" y1="54" x2="62" y2="54"/>' + F(8, 4, 48, 48) + '<line class="ezl" x1="32" y1="4" x2="32" y2="52"/>'),
  roof: svg('<path class="ezf" d="M10 46L22 10H54L42 46Z"/><path class="ezl" d="M20 38L28 16"/>'),
};
const blind = (x: number, y: number, w: number, h: number) => `<rect class="ezb" x="${x}" y="${y}" width="${w}" height="${h}"/><rect class="ezbh" x="${x - 1}" y="${y - 3}" width="${w + 2}" height="4" rx="1"/>`;
const MICON: Record<string, string> = {
  wall: svg('<rect class="ezw" x="2" y="2" width="60" height="52"/>' + F(18, 16, 28, 34) + blind(14, 10, 36, 22)),
  recess: svg('<rect class="ezw" x="2" y="2" width="60" height="52"/><rect class="ezr" x="16" y="12" width="32" height="38"/>' + F(19, 15, 26, 32) + blind(20, 16, 24, 18)),
  ceiling: svg('<rect class="ezw" x="2" y="2" width="60" height="6"/>' + F(18, 18, 28, 32) + blind(14, 11, 36, 24)),
  sash: svg(F(14, 6, 36, 46) + blind(19, 13, 26, 20)),
  unsure: svg(F(18, 10, 28, 38) + '<text x="32" y="36" text-anchor="middle" class="ezq">?</text>'),
};
const FIMG: Partial<Record<Family, string>> = { stor: 'stor', plise: 'plise', jaluzi: 'jaluzi', dikey: 'dikey' };
const famPic = (f: Family | 'all') => f !== 'all' && FIMG[f] ? `<img src="${import.meta.env.BASE_URL}intro/${FIMG[f]}.webp" alt="" loading="lazy">`
  : f === 'zebra' ? '<span class="ezzebra" aria-hidden="true"></span>' : '<span class="ezall" aria-hidden="true">✦</span>';

const card = (k: string, v: string, on: boolean, pic: string, title: string, sub: string) =>
  `<button type="button" class="ezcard" data-${k}="${v}" aria-pressed="${on}">${pic}<b>${title}</b><span>${sub}</span></button>`;

function measures(c: EasyCtx): (keyof Site)[] {
  const fams = c.scope() === 'all' ? ['stor', 'zebra', 'plise', 'jaluzi', 'dikey'] : [c.scope()];
  return c.fields().filter(k => !SKIP.includes(k) && (k !== 'doorW' || fams.includes('dikey')));
}
/* the measures that decide most results come first; the rest wait behind "İsteğe bağlı ölçüler" */
function split(c: EasyCtx) {
  const all = measures(c), s = c.site, inward = ['inward', 'tiltturn', 'balcony'].includes(s.window);
  const key: (keyof Site)[] = ['winW', 'winH', ...(s.mount === 'recess' ? ['recessD', 'handleProj'] : s.mount === 'ceiling' ? ['topClear'] : s.mount === 'wall' ? ['handleProj', ...(inward ? ['wallAbove'] : [])] : ['handleProj']) as (keyof Site)[]];
  return { main: all.filter(k => key.includes(k)), more: all.filter(k => !key.includes(k)) };
}
const field = (s: Site, k: keyof Site) => { const v = s[k] as number | null, h = hint(k as string);
  return `<div class="ezm${h ? ' hashint' : ''}">${h}<label for="ez_${k as string}"><b>${lbl(k as string)}</b><small>${help(k as string)}</small></label>
    <span class="ezin"><input id="ez_${k as string}" type="number" inputmode="decimal" min="0" data-ez="${k as string}" value="${v === null ? '' : Math.round(v) / 10}" placeholder="—"><em>cm</em></span>
    <button type="button" class="ezdk" data-dk="${k as string}" aria-pressed="${v === null}">${tt('ez_dunno')}</button></div>`; };
const surfRow = (s: Site) => `<div class="ezm ezsurf"><label><b>${tt('ez_surfQ')}</b><small>${tt('ez_surfH')}</small></label><div class="ezchips">${SURF.map(x => `<button type="button" data-surf="${x}" aria-pressed="${s.surface === x}">${x === 'unknown' ? tt('ez_dunno') : tt('sf_' + x)}</button>`).join('')}</div></div>`;
const lbl = (k: string) => tt('ez_l_' + k) !== 'ez_l_' + k ? tt('ez_l_' + k) : tt('me_' + k);
const help = (k: string) => tt('ez_h_' + k) !== 'ez_h_' + k ? tt('ez_h_' + k) : '';

export function easy(m: HTMLElement, c: EasyCtx) {
  const s = c.site, names = [tt('ez_q1'), tt('ez_q2'), tt('ez_q3'), tt('ez_q4'), tt('ez_res')];
  const prog = `<ol class="ezprog">${names.map((n, i) => `<li><button type="button" data-step="${i}" ${i === step ? 'aria-current="step"' : ''} class="${i < step ? 'done' : ''}"><i>${i < step ? '✓' : i + 1}</i><span>${n}</span></button></li>`).join('')}</ol>`;
  let body = '';
  if (step === 0) body = `<h2>${tt('ez_q1')}</h2><div class="ezgrid">${WIN.map(w => card('win', w, s.window === w, WICON[w], tt('ez_w_' + w), tt('ez_ws_' + w))).join('')}</div>`;
  else if (step === 1) body = `<h2>${tt('ez_q2')}</h2><div class="ezgrid">${MNT.map(k => card('mnt', k, k === 'unsure' ? unsure : !unsure && s.mount === k, MICON[k], tt('ez_m_' + k), tt('ez_ms_' + k))).join('')}</div>`;
  else if (step === 2) body = `<h2>${tt('ez_q3')}</h2><div class="ezgrid ezfam">${FAMS.map(f => card('fam', f, c.scope() === f, famPic(f), f === 'all' ? tt('ez_any') : tt('f_' + f), f === 'all' ? tt('ez_anys') : tt('ez_fs_' + f))).join('')}</div>`;
  else if (step === 3) { const { main, more } = split(c);
    body = `<h2>${tt('ez_q4')}</h2><p class="ezlead">${tt('ez_q4p')}</p>
      <div class="ezmeas">${main.map(k => field(s, k)).join('')}${surfRow(s)}</div>
      ${more.length ? `<details class="ezmore"><summary>${tt('ez_optional')} (${more.length})</summary><div class="ezmeas">${more.map(k => field(s, k)).join('')}</div></details>` : ''}
      <div class="ezact"><button type="button" class="tbtn ghost" data-step="2">← ${tt('ez_back')}</button><button type="button" class="tbtn ezgo" data-step="4">${tt('ez_seeRes')} →</button></div>`; }
  else body = result(c);
  m.innerHTML = `<div class="ez">${step === 0 ? `<p class="ezlead ezintro">${tt('ez_intro')}</p>` : ''}${prog}<section class="ezbody">${body}</section>
    ${step > 0 && step < 3 ? `<div class="ezact"><button type="button" class="tbtn ghost" data-step="${step - 1}">← ${tt('ez_back')}</button></div>` : ''}</div>`;
  bind(m, c);
}

/* the result: one plain sentence, the best blind as a big card, the other blinds as short rows that open; a measurement still
   missing can be typed right here and the answer follows (no going back) */
function result(c: EasyCtx): string {
  const s = c.site, R = c.results(), scope = c.scope();
  const best = new Map<Family, Result>(); for (const r of R) if (!best.has(r.product.productFamily)) best.set(r.product.productFamily, r);
  const fam = scope === 'all' ? [...best.values()] : R.filter(r => r.product.productFamily === scope).slice(0, 4);
  const top = fam[0] ? rank(fam[0].verdict) : 9;
  const extra = scope === 'all' ? [] : [...best.values()].filter(r => r.product.productFamily !== scope && rank(r.verdict) < top);
  const list = [...fam, ...extra], first = list[0];
  if (!first) return `<p>—</p>`;
  const k = keyOf(first, s), name = esc(tx(first.product.productName));
  const { main, more } = split(c), miss = [...main, ...more].filter(k => s[k] === null).slice(0, 3);
  const ans = (n: number, v: string) => `<button type="button" data-step="${n}">${v}</button>`;
  return `<div class="ezhead k-${k}"><i aria-hidden="true">${VICON[k]}</i><div><h2>${tt('ezr_' + k).replace('{p}', name)}</h2><p>${tt('ezrs_' + k)}</p></div></div>
    ${k === 'you' || miss.length ? `<aside class="ezfill"><b>${tt('ez_fillHere')}</b><div class="ezmeas">${miss.map(m => field(s, m)).join('')}${s.surface === 'unknown' ? surfRow(s) : ''}</div></aside>` : ''}
    ${resCard(first, s, true)}
    ${list.length > 1 ? `<h3>${tt('ez_others')}</h3><div class="ezrows">${list.slice(1).map(r => resCard(r, s, false)).join('')}</div>` : ''}
    <p class="ezans"><span>${tt('ez_answers')}:</span> ${ans(0, tt('ez_w_' + s.window) !== 'ez_w_' + s.window ? tt('ez_w_' + s.window) : tt('w_' + s.window))}
      ${ans(1, unsure ? tt('ez_m_unsure') : tt('ez_m_' + s.mount) !== 'ez_m_' + s.mount ? tt('ez_m_' + s.mount) : tt('m_' + s.mount))}
      ${ans(2, scope === 'all' ? tt('ez_any') : tt('f_' + scope))} ${ans(3, s.winW && s.winH ? `${Math.round(s.winW / 10)} × ${Math.round(s.winH / 10)} cm` : tt('ez_q4'))}</p>
    <div class="ezact"><button type="button" class="tbtn" id="ezRep">${tt('ez_report')}</button><button type="button" class="tbtn ghost" id="ezAgain">${tt('ez_restart')}</button></div>`;
}
/* the engine's sentences are written for fitters; the common ones get an everyday version here, the rest lose the drawing letters */
const PLAIN: Record<string, [string, string]> = {
  'mount|cond': ['Bu perde bu şekilde takılabilir; bayinin yerinde bir kez kontrol etmesi önerilir.', 'This blind can be fitted this way; a dealer should check it on site once.'],
  'mount|fail': ['Bu perde bu şekilde takılmaz; başka bir takma yeri seçin.', 'This blind is not fitted this way; choose another place.'],
  'opening|unknown': ['Pencere açılırken toplanan perdeye çarpar mı görmek için pencerenin üstündeki boşluğu ölçün.', 'To see whether the opening sash hits the raised blind, measure the space above the window.'],
  'handle|unknown': ['Pencere kolu perdeye değer mi görmek için kolun ne kadar taştığını ölçün.', 'To see whether the handle touches the blind, measure how far it sticks out.'],
  'recessD|unknown': ['Perdenin boşluğa sığıp sığmadığını görmek için boşluğun derinliğini ve kolun taşmasını ölçün.', 'To see whether the blind fits in the recess, measure its depth and how far the handle sticks out.'],
  'surface|unknown': ['Perdeyi takacağınız yüzeyi seçin; vida ve dübel buna göre belirlenir.', 'Choose the surface you will fix to; screws and plugs depend on it.'],
  'maximumWidthMm|unknown': ['Pencerenin enini girin.', 'Enter the window width.'], 'maximumHeightMm|unknown': ['Pencerenin boyunu girin.', 'Enter the window height.'],
  'sill|unknown': ['Pencere altındaki mermer ya da petek perdeye engel olur mu görmek için taşmalarını ölçün.', 'Measure the sill and radiator to see whether they get in the way.'],
};
const say = (c: Check, mine: boolean) => { const k = PLAIN[c.id + '|' + c.state]; if (k && (mine || c.state !== 'unknown')) return { tr: k[0], en: k[1] };
  return { tr: c.msg.tr.replace(/\s?\([A-K]\)/g, ''), en: c.msg.en.replace(/\s?\([A-K]\)/g, '') }; };
const VICON: Record<string, string> = { ok: '✓', cond: '!', no: '✕', verify: '?', you: '?', oba: '…' };
/* the verdict in plain words; "verify" says whose move it is: a measurement of yours, or OBA's product data */
function keyOf(r: Result, s: Site) { const unk = r.checks.filter(x => x.state === 'unknown'); return r.verdict !== 'verify' ? r.verdict : unk.some(x => waitsOnYou(x, s)) ? 'you' : 'oba'; }
function resCard(r: Result, s: Site, big: boolean): string {
  const p = r.product, by = (st: string) => r.checks.filter(x => x.state === st);
  const fails = by('fail'), conds = by('cond'), unk = by('unknown'), yours = unk.filter(x => waitsOnYou(x, s)), obas = unk.filter(x => !waitsOnYou(x, s));
  const good = by('pass').slice(0, 3);
  // the verdict in plain words; "verify" says whose move it is
  const key = keyOf(r, s);
  // an OBA-side check that still found less room than a planning reference is worth saying up front
  const short = obas.filter(x => typeof x.have === 'number' && typeof x.need === 'number' && x.have < x.need);
  const head = fails[0] ?? conds[0] ?? short[0] ?? yours[0];
  const lead = head ? esc(tx(say(head, yours.includes(head)))) : key === 'oba' ? tt('ez_obaLead') : '';
  const rest = [...fails, ...conds, ...short, ...yours].filter(x => x !== head).slice(0, 4);
  const vid = videoFor(p.productId, p.productFamily);
  const inner = `${lead ? `<p class="ezwhy">${lead}</p>` : ''}
    ${good.length ? `<ul class="ezgood">${good.map(x => `<li>${esc(tx(say(x, false)))}</li>`).join('')}</ul>` : ''}
    ${rest.length || obas.length ? `<details><summary>${tt('ez_why')}</summary><ul>${rest.map(x => `<li>${esc(tx(say(x, yours.includes(x))))}</li>`).join('')}${obas.length ? `<li>${tt('ez_obaN').replace('{n}', String(obas.length))}</li>` : ''}</ul></details>` : ''}
    <div class="ezbtns">${vid ? `<button type="button" class="ezlink" data-vid="${vid.id}">▶ ${tt('ez_watch')}</button>` : ''}<button type="button" class="ezlink" data-exp="${p.productId}">${tt('ez_details')} →</button></div>
    <div class="ezvid" hidden>${vid ? videoCard(vid, esc(tx(vid.title))) : ''}</div>`;
  if (!big) return `<details class="ezrow v-${r.verdict} k-${key}"><summary><span class="ezpic">${famPic(p.productFamily)}</span><b>${esc(tx(p.productName))}</b><span class="ezpill">${VICON[key]} ${tt('ez_v_' + key)}</span></summary><div class="ezrt">${inner}</div></details>`;
  return `<article class="ezr ezbig v-${r.verdict} k-${key}" data-pid="${p.productId}"><div class="ezpic">${famPic(p.productFamily)}</div><div class="ezrt">
    <p class="ezv"><i aria-hidden="true">${VICON[key]}</i>${tt('ez_v_' + key)}</p><h4>${esc(tx(p.productName))}</h4>
    ${inner}</div></article>`;
}

function bind(m: HTMLElement, c: EasyCtx) {
  const s = c.site, go = (n: number) => { step = Math.max(0, Math.min(4, n)); c.redraw(); m.closest('.tech')?.scrollIntoView({ block: 'start' }); };
  bindVideos(m);
  m.addEventListener('click', ev => {
    const el = ev.target as HTMLElement, b = el.closest<HTMLElement>('button'); if (!b) return;
    if (b.dataset.step !== undefined) return go(+b.dataset.step);
    if (b.dataset.win) { s.window = b.dataset.win as WindowType; c.save(); return go(1); }
    if (b.dataset.mnt) { unsure = b.dataset.mnt === 'unsure'; s.mount = (unsure ? 'wall' : b.dataset.mnt) as MountId; c.save(); return go(2); }
    if (b.dataset.fam) { c.setScope(b.dataset.fam); c.save(); return go(3); }
    if (b.dataset.surf) { s.surface = b.dataset.surf as Surface; c.save(); b.parentElement!.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); if (step === 4) { const y = scrollY; c.redraw(); scrollTo(0, y); } return; }
    if (b.dataset.dk) { (s as any)[b.dataset.dk] = null; c.save(); const i = m.querySelector<HTMLInputElement>(`[data-ez="${b.dataset.dk}"]`); if (i) i.value = ''; b.setAttribute('aria-pressed', 'true'); return; }
    if (b.dataset.vid) { const v = b.closest('.ezr, .ezrow')!.querySelector<HTMLElement>('.ezvid')!; v.hidden = !v.hidden; return; }
    if (b.dataset.exp) return c.expert(b.dataset.exp);
    if (b.id === 'ezRep') return c.report(c.results().slice(0, 6));
    if (b.id === 'ezAgain') { unsure = false; return go(0); }
  });
  // on the result page a typed measurement updates the answer when the field is left (or Enter): redraw keeps the page in place
  if (step === 4) m.querySelectorAll<HTMLInputElement>('input[data-ez]').forEach(i => i.addEventListener('change', () => { const y = scrollY; c.redraw(); scrollTo(0, y); }));
  m.querySelectorAll<HTMLInputElement>('input[data-ez]').forEach(i => i.addEventListener('input', () => {
    const n = i.value === '' ? null : +i.value * 10; (s as any)[i.dataset.ez!] = n !== null && isFinite(n) && n >= 0 ? n : null; c.save();
    m.querySelector(`[data-dk="${i.dataset.ez}"]`)?.setAttribute('aria-pressed', String(i.value === ''));
  }));
}
