/* First-visit guide in the studio: three short tips, each pointing at its part of the page (drag the blind, slide the hour, start
   from a ready look). Shown once (localStorage 'oba-guide'); it does not block the page — the user may try each tip while it is
   open. Replayed from the "?" button over the scene. */
import { $ } from '../util';
import { t } from '../i18n';

const STEPS = [{ sel: '#box', key: 'g1' }, { sel: '.ribbon', key: 'g2' }, { sel: '.presets', key: 'g3' }];
let at = -1;
const card = () => document.getElementById('guide')!;

function place() {
  const s = STEPS[at], el = document.querySelector<HTMLElement>(s.sel), c = card(); if (!el) return end();
  document.querySelectorAll('.guide-on').forEach(e => e.classList.remove('guide-on')); el.classList.add('guide-on');
  c.querySelector('b')!.textContent = t(s.key + 'H'); c.querySelector('p')!.textContent = t(s.key);
  c.querySelector('.gnum')!.textContent = `${at + 1} / ${STEPS.length}`;
  (c.querySelector('.gnext') as HTMLElement).textContent = t(at === STEPS.length - 1 ? 'gDone' : 'gNext');
  c.hidden = false;
  if (window.innerWidth < 760) { c.style.left = c.style.top = ''; c.classList.add('dock'); el.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
  c.classList.remove('dock');
  const r = el.getBoundingClientRect(), w = c.offsetWidth, h = c.offsetHeight;
  // beside the target when it is tall (the scene), else under it (or over it near the bottom)
  let x = r.left + 18, y = r.bottom + 10;
  if (r.height > 300) { x = r.left + 18; y = r.top + 70; }
  else if (y + h > window.innerHeight - 8) y = r.top - h - 10;
  c.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, x)) + 'px'; c.style.top = Math.max(8, y) + 'px';
}
function end() {
  at = -1; card().hidden = true; document.querySelectorAll('.guide-on').forEach(e => e.classList.remove('guide-on'));
  try { localStorage.setItem('oba-guide', '1'); } catch (e) { }
}
export function startGuide(force = false) {
  if ($('studio').hidden) return;
  if (!force && navigator.webdriver) return; // automated captures (scripts/snapshots.mjs) stay clean
  if (!force) { try { if (localStorage.getItem('oba-guide') === '1') return; } catch (e) { return; } }
  at = 0; place();
}
export function bindGuide() {
  const c = card();
  c.querySelector('.gnext')!.addEventListener('click', () => { if (at >= STEPS.length - 1) end(); else { at++; place(); } });
  c.querySelector('.gskip')!.addEventListener('click', end);
  $('helpBtn').addEventListener('click', () => startGuide(true));
  window.addEventListener('resize', () => { if (at >= 0) place(); });
  document.addEventListener('oba:lang', () => { if (at >= 0) place(); });
  document.addEventListener('oba:studio', () => setTimeout(() => startGuide(), 600));
}
