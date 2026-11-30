// Catalogue PDFs from the catalogue pages themselves: `node scripts/make-catalog-pdfs.mjs [id]` (dev server on :5173)
// → public/katalog/oba-<id>.pdf. The page's @media print rules (src/catalog/catalog.css) lay it out on A4.
import { chromium } from 'playwright';
import fs from 'node:fs';
import sharp from 'sharp';

// Chrome stores WebP pictures uncompressed in a PDF; JPEG ones go in as they are. Temporary JPEG copies of the covers and
// example pictures (public/katalog/print/, removed at the end) are swapped in before printing.
const PR = 'public/katalog/print';
fs.mkdirSync(PR, { recursive: true });
for (const [dir, files] of [['public/katalog', fs.readdirSync('public/katalog').filter(f => f.endsWith('.webp'))], ['public/katalog/s', fs.readdirSync('public/katalog/s').filter(f => f.endsWith('.webp'))]])
  for (const f of files) await sharp(`${dir}/${f}`).resize({ width: dir.endsWith('/s') ? 900 : 1400 }).jpeg({ quality: 78, mozjpeg: true }).toFile(`${PR}/${dir.endsWith('/s') ? 's-' : ''}${f.replace('.webp', '.jpg')}`);

const ids = [...fs.readFileSync('src/catalog/data.ts', 'utf8').matchAll(/\{ id: '([a-z]+)', kind:/g)].map(m => m[1]).filter(i => !process.argv[2] || i === process.argv[2]);
const lang = process.env.LANG_CAT === 'en' ? 'en' : 'tr';
const b = await chromium.launch({ channel: 'chrome' });
const ctx = await b.newContext({ viewport: { width: 1200, height: 1600 } });
await ctx.addInitScript(l => { localStorage.setItem('oba-intro', '1'); localStorage.setItem('oba-guide', '1'); localStorage.setItem('oba-lang', l); }, lang);
const p = await ctx.newPage();
for (const id of ids) {
  await p.goto(`http://localhost:5173/#katalog/${id}`, { waitUntil: 'commit', timeout: 90000 }); await p.waitForSelector('.kcover', { timeout: 90000 });
  // every image loaded before printing (the swatches are lazy on screen)
  await p.evaluate(async () => { const im = [...document.querySelectorAll('#katalog img')]; im.forEach(i => { i.loading = 'eager';
      i.src = i.src.replace(/katalog\/s\/([^/]+)\.webp$/, 'katalog/print/s-$1.jpg').replace(/katalog\/([a-z]+)\.webp$/, 'katalog/print/$1.jpg'); });
    await Promise.all(im.map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; }))); });
  await p.emulateMedia({ media: 'print' }); await p.waitForTimeout(500);
  const out = `public/katalog/oba-${id}${lang === 'en' ? '-en' : ''}.pdf`;
  await p.pdf({ path: out, format: 'A4', printBackground: true, margin: { top: '12mm', bottom: '14mm', left: '12mm', right: '12mm' },
    displayHeaderFooter: true, headerTemplate: '<span></span>',
    footerTemplate: `<div style="width:100%;font:8px Helvetica,Arial;color:#888;padding:0 12mm;display:flex;justify-content:space-between"><span>OBA Perdesan · obaperdesan.com.tr</span><span class="pageNumber"></span></div>` });
  await p.emulateMedia({ media: 'screen' });
  console.log('ok', out, (fs.statSync(out).size / 1e6).toFixed(1) + ' MB');
}
await b.close();
fs.rmSync(PR, { recursive: true, force: true });
