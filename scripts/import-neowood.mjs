// NEOWOOD venetian from Oba's photos (Aralık 2026, catalogs/neowood/ — not in git): `node scripts/import-neowood.mjs`
//  - colours: the 24 strips of Oba's swatch book (k1–k6.jpeg) with their codes and names (see NAMES below).
//    (The first try used the swatch fan photo, kartela.jpeg, which has no names; it is kept only as a reference.)
//  - texture: one slat of the straight-on close-up (4.jpg; brushed lines with sparkling flecks), the middle 60 % across the slat,
//    left of the ladder tape; every colour is that texture re-tinted (the swatch book shows the same surface in every colour).
//  - writes public/tex|thumb/nw50-renkNN.jpg and the series into src/data/neowood.json.
// Slat width 50 mm: confirmed by the user (03.12.2026). ASSUMPTION (tahmini): the 50 mm wood stack table; Oba to confirm.
import sharp from 'sharp';
import fs from 'node:fs';

const SRC = 'catalogs/neowood';
// Oba's NEOWOOD swatch book (k1–k6.jpeg, 6 pages × 4 strips, phone photos, Aralık 2026): each strip carries its name and code
// written by hand ("Antrasit (NEO 15)"). The codes run NEO 10 … NEO 125 in steps of 5, page by page, top to bottom.
// Names left null could not be read on the photos (copper ink on dark strips): the code shows alone until Oba gives the name.
const NAMES = [null, 'Antrasit', 'Black Walnut', null, null, 'Khaki Green', 'Walnut Brown', null, 'Toffee', null, null, 'Olive',
  'Sage', 'Grey 2', 'Grey 3', null, 'Light Greige', 'Honey', 'Mushroom', 'Taupe', 'Greige', 'Linen', 'Mist Grey', 'Arctic White'];
// strip rows on each page (px, page upright, 1080 × 1920); the colour is a median of the middle of the strip, left of the handwriting
// and clear of the tape; the paper just above each strip is the light reference (the page is cream: it is brought to one cream,
// not to white, so the light changing down the page is evened out without tinting the colours)
const ROWS = { 1: [[385, 619], [663, 897], [947, 1185], [1230, 1485]], 2: [[227, 480], [519, 777], [824, 1083], [1124, 1394]], 3: [[255, 510], [547, 799], [852, 1108], [1152, 1413]],
  4: [[272, 533], [576, 836], [883, 1144], [1194, 1458]], 5: [[294, 544], [577, 823], [869, 1119], [1152, 1408]], 6: [[305, 563], [607, 858], [902, 1155], [1202, 1455]] };
const PAPER = [238, 233, 222];
const med = a => a.sort((p, q) => p - q)[a.length >> 1];
const cols = [];
for (let p = 1; p <= 6; p++) {
  const { data, info } = await sharp(`${SRC}/k${p}.jpeg`).rotate().raw().toBuffer({ resolveWithObject: true });
  const region = (x0, x1, y0, y1) => { const v = [[], [], []]; for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) { const k = (y * info.width + x) * info.channels; for (let c = 0; c < 3; c++) v[c].push(data[k + c]); } return v.map(med); };
  for (const [y0, y1] of ROWS[p]) { const h = y1 - y0, col = region(160, 760, Math.round(y0 + h * 0.3), Math.round(y1 - h * 0.3)), paper = region(450, 700, y0 - 28, y0 - 8);
    cols.push(col.map((v, i) => Math.min(255, Math.round(v * PAPER[i] / paper[i])))); }
}

// the slat texture: 4.jpg (3648 × 5472), slat 4 from the top, x 350–1640 (left of the tape), y 1935–2243 (middle 60 % across)
const PX_PER_MM = 11.6; // ≈ 522 px slat pitch ≈ 45 mm visible face of the 50 mm slat
const crop = await sharp(`${SRC}/4.jpg`).extract({ left: 350, top: 1935, width: 1290, height: 308 }).rotate(90).raw().toBuffer({ resolveWithObject: true });
const B = crop.data, n = B.length / 3; let mean = 0; const lum = new Float32Array(n);
for (let i = 0; i < n; i++) { lum[i] = 0.2126 * B[i * 3] + 0.7152 * B[i * 3 + 1] + 0.0722 * B[i * 3 + 2]; mean += lum[i]; } mean /= n;
const W = crop.info.width, H = crop.info.height;
fs.mkdirSync('public/tex', { recursive: true });
const colors = [];
for (let ci = 0; ci < cols.length; ci++) {
  const num = (ci + 2) * 5, code = 'NEO ' + num, id = 'nw50-neo' + num, t = cols[ci], out = Buffer.alloc(n * 3);
  // the close-up is lit raking and sharp: its relief, laid at full strength on a light colour, read as snow; half of it matches the fan
const RELIEF = 0.5;
  for (let i = 0; i < n; i++) { const r = 1 + (lum[i] / mean - 1) * RELIEF; for (let c = 0; c < 3; c++) out[i * 3 + c] = Math.max(0, Math.min(255, Math.round(t[c] * r))); }
  const img = sharp(out, { raw: { width: W, height: H, channels: 3 } });
  await img.clone().jpeg({ quality: 90 }).toFile(`public/tex/${id}.jpg`);
  await img.clone().resize({ width: 300 }).jpeg({ quality: 85 }).toFile(`public/thumb/${id}.jpg`);
  colors.push({ code, ...(NAMES[ci] ? { name: NAMES[ci] } : {}), rgb: t, texPxPerMm: PX_PER_MM });
}
const series = { k: 'nw50', name: 'NEOWOOD 50 mm', cat: 'neowood', slat: 50, woodgrain: true, est: ['stack'],
  stack: [[150, 25], [200, 28], [250, 32], [300, 36]], colors };
// its own file, read LAST into SERIES (data/catalog.ts): appended to blinds.json it would shift the index of every vertical,
// pleated and honeycomb series, and saved views keep the index
fs.writeFileSync('src/data/neowood.json', '[\n  ' + JSON.stringify(series) + '\n]\n');
console.log('NEOWOOD:', colors.length, 'renk;', colors.map(c => c.code + (c.name ? ' ' + c.name : ' (ad?)')).join(', '));
