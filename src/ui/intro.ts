/* Intro page ("Perde bul"): a headline beside a window card that IS the studio's scene (the #box element is moved into
   the card while the intro is on), so the time slider runs the real light simulation; then the four blind models as a
   bento grid and a closing panel into the studio.
   Shown on the first visit only (localStorage 'oba-intro'); a shared studio link never shows it; the studio's top
   bar brings it back. */
import { state, save } from '../state';
import { $, clamp, fmtH, lerp, mix, css, pressGroup } from '../util';
import { t, i18n } from '../i18n';
import { SERIES, typeOf } from '../data/catalog';
import { render } from '../render/scene';
import { buildPanel } from './panel';
import { setCompare } from './compare';
import { queueHash } from '../share';
import { attachLens } from './glass';

/* the four models, each shown with a render of the studio room (public/intro/*.webp, made with the studio itself) */
const MODELS = [
  { type: 'stor', k: 'leon', ci: 1 }, { type: 'jaluzi', k: 'aj50', ci: 7 },
  { type: 'dikey', k: 'dkd', ci: 1 }, { type: 'plise', k: 'pll', ci: 10 }];

const seriesIndex = (k: string) => SERIES.findIndex(s => s.k === k);
function counts(type: string) {
  const list = SERIES.filter(s => typeOf(s) === type);
  return { s: String(list.length), c: String(list.reduce((n, s) => n + s.colors.length, 0)) };
}

/* ── showing and leaving ── */
export function introOn() { return !$('intro').hidden; }
export function showIntro() {
  if (state.cmp) setCompare(false);
  state.view = 'in'; pressGroup($('view'), 'in');
  $('hwin').prepend($('box')); // the studio scene becomes the card
  $('intro').hidden = false; $('studio').hidden = true; document.body.classList.add('intro-on');
  window.scrollTo(0, 0);
  const h = $('ihero'); h.classList.remove('reveal'); void h.offsetWidth; h.classList.add('reveal'); // entrance, once per showing
  sweep();
}

/* ── the window card: the slider is the studio's own clock ── */
// the light behind the card follows the hour (a soft echo of the sky, not part of the simulation)
const GH = [7, 8.75, 10.5, 12.25, 14, 15.75, 17.5, 18.75, 19.75, 20.75, 22.25];
const GLOW = [[246, 214, 160], [236, 222, 192], [222, 230, 240], [214, 230, 246], [214, 230, 246], [228, 226, 214],
  [242, 212, 170], [245, 190, 135], [240, 160, 110], [120, 120, 175], [86, 102, 160]];
function glowAt(h: number) {
  const k = Math.max(0, GH.findIndex((x, i) => i < GH.length - 1 && h < GH[i + 1]));
  return mix(GLOW[k], GLOW[k + 1] || GLOW[k], clamp((h - GH[k]) / ((GH[k + 1] ?? GH[k] + 1) - GH[k])));
}
function setTime(h: number) {
  state.hour = h; render();
  $('hclock').textContent = fmtH(h);
  $('ihero').style.setProperty('--glow', css(glowAt(h)));
  $('hhour').classList.toggle('night', h > 21.2 || h < 5.5);
}
let touched = false;
/* on arrival the time drifts from morning to late afternoon once (the sun comes round onto the floor): the card is alive */
function sweep() {
  const el = $('hhour') as HTMLInputElement;
  if (touched || matchMedia('(prefers-reduced-motion: reduce)').matches) { setTime(+el.value); return; }
  const t0 = performance.now(), D = 2600, A = 8, B = 17.5;
  const step = (now: number) => { if (touched) return; const k = clamp((now - t0 - 500) / D), e = k * k * (3 - 2 * k);
    const h = A + (B - A) * e; el.value = String(h); setTime(h); if (k < 1) requestAnimationFrame(step); };
  el.value = String(A); setTime(A); requestAnimationFrame(step);
}
export function enterStudio(pick?: { series: number; color: number }) {
  try { localStorage.setItem('oba-intro', '1'); } catch (e) { }
  $('studio').querySelector('.viewer').prepend($('box')); // the scene goes back to the studio, at the hour left in the card
  $('intro').hidden = true; $('studio').hidden = false; document.body.classList.remove('intro-on');
  window.scrollTo(0, 0); $('hour').value = state.hour;
  if (pick) {
    if (state.cmp) setCompare(false);
    state.side = 'A'; state.sel.A = { series: pick.series, color: pick.color };
  }
  buildPanel(); render(); save(); queueHash();
  document.dispatchEvent(new Event('oba:studio')); // the first-visit guide (guide.ts)
}

