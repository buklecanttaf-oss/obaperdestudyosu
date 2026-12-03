/* Digital catalogues: an index of all of them and one page per catalogue, built from the studio's data (catalog/data.ts says
   which). The same page prints as the catalogue's PDF (catalog.css @media print; scripts/make-catalog-pdfs.mjs). */
import './catalog.css';
import type * as THREE from 'three';
import { CATALOGS, catalogById, coverOf, pdfOf, exampleColor, exampleOf, type Catalog, type Txt } from './data';
import { SERIES, type Series } from '../data/catalog';
import { CASSETTES, DUAL_CASSETTE, BOTTOM_BARS, MECH_COLORS, VALANCES, VALANCE, VALANCE_COLORS, SIDE_CAPS, SIDE_CAP_COLORS, TAPE_COLORS, CONTACT_EMAIL, type Cassette } from '../data/options';
import { cassetteShape, valanceShape, capShape } from '../render/profiles';
import { i18n, t, tv, mname } from '../i18n';

const BASE = import.meta.env.BASE_URL;
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const x = (o: Txt) => (i18n.lang === 'en' ? o.en : o.tr);
const L = (tr: string, en: string) => (i18n.lang === 'en' ? en : tr);
const seriesOf = (c: Catalog) => SERIES.map((s, i) => ({ s, i })).filter(({ s }) => c.cats?.includes(s.cat));
const rgb = (c: number[]) => `rgb(${c.join(',')})`;
const mc = (id: string) => MECH_COLORS.find(m => m.id === id)!;

let root: HTMLElement, onTry: (pick: { series: number; color: number }) => void, onBack: () => void;
export function mountCatalog(el: HTMLElement, tryIt: typeof onTry, back: () => void) {
  root = el; onTry = tryIt; onBack = back;
  document.addEventListener('oba:lang', () => { if (!root.hidden) show(current); });
  root.addEventListener('click', click);
}
let current = '';
export function show(id: string) {
  current = id; const c = id ? catalogById(id) : null;
  root.innerHTML = c ? page(c) : index();
  root.querySelector('#kTop')?.scrollIntoView();
}

/* ── index ── */
function counts(c: Catalog) {
  if (c.kind === 'rail') return { a: CASSETTES.length + 1 + BOTTOM_BARS.length, b: MECH_COLORS.length, la: L('profil', 'profiles') };
  if (c.kind === 'ada') return { a: VALANCES.length + SIDE_CAPS.length, b: VALANCE_COLORS.length, la: L('model', 'models') };
  if (c.kind === 'tape') return { a: 0, b: TAPE_COLORS.length, la: '' };
  const S = seriesOf(c); return { a: S.length, b: S.reduce((n, { s }) => n + s.colors.length, 0), la: L('seri', 'series') };
}
function index() {
  return `<div class="ktop" id="kTop"><button type="button" class="kback" data-back>← ${t('nav_studio')}</button></div>
  <header class="khero"><p class="kkick">OBA Perdesan · ${new Date().getFullYear()}</p><h1>${L('Dijital Kataloglar', 'Digital Catalogues')}</h1>
    <p>${L('Bütün ürün gruplarımız, gerçek renk taramaları ve teknik değerleriyle. Her kataloğu sayfada inceleyin, PDF olarak indirin ya da bir rengi doğrudan stüdyoda deneyin.',
      'All our product groups, with real colour scans and technical values. Browse each catalogue here, download it as a PDF, or try a colour straight in the studio.')}</p></header>
  <div class="kgrid">${CATALOGS.map(c => { const n = counts(c);
    return `<article class="kcard"><a href="#katalog/${c.id}" class="kcov"><img src="${BASE}${coverOf(c)}" alt="" loading="lazy" width="800" height="600"></a>
      <div class="kcbody"><p class="kkick">${esc(x(c.kicker))}</p><h2><a href="#katalog/${c.id}">${esc(x(c.title))}</a></h2>
      <p class="kmeta">${n.a ? `${n.a} ${n.la} · ` : ''}${n.b} ${L('renk', 'colours')}</p>
      <div class="kcact"><a class="kbtn" href="#katalog/${c.id}">${L('Kataloğu aç', 'Open')}</a><a class="kbtn ghost" href="${BASE}${pdfOf(c, i18n.lang)}" download>PDF</a></div></div></article>`; }).join('')}
</div>
  ${foot(null)}`;
}

