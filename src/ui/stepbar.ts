/* Phones / narrow screens: a bar fixed at the bottom with the panel's parts (ready looks, product, fabric, mechanism, size). The
   scene stays stuck at the top (styles.css), so a tap brings that part just under it instead of a long scroll; the part in view is
   marked as the user scrolls. Hidden on wide screens, where the panel sits beside the scene. */
import { $ } from '../util';
import { t } from '../i18n';

const PARTS: [string, string][] = [['.presets', 'sbPre'], ['.steps > .step:nth-child(1)', 'sbProduct'], ['.steps > .step:nth-child(2)', 'sbFabric'],
  ['.steps > .step:nth-child(3)', 'sbSize'], ['.steps > .step:nth-child(4)', 'sbMech']];
const target = (i: number) => document.querySelector<HTMLElement>(PARTS[i][0]);

function build() { $('stepbar').innerHTML = PARTS.map(([, k], i) => `<button data-n="${i}" aria-current="false">${t(k)}</button>`).join(''); mark(); }
function mark() {
  const bar = $('stepbar'); if (getComputedStyle(bar).display === 'none') return; // (a fixed element has no offsetParent)
  // the last part whose top has reached the bottom of the stuck scene
  const top = (document.querySelector('.viewer') as HTMLElement).getBoundingClientRect().bottom + 48;
  let cur = 0; PARTS.forEach((_, i) => { const el = target(i); if (el && el.getBoundingClientRect().top <= top) cur = i; });
  bar.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-current', String(i === cur)));
}
export function bindStepbar() {
  build();
  $('stepbar').addEventListener('click', ev => { const b = (ev.target as HTMLElement).closest<HTMLElement>('button[data-n]'); if (!b) return;
    const el = target(+b.dataset.n!); if (!el) return;
    const acc = el.querySelector('details.acc') as HTMLDetailsElement | null; if (acc) acc.open = true;
    const vb = (document.querySelector('.viewer') as HTMLElement).getBoundingClientRect().height;
    window.scrollTo({ top: window.scrollY + el.getBoundingClientRect().top - vb - 8, behavior: 'smooth' }); });
  let raf = 0; window.addEventListener('scroll', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(mark); }, { passive: true });
  document.addEventListener('oba:lang', build);
}
