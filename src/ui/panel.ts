/* Right-hand panel: fabric group and series, swatches, spec table, meters. */
import { state, save, dualOn, frontCat, backCat } from '../state';
import { $, pressGroup, clamp } from '../util';
import { i18n, I18N, t, pct, tv, mname, sname } from '../i18n';
import { SERIES, CATEGORIES, CAT, typeOf } from '../data/catalog';
import { MECH_COLORS, CORD_COLORS, TAPE_COLORS, WALL_COLORS, VALANCE_COLORS, SIDE_CAPS, VALANCE, cordColOk } from '../data/options';
import { valanceFor, valanceOn, curtainOn } from '../render/valance3d';
import { updateDetail } from './detail3d';
import { activeCassette, activeBar, mechChoices, fitMcol } from '../render/mechanism';
import { hasLadderChoice } from '../products/venetian';
import { fabric } from '../light/fabric';
import { drawLoupe } from '../render/backlit';
import { render } from '../render/scene';
import { word, lightPct, setHint } from './text';
import { buildLife } from './life';
import { buildSize } from './size';
import { activeControls } from '../products';

/* one button per fabric group, in categories.json order (labels are filled in by applyStatic) */
export function buildCats() {
  $('cat').innerHTML = CATEGORIES.map(c => `<button data-v="${c.id}" aria-pressed="false" data-i="cat_${c.id}"></button>`).join('');
}
/* product type, its fabric/slat groups, and the texts that name them */
function buildType() {
  const type = typeOf(SERIES[state.series]);
  pressGroup($('ptype'), type);
  // buttons only (the glass lens lives here too); a double roller blind: only the groups the edited layer takes
  const fits = !dualOn() ? null : state.side === 'K' ? backCat : frontCat;
  for (const b of $('cat').querySelectorAll('button')) b.hidden = CAT[b.dataset.v].type !== type || (!!fits && !fits(b.dataset.v));
  // texts that name the product: use the "<key>_<type>" variant when there is one
  for (const [id, key] of [['panelH', 'panelH'], ['infoH', 'infoH'], ['doesH', 'doesH'], ['doesNote', 'note'], ['blindLabT', 'blindLab'], ['tiltLabT', 'tiltLab'], ['mcolLabT', 'mcolLab'], ['rmUpT', 'rm_up'], ['rmDownT', 'rm_down']]) {
    const v = dualOn() && I18N.tr[key + '_dual'] !== undefined ? 'dual' : type; // the double roller blind names its front layer
    const k = I18N.tr[key + '_' + v] !== undefined ? key + '_' + v : key; $(id).dataset.i = k; $(id).textContent = t(k); }
  setHint();
}
/* controls of the product(s) on screen; the others are hidden */
export function showControls() {
  const on = activeControls();
  document.querySelectorAll<HTMLElement>('[data-ctl]').forEach(el => { el.hidden = !on.has(el.dataset.ctl); });
}
function buildSeries() {
  const cat = SERIES[state.series].cat; pressGroup($('cat'), cat);
  $('series').innerHTML = SERIES.map((s, i) => s.cat !== cat ? '' : `<button data-i="${i}" aria-pressed="${i === state.series}">${sname(s)}</button>`).join('');
}
function buildSwatches() {
  const s = SERIES[state.series];
  $('swatches').innerHTML = s.colors.map((c, i) => `<button class="sw" data-i="${i}" aria-pressed="${i === state.color}" aria-label="${sname(s)} ${c.code}"><i style="background-image:url('${c.thumb}');background-color:rgb(${c.rgb})"></i><small>${c.code}</small></button>`).join('');
}
export function buildCord() {
  pressGroup($('cord'), state.cord);
  $('ccol').innerHTML = CORD_COLORS.map((c, i) => cordColOk(state.cord, i) ? `<button data-i="${i}" aria-pressed="${i === state.ccol}" aria-label="${i18n.lang === 'en' ? c.en : c.name}" title="${i18n.lang === 'en' ? c.en : c.name}" style="background:${c.metalOnly ? 'linear-gradient(135deg,#f3f4f6,#9ea2a8 55%,#e2e4e7)' : c.hex}"></button>` : '').join('')
    + `<span class="mname">${i18n.lang === 'en' ? CORD_COLORS[state.ccol].en : CORD_COLORS[state.ccol].name}</span>`;
}
function cordText() { const c = CORD_COLORS[state.ccol]; return `${t('cord_' + state.cord)} · ${i18n.lang === 'en' ? c.en : c.name}`; }
const opText = () => t(state.motor ? 'op_motorSpec' : 'op_manualSpec');
function buildLadder() {
  pressGroup($('ladder'), state.ladder);
  const nm = (c: { name: string; en: string }) => i18n.lang === 'en' ? c.en : c.name;
  $('lcol').innerHTML = TAPE_COLORS.map((c, i) => `<button data-i="${i}" aria-pressed="${i === state.lcol}" aria-label="${nm(c)}" title="${nm(c)}" style="background:${c.hex}"></button>`).join('')
    + `<span class="mname">${nm(TAPE_COLORS[state.lcol])}</span>`;
}
export function buildWall() {
  const nm = (c: { name: string; en: string }) => i18n.lang === 'en' ? c.en : c.name;
  const preset = WALL_COLORS.find(c => c.hex === state.wall);
  $('wallc').innerHTML = WALL_COLORS.map(c => `<button data-hex="${c.hex}" class="${c.hex ? '' : 'orig'}" aria-pressed="${c.hex === state.wall}" aria-label="${nm(c)}" title="${nm(c)}"${c.hex ? ` style="background:${c.hex}"` : ''}></button>`).join('')
    + `<label class="wpick" aria-pressed="${!preset}" title="${t('wallPick')}"><input type="color" id="wallPick" value="${state.wall || '#e6e1d8'}" aria-label="${t('wallPick')}"></label>`
    + `<span class="mname">${preset ? nm(preset) : t('wallCustom') + ' ' + state.wall}</span>`;
  wallChip();
}
/* the wall colour shown on the closed "Wall colour" button above the scene */
export function wallChip() { const ch = $('wallChip'); ch.className = 'wallchip' + (state.wall ? '' : ' orig'); ch.style.background = state.wall || ''; }
/* "Üst görünüm": what is seen at the top of the window, one choice instead of two (mechanism + valance), with a small drawing each.
   Roller: cassette / open roll / double (two rolls in one cassette, user: show it among these) / Ada valance; venetian & vertical (where Oba has an Ada for them): the product's own headrail / Ada */
