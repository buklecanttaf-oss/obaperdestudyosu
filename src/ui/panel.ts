/* Right-hand panel: fabric group and series, swatches, spec table, meters, sample box. */
import { state, box, save } from '../state';
import { $, pressGroup, clamp } from '../util';
import { i18n, t, pct, tv, mname } from '../i18n';
import { SERIES, CATEGORIES, sampleById } from '../data/catalog';
import { MECH_COLORS, CORD_COLORS, cordColOk } from '../data/options';
import { fabric } from '../light/fabric';
import { drawLoupe } from '../render/backlit';
import { render } from '../render/scene';
import { word, lightPct } from './text';

/* one button per fabric group, in categories.json order (labels are filled in by applyStatic) */
export function buildCats() {
  $('cat').innerHTML = CATEGORIES.map(c => `<button data-v="${c.id}" aria-pressed="false" data-i="cat_${c.id}"></button>`).join('');
}
function buildSeries() {
  const cat = SERIES[state.series].cat; pressGroup($('cat'), cat);
  $('series').innerHTML = SERIES.map((s, i) => s.cat !== cat ? '' : `<button data-i="${i}" aria-pressed="${i === state.series}">${s.name}</button>`).join('');
}
function buildSwatches() {
  const s = SERIES[state.series];
  $('swatches').innerHTML = s.colors.map((c, i) => `<button class="sw" data-i="${i}" aria-pressed="${i === state.color}" aria-label="${s.name} ${c.code}"><i style="background-image:url('${c.file}');background-color:rgb(${c.rgb})"></i><small>${c.code}</small></button>`).join('');
}
export function buildCord() {
  pressGroup($('cord'), state.cord);
  $('ccol').innerHTML = CORD_COLORS.map((c, i) => cordColOk(state.cord, i) ? `<button data-i="${i}" aria-pressed="${i === state.ccol}" aria-label="${i18n.lang === 'en' ? c.en : c.name}" title="${i18n.lang === 'en' ? c.en : c.name}" style="background:${c.metalOnly ? 'linear-gradient(135deg,#f3f4f6,#9ea2a8 55%,#e2e4e7)' : c.hex}"></button>` : '').join('')
    + `<span class="mname">${i18n.lang === 'en' ? CORD_COLORS[state.ccol].en : CORD_COLORS[state.ccol].name}</span>`;
}
function cordText() { const c = CORD_COLORS[state.ccol]; return `${t('cord_' + state.cord)} · ${i18n.lang === 'en' ? c.en : c.name}`; }
export function buildMech() {
  $('mcol').innerHTML = MECH_COLORS.map((m, i) => `<button data-i="${i}" aria-pressed="${i === state.mcol}" aria-label="${mname(m)}" title="${mname(m)}" style="background:${m.hex}"></button>`).join('') + `<span class="mname" id="mname">${mname(MECH_COLORS[state.mcol])}</span>`;
  pressGroup($('mech'), state.mech);
  buildCord();
}
export function buildSpec() {
  const f = fabric(), s = f.s, est = `<span class="est">${t('est')}</span>`;
  // light row: blackout blocks light; light-filtering fabrics show estimated transmission; open weaves show OF
  const of = f.model === 'opaque' ? t('v_blackout') : f.model === 'diffuse' ? t('v_duz', { p: pct(Math.round(f.Tv * 100)) }) + est : s.ofKnown ? pct(s.of) : '≈ ' + pct(s.of) + est;
  const rows = [[t('sp_product'), t('CAT_' + s.cat)], [f.model !== 'open' ? t('sp_lt') : t('sp_of'), of], [t('sp_comp'), tv(s.comp)], [t('sp_width'), tv(s.width)]];
  if (s.weight) rows.push([t('sp_weight'), tv(s.weight)]);
  if (s.thick) rows.push([t('sp_thick'), tv(s.thick)]);
  if (s.roll) rows.push([t('sp_roll'), tv(s.roll)]);
  if (s.fr) rows.push([t('sp_fr'), tv(s.fr)]);
  if (s.ab) rows.push([t('sp_ab'), tv(s.ab)]);
  rows.push([t('sp_mech'), `${t(state.mech === 'kaset' ? 'kaset' : 'kasasiz')} · ${mname(MECH_COLORS[state.mcol])}`]);
  rows.push([t('cordLab'), cordText()]);
  $('spec').innerHTML = rows.map(r => `<tr><th>${r[0]}</th><td>${r[1]}</td></tr>`).join('');
  $('selName').innerHTML = `${s.name}<em>${f.c.code}</em>`;
  const tag = $('sideTag'); tag.hidden = !state.cmp; tag.className = 'sidetag ' + state.side.toLowerCase(); tag.textContent = t(state.side === 'A' ? 'sideA' : 'sideB');
  const M: [string, number, string | null][] = [['m_view', f.view, null], ['m_light', clamp(f.Tv / 0.36), lightPct(f)], ['m_glare', f.glare, null], ['m_pday', f.privDay, null], ['m_pnight', f.privNight, null]];
  $('meters').innerHTML = M.map(m => `<div class="meter"><span>${t(m[0])}</span><b>${m[2] || word(m[1])}</b><div class="bar"><i style="width:${Math.round(m[1] * 100)}%"></i></div></div>`).join('');
  const samples = box.samples;
  $('addSample').disabled = samples.includes(f.c.id) || samples.length >= 3;
  $('addSample').textContent = samples.includes(f.c.id) ? t('inBox') : samples.length >= 3 ? t('full') : t('add');
}
export function buildBox() {
  const samples = box.samples;
  $('box3').innerHTML = samples.length ? samples.map(id => { const x = sampleById(id); if (!x) return ''; return `<span class="chip"><i style="background-image:url('${x.c.file}')"></i>${x.s.name} ${x.c.code}<button data-id="${id}" aria-label="${x.s.name} ${x.c.code} ${t('remove')}">×</button></span>`; }).join('') : `<span class="note">${t('boxEmpty')}</span>`;
  $('sendSample').disabled = samples.length === 0;
  try { localStorage.setItem('oba-numune', JSON.stringify(samples)); } catch (e) { }
}

export function buildPanel() { pressGroup($('side'), state.side); $('sideBox').hidden = !state.cmp; buildSeries(); buildSwatches(); buildSpec(); buildMech(); buildBox(); drawLoupe(); }
export function selectAll() { buildPanel(); render(); save(); }
