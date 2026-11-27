/* Venetian slat geometry and light.
   Angles: tilt (state.tilt, degrees) > 0 turns the room-side edge of each slat DOWN, < 0 turns it UP.
   A ray coming down into the room at elevation a (radians; the sun at altitude a, or the line of sight of someone
   in the room looking up at a) is blocked over w·|sin(a − t)| of every pitch p·cos(a), t = tilt in radians.
   Everything here is geometry; the only assumptions are marked (they are not catalogue values). */
import { clamp } from '../util';
import type { Series } from '../data/catalog';

/* ASSUMPTION (not in the catalogue): slats hang at 86 % of their width apart, so they overlap a little when closed */
export const PITCH_RATIO = 0.86;
/* ASSUMPTION: share of a perforated slat that is open (holes); used only for the light estimate, marked "tahmini" */
export const PERF_OPEN = 0.03;

export const rad = (d: number) => d * Math.PI / 180;

/* open share of the blind for a ray at elevation a (radians), slats tilted t (radians) */
export function openAt(a: number, t: number, ratio = 1 / PITCH_RATIO) {
  return clamp(1 - ratio * Math.abs(Math.sin(a - t)) / Math.cos(a));
}

/* privacy: what someone OUTSIDE sees through the blind. ASSUMPTION (not a catalogue value): a passer-by sees the window from below
   it, 0–30° upwards (street → ground / first floor); a vertical blind from the side, up to 45° left or right. Slats turned with their
   room edge DOWN shut exactly those lines of sight, so the score follows the slat angle, not only the straight-ahead view
   (before Kasım 2026 only the 0° line was used, which made a normal 25° setting look far too open at night) */
function seenFromOutside(t: number, from: number, to: number, ratio?: number) {
  let sum = 0, n = 0; for (let d = from; d <= to; d += 5) { sum += openAt(rad(d), t, ratio); n++; } return sum / n;
}
export interface SlatLight { Tv: number; view: number; glare: number; privDay: number; privNight: number; open0: number }
/* daylight through the blind: sky seen from the room between 0° and 60° above the horizon (cos-weighted),
   plus light bounced off the slats (share of their colour), plus holes of perforated slats */
export function slatLight(s: Series, L: number, tiltDeg: number): SlatLight {
  const t = rad(tiltDeg);
  let sum = 0, wsum = 0;
  for (let d = 0; d <= 60; d += 5) { const a = rad(d), w = Math.cos(a); sum += openAt(a, t) * w; wsum += w; }
  const open = sum / wsum, open0 = openAt(0, t);
  const bounce = (1 - open) * 0.18 * Math.pow(L, 1.2) * (s.blackout ? 0.5 : 1);
  const perf = s.perforated ? (1 - open) * PERF_OPEN : 0;
  const Tv = open * 0.92 + bounce + perf;
  return {
    Tv, open0,
    view: clamp(open0 * 0.92), // what you see is the gaps; the slat edges still cross the view
    glare: clamp(1 - (Tv - 0.04) / 0.34),
    // at night the lit room shows through every gap: the same gaps count for more than by day
    ...(o => ({ privDay: clamp(1 - 0.65 * o), privNight: clamp(1 - 1.25 * o) }))(seenFromOutside(t, -30, 0)),
  };
}

/* vertical louvers: ASSUMPTION (not in the catalogue) 89 mm louvers hang 90 % of their width apart */
export const LOUVER_PITCH_RATIO = 0.9;
/* daylight through vertical louvers: sky seen from the room between 60° left and 60° right (cos-weighted);
   an opaque PVC louver lets light through only by bouncing (share of its colour) */
export function louverLight(s: Series, L: number, tiltDeg: number): SlatLight {
  const t = rad(tiltDeg), ratio = 1 / LOUVER_PITCH_RATIO;
  let sum = 0, wsum = 0;
  for (let d = -60; d <= 60; d += 5) { const a = rad(d), w = Math.cos(a); sum += openAt(a, t, ratio) * w; wsum += w; }
  const open = sum / wsum, open0 = openAt(0, t, ratio);
  const Tv = open * 0.92 + (1 - open) * 0.16 * Math.pow(L, 1.2);
  const o = seenFromOutside(t, -45, 45, ratio);
  return { Tv, open0, view: clamp(open0 * 0.92), glare: clamp(1 - (Tv - 0.04) / 0.34), privDay: clamp(1 - 0.65 * o), privNight: clamp(1 - 1.25 * o) };
}
