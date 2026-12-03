/* Technical Studio interface (spec §26–29): start, library, compatibility check, planner, missing data, data management.
   Built in code into #tech; the studio's design tokens (styles.css) are reused, the module's own rules are in tech.css. */
import './tech.css';
import type { F, Family, MountId, Product, Result, Site, SpecKey, Status, Surface, Txt, Verdict, WindowType } from './types';
import { MOUNTS, SPEC_KEYS, SURFACES, WINDOWS, emptySite } from './types';
import { ACCESSORIES, CHANNEL, MISSING, field } from './library';
import { evaluate, rank, stackFor } from './engine';
import { products, productById, setField, history, exportJSON, importJSON, resetData } from './db';
import { sideSection, frontView, planView, hint } from './draw';
import { openReport } from './report';
import { tt, tx } from './i18n';
import { i18n } from '../i18n';
import { easy, easyStart } from './easy';
import { VIDEOS, bindVideos, videoCard, type VideoKind } from './videos';

type Tab = 'easy' | 'videos' | 'lib' | 'check' | 'plan' | 'missing' | 'admin';
const U = {
  tab: 'easy' as Tab, lib: 'stor-kasa-5010', libTab: 'ov', site: load('oba-tech-site', emptySite()) as Site, unit: 'mm' as 'mm' | 'cm',
  expert: false, // the professional tools' row (Teknik Kütüphane, Detaylı kontrol, …) is open
  scope: 'all', priority: 'none', compare: [] as string[], open: '' as string, planProduct: 'stor-kasa-5010', planView: 'side', project: '', client: '',
};
function load(k: string, d: any) { try { return { ...d, ...JSON.parse(localStorage.getItem(k) || '{}') }; } catch { return d; } }
const keep = () => { try { localStorage.setItem('oba-tech-site', JSON.stringify(U.site)); } catch { /* */ } };
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const FAM: Family[] = ['stor', 'zebra', 'plise', 'jaluzi', 'dikey'];
const badge = (s: Status) => `<span class="tbadge s-${s}">${tt('s_' + s)}</span>`;
const vchip = (v: Verdict) => `<span class="tverdict v-${v}">${tt('v_' + v)}</span>`;
const fmt = (f: F<any>) => f.v === null ? '—' : Array.isArray(f.v) ? (Array.isArray(f.v[0]) ? f.v.map((r: number[]) => `${r[0]}→${r[1]}`).join(', ') + ' mm' : f.v.join('–') + ' mm')
  : typeof f.v === 'boolean' ? (f.v ? '✓' : '✗') : typeof f.v === 'number' ? f.v + (/[A-Z]/.test('') ? '' : '') : esc(f.v);
const unitVal = (v: number | null) => v === null ? '' : U.unit === 'cm' ? String(Math.round(v) / 10) : String(Math.round(v));

let root: HTMLElement;
/* opened from the studio: its window size, mounting and blind family arrive here; values the studio does not know stay as they are */
export function techPreset(pre: { site?: Partial<Site>; scope?: string; tab?: Tab }) {
  if (pre.site) Object.assign(U.site, pre.site); if (pre.scope) U.scope = pre.scope; if (pre.tab) U.tab = pre.tab; if (U.tab === 'easy') easyStart(0); U.open = ''; keep(); if (root) draw();
}
export function mountTech(el: HTMLElement) { root = el; draw(); document.addEventListener('oba:lang', () => { if (!root.hidden) draw(); }); }

/* everyone sees two tabs (the easy check and the videos); the professional tools sit behind one "Uzman araçları" button
   (user, Aralık 2026: the technical side was hard to follow) */