/* ── one catalogue ── */
function page(c: Catalog) {
  const n = counts(c), i = CATALOGS.indexOf(c), prev = CATALOGS[(i + CATALOGS.length - 1) % CATALOGS.length], next = CATALOGS[(i + 1) % CATALOGS.length];
  const S = seriesOf(c);
  const body = c.kind === 'rail' ? rail() : c.kind === 'ada' ? ada() : c.kind === 'tape' ? tapes() : S.map(({ s, i }) => series(s, i, c)).join('');
  return `<div class="ktop" id="kTop"><button type="button" class="kback" data-back>← ${t('nav_studio')}</button><a href="#katalog" class="kcrumb">${L('Tüm kataloglar', 'All catalogues')}</a>
    <a class="kbtn" href="${BASE}${pdfOf(c, i18n.lang)}" download>${L('PDF indir', 'Download PDF')}</a></div>
  <section class="kcover"><div class="kctext"><img class="klogo" src="${BASE}logo-oba-mavi.png" alt="Oba" height="40"><p class="kkick">${esc(x(c.kicker))}</p><h1>${esc(x(c.title))}</h1>
      <p class="klede">${esc(x(c.lede))}</p>
      <dl class="kfacts">${n.a ? `<div><dt>${n.la}</dt><dd>${n.a}</dd></div>` : ''}<div><dt>${L('renk', 'colours')}</dt><dd>${n.b}</dd></div>${facts(c)}</dl></div>
    <figure class="kcimg"><img src="${BASE}${coverOf(c)}" alt="" width="1200" height="900"></figure></section>
  ${S.length > 1 ? `<nav class="kjump">${S.map(({ s }) => `<a href="#k-${s.k}" data-jump="k-${s.k}">${esc(tv(s.name))}</a>`).join('')}</nav>` : ''}
  <div class="kbody">${body}</div>
  <nav class="kpn"><a href="#katalog/${prev.id}">← ${esc(x(prev.title))}</a><a href="#katalog/${next.id}">${esc(x(next.title))} →</a></nav>
  ${foot(c)}`;
}
/* headline values that hold for the whole catalogue (only when every series has the same) */
function facts(c: Catalog) {
  const S = seriesOf(c).map(o => o.s); if (!S.length) return '';
  const same = (f: (s: Series) => unknown) => { const v = S.map(f); return v.every(y => y === v[0]) && v[0] != null ? v[0] : null; };
  const out: string[] = [];
  const slats = [...new Set(S.map(s => s.slat).filter(Boolean))]; if (slats.length) out.push(`<div><dt>${t('sp_slat')}</dt><dd>${slats.sort((a, b) => a! - b!).join(' / ')} mm${S.some(s => (s as any).est?.includes('slat')) ? ` <span class="kest">${t('est')}</span>` : ''}</dd></div>`);
  const w = same(s => (s as any).width); if (w) out.push(`<div><dt>${t('sp_width')}</dt><dd>${esc(tv(String(w)))}</dd></div>`);
  const comp = same(s => (s as any).comp); if (comp) out.push(`<div><dt>${t('sp_comp')}</dt><dd>${esc(tv(String(comp)))}</dd></div>`);
  return out.join('');
}
function specs(s: Series) {
  const a = s as any, rows: [string, string][] = [];
  const add = (k: string, v: unknown) => { if (v !== null && v !== undefined && v !== '') rows.push([t(k), tv(String(v))]); };
  add('sp_comp', a.comp); add('sp_width', a.width); add('sp_weight', a.weight); add('sp_thick', a.thick); add('sp_roll', a.roll);
  if (a.ofKnown) add('sp_of', (i18n.lang === 'tr' ? '%' : '') + a.of + (i18n.lang === 'tr' ? '' : '%'));
  if (a.pleat) add(a.cell ? 'sp_cell' : 'sp_pleat', a.pleat + ' mm'); add('sp_wash', a.wash);
  add('sp_fr', a.fr); add('sp_ab', a.ab);
  if (a.slat) add(a.cat === 'dkpvc' ? 'sp_louver' : 'sp_slat', a.slat + ' mm' + (a.est?.includes('slat') ? ' · ' + t('est') : ''));
  return rows.length ? `<dl class="kspec">${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : '';
}
function stackTable(s: Series) {
  const st = (s as any).stack as [number, number][] | undefined; if (!st) return '';
  return `<div class="kstack"><h4>${t('sp_stack')}${(s as any).est?.includes('stack') ? ` <span class="kest">${t('est')}</span>` : ''}</h4><table><tr><th>${L('Perde boyu', 'Blind drop')}</th>${st.map(([d]) => `<td>${d} cm</td>`).join('')}</tr>
    <tr><th>${L('Toplama', 'Stack')}</th>${st.map(([, v]) => `<td>${v} cm</td>`).join('')}</tr></table></div>`;
}
/* the series in a room (studio picture), as Oba's catalogues show each fabric applied */
function example(s: Series, si: number) {
  const ci = exampleColor(s.colors.length), col = s.colors[ci];
  return `<figure class="kex"><button type="button" class="kexb" data-s="${si}" data-c="${ci}"><img src="${BASE}${exampleOf(s.k)}" alt="" loading="lazy" width="1200" height="900" onerror="this.closest('figure').remove()"></button>
    <figcaption>${L('Örnek uygulama', 'Example')} · ${esc(col.code)} <span>${L('Deneyim Stüdyosu görseli', 'Experience Studio image')}</span></figcaption></figure>`;
}
function series(s: Series, si: number, c: Catalog) {
  const big = c.kind === 'slat' || c.kind === 'vertical';
  return `<section class="kser" id="k-${s.k}"><header><div><p class="kkick">${esc(x(c.kicker))}</p><h2>${esc(tv(s.name))}</h2></div><span class="kcount">${s.colors.length} ${L('renk', 'colours')}</span></header>
    <div class="kserin"><div class="kserl">${specs(s)}${stackTable(s)}</div>${example(s, si)}</div>
    ${(s as any).codesPending ? `<p class="kmuted">${L('Renkler OBA kartelasının fotoğrafından ölçülmüştür; renk kodları OBA\'dan bekleniyor ("Renk 01…" geçici adlardır).', 'Colours measured on a photo of OBA\'s swatch fan; the colour codes are awaited from OBA ("Renk 01…" are temporary names).')}</p>` : ''}
    <div class="ksw ${big ? 'wide' : ''}">${s.colors.map((col, ci) => `<button type="button" class="kchip" data-s="${si}" data-c="${ci}">
      <span class="kimg" style="background-color:${rgb(col.rgb)}"><img src="${BASE}${col.thumb}" alt="" loading="lazy" onerror="this.remove()"></span>
      <b>${esc(col.code)}</b>${(col as any).name ? `<small>${esc(tv((col as any).name))}</small>` : ''}${(col as any).width ? `<small class="kw">${esc(tv((col as any).width))}</small>` : ''}</button>`).join('')}</div></section>`;
}

/* ── hardware: profiles drawn from the same shapes as the 3D (render/profiles.ts) ── */
function shapeSvg(sh: THREE.Shape, cls = '') {
  const p = sh.getPoints(24), xs = p.map(v => v.x), ys = p.map(v => v.y), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const pad = (x1 - x0 + y1 - y0) * 0.08, d = p.map((v, i) => `${i ? 'L' : 'M'}${(v.x * 1000).toFixed(2)} ${(-v.y * 1000).toFixed(2)}`).join('') + 'Z';
  return `<svg class="kprof ${cls}" viewBox="${((x0 - pad) * 1000).toFixed(1)} ${((-y1 - pad) * 1000).toFixed(1)} ${((x1 - x0 + 2 * pad) * 1000).toFixed(1)} ${((y1 - y0 + 2 * pad) * 1000).toFixed(1)}" aria-hidden="true"><path d="${d}"/></svg>`;
}
const dots = (ids: string[]) => `<div class="kdots">${ids.map(id => { const m = mc(id); return `<span><i style="background:${m.hex}"></i>${esc(mname(m))}</span>`; }).join('')}</div>`;
function cassetteCard(K: Cassette) {
  return `<article class="kpart">${shapeSvg(cassetteShape(K))}<div><p class="kkick">${K.id}</p><h3>${esc(i18n.lang === 'en' ? K.en : K.name)}</h3>
    <dl class="kspec"><div><dt>${L('Derinlik', 'Depth')}</dt><dd>${K.w} mm</dd></div><div><dt>${L('Yükseklik', 'Height')}</dt><dd>${K.h} mm</dd></div></dl>${dots(K.colors)}</div></article>`;
}
function rail() {
  return `<section class="kser"><header><h2>${L('Kapalı kasalar', 'Cassettes')}</h2></header><div class="kparts">${[...CASSETTES, DUAL_CASSETTE].map(cassetteCard).join('')}</div>
    <p class="kmuted">${L('Kesit çizimleri katalogdaki ölçülerden çizilmiştir; ölçek oranları gerçektir.', 'Sections drawn from the catalogue dimensions, to true proportion.')}</p></section>
  <section class="kser"><header><h2>${t('sp_bar')}</h2></header><div class="kparts">${BOTTOM_BARS.map(B => `<article class="kpart"><svg class="kprof" viewBox="-30 -30 ${B.d + 60} ${B.h + 60}" aria-hidden="true">${B.shape === 'kare' ? `<rect width="${B.d}" height="${B.h}" rx="2"/>` : `<circle cx="${B.d / 2}" cy="${B.h / 2}" r="${B.h / 2}"/>`}</svg>
    <div><p class="kkick">${B.id}</p><h3>${esc(i18n.lang === 'en' ? B.en : B.name)}</h3><dl class="kspec"><div><dt>${L('Yükseklik', 'Height')}</dt><dd>${B.h} mm</dd></div><div><dt>${L('Derinlik', 'Depth')}</dt><dd>${B.d} mm</dd></div></dl>${dots(B.colors)}</div></article>`).join('')}</div></section>
  <section class="kser"><header><h2>${L('Renkler', 'Colours')}</h2></header><div class="kbig">${MECH_COLORS.map(m => `<div><i style="background:${m.hex}"></i><b>${esc(mname(m))}</b></div>`).join('')}</div>
    <p class="kmuted">${L('Renk adları katalogdan; ekran rengi temsilîdir.', 'Colour names from the catalogue; on-screen colour is representative.')}</p></section>`;
}
function ada() {
  return `<section class="kser"><header><h2>${L('Ada alınlık', 'Ada valance')}</h2></header><div class="kparts"><article class="kpart">${shapeSvg(valanceShape())}
    <div><h3>${L('Alınlık profili', 'Valance profile')}</h3><dl class="kspec"><div><dt>${L('Yükseklik', 'Height')}</dt><dd>${VALANCE.h} mm</dd></div>
      <div><dt>${L('Braket (standart)', 'Bracket (standard)')}</dt><dd>${VALANCE.bracket} mm</dd></div><div><dt>${L('Braket (tüllü kullanım)', 'Bracket (with a sheer)')}</dt><dd>${VALANCE.bracketCurtain} mm</dd></div>
      <div><dt>${L('Perdeden geniş', 'Wider than the blind')}</dt><dd>${VALANCE.wider} mm</dd></div></dl>${dots(VALANCE_COLORS)}</div></article></div>
    <div class="kmodels">${VALANCES.map(v => `<div><b>${esc(v.name)}</b><span>${esc(t('pt_' + v.type))}${v.cats ? ` (${v.cats.map(k => esc(t('cat_' + k))).join(', ')})` : ''}</span></div>`).join('')}</div></section>
  <section class="kser"><header><h2>${t('sp_kapak')}</h2></header><div class="kparts">${SIDE_CAPS.map(C => `<article class="kpart">${shapeSvg(capShape(C.id === 'oval', false, 1))}
    <div><h3>${esc(i18n.lang === 'en' ? C.en : C.name)}</h3><p class="kmuted">${L('Tekli ve çiftli (çift mekanizma) seçenekleriyle; açık mekanizmalı stor için.', 'Single and double (double roller) versions; for the open roller.')}</p>${dots(SIDE_CAP_COLORS)}</div></article>`).join('')}</div></section>`;
}
function tapes() {
  return `<section class="kser"><header><h2>${L('Kurdele renkleri', 'Tape colours')}</h2><span class="kcount">${TAPE_COLORS.length} ${L('renk', 'colours')}</span></header>
    <div class="ktapes">${TAPE_COLORS.map(c => `<div><i style="background:${c.hex}"></i><b>${esc(i18n.lang === 'en' ? c.en : c.name)}</b></div>`).join('')}</div>
    <p class="kmuted">${L('Ahşap ve Truwood jaluzilerde merdiven ipinin yerine kullanılır.', 'Used instead of the ladder cord on wood and Truwood venetians.')}</p></section>`;
}
function foot(c: Catalog | null) {
  return `<footer class="kfoot"><img class="klogo2" src="${BASE}logo-oba-mavi.png" alt="Oba" height="28"><div>
    <p>${L('Renkler ekranda ve baskıda farklı görünebilir; kesin renk için numune isteyin. Teknik değerler OBA kataloglarından alınmıştır.', 'Colours may look different on screen and in print; ask for a sample for the exact colour. Technical values are from OBA\'s catalogues.')}
    ${c ? `${L('Kaynak', 'Source')}: OBA “${esc(c.src)}”.` : ''}</p><p><a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a> · obaperdesan.com.tr</p></div></footer>`;
}

/* ── colour close-up ── */
function click(ev: Event) {
  const el = ev.target as HTMLElement;
  if (el.closest('[data-back]')) return onBack();
  const j = el.closest<HTMLElement>('[data-jump]'); if (j) { ev.preventDefault(); document.getElementById(j.dataset.jump!)?.scrollIntoView({ behavior: 'smooth' }); return; }
  const b = el.closest<HTMLElement>('.kchip, .kexb'); if (b) return zoom(+b.dataset.s!, +b.dataset.c!);
  const tr = el.closest<HTMLElement>('[data-try]'); if (tr) { (root.querySelector('#kZoom') as HTMLDialogElement)?.close(); const [s, c] = tr.dataset.try!.split(',').map(Number); onTry({ series: s, color: c }); }
  if (el.closest('[data-close]') || el.id === 'kZoom') (root.querySelector('#kZoom') as HTMLDialogElement)?.close();
}
function zoom(si: number, ci: number) {
  const s = SERIES[si], c = s.colors[ci] as any;
  root.querySelector('#kZoom')?.remove();
  root.insertAdjacentHTML('beforeend', `<dialog class="kzoom" id="kZoom"><figure><span class="kzimg" style="background-color:${rgb(c.rgb)}"><img src="${BASE}${c.file}" alt="" onerror="this.src='${BASE}${c.thumb}'"></span>
    <figcaption><div><p class="kkick">${esc(tv(s.name))}</p><h3>${esc(c.code)}${c.name ? ` · ${esc(tv(c.name))}` : ''}</h3></div>
    <div class="kzact"><button type="button" class="kbtn" data-try="${si},${ci}">${L('Stüdyoda dene', 'Try it in the studio')} →</button><button type="button" class="kbtn ghost" data-close>${L('Kapat', 'Close')}</button></div></figcaption></figure></dialog>`);
  (root.querySelector('#kZoom') as HTMLDialogElement).showModal();
}
