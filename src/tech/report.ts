/* Printable technical report (spec §25): a self-contained page opened in a new window; the browser's print dialog saves it as PDF.
   Everything in it comes from the same site + engine results the screen shows, with each value's verification status. */
import type { Result, Site, Status } from './types';
import { field } from './library';
import { sideSection, frontView, planView } from './draw';
import { tt, tx } from './i18n';
import { i18n } from '../i18n';
import css from './tech.css?inline';

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const badge = (s: Status) => `<span class="tbadge s-${s}">${tt('s_' + s)}</span>`;
const MEAS: (keyof Site)[] = ['winW', 'winH', 'topClear', 'wallAbove', 'ceilingH', 'floorToSill', 'recessW', 'recessH', 'recessD', 'handleProj', 'sillProj', 'radiatorProj', 'radiatorH', 'beadD', 'beadW', 'pocketW', 'pocketH', 'pocketL', 'doorW'];

export function openReport(o: { site: Site; results: Result[]; project: string; client: string }) {
  const s = o.site, en = i18n.lang === 'en', date = new Date().toLocaleDateString(en ? 'en-GB' : 'tr-TR');
  const unknown = MEAS.filter(k => s[k] === null).map(k => tt('me_' + (k as string)));
  const body = `<header class="rhead"><img src="${location.origin}${import.meta.env.BASE_URL}logo-oba-mavi.png" alt="Oba" height="36"><div><h1>${tt('techTitle')} — ${en ? 'Technical report' : 'Teknik rapor'}</h1>
    <p>${esc(o.project) || '—'} · ${esc(o.client) || '—'} · ${date}</p></div></header>
    <p class="rwarn">${tt('disclaimer')}</p>
    <h2>${en ? 'Site' : 'Mekân'}</h2><table class="ttable"><tr><th>${tt('step1')}</th><td>${tt('w_' + s.window)}</td><th>${tt('step3')}</th><td>${tt('m_' + s.mount)}</td></tr>
    <tr><th>${tt('surface')}</th><td>${tt('sf_' + s.surface)}</td><th>${tt('motor')}</th><td>${s.motor ? '✓' : '✗'}</td></tr></table>
    <table class="ttable"><tr><th>${en ? 'Measurement' : 'Ölçü'}</th><th>mm</th></tr>${MEAS.filter(k => s[k] !== null).map(k => `<tr><td>${tt('me_' + (k as string))}</td><td>${s[k]}</td></tr>`).join('')}</table>
    ${unknown.length ? `<p class="tmuted"><b>${en ? 'Not measured (treated as unknown, never as zero)' : 'Ölçülmedi (bilinmiyor sayıldı, sıfır değil)'}:</b> ${unknown.map(esc).join(', ')}</p>` : ''}
    ${o.results.map(r => `<section class="rres"><h2>${esc(tx(r.product.productName))} · ${tt('m_' + r.mount)} <span class="tverdict v-${r.verdict}">${tt('v_' + r.verdict)}</span></h2>
      <div class="tdraws">${sideSection(s, r.product, r)}${frontView(s, r.product, r)}${planView(s, r.product, r)}</div>
      <table class="ttable tchecks"><tr><th>${tt('checks')}</th><th>${tt('status')}</th><th>${tt('have')}</th><th>${tt('need')}</th><th>${tt('basis')}</th></tr>
      ${r.checks.map(c => `<tr class="c-${c.state}"><td>${esc(tx(c.msg))}</td><td>${tt('c_' + c.state)}</td><td>${c.have ?? '—'}</td><td>${c.need ?? '—'}</td><td>${c.basis ? badge(c.basis) : ''}</td></tr>`).join('')}</table>
      ${r.alternatives.length ? `<p><b>${tt('alternatives')}:</b> ${r.alternatives.map(a => `${esc(tx(a.product.productName))} (${tt('m_' + a.mount)}, ${tt('v_' + a.verdict)})`).join('; ')}</p>` : ''}
      ${[...r.product.warnings, ...r.product.safety].map(w => `<p class="twarn">${esc(tx(w))}</p>`).join('')}
      <p class="tmuted"><b>${en ? 'Key values' : 'Temel değerler'}:</b> mechanismDepthMm ${field(r.product, 'mechanismDepthMm').v ?? '—'} ${badge(field(r.product, 'mechanismDepthMm').s)} ·
        mechanismHeightMm ${field(r.product, 'mechanismHeightMm').v ?? '—'} ${badge(field(r.product, 'mechanismHeightMm').s)} · ${tt('planRecess')} ${r.product.planRecess.v?.join('–') ?? '—'} ${badge(r.product.planRecess.s)}</p>
      <p class="tmuted"><b>${tt('source')}:</b> ${r.product.sources.map(esc).join(' · ') || '—'} · data v${r.product.dataVersion} · ${esc(r.product.lastVerificationDate ?? '—')}</p></section>`).join('')}
    <footer><p>${tt('dataNote')}</p><p>${tt('clearNote')}</p><p>${tt('disclaimer')}</p></footer>`;
  const w = window.open('', '_blank'); if (!w) { alert(en ? 'Allow pop-ups to open the report.' : 'Raporu açmak için açılır pencerelere izin verin.'); return; }
  w.document.write(`<!doctype html><html lang="${i18n.lang}"><head><meta charset="utf-8"><title>OBA ${tt('techTitle')} ${esc(o.project)}</title>
    <style>${css}
    body{font:13px/1.45 "Geist","Segoe UI",system-ui,sans-serif;color:#202327;background:#fff;margin:24px auto;max-width:980px;padding:0 16px}
    .rhead{display:flex;gap:16px;align-items:center;border-bottom:2px solid #1d3f8f;padding-bottom:10px} .rhead h1{margin:0;font-size:20px} .rhead p{margin:2px 0 0;color:#62676d}
    h2{font-size:15px;margin:20px 0 8px} .rwarn{background:#fff4e0;border:1px solid #e8c27a;padding:8px 10px;border-radius:8px}
    .rres{break-inside:avoid-page;border-top:1px solid #d6d4cf;margin-top:16px} footer{margin-top:24px;color:#62676d;font-size:11.5px;border-top:1px solid #d6d4cf}
    .rbar{position:sticky;top:0;background:#fff;padding:8px 0;text-align:right} @media print{.rbar{display:none} body{margin:0}}</style></head>
    <body class="tech-report"><div class="rbar"><button onclick="print()">${en ? 'Print / save as PDF' : 'Yazdır / PDF kaydet'}</button></div>${body}</body></html>`);
  w.document.close();
}