const MAIN: Tab[] = ['easy', 'videos'], EXPERT: Tab[] = ['lib', 'check', 'plan', 'missing', 'admin'];
const TL: Record<Tab, string> = { easy: 'tabEasy', videos: 'tabVideos', lib: 'tabLib', check: 'tabCheck', plan: 'tabPlan', missing: 'tabMissing', admin: 'tabAdmin' };
function draw() {
  const pro = U.expert || EXPERT.includes(U.tab);
  root.innerHTML = `<header class="ttop"><div class="brand"><span class="mark" role="img" aria-label="Oba"></span><h1>${tt('techTitle')}</h1></div>
    <p class="lede">${tt(pro ? 'techLede' : 'techLedeEasy')}</p>
    <div class="topright"><button class="tback" id="tBack">← ${tt('backStudio')}</button>
    <div class="seg langseg" id="tLang"><button data-v="tr" aria-pressed="${i18n.lang === 'tr'}">TR</button><button data-v="en" aria-pressed="${i18n.lang === 'en'}">EN</button></div></div></header>
    <nav class="ttabs" role="tablist">${MAIN.map(k => `<button role="tab" data-tab="${k}" aria-selected="${U.tab === k}" class="tmaintab">${tt(TL[k])}</button>`).join('')}
      <button type="button" class="tpro" id="tPro" aria-expanded="${pro}">${tt('expertBtn')} <span aria-hidden="true">${pro ? '▴' : '▾'}</span></button></nav>
    ${pro ? `<nav class="ttabs tprotabs" role="tablist">${EXPERT.map(k => `<button role="tab" data-tab="${k}" aria-selected="${U.tab === k}">${tt(TL[k])}</button>`).join('')}</nav>` : ''}
    <main class="tmain" id="tMain"></main>
    <footer class="tfoot"><p>${tt('footShort')}</p><details><summary>${tt('footMore')}</summary><p>${tt('disclaimer')}</p><p class="tmuted">${tt('dataNote')}</p></details></footer>`;
  root.querySelector('#tBack')!.addEventListener('click', () => (window as any).obaShowStudio());
  root.querySelector('#tLang')!.addEventListener('click', ev => { const b = (ev.target as HTMLElement).closest('button'); if (b) (document.querySelector(`#lang [data-v="${b.dataset.v}"]`) as HTMLElement)?.click(); });
  root.querySelectorAll('.ttabs').forEach(n => n.addEventListener('click', ev => { const b = (ev.target as HTMLElement).closest<HTMLElement>('[data-tab]'); if (b) { U.tab = b.dataset.tab as Tab; if (MAIN.includes(U.tab)) U.expert = false; draw(); window.scrollTo(0, 0); } }));
  root.querySelector('#tPro')!.addEventListener('click', () => { U.expert = !pro; if (!U.expert && EXPERT.includes(U.tab)) U.tab = 'easy'; else if (U.expert && MAIN.includes(U.tab)) U.tab = 'lib'; draw(); });
  const main = root.querySelector<HTMLElement>('#tMain')!;
  ({ easy: easyTab, videos, lib, check, plan, missing, admin } as Record<Tab, (m: HTMLElement) => void>)[U.tab](main);
}

/* ── easy check (for everyone) and the video library ── */
function easyTab(m: HTMLElement) {
  easy(m, { site: U.site, scope: () => U.scope, setScope: v => { U.scope = v; }, results, fields: () => fieldsFor(U.site, U.scope === 'all' ? FAM : [U.scope as Family]),
    save: keep, redraw: draw, expert: id => { U.tab = 'check'; U.open = id; draw(); window.scrollTo(0, 0); },
    report: r => openReport({ site: U.site, results: r, project: U.project, client: U.client }) });
}
function videos(m: HTMLElement) {
  const K: VideoKind[] = ['montaj', 'urun', 'motor', 'aksesuar'];
  m.innerHTML = `<p class="ezlead">${tt('ez_videosP')}</p>${K.map(k => `<section class="tvids"><h2>${tt('vk_' + k)}</h2><div class="tytgrid">${VIDEOS.filter(v => v.kind === k).map(v => videoCard(v, esc(tx(v.title)))).join('')}</div></section>`).join('')}
    <p class="tmuted">${tt('ez_vidNote')} <a href="${CHANNEL}" target="_blank" rel="noopener">${tt('channel')}</a></p>`;
  bindVideos(m);
}

