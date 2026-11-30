/* Seçim özeti: one row of chips under the scene saying what is chosen (fabric, top finish, system, operation, size). A chip takes
   the user to its setting in the panel and makes it flash, so "where did I change that?" never needs a search.
   Rebuilt after any click / input (cheap: a few strings), like the ready looks (presets.ts). */
import { state, dualOn } from '../state';
import { $ } from '../util';
import { t, mname, sname } from '../i18n';
import { SERIES, typeOf } from '../data/catalog';
import { MECH_COLORS } from '../data/options';
import { valanceOn, curtainOn } from '../render/valance3d';
import { ustValue } from './panel';

const name = (side: 'A' | 'K') => { const x = state.sel[side], s = SERIES[x.series], c = s.colors[x.color]; return { txt: `${sname(s)} ${c.code}`, thumb: c.thumb, rgb: c.rgb }; };
const chip = (go: string, body: string, thumb?: { thumb: string; rgb: number[] }) =>
  `<button data-go="${go}">${thumb ? `<i style="background:url('${thumb.thumb}') center/cover,rgb(${thumb.rgb})"></i>` : ''}<span>${body}</span></button>`;

export function buildSummary() {
  const el = $('summary'); if (state.cmp) { el.hidden = true; return; } el.hidden = false;
  const A = name('A'), out: string[] = [];
  out.push(chip('swatches', dualOn() ? `${A.txt} + ${name('K').txt}` : A.txt, A));
  if (document.getElementById('ust') && !$('ust').closest('[data-ctl]')!.hasAttribute('hidden')) {
    const col = valanceOn() ? MECH_COLORS[state.acol] : MECH_COLORS[state.mcol];
    out.push(chip('ust', `${t('ust_' + ustValue())} · ${mname(col)}`));
  } else out.push(chip('mcol', `${t('mcolLab')} · ${mname(MECH_COLORS[state.mcol])}`));
  if (curtainOn()) out.push(chip('tul', t('sp_tul')));
  if (typeOf(SERIES[state.series]) === 'stor') out.push(chip('ust', t(dualOn() ? 'dual_1' : 'dual_0')));
  if (!$('motor').closest('[data-ctl]')!.hasAttribute('hidden')) out.push(chip('motor', t(state.motor ? 'op_motor' : 'op_manual')));
  out.push(chip('winW', state.win.w && state.win.h ? `${state.win.w} × ${state.win.h} cm` : t('sumSize')));
  // the way into the Technical Studio, where people already look (user: Teknik was hard to find); handled in tech/nav.ts
  el.innerHTML = `<span class="sumlab">${t('sumLab')}</span>` + out.join('') + `<button class="techchip" type="button" data-tech="1">${t('techChip')} →</button>`;
}
/* scroll the panel to the setting and flash it */
export function go(id: string) {
  const f = document.getElementById(id)?.closest<HTMLElement>('.field, .step') ?? document.getElementById(id); if (!f) return;
  const step = f.closest('details'); if (step && !step.open) step.open = true;
  f.scrollIntoView({ behavior: 'smooth', block: 'center' });
  f.classList.remove('flash'); void f.offsetWidth; f.classList.add('flash');
}
export function bindSummary() {
  buildSummary();
  $('summary').addEventListener('click', ev => { const b = (ev.target as HTMLElement).closest<HTMLElement>('button[data-go]'); if (b) go(b.dataset.go!); });
  document.addEventListener('oba:lang', buildSummary);
  for (const e of ['click', 'input', 'change']) document.addEventListener(e, () => setTimeout(buildSummary));
  window.addEventListener('hashchange', () => setTimeout(buildSummary));
}
