/* Liquid-glass touches (CSS only, no WebGL):
   - a glass lens under the chosen option of a segmented control / nav bar; when the choice changes it travels like a
     drop of water: it stretches over both options, thins a little, and settles on the new one;
   - the light/dark theme switch (sun / moon knob), remembered in localStorage. */
const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

interface Box { x: number; y: number; w: number; h: number }
const px = (b: Box) => ({ left: b.x + 'px', top: b.y + 'px', width: b.w + 'px', height: b.h + 'px' });

/* container: the group; active(): the element the lens should sit under (or null to hide it) */
export function attachLens(container: HTMLElement, active: () => HTMLElement | null) {
  const lens = document.createElement('i'); lens.className = 'lens'; lens.setAttribute('aria-hidden', 'true');
  container.classList.add('lensed'); container.prepend(lens);
  let last: HTMLElement | null = null, prev: Box | null = null, queued = 0;
  const boxOf = (el: HTMLElement): Box => ({ x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight });
  function place(animate: boolean) {
    const el = active();
    if (!el || !el.offsetWidth) { lens.style.opacity = '0'; last = null; prev = null; return; }
    const to = boxOf(el); lens.style.opacity = '1'; Object.assign(lens.style, px(to));
    if (animate && prev && el !== last && !reduce()) {
      const x0 = Math.min(prev.x, to.x), x1 = Math.max(prev.x + prev.w, to.x + to.w);
      const mid: Box = { x: x0, w: x1 - x0, y: to.y + to.h * 0.09, h: to.h * 0.82 }; // stretched and thinned between the two
      lens.animate([px(prev), { ...px(mid), offset: 0.42 }, { ...px({ ...to, x: to.x - (to.x > prev.x ? -2 : 2), w: to.w }), offset: 0.78 }, px(to)],
        { duration: 460, easing: 'cubic-bezier(.35,.75,.25,1)' });
    }
    last = el; prev = to;
  }
  const later = (animate: boolean) => { cancelAnimationFrame(queued); queued = requestAnimationFrame(() => place(animate)); };
  new MutationObserver(() => later(true)).observe(container, { subtree: true, attributes: true, attributeFilter: ['aria-pressed', 'aria-current', 'hidden'] });
  new ResizeObserver(() => later(false)).observe(container);
  place(false);
  return { update: (animate = true) => later(animate) };
}

/* every segmented control gets a lens, except the product tiles (own style) and the remote (actions, not choices) */
export function initLenses() {
  document.querySelectorAll<HTMLElement>('.seg').forEach(seg => {
    if (seg.id === 'ptype' || seg.classList.contains('remote')) return;
    attachLens(seg, () => [...seg.querySelectorAll<HTMLElement>(':scope > button[aria-pressed="true"]')].find(b => !b.hidden) || null);
  });
}

/* theme: '' follows the system; 'light' / 'dark' are the viewer's choice */
const sysDark = () => matchMedia('(prefers-color-scheme: dark)').matches;
const isDark = () => { const t = document.documentElement.dataset.theme; return t ? t === 'dark' : sysDark(); };
function paintSwitches() {
  const on = isDark();
  document.querySelectorAll<HTMLElement>('.themetg').forEach(b => b.setAttribute('aria-checked', String(on)));
}
export function initTheme() {
  try { const t = localStorage.getItem('oba-theme'); if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t; } catch (e) { }
  paintSwitches();
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', paintSwitches);
  document.querySelectorAll<HTMLElement>('.themetg').forEach(b => b.addEventListener('click', () => {
    const next = isDark() ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('oba-theme', next); } catch (e) { }
    // the knob stretches as it crosses the track (CSS .go), then the switch shows the new state
    document.querySelectorAll<HTMLElement>('.themetg').forEach(x => { x.classList.remove('go'); void x.offsetWidth; x.classList.add('go'); });
    paintSwitches();
  }));
}