/* ── library ── */
function lib(m: HTMLElement) {
  const all = products(), p = productById(U.lib) ?? all[0];
  const list = FAM.map(f => `<div class="tfam"><h3>${tt('f_' + f)}</h3>${all.filter(q => q.productFamily === f).map(q => `<button data-p="${q.productId}" aria-pressed="${q.productId === p.productId}" class="${q.portfolio.v === true ? '' : 'pend'}">${esc(tx(q.productName))}${q.portfolio.v === true ? '' : ` <small>${tt('s_pending')}</small>`}</button>`).join('')}</div>`).join('');
  const tabs = ['ov', 'spec', 'mounting', 'clear', 'guide', 'drawings', 'warn', 'video', 'docs'];
  m.innerHTML = `<div class="tlib"><aside class="tlist">${list}<div class="tfam"><h3>${tt('accessories')}</h3>${ACCESSORIES.map(a => `<div class="tacc"><b>${esc(tx(a.name))}</b>${a.values.map(([k, f]) => `<span>${esc(tx(k))}: ${fmt(f)} mm ${badge(f.s)}</span>`).join('')}</div>`).join('')}</div></aside>
    <section class="tdetail"><h2>${esc(tx(p.productName))}</h2><div class="tsub">${badge(p.portfolio.s)} <span>${tt('portfolio')}${p.portfolio.note ? ' · ' + esc(p.portfolio.note) : ''}</span></div>
    <nav class="tsubtabs">${tabs.map(k => `<button data-lt="${k}" aria-selected="${U.libTab === k}">${tt(k)}</button>`).join('')}</nav><div class="tlt">${libTab(p)}</div></section></div>`;
  m.querySelector('.tlist')!.addEventListener('click', ev => { const b = (ev.target as HTMLElement).closest<HTMLElement>('[data-p]'); if (b) { U.lib = b.dataset.p!; draw(); } });
  bindVideos(m);
  m.querySelector('.tsubtabs')!.addEventListener('click', ev => { const b = (ev.target as HTMLElement).closest<HTMLElement>('[data-lt]'); if (b) { U.libTab = b.dataset.lt!; draw(); } });
}
function libTab(p: Product): string {
  switch (U.libTab) {
    case 'ov': return `<dl class="tdl"><dt>${tt('f_' + p.productFamily)}</dt><dd>${esc(tx(p.mechanismType))}</dd><dt>${tt('material')}</dt><dd>${esc(tx(p.material))}</dd>
      <dt>${tt('mech')}</dt><dd>${fmt(field(p, 'modelCode'))} ${badge(field(p, 'modelCode').s)}</dd></dl>${p.warnings.map(w => `<p class="twarn">${esc(tx(w))}</p>`).join('')}`;
    case 'spec': return `<table class="ttable"><tr><th>${tt('spec')}</th><th>${tt('value')}</th><th>${tt('status')}</th><th>${tt('source')} / ${tt('note')}</th></tr>${SPEC_KEYS.map(k => { const f = field(p, k);
      return `<tr class="${f.v === null ? 'tnull' : ''}"><td><code>${k}</code></td><td>${fmt(f)}</td><td>${badge(f.s)}</td><td>${esc(f.src ?? '')}${f.note ? `<br><small>${esc(f.note)}</small>` : ''}</td></tr>`; }).join('')}</table>`;
    case 'mounting': return `<table class="ttable"><tr><th>${tt('step3')}</th><th>${tt('value')}</th><th>${tt('status')}</th><th>${tt('note')}</th></tr>${MOUNTS.map(mt => { const f = p.mounts[mt] ?? { v: null, s: 'pending' as Status };
      return `<tr><td>${tt('m_' + mt)}</td><td>${f.v ? tt('p_' + f.v) : '—'}</td><td>${badge(f.s)}</td><td><small>${esc(f.note ?? '')}</small></td></tr>`; }).join('')}</table><p class="tmuted">${tt('clearNote')}</p>`;
    case 'clear': return `<table class="ttable"><tr><th></th><th>${tt('value')}</th><th>${tt('status')}</th></tr>
      <tr><td>${tt('planRecess')}</td><td>${fmt(p.planRecess)}</td><td>${badge(p.planRecess.s)}</td></tr><tr><td>${tt('planPocket')}</td><td>${fmt(p.planPocket)}</td><td>${badge(p.planPocket.s)}</td></tr>
      ${(['mechanismDepthMm', 'mechanismHeightMm', 'minimumRecessDepthMm', 'recommendedPocketWidthMm', 'recommendedPocketHeightMm', 'serviceClearanceMm', 'slatRotationEnvelope', 'stackHeightRules'] as SpecKey[]).map(k => `<tr><td><code>${k}</code></td><td>${fmt(field(p, k))}</td><td>${badge(field(p, k).s)}</td></tr>`).join('')}</table><p class="tmuted">${tt('clearNote')}</p>`;
    case 'guide': return `<ol class="tsteps">${[1, 2, 3, 4, 5, 6, 7, 8].map(i => `<li><b>${String(i).padStart(2, '0')} · ${tt('g' + i)}</b><span>${tt('g' + i + 'p')}</span></li>`).join('')}</ol><p class="tmuted">${tt('guideNote')}</p>`;
    case 'drawings': { const s: Site = { ...emptySite(), mount: 'wall', winW: 1400, winH: 1500 }; return `<div class="tdraws">${sideSection(s, p, null)}${frontView(s, p, null)}${planView(s, p, null)}</div>`; }
    case 'warn': return [...p.warnings, ...p.safety].map(w => `<p class="twarn">${esc(tx(w))}</p>`).join('') || '—';
    case 'video': {
      const own = VIDEOS.filter(v => v.products?.includes(p.productId) || (!v.products && v.family === p.productFamily && v.kind !== 'aksesuar'));
      return (own.length ? `<div class="tytgrid">${own.map(v => videoCard(v, esc(tx(v.title)))).join('')}</div>` : `<p>${tt('videoNone')}</p>`)
        + `<p class="tmuted">${tt('ez_vidNote')} ${p.videos[0]?.note ? esc(p.videos[0].note) : ''}</p><p><a href="${CHANNEL}" target="_blank" rel="noopener">${tt('channel')}</a></p>`;
    }
    case 'docs': return `<ul class="tsrc">${p.sources.map(s => `<li>${esc(s)}</li>`).join('') || '<li>—</li>'}</ul><p class="tmuted">${tt('dataNote')}</p>`;
  }
  return '';
}

