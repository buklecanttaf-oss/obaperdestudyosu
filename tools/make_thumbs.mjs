// Swatch buttons in the panel: small previews of public/tex/<id>.jpg in public/thumb/<id>.jpg (≤ 300 px wide, same aspect).
// The full texture (up to ~1 MB for Oba's scans) is only loaded for the close-up, the magnifier and the scene.
//   node tools/make_thumbs.mjs            all colours;  node tools/make_thumbs.mjs <id> …   only these
import fs from 'node:fs';
import sharp from 'sharp';

const SRC = 'public/tex', OUT = 'public/thumb', MAX_W = 300;
fs.mkdirSync(OUT, { recursive: true });
const ids = process.argv.length > 2 ? process.argv.slice(2) : fs.readdirSync(SRC).filter(f => f.endsWith('.jpg')).map(f => f.slice(0, -4));
let n = 0;
for (const id of ids) {
  const im = sharp(`${SRC}/${id}.jpg`), { width } = await im.metadata();
  await im.resize({ width: Math.min(width, MAX_W) }).jpeg({ quality: 82, mozjpeg: true }).toFile(`${OUT}/${id}.jpg`); n++;
}
console.log(n, 'önizleme →', OUT);
