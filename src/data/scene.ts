/* The room and facade photographs and everything measured on them, in original photo pixels (W×H).
   A new room = a new entry in scenes.json with these values re-measured for its photos. */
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
  PH: Record<string, { sky?: number; room?: number; roomRGB?: number[]; day?: number; lamp?: number }>; // measured light per photo
}

export const SCENE: Scene = (scenes as any).living;
export const { W, H, FAB, CAS, PANES, XPANES, PH } = SCENE;
export const PHOTO_KEYS = Object.keys(PH);

/* floor projection (metres): camera ~1.3 m high, back wall at 426 px/m */
export const projF = (X: number, Y: number, D: number) => {
  const F = SCENE.floor, s = F.pxPerM * F.Z0 / (F.Z0 - D);
  return [F.cx + X * s, F.cy + (F.camH - Y) * s];
};