/* ── measurement fields that matter for the choices made (spec §14) ── */
type MKey = keyof Site;
function fieldsFor(s: Site, fams: Family[]): MKey[] {
  const f: MKey[] = ['winW', 'winH'], inward = ['inward', 'tiltturn', 'balcony', 'french'].includes(s.window);
  if (s.mount === 'wall') f.push('wallAbove', 'recessD', 'handleProj', 'sillProj', 'radiatorProj');
  if (s.mount === 'ceiling') f.push('topClear', 'recessD', 'handleProj', 'sillProj');
  if (s.mount === 'recess' || s.mount === 'frame') f.push('recessW', 'recessH', 'recessD', 'handleProj', 'topClear');
  if (s.mount === 'concealed') f.push('pocketW', 'pocketH', 'pocketL');
  if (s.mount === 'bead') f.push('beadD', 'beadW', 'handleProj');
  if (s.mount === 'sash' || s.mount === 'nodrill') f.push('handleProj');
  if (inward && s.mount === 'concealed') f.push('topClear');
  if (['balcony', 'slidingdoor', 'french'].includes(s.window) && fams.includes('dikey')) f.push('doorW');
  if (['floorceiling', 'showcase'].includes(s.window)) f.push('ceilingH');
  return [...new Set(f)];
}
function measureInputs(keys: MKey[]): string {
  return `<div class="tunit seg"><button data-unit="mm" aria-pressed="${U.unit === 'mm'}">mm</button><button data-unit="cm" aria-pressed="${U.unit === 'cm'}">cm</button></div>
    <div class="tfields">${keys.map(k => { const v = U.site[k] as number | null, unk = v === null;
      const h = hint(k as string);
      return `<label class="tfield${h ? ' hashint' : ''}">${h}<span>${tt('me_' + (k as string))}</span><span class="tin"><input type="number" inputmode="decimal" data-m="${k as string}" value="${unitVal(v)}" ${unk ? 'placeholder="?"' : ''} min="0"><em>${U.unit}</em></span>
      <span class="tunk"><input type="checkbox" data-unk="${k as string}" ${unk ? 'checked' : ''}> ${tt('unknownBox')}</span></label>`; }).join('')}</div>
    <p class="tmuted">${tt('measureTip')}</p>`;
}
function bindMeasures(m: HTMLElement, after: () => void) {
  m.querySelectorAll<HTMLInputElement>('input[data-m]').forEach(inp => inp.addEventListener('input', () => {
    const k = inp.dataset.m as MKey, n = inp.value === '' ? null : +inp.value * (U.unit === 'cm' ? 10 : 1);
    (U.site as any)[k] = n !== null && isFinite(n) ? n : null; const u = m.querySelector<HTMLInputElement>(`[data-unk="${k as string}"]`); if (u) u.checked = n === null; keep(); after();
  }));
  m.querySelectorAll<HTMLInputElement>('input[data-unk]').forEach(cb => cb.addEventListener('change', () => { if (cb.checked) { (U.site as any)[cb.dataset.unk!] = null; const i = m.querySelector<HTMLInputElement>(`[data-m="${cb.dataset.unk}"]`); if (i) i.value = ''; keep(); after(); } }));
  m.querySelectorAll<HTMLElement>('[data-unit]').forEach(b => b.addEventListener('click', () => { U.unit = b.dataset.unit as 'mm' | 'cm'; draw(); }));
}
const choiceRow = (name: string, opts: string[], cur: string, label: (o: string) => string) => `<div class="tchoices" data-choice="${name}">${opts.map(o => `<button data-v="${o}" aria-pressed="${o === cur}">${label(o)}</button>`).join('')}</div>`;
function bindChoices(m: HTMLElement, after: () => void) {
  m.querySelectorAll<HTMLElement>('[data-choice]').forEach(g => g.addEventListener('click', ev => { const b = (ev.target as HTMLElement).closest<HTMLElement>('button[data-v]'); if (!b) return;
    const k = g.dataset.choice!, v = b.dataset.v!;
    if (k === 'scope') U.scope = v; else if (k === 'priority') U.priority = v; else if (k === 'motor') U.site.motor = v === '1'; else (U.site as any)[k] = v;
    keep(); after(); }));
}

