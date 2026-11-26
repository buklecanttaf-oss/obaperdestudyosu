/* Sun position from season, hour and facade; which room photos to blend at this hour. */
import { state } from '../state';
import { clamp, sstep, lerp, mix, hex } from '../util';
import { PH } from '../data/scene';

export interface Sun { S: { rise: number; set: number; peak: number; azr: number; azs: number }; alt: number; az: number; rel: number; gold: number; direct: number; sunCol: number[]; dayOut: number }
export function sunInfo(): Sun {
  const h = state.hour;
  const S = state.season === 'yaz' ? { rise: 5.7, set: 20.4, peak: 71, azr: 58, azs: 302 } : { rise: 8.2, set: 17.0, peak: 27, azr: 121, azs: 239 };
  const span = S.set - S.rise, f = (h - S.rise) / span;
  const alt = (f >= 0 && f <= 1) ? S.peak * Math.sin(Math.PI * f) : -Math.min(40, (f < 0 ? -f : f - 1) * span * 11);
  const az = S.azr + (S.azs - S.azr) * clamp(f, -0.2, 1.2);
  const rel = ((az - state.facade + 540) % 360) - 180;
  const gold = (1 - sstep(3, 18, alt)) * sstep(-8, 0, alt);
  let direct = (alt > 0 && Math.abs(rel) < 88) ? sstep(0, 8, alt) * Math.pow(Math.cos(rel * Math.PI / 180), 0.6) : 0;
  if (state.weather === 'bulutlu') direct = 0;
  const sunCol = mix(hex('#fff0d2'), hex('#ffa452'), clamp(gold * 1.2));
  return { S, alt, az, rel, gold, direct, sunCol, dayOut: sstep(-9, 9, alt) }; // outside: a dusk of about an hour, not a switch
}

/* which photos to blend at this hour */
export function keyframes(S: Sun['S']): [number, string][] {
  const r = S.rise, s = S.set;
  return state.weather === 'bulutlu'
    ? [[r - 1.3, 'gece'], [r - 0.35, 'alacakaranlik'], [r + 1.2, 'bulutlu'], [s - 0.6, 'bulutlu'], [s + 0.45, 'alacakaranlik'], [s + 1.4, 'gece']]
    : [[r - 1.3, 'gece'], [r - 0.35, 'alacakaranlik'], [r + 0.9, 'sabah'], [r + 3.2, 'gun-acik'], [s - 2.0, 'gun-acik'], [s - 0.25, 'gunbatimi'], [s + 0.45, 'alacakaranlik'], [s + 1.4, 'gece']];
}
export interface Blend { a: string; b: string; t: number }
export function photoBlend(e: Sun): Blend {
  const K = keyframes(e.S), h = state.hour;
  if (h <= K[0][0]) return { a: K[0][1], b: K[0][1], t: 0 };
  for (let i = 0; i < K.length - 1; i++) { if (h <= K[i + 1][0]) { const t = sstep(0, 1, (h - K[i][0]) / (K[i + 1][0] - K[i][0])); return { a: K[i][1], b: K[i + 1][1], t }; } }
  return { a: K[K.length - 1][1], b: K[K.length - 1][1], t: 0 };
}
export interface Light { sky: number; room: number; roomRGB: number[]; day: number; lamp: number }
export function blendStats(pb: Blend): Light {
  const A = PH[pb.a], B = PH[pb.b], t = pb.t;
  return { sky: lerp(A.sky, B.sky, t), room: lerp(A.room, B.room, t), roomRGB: mix(A.roomRGB, B.roomRGB, t), day: lerp(A.day, B.day, t), lamp: lerp(A.lamp, B.lamp, t) };
}

/* the room's front light on a product, 0..1 per channel (× 255 for the 2D drawing), applied once (CLAUDE.md §4.6 rule 1): the photo's
   light colour with 45 % of its cast kept, its level compressed (power 0.6, the eye adapts to dim light); `dim`: how much the product
   itself darkens the room */
export const frontLevel = (P: Light, dim = 0) => clamp(Math.pow(P.room / 0.655, 0.6) * (1 - dim * 0.5), 0.3, 1.05) * 0.88;
export function frontLight(P: Light, dim = 0): number[] {
  const t = P.roomRGB, tl = 0.2126 * t[0] + 0.7152 * t[1] + 0.0722 * t[2], lvl = frontLevel(P, dim);
  return t.map(v => (1 + (v / tl - 1) * 0.45) * lvl);
}
