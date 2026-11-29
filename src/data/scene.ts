/* The room and facade photographs and everything measured on them, in original photo pixels (W×H).
   A new room = a new entry in scenes.json with these values re-measured for its photos (photo_src/<photoPrefix><key>.jpg).
   The rooms share the window wall and camera (the bedroom was made from the living room photo with the window kept), so the
   geometry is the same; setRoom() still copies every field in place, so the exported objects (FAB, PH…) stay the ones in use. */
import scenes from './scenes.json';

export type Rect = number[]; // [x0, y0, x1, y1]
export interface Scene {
  W: number; H: number;
  FAB: { x0: number; x1: number; top: number; bot: number }; // fabric left/right edge and lowest point
  CAS: { x0: number; x1: number; y0: number; y1: number };   // cassette box
  PANES: Rect[];  // the two glass panes, inside view
  XPANES: Rect[]; // the two glass panes, outside view
  floor: { Z0: number; pxPerM: number; cx: number; cy: number; camH: number }; // floor projection
  sunArea: { x0: number; x1: number; y0: number }; // where the sun patch may fall (floor in front of the window)
  chainBottom: number;
  ceilingY: number;
  floorY: number;          // where the floor meets the window wall (a ceiling-to-floor blind ends there); 0 = not possible (worktop, roof slope)        // where the ceiling meets the window wall (a ceiling-mounted head hangs right under it)
  mobileView: number[]; // [x, y, w, h]: the part shown on narrow screens (same aspect ratio, closer to the window)
  walls: number[][];       // wall polygons (x, y, x, y, …) for repainting; refined per pixel by colour (render/wall.ts)
  front: number[][];
  frontFloor?: number[][]; // what stands in front of a ceiling-to-floor blind (default: the furniture of wallExclude)       // furniture standing in front of the window (an armchair's back, flowers): drawn back over the blind
  wallExclude: number[][]; // furniture in front of the walls (sofa, side table, pot) and the window frame
  wallPaintFrom: string;   // the daylight photo the wall's own paint colour is measured from
  facadeLines: { sky: number; eave: number; ground: number }; // outside photo rows: sky above, eave band, wall down to the ground / balustrade
  facadeGlow: { x: number; y0: number; r0: number; y1: number; r1: number }; // warm light spilling onto the facade
  inside: string[]; outside: { day: string; night: string };
  suits: string[];
  look: { a: string; back?: string; mount?: 'dis' | 'tavan' | 'yer'; set: Record<string, unknown> }; // the blind that suits the room best, put up when the room is picked (user)         // product types that suit this room's window best (marked "Önerilen" in the product step)
  photoPrefix: string;
  custom?: boolean;        // the user's own window drawn on an empty wall (render/custom.ts): the geometry below is replaced     // the room's photo file names: photo/<prefix><key>-<w>.avif (inside and facade)
  PH: Record<string, { sky?: number; room?: number; roomRGB?: number[]; day?: number; lamp?: number }>; // measured light per photo
}

