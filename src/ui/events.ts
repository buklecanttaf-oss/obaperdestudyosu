/* Control wiring: buttons, sliders, dragging the blind, magnifier, play, share link. */
import { state, save, motorOn, dualOn, fitDual } from '../state';
import { $, clamp, pressGroup } from '../util';
import { i18n, t, sname } from '../i18n';
import { SERIES, CATEGORIES, typeOf } from '../data/catalog';
import { cordColOk, CONTACT_EMAIL } from '../data/options';
import { fabric } from '../light/fabric';
import { product } from '../products';
import { R } from '../render/context';
import { W, H, FAB, CAS } from '../data/scene';
import { go } from './summary';
import { render } from '../render/scene';
import { lens, renderLens, queueLens, setLens, LENS_MIN, LENS_MAX } from '../render/lens';
import { drawLoupe } from '../render/backlit';
import { applyStatic } from './text';
import { buildPanel, buildSpec, buildMech, buildCord, buildWall, wallChip, selectAll, showControls, buildAuto } from './panel';
import { autoMatch } from './match';
import { bindCompare } from './compare';
import { bindLife, buildLife } from './life';
import { bindSize, buildSize } from './size';
import { token, applyToken, hash, SHARE_BASE, queueHash } from '../share';
import { followRoom } from './room';

export function syncControls() {
  $('hour').value = state.hour; $('blind').value = Math.round(state.blind * 100); $('bblind').value = Math.round(state.bblind * 100);
  $('tilt').value = state.tilt; $('ptop').value = Math.round(state.ptop * 100); pressGroup($('vside'), state.vside);
  pressGroup($('room'), state.room); pressGroup($('view'), state.view); pressGroup($('facade'), state.facade); pressGroup($('season'), state.season); pressGroup($('weather'), state.weather);
  $('cmpBtn').setAttribute('aria-pressed', String(state.cmp));
}

/* remote control of the motorised blind: the blind travels to fully up/open (0) or down/closed (1) at a steady pace until
   it arrives or Stop is pressed. MOTOR_FULL_S is a demo pace (a real motor's speed depends on the model and the blind size). */
const MOTOR_FULL_S = 7;
const motor = { target: -1, last: 0, key: 'blind' as 'blind' | 'bblind' };
function motorTick(ts: number) {
  if (motor.target < 0) return;
  if (!motorOn()) { motorStop(); return; } // switched to a product without a motor
  const dt = motor.last ? Math.min(0.1, (ts - motor.last) / 1000) : 0; motor.last = ts;
  const k = motor.key, d = motor.target - state[k], step = dt / MOTOR_FULL_S;
  state[k] = Math.abs(d) <= step ? motor.target : state[k] + Math.sign(d) * step;
  $(k).value = Math.round(state[k] * 100);
  render();
  if (state[k] === motor.target) { motorStop(); save(); return; }
  requestAnimationFrame(motorTick);
}
export function motorStop() { if (motor.target >= 0) { motor.target = -1; queueHash(); } }
function motorGo(target: number) {
  const running = motor.target >= 0; motor.target = target; motor.last = 0;
  motor.key = dualOn() && state.side === 'K' ? 'bblind' : 'blind'; // a double blind: the remote drives the layer edited in the panel
  if (!running) requestAnimationFrame(motorTick);
}

let playing = false, last = 0;
function tick(ts: number) {
  if (!playing) return; const dt = last ? Math.min(0.1, (ts - last) / 1000) : 0; last = ts;
  state.hour += dt * 1.4; if (state.hour > 23) { state.hour = 5; } $('hour').value = state.hour; render(); requestAnimationFrame(tick);
}

