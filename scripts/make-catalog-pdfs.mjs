// Catalogue PDFs from the catalogue pages themselves: `node scripts/make-catalog-pdfs.mjs [id]` (dev server on :5173)
// → public/katalog/oba-<id>.pdf. The page's @media print rules (src/catalog/catalog.css) lay it out on A4.
import { chromium } from 'playwright';
import fs from 'node:fs';

const ids = [...fs.readFileSync('src/catalog/data.ts', 'utf8').matchAll(/\{ id: '([a-z]+)', kind:/g)].map(m => m[1]).filter(i => !process.argv[2] || i === process.argv[2]);
const lang = process.env.LANG_CAT === 'en' ? 'en' : 'tr';
const b = await chromium.launch({ channel: 'chrome' });
const ctx = await b.newContext({ viewport: { width: 1200, height: 1600 } });
await ctx.addInitScript(l => { localStorage.setItem('oba-intro', '1'); localStorage.setItem('oba-guide', '1'); localStorage.setItem('oba-lang', l); }, lang);
const p = await ctx.newPage();
for (const id of ids) {
  await p.goto(`http://localhost:5173/#katalog/${id}`, { waitUntil: 'commit', timeout: 90000 }); await p.waitForSelector('.kcover', { timeout: 90000 });
  // every image loaded before printing (the swatches are lazy on screen)
  await p.evaluate(async () => { const im = [...document.querySelectorAll('#katalog img')]; im.forEach(i => { i.loading = 'eager'; });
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