/* results for the current site, with the user's priority as a tie-break (never above a better verdict) */
function results(): Result[] {
  const all = products().filter(p => p.portfolio.v === true || U.scope !== 'all');
  const scope = U.scope === 'all' ? all : all.filter(p => p.productFamily === U.scope);
  const R = scope.map(p => evaluate(p, U.site, products().filter(q => q.portfolio.v === true)));
  const pri = (p: Product): number => {
    switch (U.priority) {
      case 'compact': return (field(p, 'mechanismDepthMm').v as number) ?? (p.planRecess.v ? p.planRecess.v[0] : 999);
      case 'opening': return p.productFamily === 'plise' ? 0 : 1;
      case 'blackout': return p.productFamily === 'stor' || p.productId === 'duet' ? 0 : 1;
      case 'concealed': return p.mounts.concealed?.v === 'ok' ? 0 : 1;
      case 'minimal': return ['plise', 'stor'].includes(p.productFamily) ? 0 : 1;
      case 'motor': return p.specs.motorCompatibility?.v ? 0 : 1;
      case 'door': return p.productFamily === 'dikey' ? 1 : 0;
      case 'wide': return p.productFamily === 'dikey' || p.productFamily === 'stor' ? 0 : 1;
    }
    return 0;
  };
  return R.sort((a, b) => rank(a.verdict) - rank(b.verdict) || pri(a.product) - pri(b.product));
}
function resultCard(r: Result): string {
  const id = r.product.productId, main = r.checks.find(c => c.state === 'fail') ?? r.checks.find(c => c.state === 'unknown') ?? r.checks.find(c => c.state === 'cond');
  const open = U.open === id;
  return `<article class="tres v-${r.verdict}"><header data-open="${id}">${vchip(r.verdict)}<b>${esc(tx(r.product.productName))}</b><span class="tmuted">${tt('m_' + r.mount)}</span>
    <label class="tcmp"><input type="checkbox" data-cmp="${id}" ${U.compare.includes(id) ? 'checked' : ''}> ${tt('compareSel')}</label></header>
    ${main ? `<p>${esc(tx(main.msg))}</p>` : ''}${open ? checkTable(r) : ''}</article>`;
}
function checkTable(r: Result): string {
  return `<div class="tscroll"><table class="ttable tchecks"><tr><th>${tt('checks')}</th><th>${tt('status')}</th><th>${tt('have')}</th><th>${tt('need')}</th><th>${tt('gap')}</th><th>${tt('basis')}</th></tr>
    ${r.checks.map(c => `<tr class="c-${c.state}"><td>${esc(tx(c.msg))}</td><td>${tt('c_' + c.state)}</td><td>${c.have ?? '—'}</td><td>${c.need ?? '—'}</td><td>${typeof c.have === 'number' && typeof c.need === 'number' && c.state === 'fail' ? Math.round(c.need - c.have) + ' mm' : '—'}</td><td>${c.basis ? badge(c.basis) : ''}</td></tr>`).join('')}</table></div>
    ${r.alternatives.length ? `<h4 class="talth">${tt('alternatives')}</h4><ul class="talts">${r.alternatives.map(a => `<li>${vchip(a.verdict)} <span>${esc(tx(a.product.productName))} <small>${tt('m_' + a.mount)}</small></span></li>`).join('')}</ul>` : ''}`;
}

