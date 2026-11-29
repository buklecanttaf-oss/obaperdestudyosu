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
import { buildSize } from './size';

export interface Look { a: string; back?: string; mount?: 'dis' | 'tavan' | 'yer'; set: Partial<typeof state> }
interface Preset extends Look { id: string }
/* colour-matched to the studio room (warm greige walls, light oak floor, linen sofa, black window frames and lamp): each look picks up
   one of those — tonal warm neutrals, the black of the frames, or the wood of the floor — so it reads as designed, not as defaults */
const P: Preset[] = [
  // cream valance + sheer + textured greige blackout: soft and layered, one with the wall (bronze + sand clashed: user)
  { id: 'adaTul', a: 'vera-1560', set: { ada: true, acol: 3, tul: true, mech: 'acik', kapak: '', dual: false, blind: 0.62 } },
  // tonal day / night: sand screen in front, ivory blackout behind, cream cassette (user's choice)
  { id: 'dual', a: 'leon-7110', back: 'noc-100', set: { ada: false, tul: false, mech: 'kaset', kapak: '', dual: true, mcol: 3, blind: 0.55, bblind: 0.3 } },
  // taupe screen with black oval caps: the black of the window frames and the lamp (colours as the user liked them)
  { id: 'kapak', a: 'niguel-5270', set: { ada: false, tul: false, mech: 'acik', kapak: 'oval', dual: false, mcol: 4, blind: 0.6 } },
  // anthracite small square cassette + dark warm taupe screen: lines up with the frames, keeps the view (dark screens see through best)
  { id: 'kaset', a: 'niguel-8250', set: { ada: false, tul: false, mech: 'kaset', kasa: '5005', kapak: '', dual: false, mcol: 1, blind: 0.5 } },
  // Truwood as the user composed it (Kasım 2026): light grey-white TRU110, cream tapes, cream valance, slats at 45°
  // ceiling to floor like the user's photo: warm reddish-brown 50 mm wood (Spruce), walnut tapes, slats a little open
  { id: 'tavanYer', a: 'aj50-aj565', mount: 'yer', set: { ada: false, tul: false, dual: false, blind: 1, tilt: 30, ladder: 'bant', lcol: 6 } },
  { id: 'ahsapAda', a: 'tw50-tru110', set: { ada: true, acol: 3, tul: false, dual: false, blind: 0.7, tilt: 45, ladder: 'bant', lcol: 1 } },
];
const sel = (id: string) => { const p = ID2[id]; return { series: p[0], color: p[1] }; };
const thumb = (id: string) => { const p = ID2[id], c = SERIES[p[0]].colors[p[1]]; return `url('${c.thumb}') center/cover, rgb(${c.rgb})`; };

/* a whole look at once (a ready look, or the blind that suits a room best when the room is picked: ui/room.ts) */
export function applyLook(p: Look) {
  // start clean: nothing left over from the previous view (motor, zoom, magnifier, the other layer's drop…)
  Object.assign(state, { motor: false, dual: false, ada: false, tul: false, kapak: '', bblind: 0, tilt: 25, kasa: '5001' }, p.set);
  state.cmp = false; state.side = 'A'; state.view = 'in'; state.win.mount = p.mount ?? 'dis';
  if (lens.on) setLens(false);
  resetZoom();
  state.sel.A = sel(p.a); if (p.back) state.sel.K = sel(p.back);
  syncControls(); buildPanel(); buildSize(); render(); save(); queueHash();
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
  $('presets').addEventListener('click', ev => { const b = (ev.target as HTMLElement).closest<HTMLButtonElement>('button[data-v]'); if (!b) return; applyLook(P.find(p => p.id === b.dataset.v)!); });
  document.addEventListener('oba:lang', buildPresets);
  // any change in the panel or the scene may leave the combination: re-mark after it
  for (const e of ['click', 'input', 'hashchange']) (e === 'hashchange' ? window : document).addEventListener(e, () => setTimeout(markPreset));
}
