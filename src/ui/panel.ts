/* Right-hand panel: fabric group and series, swatches, spec table, meters, sample box. */
import { state, box, save } from '../state';
import { $, pressGroup, clamp } from '../util';
import { i18n, I18N, t, pct, tv, mname, sname } from '../i18n';
import { SERIES, CATEGORIES, CAT, typeOf, sampleById, isSlatLike } from '../data/catalog';
import { MECH_COLORS, CORD_COLORS, TAPE_COLORS, WALL_COLORS, cordColOk } from '../data/options';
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
  for (const b of $('cat').children) b.hidden = CAT[b.dataset.v].type !== type;
  // texts that name the product: use the "<key>_<type>" variant when there is one
  for (const [id, key] of [['panelH', 'panelH'], ['doesH', 'doesH'], ['doesNote', 'note'], ['blindLabT', 'blindLab'], ['tiltLabT', 'tiltLab'], ['mcolLabT', 'mcolLab']]) {
    const k = I18N.tr[key + '_' + type] !== undefined ? key + '_' + type : key; $(id).dataset.i = k; $(id).textContent = t(k); }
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
  $('swatches').innerHTML = s.colors.map((c, i) => `<button class="sw" data-i="${i}" aria-pressed="${i === state.color}" aria-label="${sname(s)} ${c.code}"><i style="background-image:url('${c.file}');background-color:rgb(${c.rgb})"></i><small>${c.code}</small></button>`).join('');
}
export function buildCord() {
  pressGroup($('cord'), state.cord);
  $('ccol').innerHTML = CORD_COLORS.map((c, i) => cordColOk(state.cord, i) ? `<button data-i="${i}" aria-pressed="${i === state.ccol}" aria-label="${i18n.lang === 'en' ? c.en : c.name}" title="${i18n.lang === 'en' ? c.en : c.name}" style="background:${c.metalOnly ? 'linear-gradient(135deg,#f3f4f6,#9ea2a8 55%,#e2e4e7)' : c.hex}"></button>` : '').join('')
    + `<span class="mname">${i18n.lang === 'en' ? CORD_COLORS[state.ccol].en : CORD_COLORS[state.ccol].name}</span>`;
}
function cordText() { const c = CORD_COLORS[state.ccol]; return `${t('cord_' + state.cord)} · ${i18n.lang === 'en' ? c.en : c.name}`; }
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
}
export function buildMech() {
  $('mcol').innerHTML = MECH_COLORS.map((m, i) => `<button data-i="${i}" aria-pressed="${i === state.mcol}" aria-label="${mname(m)}" title="${mname(m)}" style="background:${m.hex}"></button>`).join('') + `<span class="mname" id="mname">${mname(MECH_COLORS[state.mcol])}</span>`;
  pressGroup($('mech'), state.mech);
  buildCord(); buildLadder(); buildWall(); pressGroup($('vside'), state.vside);
}
function slatRows(f: ReturnType<typeof fabric>, est: string) {
  const s = f.s, c = f.c, rows = [[t('sp_product'), t('CAT_' + s.cat)], [t('sp_color'), c.name ? `${c.name} · ${c.code}` : c.code], [t('sp_slat'), `${s.slat} mm`]];
  const width = c.width !== undefined ? c.width : s.width; if (width) rows.push([t('sp_width'), tv(width)]);
  if (s.stack) rows.push([t('sp_stack'), s.stack.map(([d, h]) => t('stackRow', { d: String(d), s: String(h) })).join('<br>')]);
  rows.push([t('sp_mech'), `${t('kaset')} · ${mname(MECH_COLORS[state.mcol])}`]); // venetian blinds always have a cassette
  if (hasLadderChoice(s)) { const tc = TAPE_COLORS[state.lcol];
    rows.push([t('ladderLab'), state.ladder === 'bant' ? `${t('ladder_bant')} · ${i18n.lang === 'en' ? tc.en : tc.name}` : t('ladder_ip')]); }
  rows.push([t('sp_tilt'), `${Math.round(state.tilt)}°`], [t('sp_ltNow'), '≈ ' + pct(Math.round(f.Tv * 100)) + est]);
  return rows;
}
function louverRows(f: ReturnType<typeof fabric>, est: string) {
  const s = f.s, c = f.c;
  return [[t('sp_product'), t('CAT_' + s.cat)], [t('sp_series'), sname(s)], [t('sp_color'), c.code], [t('sp_louver'), `${s.slat} mm`],
    [t('sp_rail'), `${t('rail_open')} · ${mname(MECH_COLORS[state.mcol])}`], [t('vsideLab'), t('vside_' + state.vside)],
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
      rows.push([t('sp_mech'), `${t(state.mech === 'kaset' ? 'kaset' : 'kasasiz')} · ${mname(MECH_COLORS[state.mcol])}`]);
      rows.push([t('cordLab'), cordText()]);
    }
  }
  $('spec').innerHTML = rows.map(r => `<tr><th>${r[0]}</th><td>${r[1]}</td></tr>`).join('');
  $('selName').innerHTML = `${sname(s)}<em>${f.c.code}</em>`;
  const tag = $('sideTag'); tag.hidden = !state.cmp; tag.className = 'sidetag ' + state.side.toLowerCase(); tag.textContent = t(state.side === 'A' ? 'sideA' : 'sideB');
  const M: [string, number, string | null][] = [['m_view', f.view, null], ['m_light', clamp(f.Tv / 0.36), lightPct(f)], ['m_glare', f.glare, null], ['m_pday', f.privDay, null], ['m_pnight', f.privNight, null]];
  $('meters').innerHTML = M.map(m => `<div class="meter"><span>${t(m[0])}</span><b>${m[2] || word(m[1])}</b><div class="bar"><i style="width:${Math.round(m[1] * 100)}%"></i></div></div>`).join('');
  const samples = box.samples;
  $('addSample').disabled = samples.includes(f.c.id) || samples.length >= 3;
  $('addSample').textContent = samples.includes(f.c.id) ? t('inBox') : samples.length >= 3 ? t('full') : t(isSlatLike(f.model) ? 'addColor' : 'add');
}
export function buildBox() {
  const samples = box.samples;
  $('box3').innerHTML = samples.length ? samples.map(id => { const x = sampleById(id); if (!x) return ''; return `<span class="chip"><i style="background-image:url('${x.c.file}')"></i>${sname(x.s)} ${x.c.code}<button data-id="${id}" aria-label="${sname(x.s)} ${x.c.code} ${t('remove')}">×</button></span>`; }).join('') : `<span class="note">${t('boxEmpty')}</span>`;
  $('sendSample').disabled = samples.length === 0;
  try { localStorage.setItem('oba-numune', JSON.stringify(samples)); } catch (e) { }
}

export function buildPanel() { pressGroup($('side'), state.side); $('sideBox').hidden = !state.cmp; buildType(); showControls(); buildSeries(); buildSwatches(); buildSpec(); buildMech(); buildBox(); buildLife(); buildSize(); drawLoupe(); }
export function selectAll() { buildPanel(); render(); save(); }
