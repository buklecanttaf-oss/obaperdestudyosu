/* Control wiring: buttons, sliders, dragging the blind, magnifier, play, share link. */
import { state, box, save } from '../state';
import { $, clamp, pressGroup } from '../util';
import { i18n, t, mname, sname } from '../i18n';
import { SERIES, CATEGORIES, typeOf, sampleById } from '../data/catalog';
import { MECH_COLORS, cordColOk } from '../data/options';
import { fabric } from '../light/fabric';
import { product } from '../products';
import { R } from '../render/context';
import { W, H } from '../data/scene';
import { render } from '../render/scene';
import { lens, renderLens, queueLens, setLens } from '../render/lens';
import { drawLoupe } from '../render/backlit';
import { applyStatic } from './text';
import { buildPanel, buildSpec, buildMech, buildCord, buildBox, buildWall, selectAll, showControls } from './panel';
import { bindCompare } from './compare';
import { bindLife, buildLife } from './life';
import { bindSize, buildSize, sizeText } from './size';
import { token, applyToken, hash, SHARE_BASE, queueHash } from '../share';

export function syncControls() {
  $('hour').value = state.hour; $('blind').value = Math.round(state.blind * 100);
  $('tilt').value = state.tilt; $('ptop').value = Math.round(state.ptop * 100); pressGroup($('vside'), state.vside);
  pressGroup($('view'), state.view); pressGroup($('facade'), state.facade); pressGroup($('season'), state.season); pressGroup($('weather'), state.weather);
  $('cmpBtn').setAttribute('aria-pressed', String(state.cmp));
}

let playing = false, last = 0;
function tick(ts: number) {
  if (!playing) return; const dt = last ? Math.min(0.1, (ts - last) / 1000) : 0; last = ts;
  state.hour += dt * 1.4; if (state.hour > 23) { state.hour = 5; } $('hour').value = state.hour; render(); requestAnimationFrame(tick);
}