export type RoomId = 'living' | 'yatak' | 'otel' | 'ofis' | 'mutfak' | 'balkon' | 'cati' | 'kendi';
export const ROOMS = Object.keys(scenes) as RoomId[];
export const SCENE: Scene = structuredClone((scenes as any).living);
/* switch the room: every field copied into the live objects (arrays and records are refilled, not replaced) */
export function setRoom(id: RoomId) {
  const n = (scenes as any)[id] as Scene, S = SCENE as any;
  for (const k of Object.keys(S)) if (!(k in n)) delete S[k];
  for (const [k, v] of Object.entries(structuredClone(n))) {
    const cur = S[k];
    if (Array.isArray(cur)) cur.splice(0, cur.length, ...(v as unknown[]));
    else if (cur && typeof cur === 'object') { for (const q of Object.keys(cur)) delete cur[q]; Object.assign(cur, v); }
    else S[k] = v;
  }
  Object.assign(BASE, { casY0: SCENE.CAS.y0, casY1: SCENE.CAS.y1, fabTop: SCENE.FAB.top, fabBot: SCENE.FAB.bot }); mounted = ''; geoVer.n++;
}
/* the user's own window (render/custom.ts): its geometry in place of the photographed one */
export function setGeometry(g: { PANES: number[][]; FAB: Scene['FAB']; CAS: Scene['CAS']; chainBottom: number; reveal: number[] }) {
  SCENE.PANES.splice(0, SCENE.PANES.length, ...g.PANES); Object.assign(SCENE.FAB, g.FAB); Object.assign(SCENE.CAS, g.CAS);
  SCENE.chainBottom = g.chainBottom;
  const [x0, y0, x1, y1] = g.reveal; SCENE.wallExclude[0] = [x0, y0, x1, y0, x1, y1, x0, y1];
  Object.assign(BASE, { casY0: SCENE.CAS.y0, casY1: SCENE.CAS.y1, fabTop: SCENE.FAB.top, fabBot: SCENE.FAB.bot }); mounted = ''; geoVer.n++;
}
/* bumped whenever the window geometry changes (room, mount): what is built from it once (the 3D stages' shadow wall) rebuilds */
export const geoVer = { n: 0 };
/* the head as photographed (on the wall over the window); a ceiling mount lifts the cassette and the fabric's top to the ceiling, and
   "tavandan yere" (ceiling to floor, user's photo of a floor-length wooden venetian) also takes the bottom down to the floor */
const BASE = { casY0: SCENE.CAS.y0, casY1: SCENE.CAS.y1, fabTop: SCENE.FAB.top, fabBot: SCENE.FAB.bot };
export const floorDrop = () => mounted === 'yer';
/* what is in front of the blind: furniture before the window, and with a floor-length blind also what stands at the wall */
export const frontOf = () => floorDrop() ? [...SCENE.front, ...(SCENE.frontFloor ?? SCENE.wallExclude.slice(1))] : SCENE.front;
let mounted = '';
export function applyMount(mount: string) {
  if (mount === 'yer' && !SCENE.floorY) mount = 'tavan'; // no floor-length blind here (worktop, roof slope): from the ceiling only
  if (mount === mounted) return; mounted = mount;
  const d = mount === 'tavan' || mount === 'yer' ? SCENE.ceilingY + 2 - BASE.casY0 : 0; // cassette right under the ceiling line
  SCENE.CAS.y0 = BASE.casY0 + d; SCENE.CAS.y1 = BASE.casY1 + d; SCENE.FAB.top = BASE.fabTop + d;
  SCENE.FAB.bot = mount === 'yer' ? SCENE.floorY - 4 : BASE.fabBot; geoVer.n++;
}
/* height above the floor (m) of a scene row on the window wall, from the camera (eye at camH, horizon row cy, pxPerM at the wall):
   fixed to the wall, not to where the cassette is mounted */
export const metresAt = (y: number) => SCENE.floor.camH - (y - SCENE.floor.cy) / SCENE.floor.pxPerM;
/* the glass in metres: bottom / top above the floor, left / right edge and the centre mullion across (0 = camera axis).
   Every room has its own window (the sun on the floor comes through this). */
export function glass() {
  const P = SCENE.PANES, F = SCENE.floor, xm = (x: number) => (x - F.cx) / F.pxPerM;
  return { lo: metresAt(P[0][3]), hi: metresAt(P[0][1]), x0: xm(P[0][0]), x1: xm(P[P.length - 1][2]), mid: P.length > 1 ? xm((P[0][2] + P[P.length - 1][0]) / 2) : NaN }; // one sash: no mullion
}
export const { W, H, FAB, CAS, PANES, XPANES, PH } = SCENE;
export const PHOTO_KEYS = Object.keys(PH);

/* floor projection (metres): camera ~1.3 m high, back wall at 426 px/m */
export const projF = (X: number, Y: number, D: number) => {
  const F = SCENE.floor, s = F.pxPerM * F.Z0 / (F.Z0 - D);
  return [F.cx + X * s, F.cy + (F.camH - Y) * s];
};