const UST_ICON: Record<string, string> = {
  kaset: '<rect x="6" y="6" width="52" height="11" rx="3" class="hw"/><rect x="9" y="17" width="46" height="19" class="fb"/>',
  acik: '<rect x="5" y="5" width="4" height="13" class="hw"/><rect x="55" y="5" width="4" height="13" class="hw"/><rect x="9" y="7" width="46" height="9" rx="4.5" class="rl"/><rect x="11" y="15" width="42" height="21" class="fb"/>',
  cift: '<rect x="6" y="4" width="52" height="13" rx="3" class="hw"/><rect x="11" y="17" width="44" height="19" class="fb" opacity=".55"/><rect x="9" y="17" width="46" height="11" class="fb"/><rect x="9" y="27" width="46" height="1.6" class="hw"/>',
  ada: '<rect x="4" y="5" width="56" height="10" rx="1" class="va"/><rect x="9" y="15" width="46" height="21" class="fb"/>',
  std: '<rect x="6" y="6" width="52" height="7" rx="2" class="hw"/>' + [16, 21, 26, 31].map(y => `<rect x="9" y="${y}" width="46" height="2.5" class="fb"/>`).join(''),
};
export const ustValue = () => valanceOn() ? 'ada' : typeOf(SERIES[state.series]) !== 'stor' ? 'std' : dualOn() ? 'cift' : state.mech;
function buildUst() {
  const stor = typeOf(SERIES[state.series]) === 'stor', opts = [...(stor ? ['kaset', 'acik', 'cift'] : ['std']), ...(valanceFor() ? ['ada'] : [])], v = ustValue();
  $('ust').innerHTML = opts.map(o => `<button data-v="${o}" aria-pressed="${o === v}"><svg viewBox="0 0 64 40" aria-hidden="true">${UST_ICON[o]}</svg><span>${t('ust_' + o)}</span></button>`).join('');
  $('ustHint').textContent = t('ustHint_' + v);
}
/* "Renk uyumu": Otomatik / Manuel (ui/match.ts) */
export function buildAuto() { pressGroup($('autoHw'), state.autoHw ? '1' : '0'); $('autoHint').textContent = t(state.autoHw ? 'autoHint1' : 'autoHint0'); }
export function buildMech() {
  buildAuto();
  fitMcol(); // only the colours the catalogue offers for this model / product
  const ok = mechChoices();
  $('mcol').innerHTML = ok.map(i => { const m = MECH_COLORS[i]; return `<button data-i="${i}" aria-pressed="${i === state.mcol}" aria-label="${mname(m)}" title="${mname(m)}" style="background:${m.hex}"></button>`; }).join('') + `<span class="mname" id="mname">${mname(MECH_COLORS[state.mcol])}</span>`;
  pressGroup($('motor'), state.motor ? '1' : '0'); pressGroup($('dual'), dualOn() ? '1' : '0'); pressGroup($('kasa'), state.kasa); pressGroup($('etek'), state.etek); pressGroup($('tul'), state.tul ? '1' : '0'); pressGroup($('kapak'), state.kapak);
  // Ada valance colours (s.4)
  const ac = VALANCE_COLORS.map(id => MECH_COLORS.findIndex(m => m.id === id));
  $('acol').innerHTML = ac.map(i => { const m = MECH_COLORS[i]; return `<button data-i="${i}" aria-pressed="${i === state.acol}" aria-label="${mname(m)}" title="${mname(m)}" style="background:${m.hex}"></button>`; }).join('')
    + `<span class="mname">${mname(MECH_COLORS[state.acol])}</span>`;
  buildUst(); buildCord(); buildLadder(); buildWall(); pressGroup($('vside'), state.vside);
  updateDetail(); // the close-up follows every mechanism setting
}
function slatRows(f: ReturnType<typeof fabric>, est: string) {
  const s = f.s, c = f.c, e = (k: string) => (s.est?.includes(k) ? est : ''); // values read off photos (NEOWOOD)
  const rows = [[t('sp_product'), t('CAT_' + s.cat)], [t('sp_color'), (c.name ? `${c.name} · ${c.code}` : c.code)], [t('sp_slat'), `${s.slat} mm` + e('slat')]];
  const width = c.width !== undefined ? c.width : s.width; if (width) rows.push([t('sp_width'), tv(width)]);
  if (s.stack) rows.push([t('sp_stack'), s.stack.map(([d, h]) => t('stackRow', { d: String(d), s: String(h) })).join('<br>') + e('stack')]);
  rows.push([t('sp_mech'), `${t('kaset')} · ${mname(MECH_COLORS[state.mcol])}`]); // venetian blinds always have a cassette
  rows.push([t('motorLab'), opText()]);
  if (hasLadderChoice(s)) { const tc = TAPE_COLORS[state.lcol];
    rows.push([t('ladderLab'), state.ladder === 'bant' ? `${t('ladder_bant')} · ${i18n.lang === 'en' ? tc.en : tc.name}` : t('ladder_ip')]); }
  rows.push([t('sp_tilt'), `${Math.round(state.tilt)}°`], [t('sp_ltNow'), '≈ ' + pct(Math.round(f.Tv * 100)) + est]);
  return rows;
}
function louverRows(f: ReturnType<typeof fabric>, est: string) {
  const s = f.s, c = f.c;
  return [[t('sp_product'), t('CAT_' + s.cat)], [t('sp_series'), sname(s)], [t('sp_color'), c.code], [t('sp_louver'), `${s.slat} mm`],
    [t('sp_rail'), `${t('rail_open')} · ${mname(MECH_COLORS[state.mcol])}`], [t('vsideLab'), t('vside_' + state.vside)], [t('motorLab'), opText()],
    [t('tiltLab_dikey'), `${Math.round(state.tilt)}°`], [t('sp_ltNow'), '≈ ' + pct(Math.round(f.Tv * 100)) + est]];
}
export function buildSpec() {
  const f = fabric(), s = f.s, est = `<span class="est">${t('est')}</span>`;
  // light row: blackout blocks light; light-filtering fabrics show estimated transmission; open weaves show OF
  // a scanned colour shows its measured values (tools/scan_fabric.py); otherwise catalogue, or estimate marked as such
  const meas = `<span class="est meas">${t('measured')}</span>`;
  const of = f.model === 'opaque' ? t('v_blackout')
    : f.measured ? (f.model === 'diffuse' ? t('v_duz', { p: pct(Math.round(f.Tv * 100)) }) : `${pct(+(f.o * 100).toFixed(1))} · ${t('sp_lt')} ${pct(Math.round(f.Tv * 100))}`) + meas
    : f.model === 'diffuse' ? t('v_duz', { p: pct(Math.round(f.Tv * 100)) }) + est : s.ofKnown ? pct(s.of) : '≈ ' + pct(s.of) + est;
  let rows: string[][];
  if (f.model === 'slat') rows = slatRows(f, est);
  else if (f.model === 'louver') rows = louverRows(f, est);
  else {
    rows = [[t('sp_product'), t('CAT_' + s.cat)], [f.model !== 'open' ? t('sp_lt') : t('sp_of'), of], [t('sp_comp'), tv(s.comp)], [t('sp_width'), tv(s.width)]];
    if (s.weight) rows.push([t('sp_weight'), tv(s.weight)]);
    if (s.thick) rows.push([t('sp_thick'), tv(s.thick)]);
    if (s.roll) rows.push([t('sp_roll'), tv(s.roll)]);
    if (s.fr) rows.push([t('sp_fr'), tv(s.fr)]);
    if (s.ab) rows.push([t('sp_ab'), tv(s.ab)]);
    if (typeOf(s) === 'plise') { // pleated: fitted to the glass, cordless, top-down / bottom-up
      if (s.pleat) rows.push([t(s.cell ? 'sp_cell' : 'sp_pleat'), `${s.pleat} mm`]);
      if (s.wash) rows.push([t('sp_wash'), s.wash]);
      rows.push([t('sp_mech'), `${t('pl_mount')} · ${mname(MECH_COLORS[state.mcol])}`]);
    } else {
      const K = activeCassette(), nm = (x: { name: string; en: string }) => i18n.lang === 'en' ? x.en : x.name;
      rows.push([t('sp_mech'), `${state.mech === 'kaset' ? `${nm(K)} (${t('sp_code')} ${K.id})` : t('kasasiz')} · ${mname(MECH_COLORS[state.mcol])}`]);
      rows.push([t('sp_bar'), `${nm(activeBar())} (${t('sp_code')} ${activeBar().id})`]);
      if (state.mech !== 'kaset' && state.kapak) { const C = SIDE_CAPS.find(c => c.id === state.kapak);
        rows.push([t('sp_kapak'), t('kapakSpec', { name: nm(C), kind: t(dualOn() ? 'kapakCift' : 'kapakTek'), col: mname(MECH_COLORS[state.mcol]) }) + `<span class="est">${t('est')}</span>`]); }
      if (dualOn()) { const nm = (side: 'A' | 'K') => { const x = state.sel[side], ss = SERIES[x.series]; return `${sname(ss)} ${ss.colors[x.color].code}`; };
        rows.push([t('sp_dual'), t('dualSpec', { f: nm('A'), b: nm('K') }) + `<span class="est">${t('est')}</span>`]); }
      rows.push(state.motor ? [t('motorLab'), opText()] : [t('cordLab'), cordText()]);
    }
  }
  const V = valanceFor(); if (V && valanceOn()) rows.push([t('sp_ada'), t('adaSpec', { name: V.name, col: mname(MECH_COLORS[state.acol]), cm: (curtainOn() ? VALANCE.bracketCurtain : VALANCE.bracket) / 10 + '' })]);
  if (curtainOn()) rows.push([t('sp_tul'), t('tulSpec')]);
  $('spec').innerHTML = rows.map(r => `<tr><th>${r[0]}</th><td>${r[1]}</td></tr>`).join('');
  $('selName').innerHTML = `${sname(s)}<em>${f.c.code}</em>`;
  updateDetail(); // the close-up shows the chosen fabric / slat too
  const tag = $('sideTag'); tag.hidden = !state.cmp && !dualOn();
  if (dualOn()) { tag.className = 'sidetag layer'; tag.textContent = t('layer_' + state.side); }
  else { tag.className = 'sidetag ' + state.side.toLowerCase(); tag.textContent = t(state.side === 'A' ? 'sideA' : 'sideB'); }
  const M: [string, number, string | null][] = [['m_view', f.view, null], ['m_light', clamp(f.Tv / 0.36), lightPct(f)], ['m_glare', f.glare, null], ['m_pday', f.privDay, null], ['m_pnight', f.privNight, null]];
  $('meters').innerHTML = M.map(m => `<div class="meter"><span>${t(m[0])}</span><b>${m[2] || word(m[1])}</b><div class="bar"><i style="width:${Math.round(m[1] * 100)}%"></i></div></div>`).join('')
    + (f.model === 'slat' || f.model === 'louver' ? `<p class="mnote">${t(f.model === 'slat' ? 'm_tiltNote' : 'm_tiltNoteV')}</p>` : '');
}

export function buildPanel() {
  if (state.side === 'K' && !dualOn()) state.side = 'A'; // the back layer is edited only while the double blind is on
  pressGroup($('side'), state.side); $('sideBox').hidden = !state.cmp;
  $('layerBox').hidden = !dualOn(); pressGroup($('layer'), state.side);
  const cmp = $('cmpBtn') as HTMLButtonElement; cmp.disabled = dualOn(); cmp.title = dualOn() ? t('cmpOffDual') : ''; buildType(); showControls(); buildSeries(); buildSwatches(); buildSpec(); buildMech(); buildLife(); buildSize(); drawLoupe(); }
export function selectAll() { buildPanel(); render(); save(); }
