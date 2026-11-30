/* Opening the digital catalogues: "Kataloglar" in the studio bar and the intro menu, and #katalog / #katalog/<id> links.
   The module loads on first use. "Stüdyoda dene" opens the studio with that colour. */
import { enterStudio, introOn } from '../ui/intro';

const $ = (id: string) => document.getElementById(id)!;
const ID = /^#katalog(?:\/([a-z0-9-]+))?$/;
let from: 'studio' | 'intro' = 'studio', loaded: Promise<typeof import('./ui')> | null = null;

async function open(id: string) {
  if ($('katalog').hidden) from = introOn() ? 'intro' : 'studio';
  loaded ??= import('./ui').then(m => { m.mountCatalog($('katalog'), pick => { close(); enterStudio(pick); }, back); return m; });
  for (const k of ['intro', 'studio', 'tech']) $(k).hidden = true;
  document.body.classList.remove('intro-on', 'tech-on'); document.body.classList.add('kat-on'); $('katalog').hidden = false;
  (await loaded).show(id); if (!id) window.scrollTo(0, 0);
}
function close() {
  $('katalog').hidden = true; document.body.classList.remove('kat-on');
  if (ID.test(location.hash)) history.replaceState(null, '', location.pathname + location.search);
}
function back() { close(); if (from === 'intro') { $('intro').hidden = false; document.body.classList.add('intro-on'); } else enterStudio(); }
export function showCatalog(id = '') { const h = '#katalog' + (id ? '/' + id : ''); if (location.hash !== h) location.hash = h; else open(id); }
export function hideCatalog() { if (!$('katalog').hidden) close(); }
export function bindCatalogNav() {
  $('snav').addEventListener('click', ev => { const b = (ev.target as HTMLElement).closest<HTMLElement>('button'); if (b?.dataset.v === 'katalog') showCatalog(); });
  $('navKat').addEventListener('click', ev => { ev.preventDefault(); showCatalog(); });
  const route = () => { const m = ID.exec(location.hash); if (m) open(m[1] ?? ''); };
  addEventListener('hashchange', route); route();
}
