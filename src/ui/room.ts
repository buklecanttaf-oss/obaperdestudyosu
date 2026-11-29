/* The room the blind is shown in (Salon / Yatak odası). Each room is its own set of photographs (data/scenes.json); a room's
   photos are loaded the first time it is chosen and kept, the facade photos are shared. Switching swaps the photos and the
   scene's measurements, and drops what was measured on the other room's photos (wall mask, camera grain). */
import { $, pressGroup } from '../util';
import { t } from '../i18n';
import { state, save } from '../state';
import { PHOTO_KEYS, W, setRoom, type RoomId } from '../data/scene';
import scenes from '../data/scenes.json';
import { R, loadImage } from '../render/context';
import { render } from '../render/scene';
import { resetWall } from '../render/wall';
import { resetCamera } from '../render/camera';
import { queueHash } from '../share';

const loaded: Partial<Record<RoomId, Record<string, HTMLImageElement>>> = {};
const shared: Record<string, HTMLImageElement> = {}; // the facade photos, the same for every room
let busy: Promise<void> | null = null, shown: RoomId | '' = '';

/* the size the screen needs (1280 or 2528 px wide), AVIF, else WebP, else the old JPEG (REALISM.md A8) */
function photo(file: string) {
  const size = R.cv.width / (R.view.w / W) <= 1280 ? 1280 : 2528;
  return loadImage(`photo/${file}-${size}.avif`).catch(() => loadImage(`photo/${file}-${size}.webp`)).catch(() => loadImage(`photo/${file}.jpg`));
}
async function photosOf(id: RoomId) {
  if (loaded[id]) return loaded[id]!;
  const S = (scenes as any)[id], outside = Object.values(S.outside) as string[], out: Record<string, HTMLImageElement> = {};
  await Promise.all(PHOTO_KEYS.map(async k => {
    out[k] = outside.includes(k) ? (shared[k] ??= await photo(k)) : await photo(S.photoPrefix + k);
  }));
  return (loaded[id] = out);
}
/* show the room: its photos first (the old room stays on screen while they load), then the scene's measurements */
export async function showRoom(id: RoomId) {
  $('room').classList.add('busy');
  const photos = await photosOf(id);
  setRoom(id); R.photos = photos; resetWall(); resetCamera(); shown = id;
  pressGroup($('room'), id); $('room').classList.remove('busy');
}
/* after a shared link changed state.room */
export function followRoom() { if (shown && state.room !== shown) showRoom(state.room).then(render); }
export function bindRoom() {
  $('room').addEventListener('click', ev => {
    const b = (ev.target as HTMLElement).closest<HTMLButtonElement>('button'); if (!b || b.dataset.v === state.room || busy) return;
    state.room = b.dataset.v as RoomId; pressGroup($('room'), state.room);
    busy = showRoom(state.room).then(() => { busy = null; render(); save(); queueHash(); })
      .catch(() => { busy = null; $('room').classList.remove('busy'); $('loading').textContent = t('loadFail'); $('loading').hidden = false; });
  });
}