/* ── compatibility check (8 steps) ── */
function check(m: HTMLElement) {
  const s = U.site, fams: Family[] = U.scope === 'all' ? FAM : [U.scope as Family], R = results();
  m.innerHTML = `<div class="twiz">
    <section class="tstep"><h2><i>1</i>${tt('step1')}</h2>${choiceRow('window', WINDOWS, s.window, o => tt('w_' + o))}</section>
    <section class="tstep"><h2><i>2</i>${tt('step2')}</h2><h4>${tt('surface')}</h4>${choiceRow('surface', SURFACES, s.surface, o => tt('sf_' + o))}
      <h4>${tt('motor')}</h4>${choiceRow('motor', ['0', '1'], s.motor ? '1' : '0', o => o === '1' ? '✓' : '✗')}
      ${['balcony', 'slidingdoor', 'french'].includes(s.window) ? `<h4>${tt('stackSide')}</h4>${choiceRow('stackSide', ['left', 'right', 'both', 'centre'], s.stackSide, o => tt('stack_' + o))}` : ''}</section>
    <section class="tstep"><h2><i>3</i>${tt('step3')}</h2>${choiceRow('mount', MOUNTS, s.mount, o => tt('m_' + o))}</section>
    <section class="tstep"><h2><i>4</i>${tt('step4')}</h2>${measureInputs(fieldsFor(s, fams))}</section>
    <section class="tstep"><h2><i>5</i>${tt('step5')}</h2>${choiceRow('scope', ['all', ...FAM], U.scope, o => o === 'all' ? tt('allProducts') : tt('f_' + o))}
      <h4>${tt('priority')}</h4>${choiceRow('priority', ['none', 'compact', 'opening', 'wide', 'blackout', 'concealed', 'minimal', 'motor', 'door'], U.priority, o => tt('pr_' + o))}</section>
    <section class="tstep"><h2><i>6</i>${tt('step6')}</h2><div class="tresults">${R.map(resultCard).join('')}</div></section>
    <section class="tstep"><h2><i>7</i>${tt('step7')}</h2>${compareTable(R)}</section>
    <section class="tstep"><h2><i>8</i>${tt('step8')}</h2><div class="treport"><label>${tt('project')} <input id="tProj" value="${esc(U.project)}"></label><label>${tt('client')} <input id="tClient" value="${esc(U.client)}"></label>
      <button class="tbtn" id="tRep">${tt('report')}</button><span class="tmuted">${tt('reportHint')}</span></div></section></div>`;
  bindChoices(m, () => draw()); bindMeasures(m, () => refreshResults(m));
  bindResults(m);
  m.querySelector('#tRep')!.addEventListener('click', () => { U.project = (m.querySelector('#tProj') as HTMLInputElement).value; U.client = (m.querySelector('#tClient') as HTMLInputElement).value;
    openReport({ site: U.site, results: R.filter(r => U.compare.length ? U.compare.includes(r.product.productId) : true).slice(0, 6), project: U.project, client: U.client }); });
}
function refreshResults(m: HTMLElement) { const R = results(); const box = m.querySelector('.tresults'); if (box) box.innerHTML = R.map(resultCard).join(''); const c = m.querySelectorAll('.tstep')[6]; if (c) c.innerHTML = `<h2><i>7</i>${tt('step7')}</h2>${compareTable(R)}`; }
function bindResults(m: HTMLElement) {
  m.addEventListener('click', ev => {
    const cb = (ev.target as HTMLElement).closest<HTMLInputElement>('input[data-cmp]');
    if (cb) { const id = cb.dataset.cmp!; U.compare = cb.checked ? [...new Set([...U.compare, id])].slice(-4) : U.compare.filter(x => x !== id); refreshResults(m); return; }
    const h = (ev.target as HTMLElement).closest<HTMLElement>('[data-open]'); if (h && !(ev.target as HTMLElement).closest('label')) { U.open = U.open === h.dataset.open ? '' : h.dataset.open!; refreshResults(m); }
  });
}
/* comparison: what the data says per product, qualitative rows marked as general information */
const GENERAL: Record<Family, Record<string, Txt>> = {
  stor: { light: { tr: 'Kumaşa göre (tül → blackout)', en: 'By fabric (sheer → blackout)' }, blackout: { tr: 'Blackout kumaş + kasa/kılavuz ile yüksek', en: 'High with blackout fabric + cassette/guides' }, care: { tr: 'Silinebilir / fırçalanır', en: 'Wipe / brush' } },
  zebra: { light: { tr: 'Şerit hizasıyla ayarlanır', en: 'Set by stripe alignment' }, blackout: { tr: 'Sınırlı', en: 'Limited' }, care: { tr: 'Fırçalanır', en: 'Brush' } },
  plise: { light: { tr: 'Üstten / alttan açılır', en: 'Top-down / bottom-up' }, blackout: { tr: 'Petek blackout ile yüksek', en: 'High with blackout honeycomb' }, care: { tr: 'Hassas', en: 'Delicate' } },
  jaluzi: { light: { tr: 'Lamel açısıyla yönlendirilir', en: 'Steered by slat angle' }, blackout: { tr: 'Sınırlı (lamel arası)', en: 'Limited (between slats)' }, care: { tr: 'Lamel lamel silinir', en: 'Wipe slat by slat' } },
  dikey: { light: { tr: 'Lamel açısıyla, yana toplanır', en: 'By louver angle, stacks aside' }, blackout: { tr: 'Sınırlı', en: 'Limited' }, care: { tr: 'Lamel lamel silinir', en: 'Wipe louver by louver' } },
};
function compareTable(R: Result[]): string {
  const sel = R.filter(r => U.compare.includes(r.product.productId)); if (!sel.length) return `<p class="tmuted">${tt('compareSel')}</p>`;
  const row = (lbl: string, f: (r: Result) => string) => `<tr><th>${lbl}</th>${sel.map(r => `<td>${f(r)}</td>`).join('')}</tr>`;
  const st = (r: Result, id: string) => { const c = r.checks.find(c => c.id === id); return c ? tt('c_' + c.state) : '—'; };
  return `<div class="tscroll"><table class="ttable tcompare"><tr><th></th>${sel.map(r => `<th>${esc(tx(r.product.productName))}</th>`).join('')}</tr>
    ${row(tt('step6'), r => vchip(r.verdict))}${row(tt('planRecess'), r => fmt(r.product.planRecess) + ' ' + badge(r.product.planRecess.s))}
    ${row(tt('planPocket'), r => fmt(r.product.planPocket) + ' ' + badge(r.product.planPocket.s))}${row('mechanismDepthMm', r => fmt(field(r.product, 'mechanismDepthMm')) + ' ' + badge(field(r.product, 'mechanismDepthMm').s))}
    ${row(tt('w_inward'), r => st(r, 'opening'))}${row(tt('me_handleProj'), r => st(r, 'handle') !== '—' ? st(r, 'handle') : st(r, 'recessD'))}
    ${row(i18n.lang === 'en' ? 'Light control (general)' : 'Işık kontrolü (genel bilgi)', r => esc(tx(GENERAL[r.product.productFamily].light)))}
    ${row(i18n.lang === 'en' ? 'Blackout potential (general)' : 'Karartma potansiyeli (genel bilgi)', r => esc(tx(GENERAL[r.product.productFamily].blackout)))}
    ${row(i18n.lang === 'en' ? 'Care (general)' : 'Bakım (genel bilgi)', r => esc(tx(GENERAL[r.product.productFamily].care)))}
    ${row('moistureResistance', r => fmt(field(r.product, 'moistureResistance')) + ' ' + badge(field(r.product, 'moistureResistance').s))}
    ${row(tt('motor'), r => r.product.specs.motorCompatibility?.v ? '✓' : '—')}
    ${row(i18n.lang === 'en' ? 'Open data points' : 'Açık veri sayısı', r => String(r.checks.filter(c => c.state === 'unknown').length))}</table></div>`;
}

