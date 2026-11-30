/* Opening the Technical Studio: the "Teknik" button in the studio bar and the intro menu, and the #teknik deep link.
   The module itself (ui, engine, library, drawings) loads on first use, so the studio's start-up stays as it was. */
import { enterStudio, introOn } from '../ui/intro';
import { state } from '../state';
import { SERIES, typeOf } from '../data/catalog';

const $ = (id: string) => document.getElementById(id)!;
let from: 'studio' | 'intro' = 'studio', loaded: Promise<void> | null = null;

type Pre = Parameters<typeof import('./ui').techPreset>[0];
export async function showTech(pre?: Pre) {
  if ($('tech').hidden) from = introOn() ? 'intro' : 'studio';
  if (/^#katalog/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search);
  loaded ??= import('./ui').then(m => m.mountTech($('tech')));
  $('intro').hidden = true; $('studio').hidden = true; $('katalog').hidden = true; document.body.classList.remove('intro-on', 'kat-on'); document.body.classList.add('tech-on'); $('tech').hidden = false;
  await loaded;
  if (pre) (await import('./ui')).techPreset(pre);
  if (location.hash !== '#teknik') history.replaceState(null, '', '#teknik');
  window.scrollTo(0, 0);
}
export function hideTech() {
  if ($('tech').hidden) return;
  $('tech').hidden = true; document.body.classList.remove('tech-on');
  if (location.hash === '#teknik') history.replaceState(null, '', location.pathname + location.search);
  if (from === 'intro') { $('intro').hidden = false; document.body.classList.add('intro-on'); } else enterStudio();
}
export function bindTechNav() {
  (window as any).obaShowStudio = () => { from = 'studio'; hideTech(); };
  $('snav').addEventListener('click', ev => { const b = (ev.target as HTMLElement).closest<HTMLElement>('button'); if (b?.dataset.v === 'tech') showTech(); });
  $('navTech').addEventListener('click', ev => { ev.preventDefault(); showTech(); });
  // "Bu perde pencerenize uyar mı?" in the size step: carries the size (cm → mm), mounting and blind family to the check
  const fromStudio = () => {
    const w = state.win, M = { dis: 'wall', ic: 'recess', tavan: 'ceiling', yer: 'ceiling' } as const;
    showTech({ tab: 'easy', scope: typeOf(SERIES[state.series]), site: { mount: M[w.mount], ...(w.w ? { winW: w.w * 10 } : {}), ...(w.h ? { winH: w.h * 10 } : {}) } });
  };
  $('techCta').addEventListener('click', fromStudio);
  $('summary').addEventListener('click', ev => { if ((ev.target as HTMLElement).closest('[data-tech]')) fromStudio(); });
  $('itechBtn').addEventListener('click', () => showTech({ tab: 'easy' }));
  addEventListener('hashchange', () => { if (location.hash === '#teknik') showTech(); });
  if (location.hash === '#teknik') showTech();
}