export function bindEvents() {
  bindCompare(); bindLife(); bindSize(() => queueHash());
  const cv = R.cv;

  window.addEventListener('hashchange', () => { const h = location.hash.slice(1); if (!h || h === hash.last) return;
    if (applyToken(h)) { hash.last = h; applyStatic(); syncControls(); buildPanel(); render(); } });
  $('shareBtn').addEventListener('click', () => {
    const url = SHARE_BASE() + '#' + token(), msg = $('shareMsg'), fld = $('shareField');
    fld.value = url; fld.hidden = false;
    const fail = () => { msg.textContent = t('copyFail'); fld.focus(); fld.select(); };
    try { navigator.clipboard.writeText(url).then(() => { msg.textContent = t('copied'); }, fail); } catch (e) { fail(); }
  });

  $('lang').addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b || b.dataset.v === i18n.lang) return; i18n.lang = b.dataset.v; applyStatic(); buildPanel(); render(); save();
    $('play').setAttribute('aria-label', t(playing ? 'pause' : 'play')); });
  $('ptype').addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return;
    if (typeOf(SERIES[state.series]) === b.dataset.v) return;
    const cat = CATEGORIES.find(c => c.type === b.dataset.v); if (!cat) return;
    state.series = SERIES.findIndex(s => s.cat === cat.id); state.color = 0; selectAll(); });
  $('ptop').addEventListener('input', ev => { state.ptop = ev.target.value / 100;
    if (state.blind < state.ptop + 0.04) { state.blind = Math.min(1, state.ptop + 0.04); $('blind').value = Math.round(state.blind * 100); }
    render(); save(); });
  $('tilt').addEventListener('input', ev => { state.tilt = +ev.target.value; buildSpec(); render(); save(); });
  $('cat').addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return;
    if (SERIES[state.series].cat === b.dataset.v) return;
    state.series = SERIES.findIndex(s => s.cat === b.dataset.v); state.color = 0; selectAll(); });
  $('series').addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return; state.series = +b.dataset.i; state.color = 0; selectAll(); });
  $('swatches').addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return; state.color = +b.dataset.i; [...$('swatches').children].forEach((x, i) => x.setAttribute('aria-pressed', String(i === state.color))); buildSpec(); buildLife(); buildSize(); render(); drawLoupe(); save(); });
  $('hour').addEventListener('input', ev => { state.hour = +ev.target.value; render(); });
  $('blind').addEventListener('input', ev => { state.blind = ev.target.value / 100; render(); });
  for (const [id, key, num] of [['view', 'view', false], ['facade', 'facade', true], ['season', 'season', false], ['weather', 'weather', false], ['lit', 'lit', false], ['mech', 'mech', false]] as [string, string, boolean][]) {
    $(id).addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return; state[key] = num ? +b.dataset.v : b.dataset.v; pressGroup($(id), b.dataset.v);
      if (key === 'lit') drawLoupe(); else { if (key === 'mech') { buildSpec(); showControls(); save(); } render(); } });
  }
  $('cord').addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return; state.cord = b.dataset.v;
    if (!cordColOk(state.cord, state.ccol)) state.ccol = 0; if (state.cord === 'mz' && state.ccol === 0) state.ccol = 4;
    buildCord(); buildSpec(); render(); save(); });
  $('ccol').addEventListener('click', ev => { const b = ev.target.closest('button[data-i]'); if (!b) return; state.ccol = +b.dataset.i; buildCord(); buildSpec(); render(); save(); });
  $('vside').addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return; state.vside = b.dataset.v; pressGroup($('vside'), state.vside); buildSpec(); render(); save(); });
  $('wallc').addEventListener('click', ev => { const b = ev.target.closest('button[data-hex]'); if (!b) return; state.wall = b.dataset.hex; buildWall(); render(); save(); });
  $('wallc').addEventListener('input', ev => { if (ev.target.id !== 'wallPick') return; state.wall = ev.target.value; render(); save(); }); // live while dragging
  $('wallc').addEventListener('change', ev => { if (ev.target.id === 'wallPick') buildWall(); });
  $('ladder').addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return; state.ladder = b.dataset.v; buildMech(); showControls(); buildSpec(); render(); save(); });
  $('lcol').addEventListener('click', ev => { const b = ev.target.closest('button[data-i]'); if (!b) return; state.lcol = +b.dataset.i; buildMech(); buildSpec(); render(); save(); });
  $('mcol').addEventListener('click', ev => { const b = ev.target.closest('button[data-i]'); if (!b) return; state.mcol = +b.dataset.i; buildMech(); buildSpec(); render(); save(); });
  $('addSample').addEventListener('click', () => { const id = fabric().c.id; if (!box.samples.includes(id) && box.samples.length < 3) box.samples.push(id); $('sentMsg').hidden = true; buildBox(); buildSpec(); });
  $('box3').addEventListener('click', ev => { const b = ev.target.closest('button[data-id]'); if (!b) return; box.samples = box.samples.filter(x => x !== b.dataset.id); $('sentMsg').hidden = true; buildBox(); buildSpec(); });
  $('sendSample').addEventListener('click', () => { const names = box.samples.map(id => { const x = sampleById(id); return sname(x.s) + ' ' + x.c.code; }).join(', ');
    // the mechanism belongs to roller blinds; a box of venetian slat colours only lists the colours
    const roller = box.samples.some(id => typeOf(sampleById(id).s) === 'stor');
    const m = $('sentMsg'); m.textContent = roller ? t('sent', { names, mech: t(state.mech === 'kaset' ? 'kaset' : 'kasasiz').toLowerCase(), mcol: mname(MECH_COLORS[state.mcol]).toLowerCase() }) : t('sentSlats', { names }); if (sizeText()) m.textContent += t('sentSize', { size: sizeText() }); m.hidden = false; });

  let dragging = false;
  function blindFromEvent(ev: PointerEvent) { const r = cv.getBoundingClientRect(); const V = R.view, y = V.y + (ev.clientY - r.top) / r.height * V.h, x = V.x + (ev.clientX - r.left) / r.width * V.w;
    product().dragTo(y, x); $('blind').value = Math.round(state.blind * 100); $('ptop').value = Math.round(state.ptop * 100); render(); }
  function lensFromEvent(ev: PointerEvent) { const r = cv.getBoundingClientRect(); lens.pos = { x: clamp(ev.clientX - r.left, 0, r.width), y: clamp(ev.clientY - r.top, 0, r.height), touch: ev.pointerType === 'touch' }; queueLens(); }
  cv.addEventListener('pointerdown', ev => { cv.setPointerCapture(ev.pointerId); dragging = true;
    if (lens.on) { lensFromEvent(ev); return; }
    blindFromEvent(ev); $('dragHint').hidden = true; });
  cv.addEventListener('pointermove', ev => {
    if (lens.on) { if (ev.pointerType !== 'touch' || dragging) lensFromEvent(ev); return; }
    if (dragging) blindFromEvent(ev); });
  cv.addEventListener('pointerup', ev => { dragging = false; if (lens.on && ev.pointerType === 'touch') { lens.pos = null; renderLens(); } });
  cv.addEventListener('pointercancel', () => { dragging = false; });
  cv.addEventListener('pointerleave', ev => { if (lens.on && ev.pointerType !== 'touch') { lens.pos = null; renderLens(); } });
  cv.addEventListener('wheel', ev => { if (!lens.on) return; ev.preventDefault(); lens.zoom = clamp(lens.zoom + (ev.deltaY < 0 ? 1 : -1), 2, 10); queueLens(); }, { passive: false });
  $('lensBtn').addEventListener('click', () => setLens(!lens.on));
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && lens.on) setLens(false); });

  $('play').addEventListener('click', () => { playing = !playing; last = 0; $('play').setAttribute('aria-label', t(playing ? 'pause' : 'play'));
    $('playIcon').innerHTML = playing ? '<path d="M2 1h2.2v8H2zM5.8 1H8v8H5.8z"/>' : '<path d="M2 1l7 4-7 4z"/>'; if (playing) requestAnimationFrame(tick); });
}
