// NEOWOOD venetian from Oba's photos (Aralık 2026, catalogs/neowood/ — not in git): `node scripts/import-neowood.mjs`
//  - colours: the 21 strips of the swatch fan (kartela.jpeg), a median patch on each strip, white-balanced on its white strip.
//    Oba gave no colour codes or names: they are "Renk 01…21" until Oba sends the codes.
//  - texture: one slat of the straight-on close-up (4.jpg; brushed lines with sparkling flecks), the middle 60 % across the slat,
//    left of the ladder tape; every colour is that texture re-tinted (the fan shows the same surface in every colour).
//  - writes public/tex|thumb/nw50-renkNN.jpg and the series into src/data/neowood.json.
// ASSUMPTION (tahmini): slat width 50 mm and the 50 mm wood stack table, read off the photos; Oba to confirm.
import sharp from 'sharp';
import fs from 'node:fs';

const SRC = 'catalogs/neowood';
// strip centres on the fan, in the fan photo scaled to 1100 px wide (checked on an overlay: one point per strip, bottom-left round to the front)
const PTS = [[203, 647], [203, 594], [203, 541], [203, 489], [203, 441], [218, 384], [251, 331], [275, 298], [295, 262], [350, 245], [405, 235],
  [455, 225], [500, 220], [555, 220], [610, 220], [652, 220], [705, 220], [755, 220], [805, 222], [826, 200], [800, 420]];
const WHITE = 18; // index of the white strip used for the white balance

const fan = `${SRC}/kartela.jpeg`, meta = await sharp(fan).metadata(), k = meta.width / 1100;
const { data, info } = await sharp(fan).raw().toBuffer({ resolveWithObject: true });
const med = (x, y) => { const v = [[], [], []]; for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) {
  const i = ((Math.round(y * k) + dy) * info.width + Math.round(x * k) + dx) * info.channels; for (let c = 0; c < 3; c++) v[c].push(data[i + c]); }
  return v.map(a => a.sort((p, q) => p - q)[a.length >> 1]); };
const raw = PTS.map(([x, y]) => med(x, y)), w = raw[WHITE], g = Math.max(...w), wb = w.map(c => g / c);
const cols = raw.map(c => c.map((v, i) => Math.min(255, Math.round(v * wb[i]))));

// the slat texture: 4.jpg (3648 × 5472), slat 4 from the top, x 350–1640 (left of the tape), y 1935–2243 (middle 60 % across)
const PX_PER_MM = 11.6; // ≈ 522 px slat pitch ≈ 45 mm visible face of a 50 mm slat (ASSUMPTION)
const crop = await sharp(`${SRC}/4.jpg`).extract({ left: 350, top: 1935, width: 1290, height: 308 }).rotate(90).raw().toBuffer({ resolveWithObject: true });
const B = crop.data, n = B.length / 3; let mean = 0; const lum = new Float32Array(n);
for (let i = 0; i < n; i++) { lum[i] = 0.2126 * B[i * 3] + 0.7152 * B[i * 3 + 1] + 0.0722 * B[i * 3 + 2]; mean += lum[i]; } mean /= n;
const W = crop.info.width, H = crop.info.height;
fs.mkdirSync('public/tex', { recursive: true });
const colors = [];
for (let ci = 0; ci < cols.length; ci++) {
  const code = 'Renk ' + String(ci + 1).padStart(2, '0'), id = 'nw50-renk' + String(ci + 1).padStart(2, '0'), t = cols[ci], out = Buffer.alloc(n * 3);
  // the close-up is lit raking and sharp: its relief, laid at full strength on a light colour, read as snow; half of it matches the fan
const RELIEF = 0.5;
  for (let i = 0; i < n; i++) { const r = 1 + (lum[i] / mean - 1) * RELIEF; for (let c = 0; c < 3; c++) out[i * 3 + c] = Math.max(0, Math.min(255, Math.round(t[c] * r))); }
  const img = sharp(out, { raw: { width: W, height: H, channels: 3 } });
  await img.clone().jpeg({ quality: 90 }).toFile(`public/tex/${id}.jpg`);
  await img.clone().resize({ width: 300 }).jpeg({ quality: 85 }).toFile(`public/thumb/${id}.jpg`);
  colors.push({ code, rgb: t, texPxPerMm: PX_PER_MM });
}
const series = { k: 'nw50', name: 'NEOWOOD 50 mm', cat: 'neowood', slat: 50, woodgrain: true, est: ['slat', 'stack'], codesPending: true,
  stack: [[150, 25], [200, 28], [250, 32], [300, 36]], colors };
// its own file, read LAST into SERIES (data/catalog.ts): appended to blinds.json it would shift the index of every vertical,
// pleated and honeycomb series, and saved views keep the index
fs.writeFileSync('src/data/neowood.json', '[\n  ' + JSON.stringify(series) + '\n]\n');
console.log('NEOWOOD:', colors.length, 'renk', cols.map(c => '#' + c.map(v => v.toString(16).padStart(2, '0')).join('')).join(' '));
