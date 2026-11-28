/* The panel's steps as an accordion (index.html details.acc): the header of a closed step says what is chosen in it now
   ("Kumaş · Leon 7120", "Ölçü · not entered yet"), so nothing has to be hunted for. Rebuilt after any click / input, like the
   selection summary (summary.ts). */
import { state } from '../state';
import { $ } from '../util';
import { t, mname } from '../i18n';
import { MECH_COLORS } from '../data/options';
import { valanceOn } from '../render/valance3d';

const pressed = (id: string) => document.querySelector(`#${id} [aria-pressed="true"]`)?.textContent?.trim() || '';
const shown = (id: string) => { const f = document.getElementById(id)?.closest('[data-ctl]'); return !!f && !f.hasAttribute('hidden'); };
function build() {
  $('accv-product').innerHTML = `<b>${pressed('ptype')}</b>`;
  $('accv-fabric').innerHTML = `<b>${[...$('selName').childNodes].map(n => n.textContent).join(' ')}</b>`; // name and code (an <em>) with a space
  $('accv-size').innerHTML = state.win.w && state.win.h ? `<b>${state.win.w} × ${state.win.h} cm</b> · ${pressed('mount')}` : t('accSizeNone');
  const parts = [shown('ust') ? pressed('ust') : '', mname(MECH_COLORS[valanceOn() ? state.acol : state.mcol]), shown('motor') ? pressed('motor') : ''].filter(Boolean);
  $('accv-mech').innerHTML = `<b>${parts[0] || ''}</b>${parts.length > 1 ? ' · ' + parts.slice(1).join(' · ') : ''}`;
}
export function bindAccordion() {
  build();
  for (const e of ['click', 'input', 'change']) document.addEventListener(e, () => setTimeout(build));
  window.addEventListener('hashchange', () => setTimeout(build));
  document.addEventListener('oba:lang', build);
}