export function bindEvents() {
  bindCompare(); bindLife(); bindSize(() => queueHash());
  // "Perdesiz": the room without the blind, to compare before / after (pressed again, or any change in the panel, brings it back)
  const bare = (on: boolean) => { if (R.bare === on) return; R.bare = on; $('bareBtn').setAttribute('aria-pressed', String(on)); $('box').classList.toggle('bare', on); $('box').dataset.bare = t('bareOn'); render(); };
  $('bareBtn').addEventListener('click', () => bare(!R.bare));
  document.querySelector('.panel')!.addEventListener('click', () => bare(false));
  const cv = R.cv;

  window.addEventListener('hashchange', () => { const h = location.hash.slice(1); if (!h || h === hash.last) return;
    if (applyToken(h)) { hash.last = h; applyStatic(); syncControls(); buildPanel(); render(); followRoom(); } });
  $('shareBtn').addEventListener('click', () => {
    const url = SHARE_BASE() + '#' + token(), msg = $('shareMsg'), fld = $('shareField');
    fld.value = url; fld.hidden = false;
    const fail = () => { msg.textContent = t('copyFail'); fld.focus(); fld.select(); };
    try { navigator.clipboard.writeText(url).then(() => { msg.textContent = t('copied'); }, fail); } catch (e) { fail(); }
  });

  // "Contact us": a mail to Oba with what is on screen (the spec table, the size if given) and a link to this exact view
  $('contactBtn').addEventListener('click', () => {
    const rows = (el: HTMLElement | null) => el ? [...el.querySelectorAll('tr')].map(r => [...r.children].map(c => (c.textContent || '').replace(/\s+/g, ' ').trim()).filter(Boolean).join(': ')).filter(Boolean) : [];
    const nm = (side: 'A' | 'K') => { const x = state.sel[side], s = SERIES[x.series]; return `${sname(s)} ${s.colors[x.color].code}`; };
    const f = fabric(), name = dualOn() ? `${nm('A')} + ${nm('K')}` : `${sname(f.s)} ${f.c.code}`; // the spec table may sit in a closed <details>: textContent, not innerText
    const size = rows($('sizeRes').querySelector('table'));
    const body = [t('mailHi'), '', name, ...rows($('spec')).map(r => '- ' + r),
      ...(size.length ? ['', t('mailSize') + ':', ...size.map(r => '- ' + r)] : []),
      '', t('mailLink'), SHARE_BASE() + '#' + token(), '', t('mailBye')].join('\n');
    const url = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(t('mailSubj', { name }))}&body=${encodeURIComponent(body)}`;
    (window as any).__obaMail = url; // for checks from the console
    location.href = url;
  });
  $('lang').addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b || b.dataset.v === i18n.lang) return; i18n.lang = b.dataset.v; applyStatic(); buildPanel(); render(); save();
    $('play').setAttribute('aria-label', t(playing ? 'pause' : 'play')); });
  $('ptype').addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return;
    if (typeOf(SERIES[state.series]) === b.dataset.v) return;
    const cat = CATEGORIES.find(c => c.type === b.dataset.v); if (!cat) return;
    if (!state.cmp) state.side = 'A'; // never put another product on the double blind's back layer
    state.series = SERIES.findIndex(s => s.cat === cat.id); state.color = 0; autoMatch(); selectAll(); });
  $('ptop').addEventListener('input', ev => { state.ptop = ev.target.value / 100;
    if (state.blind < state.ptop + 0.04) { state.blind = Math.min(1, state.ptop + 0.04); $('blind').value = Math.round(state.blind * 100); }
    render(); save(); });
  $('tilt').addEventListener('input', ev => { state.tilt = +ev.target.value; buildSpec(); render(); save(); });
  $('cat').addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return;
    if (SERIES[state.series].cat === b.dataset.v) return;
    state.series = SERIES.findIndex(s => s.cat === b.dataset.v); state.color = 0; autoMatch(); selectAll(); });
  $('series').addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return; state.series = +b.dataset.i; state.color = 0; autoMatch(); selectAll(); });
  // "Renk uyumu": a colour picked by hand switches matching off; "Otomatik" matches again (ui/match.ts)
  function manual() { if (state.autoHw) { state.autoHw = false; buildAuto(); } }
  function fitAfter() { autoMatch(); } // a new mechanism model offers other colours: match again while automatic
  $('autoHw').addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return; state.autoHw = b.dataset.v === '1';
    autoMatch(); buildAuto(); buildMech(); buildCord(); buildSpec(); render(); save(); queueHash(); });
  $('swatches').addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return; state.color = +b.dataset.i; [...$('swatches').children].forEach((x, i) => x.setAttribute('aria-pressed', String(i === state.color))); autoMatch(); buildMech(); buildCord(); buildSpec(); buildLife(); buildSize(); render(); drawLoupe(); save(); });
  $('hour').addEventListener('input', ev => { state.hour = +ev.target.value; render(); });
  $('blind').addEventListener('input', ev => { motorStop(); state.blind = ev.target.value / 100; render(); });
  // roller blind: cassette model and bottom bar (Oba aluminium rail catalogue); the colour list follows the model
  for (const k of ['kasa', 'etek'] as const) $(k).addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return; state[k] = b.dataset.v; fitAfter(); buildMech(); buildSpec(); render(); save(); });
  // roller without cassette: decorative side caps (their colour list replaces the brackets' one)
  // (always offered for the roller: choosing a cap takes the blind off its cassette, as the caps hold an open roll)
  $('kapak').addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return; state.kapak = b.dataset.v;
    if (state.kapak && state.mech === 'kaset') state.mech = 'acik';
    fitAfter(); buildMech(); buildSpec(); showControls(); render(); save(); });
  // Ada valance in front of the mechanism, and its colour
  // "Üst görünüm": cassette / open roll / the product's own headrail / Ada valance, one choice
  $('ust').addEventListener('click', ev => { const b = ev.target.closest('button[data-v]'); if (!b) return; const v = b.dataset.v;
    if (v === 'cift') { // double roller in Oba's double cassette: the same as "Çift mekanizma" used to do
      motorStop(); Object.assign(state, { dual: true, ada: false, mech: 'kaset', kapak: '', cmp: false }); fitDual(); if (state.bblind < 0.05) state.bblind = 0.35;
      state.side = 'A'; syncControls(); selectAll(); queueHash(); return; }
    const wasDual = dualOn(); state.dual = false; if (wasDual) state.side = 'A';
    state.ada = v === 'ada';
    if (v === 'kaset') { state.mech = 'kaset'; state.kapak = ''; } else if (v === 'acik') state.mech = 'acik';
    if (wasDual) { autoMatch(); syncControls(); selectAll(); queueHash(); return; }
    fitAfter(); buildMech(); showControls(); buildSpec(); render(); save(); queueHash(); });
  $('tul').addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return; state.tul = b.dataset.v === '1'; buildMech(); buildSpec(); render(); save(); });
  $('acol').addEventListener('click', ev => { const b = ev.target.closest('button[data-i]'); if (!b) return; state.acol = +b.dataset.i; manual(); buildMech(); buildSpec(); render(); save(); });
  $('bblind').addEventListener('input', ev => { motorStop(); state.bblind = ev.target.value / 100; render(); });
  // double roller blind: a sheer in front, a blackout behind; switching it on shows both (the back one partly down)
  $('dual').addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return; motorStop();
    state.dual = b.dataset.v === '1';
    if (state.dual) { state.cmp = false; fitDual(); if (state.bblind < 0.05) state.bblind = 0.35; }
    state.side = 'A'; syncControls(); selectAll(); queueHash(); });
  $('layer').addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b || !dualOn()) return; motorStop(); state.side = b.dataset.v; buildPanel(); render(); });
  $('motor').addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return; state.motor = b.dataset.v === '1'; if (!state.motor) motorStop();
    buildMech(); showControls(); buildSpec(); render(); save(); queueHash(); });
  $('remote').addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b || !motorOn()) return;
    if (b.dataset.v === 'stop') motorStop(); else motorGo(+b.dataset.v); });
  for (const [id, key, num] of [['view', 'view', false], ['facade', 'facade', true], ['season', 'season', false], ['weather', 'weather', false], ['lit', 'lit', false]] as [string, string, boolean][]) {
    $(id).addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return; state[key] = num ? +b.dataset.v : b.dataset.v; pressGroup($(id), b.dataset.v);
      if (key === 'lit') drawLoupe(); else render(); });
  }
  $('cord').addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return; state.cord = b.dataset.v;
    if (!cordColOk(state.cord, state.ccol)) state.ccol = 0; if (state.cord === 'mz' && state.ccol === 0) state.ccol = 4;
    autoMatch();
    buildCord(); buildSpec(); render(); save(); });
  $('ccol').addEventListener('click', ev => { const b = ev.target.closest('button[data-i]'); if (!b) return; state.ccol = +b.dataset.i; manual(); buildCord(); buildSpec(); render(); save(); });
  $('vside').addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return; state.vside = b.dataset.v; pressGroup($('vside'), state.vside); buildSpec(); render(); save(); });
  $('wallc').addEventListener('click', ev => { const b = ev.target.closest('button[data-hex]'); if (!b) return; state.wall = b.dataset.hex; buildWall(); render(); save(); });
  $('wallc').addEventListener('input', ev => { if (ev.target.id !== 'wallPick') return; state.wall = ev.target.value; wallChip(); render(); save(); }); // live while dragging
  $('wallc').addEventListener('change', ev => { if (ev.target.id === 'wallPick') buildWall(); });
  $('ladder').addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return; state.ladder = b.dataset.v; autoMatch(); buildMech(); showControls(); buildSpec(); render(); save(); });
  $('lcol').addEventListener('click', ev => { const b = ev.target.closest('button[data-i]'); if (!b) return; state.lcol = +b.dataset.i; manual(); buildMech(); buildSpec(); render(); save(); });
  $('mcol').addEventListener('click', ev => { const b = ev.target.closest('button[data-i]'); if (!b) return; state.mcol = +b.dataset.i; manual(); buildMech(); buildSpec(); render(); save(); });

  let dragging = false;
  function blindFromEvent(ev: PointerEvent) { const r = cv.getBoundingClientRect(); const V = R.view, y = V.y + (ev.clientY - r.top) / r.height * V.h, x = V.x + (ev.clientX - r.left) / r.width * V.w;
    motorStop(); product().dragTo(y, x); $('blind').value = Math.round(state.blind * 100); $('bblind').value = Math.round(state.bblind * 100); $('ptop').value = Math.round(state.ptop * 100); render(); }
  function lensFromEvent(ev: PointerEvent) { const r = cv.getBoundingClientRect(); lens.pos = { x: clamp(ev.clientX - r.left, 0, r.width), y: clamp(ev.clientY - r.top, 0, r.height), touch: ev.pointerType === 'touch' }; queueLens(); }
  /* the headrail / valance in the room is a button: a click there opens its setting in the panel instead of moving the blind */
  const scenePt = (ev: PointerEvent) => { const r = cv.getBoundingClientRect(), V = R.view; return { x: V.x + (ev.clientX - r.left) / r.width * V.w, y: V.y + (ev.clientY - r.top) / r.height * V.h }; };
  const onHeadrail = (ev: PointerEvent) => { if (lens.on || state.cmp || state.view !== 'in') return false; const p = scenePt(ev);
    return p.x > FAB.x0 - 70 && p.x < FAB.x1 + 70 && p.y > Math.min(CAS.y0, CAS.y1 - 50) - 12 && p.y < Math.max(CAS.y1, CAS.y0 + 60) + 6; };
  cv.addEventListener('pointerdown', ev => {
    if (onHeadrail(ev)) { const ust = document.getElementById('ust')?.closest('[data-ctl]'); go(ust && !ust.hasAttribute('hidden') ? 'ust' : 'mcol'); $('dragHint').hidden = true; return; }
    cv.setPointerCapture(ev.pointerId); dragging = true;
    if (lens.on) { lensFromEvent(ev); return; }
    const r = cv.getBoundingClientRect(), y = R.view.y + (ev.clientY - r.top) / r.height * R.view.h;
    if (product().pickLayer?.(y)) buildPanel(); // a double blind: grab the layer whose hem is nearest
    blindFromEvent(ev); $('dragHint').hidden = true; });
  cv.addEventListener('pointermove', ev => {
    if (!dragging && ev.pointerType === 'mouse') { const h = onHeadrail(ev); cv.style.cursor = h ? 'pointer' : ''; cv.title = h ? t('headTip') : ''; }
    if (lens.on) { if (ev.pointerType !== 'touch' || dragging) lensFromEvent(ev); return; }
    if (dragging) blindFromEvent(ev); });
  cv.addEventListener('pointerup', ev => { dragging = false; if (lens.on && ev.pointerType === 'touch') { lens.pos = null; renderLens(); } });
  cv.addEventListener('pointercancel', () => { dragging = false; });
  cv.addEventListener('pointerleave', ev => { if (lens.on && ev.pointerType !== 'touch') { lens.pos = null; renderLens(); } });
  cv.addEventListener('wheel', ev => { if (!lens.on) return; ev.preventDefault(); lens.zoom = clamp(lens.zoom * (ev.deltaY < 0 ? 1.25 : 0.8), LENS_MIN, LENS_MAX); queueLens(); }, { passive: false }); // steps ×1.25: 2 … 40
  $('lensBtn').addEventListener('click', () => setLens(!lens.on));
  // the wall colour popover closes on a click elsewhere or Escape
  document.addEventListener('click', ev => { const p = $('wallPop') as HTMLDetailsElement; if (p.open && !p.contains(ev.target as Node)) p.open = false; });
  document.addEventListener('keydown', ev => { const p = $('wallPop') as HTMLDetailsElement; if (ev.key === 'Escape' && p.open) { p.open = false; p.querySelector('summary')?.focus(); } });
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && lens.on) setLens(false); });

  $('play').addEventListener('click', () => { playing = !playing; last = 0; $('play').setAttribute('aria-label', t(playing ? 'pause' : 'play'));
    $('playIcon').innerHTML = playing ? '<path d="M2 1h2.2v8H2zM5.8 1H8v8H5.8z"/>' : '<path d="M2 1l7 4-7 4z"/>'; if (playing) requestAnimationFrame(tick); });
}
