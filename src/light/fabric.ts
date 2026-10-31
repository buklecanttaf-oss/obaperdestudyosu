/* Light model of the selected fabric or slat, for the active side.
   Fabric: of = openness factor (%), diff = light passing diffusely through the yarn, L = luminance of the colour.
   Tv = o + (1-o)·diff·L^1.4 ≈ total visible light transmission. view / glare / privDay / privNight are derived.
   Slats: the same outputs from slat geometry and tilt (light/slats.ts). */
import { state } from '../state';
import { SERIES, MEASURED, lightModel, type Series, type Color, type LightModel } from '../data/catalog';
import { clamp } from '../util';
import { slatLight, louverLight } from './slats';

export interface Fabric {
  s: Series; c: Color; model: LightModel; L: number; o: number; Tv: number; gk?: number; blackout?: boolean;
  measured?: boolean; // o and Tv come from a scan of this colour (tools/scan_fabric.py), not the catalogue/estimate
  view: number; glare: number; privDay: number; privNight: number;
  open0?: number; // slats: open share seen straight through
}
export function fabric(): Fabric {
  const s = SERIES[state.series], c = s.colors[state.color], model = lightModel(s);
  if (model === 'slat' || model === 'louver') { const L = (0.2126 * c.rgb[0] + 0.7152 * c.rgb[1] + 0.0722 * c.rgb[2]) / 255;
    return { s, c, model, L, o: 0, ...(model === 'slat' ? slatLight(s, L, state.tilt) : louverLight(s, L, state.tilt)) }; }
  if (model === 'opaque') { const L = (0.2126 * c.rgb[0] + 0.7152 * c.rgb[1] + 0.0722 * c.rgb[2]) / 255;
    return { s, c, model, L, o: 0, Tv: 0, blackout: true, view: 0, glare: 1, privDay: 1, privNight: 1 }; }
  const [r, g, b] = c.rgb; const L = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  const M = MEASURED[c.id], diff = s.diff ?? 0.32, o = M ? M.of / 100 : s.of / 100;
  const Tv = M ? M.tv / 100 : o + (1 - o) * diff * Math.pow(L, 1.4);
  if (model === 'diffuse') return { s, c, model, L, o, Tv, measured: !!M, gk: diff / 0.32, view: 0, glare: clamp(1 - (Tv - 0.04) / 0.34), privDay: 1, privNight: clamp(0.62 + 0.3 * (1 - diff / 0.32) + 0.1 * (1 - L)) };
  return { s, c, model, L, o, Tv, gk: diff / 0.32, measured: !!M,
    view: clamp(o / 0.05 * (1 - 0.8 * L)), glare: clamp(1 - (Tv - 0.04) / 0.34),
    privDay: clamp(0.55 + 0.45 * L - (o - 0.03) * 4), privNight: clamp(0.1 + 0.35 * L - (o - 0.03) * 3) };
}