/* ── installation planner: inputs | live drawing | results ── */
function plan(m: HTMLElement) {
  const all = products(), s = U.site, p = productById(U.planProduct) ?? all[0];
  m.innerHTML = `<p class="tmuted">${tt('live')}</p><div class="tplanner"><aside class="tpl-in">
      <h4>${tt('product')}</h4><select id="tPP">${FAM.map(f => `<optgroup label="${tt('f_' + f)}">${all.filter(q => q.productFamily === f).map(q => `<option value="${q.productId}" ${q.productId === p.productId ? 'selected' : ''}>${esc(tx(q.productName))}${q.portfolio.v === true ? '' : ' · ' + tt('s_pending')}</option>`).join('')}</optgroup>`).join('')}</select>
      <h4>${tt('step1')}</h4><select id="tPW">${WINDOWS.map(w => `<option value="${w}" ${w === s.window ? 'selected' : ''}>${tt('w_' + w)}</option>`).join('')}</select>
      <h4>${tt('step3')}</h4><select id="tPM">${MOUNTS.map(o => `<option value="${o}" ${o === s.mount ? 'selected' : ''}>${tt('m_' + o)}</option>`).join('')}</select>
      <h4>${tt('surface')}</h4><select id="tPS">${SURFACES.map(o => `<option value="${o}" ${o === s.surface ? 'selected' : ''}>${tt('sf_' + o)}</option>`).join('')}</select>
      <h4>${tt('step4')}</h4>${measureInputs(fieldsFor(s, [p.productFamily]))}</aside>
    <section class="tpl-draw"><nav class="tsubtabs">${['side', 'front', 'plan'].map(v => `<button data-pv="${v}" aria-selected="${U.planView === v}">${tt(v)}</button>`).join('')}<button id="tZoom" title="+">⤢</button></nav><div class="tcanvas" id="tCanvas"></div></section>
    <aside class="tpl-res" id="tRes"></aside></div>`;
  const redraw = () => {
    const pp = productById(U.planProduct) ?? all[0], r = evaluate(pp, U.site, all.filter(q => q.portfolio.v === true));
    (m.querySelector('#tCanvas') as HTMLElement).innerHTML = U.planView === 'front' ? frontView(U.site, pp, r) : U.planView === 'plan' ? planView(U.site, pp, r) : sideSection(U.site, pp, r);
    (m.querySelector('#tRes') as HTMLElement).innerHTML = `${vchip(r.verdict)}<h3>${esc(tx(pp.productName))}</h3>${checkTable(r)}${[...pp.warnings, ...pp.safety].map(w => `<p class="twarn">${esc(tx(w))}</p>`).join('')}
      <button class="tbtn" id="tPRep">${tt('report')}</button>`;
    m.querySelector('#tPRep')!.addEventListener('click', () => openReport({ site: U.site, results: [r], project: U.project, client: U.client }));
  };
  const sel = (id: string, f: (v: string) => void) => m.querySelector<HTMLSelectElement>(id)!.addEventListener('change', e => { f((e.target as HTMLSelectElement).value); keep(); draw(); });
  sel('#tPP', v => U.planProduct = v); sel('#tPW', v => U.site.window = v as WindowType); sel('#tPM', v => U.site.mount = v as MountId); sel('#tPS', v => U.site.surface = v as Surface);
  m.querySelector('.tpl-draw .tsubtabs')!.addEventListener('click', ev => { const b = (ev.target as HTMLElement).closest<HTMLElement>('[data-pv]'); if (b) { U.planView = b.dataset.pv!; draw(); } });
  m.querySelector('#tZoom')!.addEventListener('click', () => m.querySelector('.tpl-draw')!.classList.toggle('big'));
  bindMeasures(m, redraw); redraw();
}

/* ── missing technical data ── */
function missing(m: HTMLElement) {
  const CRIT: SpecKey[] = ['modelCode', 'mechanismDepthMm', 'mechanismHeightMm', 'minimumRecessDepthMm', 'maximumWidthMm', 'maximumHeightMm', 'maximumWeightKg', 'bracketPartCode', 'bracketLoadCapacity', 'tubeDiameterMm', 'serviceClearanceMm'];
  const act = products().filter(p => p.portfolio.v === true);
  m.innerHTML = `<section class="tpanel"><h2>${tt('missingTitle')}</h2><ul class="tmiss">${MISSING.map(x => `<li>${esc(tx(x))}</li>`).join('')}</ul></section>
    <section class="tpanel"><h2>${tt('missingAuto')}</h2><div class="tscroll"><table class="ttable"><tr><th>${tt('product')}</th>${CRIT.map(k => `<th><code>${k}</code></th>`).join('')}</tr>
    ${act.map(p => `<tr><td>${esc(tx(p.productName))}</td>${CRIT.map(k => { const f = field(p, k); return `<td class="${f.v === null ? 'tnull' : ''}">${f.v === null ? '—' : fmt(f)}</td>`; }).join('')}</tr>`).join('')}</table></div></section>`;
}

