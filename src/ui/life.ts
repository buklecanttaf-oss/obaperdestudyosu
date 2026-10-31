/* "Installed examples" (REALISM.md B1): photos from Oba's catalogues for the selected series, from
   public/life/index.json: { "<group>:<series>": [{ file, w, h, source, fabric? }] }. A photo whose `fabric` is the
   selected colour comes first and is marked. New photos: put the file in public/life/ and add a line to the index. */
import { state } from '../state';
import { SERIES } from '../data/catalog';
import { $ } from '../util';
import { i18n, t, sname } from '../i18n';

interface LifePhoto { file: string; w: number; h: number; source: string; fabric?: string }
let index: Record<string, LifePhoto[]> | null = null;
let shown: LifePhoto[] = [], at = 0;

/* index keys use the group and the series key; series that share a key (Niguel 5000 / 8000) add the number */
function photosFor(si: number) {
  const s = SERIES[si]; if (!index) return [];
  const num = (s.name.match(/\d+/) || [''])[0];
  return index[`${s.cat}:${s.k}${num}`] || index[`${s.cat}:${s.k}`] || [];
}
/* the source line in the viewer's language ("Oba screen kataloğu s.6" → "Oba screen catalogue p.6") */
const source = (p: LifePhoto) => i18n.lang === 'en' ? p.source.replace(/kataloğu/, 'catalogue').replace(/\bs\.(\d+)/, 'p.$1').replace(/\bduz\b/, 'plain').replace(/\btul\b/, 'sheer').replace(/\bstor\b/, 'blackout') : p.source;

export function buildLife() {
  const sec = $('lifeSec'), s = SERIES[state.series], c = s.colors[state.color];
  const list = photosFor(state.series).slice().sort((a, b) => Number(b.fabric === c.id) - Number(a.fabric === c.id));
  shown = list; sec.hidden = !list.length;
  $('life').innerHTML = list.map((p, i) => `<button data-i="${i}" aria-label="${t('lifeAlt', { series: sname(s) })} · ${source(p)}">` +
    `<img loading="lazy" decoding="async" src="${p.file.replace(/^life\//, 'life/')}" alt="" width="${p.w}" height="${p.h}">` +
    (p.fabric === c.id ? `<span class="badge">${t('lifeThis')}</span>` : '') + '</button>').join('');
}

function open(i: number) {
  if (!shown.length) return;
  at = (i + shown.length) % shown.length; const p = shown[at], s = SERIES[state.series];
  const img = $('lbImg'); img.src = p.file; img.alt = t('lifeAlt', { series: sname(s) });
  $('lbCap').textContent = `${sname(s)} · ${source(p)}` + (shown.length > 1 ? ` · ${t('lifeOf', { n: String(at + 1), m: String(shown.length) })}` : '');
  $('lbPrev').hidden = $('lbNext').hidden = shown.length < 2;
  const d = $('lightbox') as HTMLDialogElement; if (!d.open) d.showModal();
}

export function bindLife() {
  fetch('life/index.json').then(r => r.ok ? r.json() : {}).then(j => { index = j; buildLife(); }).catch(() => { index = {}; });
  $('life').addEventListener('click', ev => { const b = (ev.target as HTMLElement).closest('button'); if (b) open(+b.dataset.i); });
  const d = $('lightbox') as HTMLDialogElement;
  $('lbClose').addEventListener('click', () => d.close());
  $('lbPrev').addEventListener('click', () => open(at - 1));
  $('lbNext').addEventListener('click', () => open(at + 1));
  d.addEventListener('click', ev => { if (ev.target === d) d.close(); }); // click on the backdrop
  d.addEventListener('keydown', ev => { if (ev.key === 'ArrowLeft') open(at - 1); if (ev.key === 'ArrowRight') open(at + 1); });
}
