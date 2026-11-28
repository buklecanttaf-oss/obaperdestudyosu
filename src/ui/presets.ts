/* "Hazır görünümler": ready combinations at the top of the panel, modelled on Oba's showroom. One click sets the product, fabric and
   hardware together (the room, hour and window size stay as they are); the user then changes the details in the steps below.
   Fabric ids are catalogue ids (data/catalog.ts); colour indices are MECH_COLORS (0 beyaz, 1 antrasit, 3 krem, 4 siyah). */
import { state, save } from '../state';
import { $ } from '../util';
import { t } from '../i18n';
import { ID2, SERIES } from '../data/catalog';
import { render } from '../render/scene';
import { resetZoom } from './zoom';
import { lens, setLens } from '../render/lens';
import { queueHash } from '../share';
import { buildPanel } from './panel';
import { syncControls } from './events';

interface Preset { id: string; a: string; back?: string; set: Partial<typeof state> }
const P: Preset[] = [
  { id: 'adaTul', a: 'ymp-4200', set: { ada: true, acol: 3, tul: true, mech: 'acik', kapak: '', dual: false, blind: 0.62 } },
  { id: 'dual', a: 'leon-7110', back: 'ymp-4000', set: { ada: false, tul: false, mech: 'kaset', kapak: '', dual: true, mcol: 3, blind: 0.55, bblind: 0.3 } },
  { id: 'kapak', a: 'niguel-5270', set: { ada: false, tul: false, mech: 'acik', kapak: 'oval', dual: false, mcol: 4, blind: 0.6 } },
  { id: 'kaset', a: 'luna-680', set: { ada: false, tul: false, mech: 'kaset', kasa: '5002', kapak: '', dual: false, mcol: 0, blind: 0.5 } },
  { id: 'ahsapAda', a: 'aj50-aj610', set: { ada: true, acol: 0, tul: false, dual: false, blind: 0.7, tilt: 25 } },
];
const sel = (id: string) => { const p = ID2[id]; return { series: p[0], color: p[1] }; };
const thumb = (id: string) => { const p = ID2[id], c = SERIES[p[0]].colors[p[1]]; return `url('${c.thumb}') center/cover, rgb(${c.rgb})`; };

function apply(p: Preset) {
  // start clean: nothing left over from the previous view (motor, zoom, magnifier, the other layer's drop…)
  Object.assign(state, { motor: false, dual: false, ada: false, tul: false, kapak: '', bblind: 0, tilt: 25, kasa: '5001' }, p.set);
  state.cmp = false; state.side = 'A'; state.view = 'in';
  if (lens.on) setLens(false);
  resetZoom();
  state.sel.A = sel(p.a); if (p.back) state.sel.K = sel(p.back);
  syncControls(); buildPanel(); render(); save(); queueHash();
  markPreset();
}
/* the card stays pressed while the view still is that combination */
function markPreset() {
  const A = state.sel.A;
  document.querySelectorAll<HTMLButtonElement>('#presets button').forEach(b => {
    const p = P.find(x => x.id === b.dataset.v)!, s = sel(p.a);
    b.setAttribute('aria-pressed', String(s.series === A.series && s.color === A.color && !!state.ada === !!p.set.ada && !!state.dual === !!p.set.dual));
  });
}
export function buildPresets() {
  $('presets').innerHTML = P.map(p => `<button data-v="${p.id}" aria-pressed="false"><i style="background:${thumb(p.a)}">${p.back ? `<b style="background:${thumb(p.back)}"></b>` : ''}</i>`
    + `<span>${t('pre_' + p.id)}</span><small>${t('preSub_' + p.id)}</small></button>`).join('');
  markPreset();
}
export function bindPresets() {
  buildPresets();
  $('presets').addEventListener('click', ev => { const b = (ev.target as HTMLElement).closest<HTMLButtonElement>('button[data-v]'); if (!b) return; apply(P.find(p => p.id === b.dataset.v)!); });
  document.addEventListener('oba:lang', buildPresets);
  // any change in the panel or the scene may leave the combination: re-mark after it
  for (const e of ['click', 'input', 'hashchange']) (e === 'hashchange' ? window : document).addEventListener(e, () => setTimeout(markPreset));
}
