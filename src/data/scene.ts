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
  mobileView: number[]; // [x, y, w, h]: the part shown on narrow screens (same aspect ratio, closer to the window)
  walls: number[][];       // wall polygons (x, y, x, y, …) for repainting; refined per pixel by colour (render/wall.ts)
  wallExclude: number[][]; // furniture in front of the walls (sofa, side table, pot) and the window frame
  wallPaintFrom: string;   // the daylight photo the wall's own paint colour is measured from
  facadeGlow: { x: number; y0: number; r0: number; y1: number; r1: number }; // warm light spilling onto the facade
  inside: string[]; outside: { day: string; night: string };
  photoPrefix: string;     // the room's photo file names: photo/<prefix><key>-<w>.avif (the facade photos are shared)
  PH: Record<string, { sky?: number; room?: number; roomRGB?: number[]; day?: number; lamp?: number }>; // measured light per photo
}

export type RoomId = 'living' | 'yatak';
export const ROOMS = Object.keys(scenes) as RoomId[];
export const SCENE: Scene = structuredClone((scenes as any).living);
/* switch the room: every field copied into the live objects (arrays and records are refilled, not replaced) */
export function setRoom(id: RoomId) {
  const n = (scenes as any)[id] as Scene, S = SCENE as any;
  for (const [k, v] of Object.entries(structuredClone(n))) {
    const cur = S[k];
    if (Array.isArray(cur)) cur.splice(0, cur.length, ...(v as unknown[]));
    else if (cur && typeof cur === 'object') { for (const q of Object.keys(cur)) delete cur[q]; Object.assign(cur, v); }
    else S[k] = v;
  }
}
export const { W, H, FAB, CAS, PANES, XPANES, PH } = SCENE;
export const PHOTO_KEYS = Object.keys(PH);

/* floor projection (metres): camera ~1.3 m high, back wall at 426 px/m */
export const projF = (X: number, Y: number, D: number) => {
  const F = SCENE.floor, s = F.pxPerM * F.Z0 / (F.Z0 - D);
  return [F.cx + X * s, F.cy + (F.camH - Y) * s];
};