/* ── model tiles (bento) ── */
const ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6"/></svg>';
function buildRail() {
  $('rail').innerHTML = MODELS.map(m => `<article class="tile t-${m.type}">
      <img src="intro/${m.type === 'jaluzi' ? 'jaluzi-wide' : m.type}.webp" alt="" width="720" height="900" decoding="async">
      <div class="tcap"><div class="ttext"><h3>${t('m_' + m.type)}</h3><p>${t('m_' + m.type + '_d')}</p><span class="tmeta">${t('m_count', counts(m.type))}</span></div>
      <span class="tgo-ico" aria-hidden="true">${ARROW}</span></div>
      <button class="tgo" data-type="${m.type}" aria-label="${t('m_' + m.type)}: ${t('m_try')}"></button></article>`).join('');
}
function startWith(type: string) {
  const m = MODELS.find(x => x.type === type)!; enterStudio({ series: seriesIndex(m.k), color: m.ci });
}

/* texts that are built here follow the language */
function rebuild() { buildRail(); document.querySelectorAll('.langseg').forEach(el => [...el.querySelectorAll('button')].forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === i18n.lang)))); }

export function initIntro(show: boolean) {
  rebuild();
  document.addEventListener('oba:lang', rebuild);
  $('rail').addEventListener('click', ev => {
    const b = (ev.target as HTMLElement).closest('button'); if (!b) return;
    if (b.dataset.type) startWith(b.dataset.type);
  });
  $('skipIntro').addEventListener('click', () => enterStudio());
  $('tryBtn').addEventListener('click', () => enterStudio());
  $('heroGo').addEventListener('click', () => enterStudio());
  $('navTry').addEventListener('click', ev => { ev.preventDefault(); enterStudio(); }); // the menu's "Try it" opens the studio itself
  const hh = $('hhour') as HTMLInputElement;
  const stop = () => { touched = true; };
  hh.addEventListener('pointerdown', stop); hh.addEventListener('keydown', stop);
  hh.addEventListener('input', () => { touched = true; setTime(+hh.value); });
  // the card's clock is the studio's: set it from the card only when the intro opens, never over a shared link's hour
  if (show) setTime(+hh.value); else hh.value = String(state.hour);
  $('ilang').addEventListener('click', ev => { const b = (ev.target as HTMLElement).closest('button'); if (b) ($('lang').querySelector(`[data-v="${b.dataset.v}"]`) as HTMLElement).click(); });
  $('snav').addEventListener('click', ev => { const b = (ev.target as HTMLElement).closest('button'); if (b && b.dataset.v === 'intro') showIntro(); });
  // nav lens follows the section in view
  const links = [...$('ilinks').querySelectorAll('a[data-sec]')] as HTMLElement[]; // sections only ("Try it" is a way out)
  const lens = attachLens($('ilinks'), () => links.find(a => a.getAttribute('aria-current') === 'true') || null);
  const io = new IntersectionObserver(es => {
    for (const e of es) if (e.isIntersecting) links.forEach(a => a.setAttribute('aria-current', String(a.dataset.sec === e.target.id)));
    lens.update();
  }, { rootMargin: '-45% 0px -50% 0px' });
  ['ihero', 'modeller', 'deneyim'].forEach(id => io.observe($(id))); // leaving the models section clears the lens
  if (show) showIntro();
}