/* ── data management ── */
function admin(m: HTMLElement) {
  const all = products(), p = productById(U.lib) ?? all[0], ST: Status[] = ['oba', 'video', 'industry', 'prelim', 'calc', 'pending'];
  m.innerHTML = `<p class="tmuted">${tt('adminNote')}</p><div class="tadmin-top"><select id="tAP">${all.map(q => `<option value="${q.productId}" ${q.productId === p.productId ? 'selected' : ''}>${esc(tx(q.productName))}</option>`).join('')}</select>
    <button class="tbtn" id="tExp">${tt('exportJ')}</button><label class="tbtn ghost">${tt('importJ')}<input type="file" id="tImp" accept="application/json" hidden></label><button class="tbtn ghost" id="tRst">${tt('reset')}</button></div>
    <div class="tscroll"><table class="ttable tedit"><tr><th>${tt('spec')}</th><th>${tt('value')}</th><th>${tt('status')}</th><th>${tt('source')}</th><th>${tt('note')}</th><th>${tt('date')}</th></tr>
    ${(['portfolio', ...SPEC_KEYS] as (SpecKey | 'portfolio')[]).map(k => { const f: F<any> = k === 'portfolio' ? p.portfolio : field(p, k);
      return `<tr data-k="${k}"><td><code>${k}</code></td><td><input data-f="v" value="${esc(f.v === null ? '' : typeof f.v === 'object' ? JSON.stringify(f.v) : f.v)}"></td>
      <td><select data-f="s">${ST.map(x => `<option value="${x}" ${x === f.s ? 'selected' : ''}>${tt('s_' + x)}</option>`).join('')}</select></td><td><input data-f="src" value="${esc(f.src ?? '')}"></td><td><input data-f="note" value="${esc(f.note ?? '')}"></td><td><small>${esc(f.date ?? '')}</small></td></tr>`; }).join('')}</table></div>
    <button class="tbtn" id="tSave">${tt('save')}</button> <span id="tSaved" class="tmuted"></span>
    <section class="tpanel"><h3>${tt('history')}</h3><ul class="thist">${history().slice(0, 30).map(h => `<li><small>${esc(h.date.slice(0, 16).replace('T', ' '))}</small> <b>${esc(h.productId)}</b> <code>${esc(h.key)}</code>: ${esc(JSON.stringify(h.from?.v ?? null))} → ${esc(JSON.stringify(h.to.v))} (${tt('s_' + h.to.s)})</li>`).join('') || '<li>—</li>'}</ul></section>`;
  m.querySelector('#tAP')!.addEventListener('change', e => { U.lib = (e.target as HTMLSelectElement).value; draw(); });
  m.querySelector('#tSave')!.addEventListener('click', () => {
    m.querySelectorAll<HTMLTableRowElement>('tr[data-k]').forEach(tr => {
      const g = (f: string) => (tr.querySelector(`[data-f="${f}"]`) as HTMLInputElement).value.trim(), raw = g('v');
      let v: any = raw === '' ? null : raw; if (raw !== '' && /^[-\d.]+$/.test(raw)) v = +raw; else if (/^[\[{]/.test(raw)) { try { v = JSON.parse(raw); } catch { /* keep text */ } } else if (raw === 'true' || raw === 'false') v = raw === 'true';
      const k = tr.dataset.k as SpecKey | 'portfolio', cur = k === 'portfolio' ? p.portfolio : field(p, k);
      const nf: F<any> = { v, s: g('s') as Status, src: g('src') || undefined, note: g('note') || undefined, date: cur.date };
      if (JSON.stringify([cur.v, cur.s, cur.src ?? undefined, cur.note ?? undefined]) !== JSON.stringify([nf.v, nf.s, nf.src, nf.note])) setField(p.productId, k, { ...nf, date: new Date().toISOString().slice(0, 10) });
    });
    draw(); (root.querySelector('#tSaved') as HTMLElement).textContent = tt('saved');
  });
  m.querySelector('#tExp')!.addEventListener('click', () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([exportJSON()], { type: 'application/json' })); a.download = 'oba-teknik-veri.json'; a.click(); });
  m.querySelector('#tImp')!.addEventListener('change', async e => { const f = (e.target as HTMLInputElement).files?.[0]; if (!f) return; importJSON(await f.text()); draw(); });
  m.querySelector('#tRst')!.addEventListener('click', () => { if (confirm(tt('reset') + '?')) { resetData(); draw(); } });
}
export { stackFor };
