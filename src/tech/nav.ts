/* Opening the Technical Studio: the "Teknik" button in the studio bar and the intro menu, and the #teknik deep link.
   The module itself (ui, engine, library, drawings) loads on first use, so the studio's start-up stays as it was. */
import { enterStudio, introOn } from '../ui/intro';

const $ = (id: string) => document.getElementById(id)!;
let from: 'studio' | 'intro' = 'studio', loaded: Promise<void> | null = null;

export async function showTech() {
  if ($('tech').hidden) from = introOn() ? 'intro' : 'studio';
  loaded ??= import('./ui').then(m => m.mountTech($('tech')));
  $('intro').hidden = true; $('studio').hidden = true; document.body.classList.remove('intro-on'); document.body.classList.add('tech-on'); $('tech').hidden = false;
  await loaded;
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
  addEventListener('hashchange', () => { if (location.hash === '#teknik') showTech(); });
  if (location.hash === '#teknik') showTech();
}
