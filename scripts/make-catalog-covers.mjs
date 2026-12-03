// Catalogue covers made with the studio itself: `node scripts/make-catalog-covers.mjs` (dev server on :5173) → public/katalog/<id>.webp
// Each cover is the studio's room with that catalogue's product (saved studio state preloaded), or the 3D close-up for hardware.
import { chromium } from 'playwright';
import sharp from 'sharp';
import fs from 'node:fs';

const J = f => JSON.parse(fs.readFileSync(`src/data/${f}.json`, 'utf8'));
const ALL = [...J('fabrics'), ...J('blinds'), ...J('verticals'), ...J('pleats'), ...J('cells'), ...J('neowood')]; // the order of SERIES (data/catalog.ts)
const idx = (k, code) => { const s = ALL.findIndex(x => x.k === k); if (s < 0) throw new Error('no series ' + k); const c = code ? ALL[s].colors.findIndex(x => x.code === code) : 0; return { series: s, color: Math.max(0, c) }; };
const first = (cat, ci = 0) => { const s = ALL.findIndex(x => x.cat === cat); return { series: s, color: ci }; };

const COVERS = [
  { id: 'blackout', room: 'living', sel: first('stor', 3), blind: 0.7 },
  { id: 'duz', room: 'living', sel: first('duz', 2), blind: 0.6 },
  { id: 'tul', room: 'living', sel: first('tul', 1), blind: 0.75 },
  { id: 'screen', room: 'living', sel: first('screen', 2), blind: 0.7 },
  { id: 'plise', room: 'living', sel: first('plise', 1), blind: 0.65 },
  { id: 'honeycomb', room: 'living', sel: first('petek', 1), blind: 0.65 },
  { id: 'alu', room: 'living', sel: idx('al25'), blind: 0.75 },
  { id: 'ahsap', room: 'living', sel: idx('aj50', 'AJ560'), blind: 0.7, ladder: 'bant', lcol: 5 },
  { id: 'truwood', room: 'living', sel: idx('tw50', 'TRU80'), blind: 0.7 },
  { id: 'neowood', room: 'living', sel: idx('nw50', 'Renk 16'), blind: 0.7, ladder: 'bant', lcol: 6, mcol: 7 },
  { id: 'dikey', room: 'living', sel: first('dkpvc', 0), blind: 1 },
  { id: 'ray', room: 'living', sel: first('duz', 0), mech: 'kaset', mcol: 1, detail: 'end' },
  { id: 'ada', room: 'living', sel: first('stor', 1), ada: true, acol: 1, blind: 0.6 },
  { id: 'kurdele', room: 'living', sel: idx('aj50', 'AJ550'), mcol: 0, ladder: 'bant', lcol: 6, detail: 'all' },
];
const only = process.argv[2];
fs.mkdirSync('public/katalog', { recursive: true });
const b = await chromium.launch({ channel: 'chrome' });
for (const c of COVERS.filter(c => !only || c.id === only)) {
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 2 });
  const st = { sel: { A: c.sel, B: c.sel, K: { series: 0, color: 0 } }, room: c.room, mech: c.mech ?? 'kaset', mcol: c.mcol ?? 1, ladder: c.ladder ?? 'ip', lcol: c.lcol ?? 0, ada: !!c.ada, acol: c.acol ?? 0, win: { w: 0, h: 0, mount: 'dis' } };
  await ctx.addInitScript(s => { localStorage.setItem('oba-intro', '1'); localStorage.setItem('oba-isik', s); localStorage.setItem('oba-guide', '1'); }, JSON.stringify(st));
  const p = await ctx.newPage();
  await p.goto('http://localhost:5173/', { waitUntil: 'commit', timeout: 90000 }); await p.waitForSelector('#loading[hidden]', { state: 'attached', timeout: 120000 }); await p.waitForTimeout(2500);
  await p.addStyleTag({ content: '#box > *:not(canvas){visibility:hidden!important} .guide,.gtip{display:none!important}' });
  let shot;
  if (c.detail) {
    await p.locator('#detailBox').scrollIntoViewIfNeeded(); await p.click(`#detailBox [data-dv="${c.detail}"]`); await p.waitForTimeout(1500);
    shot = await p.locator('#detailCv').screenshot();
  } else {
    if (c.blind !== undefined) await p.evaluate(v => { const r = document.getElementById('blind'); if (r) { r.value = String(Math.round(v * 100)); r.dispatchEvent(new Event('input', { bubbles: true })); } }, c.blind);
    await p.waitForTimeout(1800); shot = await p.locator('#box').screenshot();
  }
  await sharp(shot).resize({ width: 1600, height: 1200, fit: 'cover', position: 'centre' }).webp({ quality: 84, effort: 6 }).toFile(`public/katalog/${c.id}.webp`);
  console.log('ok', c.id); await ctx.close();
}
await b.close();
