// Scene photos for the site (REALISM.md A8): the 2528 px originals in photo_src/ → public/photo/<key>-<w>.<webp|avif>
// in two sizes (1280 for phones, 2528 for desktop). The old 2000 px JPEGs stay as the fallback. Quality chosen so
// the photo keeps its own grain (AVIF 75 ≈ original; lower smooths it away, higher adds its own artefacts).
//   node tools/make_photos.mjs
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const src = path.join(ROOT, 'photo_src'), out = path.join(ROOT, 'public/photo');
for (const f of fs.readdirSync(src).filter(f => f.endsWith('.jpg'))) {
  const key = f.replace(/\.jpg$/, '');
  for (const w of [1280, 2528]) {
    const img = sharp(path.join(src, f)).resize({ width: w, kernel: 'lanczos3' });
    await img.clone().webp({ quality: 90, effort: 6 }).toFile(path.join(out, `${key}-${w}.webp`));
    await img.clone().avif({ quality: 75, effort: 6, chromaSubsampling: '4:4:4' }).toFile(path.join(out, `${key}-${w}.avif`));
  }
  const sz = w => ['webp', 'avif'].map(e => (fs.statSync(path.join(out, `${key}-${w}.${e}`)).size / 1024).toFixed(0) + ' KB ' + e).join(', ');
  console.log(key.padEnd(14), '1280:', sz(1280), '· 2528:', sz(2528), '· eski jpg:', (fs.statSync(path.join(out, key + '.jpg')).size / 1024).toFixed(0) + ' KB');
}
