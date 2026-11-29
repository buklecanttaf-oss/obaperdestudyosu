/* The room the blind is shown in (Salon / Yatak odası). Each room is its own set of photographs (data/scenes.json); a room's
   photos (inside and its own facade) are loaded the first time it is chosen and kept. Switching swaps the photos and the
   scene's measurements, and drops what was measured on the other room's photos (wall mask, camera grain). */
import { $, pressGroup } from '../util';
import { t } from '../i18n';
import { state, save } from '../state';
import { PHOTO_KEYS, SCENE, W, setRoom, type RoomId } from '../data/scene';
import scenes from '../data/scenes.json';
import { R, loadImage } from '../render/context';
import { render } from '../render/scene';
import { resetWall } from '../render/wall';
import { resetCamera } from '../render/camera';
import { queueHash } from '../share';
import { applyLook } from './presets';
import { buildSize } from './size';
import { fitCustom, customGeometry, composeCustom, type Custom } from '../render/custom';

const loaded: Partial<Record<RoomId, Record<string, HTMLImageElement>>> = {};
let busy: Promise<void> | null = null, shown: RoomId | '' = '';

/* the size the screen needs (1280 or 2528 px wide), AVIF, else WebP, else the old JPEG (REALISM.md A8) */
function photo(file: string) {
  const size = R.cv.width / (R.view.w / W) <= 1280 ? 1280 : 2528;
  return loadImage(`photo/${file}-${size}.avif`).catch(() => loadImage(`photo/${file}-${size}.webp`)).catch(() => loadImage(`photo/${file}.jpg`));
}
/* "Kendi odan": the empty room's photos, and the living room's window photos for the view through the user's window */
const raw: { wall: Record<string, HTMLImageElement>; view: Record<string, HTMLImageElement> } = { wall: {}, view: {} };
const VIEW_RECT = (scenes as any).living.PANES as number[][];
function composeAll() {
  const c = fitCustom(state.custom), out: Record<string, any> = { ...loaded.living };
  for (const k of Object.keys(raw.wall)) out[k] = composeCustom(raw.wall[k], raw.view[k], VIEW_RECT, c, W, (scenes as any).kendi.H, (scenes as any).kendi.front);
  return out;
}
async function photosOf(id: RoomId) {
  if ((scenes as any)[id].custom) { // the user's window: composed on the empty wall (render/custom.ts)
    const inside = (scenes as any)[id].inside as string[];
    await Promise.all(PHOTO_KEYS.map(async k => { if (inside.includes(k)) { raw.wall[k] ??= await photo('bos-' + k); raw.view[k] ??= await photo(k); } }));
    loaded.living ??= await photosOf('living');
    return composeAll();
  }
  if (loaded[id]) return loaded[id]!;
  const pre = (scenes as any)[id].photoPrefix as string, out: Record<string, HTMLImageElement> = {};
  await Promise.all(PHOTO_KEYS.map(async k => { out[k] = await photo(pre + k); }));
  return (loaded[id] = out);
}
/* show the room: its photos first (the old room stays on screen while they load), then the scene's measurements */
export async function showRoom(id: RoomId) {
  $('room').classList.add('busy');
  const photos = await photosOf(id);
  setRoom(id); if (SCENE.custom) customGeometry(fitCustom(state.custom));
  R.photos = photos; resetWall(); resetCamera(); shown = id;
  pressGroup($('room'), id); $('room').classList.remove('busy'); markSuits();
}
/* what suits this room's window: a badge on those product types and one line of advice next to the room tabs */
export function markSuits() {
  for (const b of $('ptype').querySelectorAll('button') as NodeListOf<HTMLElement>) { const on = SCENE.suits.includes(b.dataset.v!); b.classList.toggle('rec', on); b.dataset.rec = on ? t('recBadge') : ''; }
  $('roomTip').textContent = t('tip_' + (shown || state.room));
  const yer = $('mount').querySelector('button[data-v=yer]') as HTMLElement | null; if (yer) yer.hidden = !SCENE.floorY; // worktop, roof slope
  // the user's own window: its form shows; there is no photo of it from outside
  $('customForm').hidden = !SCENE.custom; (($('view').querySelector('button[data-v=out]')) as HTMLElement).hidden = !!SCENE.custom;
  if (SCENE.custom && state.view === 'out') { state.view = 'in'; pressGroup($('view'), 'in'); }
  if (SCENE.custom) fillCustomForm();
  // the wall colours sit in the form here (the user missed them in the small "Duvar rengi" button), back in the button elsewhere
  const slot = SCENE.custom ? $('cuWallSlot') : $('wallPop').querySelector('.popbody')!; if ($('wallc').parentElement !== slot) slot.appendChild($('wallc'));
  ($('wallPop') as HTMLElement).hidden = !!SCENE.custom;
}
/* the window form of "Kendi odan" */
function fillCustomForm() {
  const c = fitCustom(state.custom);
  for (const k of ['w', 'h', 'sill'] as const) { const el = $('cu_' + k) as HTMLInputElement; if (document.activeElement !== el) el.value = String(c[k]); }
  pressGroup($('cu_n'), String(c.n)); pressGroup($('cu_frame'), c.frame);
}
let redo = 0;
function customChanged() {
  const c = fitCustom(state.custom); state.win.w = c.w; state.win.h = c.h; // what is typed stays as typed; the drawing uses the fitted sizes
  clearTimeout(redo); redo = window.setTimeout(() => { // typing "120": wait for the whole number
    if (!SCENE.custom) return;
    customGeometry(fitCustom(state.custom)); R.photos = composeAll(); fillCustomForm(); resetWall(); resetCamera(); buildSize(); render(); save(); queueHash();
  }, 180);
}
/* after a shared link changed state.room */
export function followRoom() { if (shown && state.room !== shown) showRoom(state.room).then(render); }
export function bindRoom() {
  document.addEventListener('oba:lang', markSuits);
  for (const k of ['w', 'h', 'sill'] as const) $('cu_' + k).addEventListener('input', ev => { const v = +(ev.target as HTMLInputElement).value; if (v > 0 || k === 'sill') { state.custom = { ...state.custom, [k]: v }; customChanged(); } });
  $('cu_n').addEventListener('click', ev => { const b = (ev.target as HTMLElement).closest('button'); if (!b) return; state.custom = { ...state.custom, n: +b.dataset.v! }; pressGroup($('cu_n'), b.dataset.v); customChanged(); });
  $('cu_frame').addEventListener('click', ev => { const b = (ev.target as HTMLElement).closest('button'); if (!b) return; state.custom = { ...state.custom, frame: b.dataset.v as Custom['frame'] }; pressGroup($('cu_frame'), b.dataset.v); customChanged(); });
  $('room').addEventListener('click', ev => {
    const b = (ev.target as HTMLElement).closest<HTMLButtonElement>('button'); if (!b || b.dataset.v === state.room || busy) return;
    state.room = b.dataset.v as RoomId; pressGroup($('room'), state.room);
    // the room's own best-suited blind comes with it (fabric, hardware, mounting), like a ready look
    busy = showRoom(state.room).then(() => { busy = null; applyLook((scenes as any)[state.room].look); })
      .catch(() => { busy = null; $('room').classList.remove('busy'); $('loading').textContent = t('loadFail'); $('loading').hidden = false; });
  });
}
