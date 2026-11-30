// One example picture per series for the catalogues, as in Oba's own catalogues (the blind in a room, in that series' fabric):
// `node scripts/make-catalog-series.mjs [catalogue id]` (dev server on :5173) → public/katalog/s/<series key>.webp
// The studio draws it: the series' middle colour (src/catalog/data.ts exampleColor), the rooms of that catalogue in turn.
import { chromium } from 'playwright';
import sharp from 'sharp';
import fs from 'node:fs';

const J = f => JSON.parse(fs.readFileSync(`src/data/${f}.json`, 'utf8'));
const ALL = [...J('fabrics'), ...J('blinds'), ...J('verticals'), ...J('pleats'), ...J('cells')]; // the order of SERIES (data/catalog.ts)
const exampleColor = n => Math.floor(n / 2); // keep in step with src/catalog/data.ts
// catalogue → its groups and the rooms its pictures use, in turn (keep in step with CATALOGS[].cats)
const CATS = {
  blackout: [['stor'], ['yatak', 'otel', 'living', 'cati']], duz: [['duz'], ['living', 'mutfak', 'ofis', 'yatak']],
  tul: [['tul'], ['otel', 'living', 'yatak', 'balkon']], screen: [['screen'], ['ofis', 'balkon', 'living']],
  plise: [['plise'], ['cati', 'living', 'mutfak', 'yatak']], honeycomb: [['petek', 'petekbo'], ['yatak', 'otel', 'cati']],
  alu: [['alu'], ['mutfak', 'ofis', 'living', 'balkon']], ahsap: [['ahsap'], ['living', 'yatak']], truwood: [['truwood'], ['balkon', 'living']],
  dikey: [['dkpvc'], ['ofis', 'balkon', 'living', 'otel', 'mutfak']],
};
const jobs = [];
for (const [id, [cats, rooms]] of Object.entries(CATS)) {
  if (process.argv[2] && process.argv[2] !== id) continue;
  ALL.map((s, i) => ({ s, i })).filter(({ s }) => cats.includes(s.cat)).forEach(({ s, i }, n) => jobs.push({ k: s.k, sel: { series: i, color: exampleColor(s.colors.length) }, room: rooms[n % rooms.length], vertical: s.cat === 'dkpvc', slat: ['alu', 'ahsap', 'truwood'].includes(s.cat) }));
}
fs.mkdirSync('public/katalog/s', { recursive: true });
const b = await chromium.launch({ channel: 'chrome' });
for (const j of jobs) {
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1.5 });
  const st = { sel: { A: j.sel, B: j.sel, K: { series: 0, color: 0 } }, room: j.room, mech: 'kaset', mcol: 0, ladder: 'ip', lcol: 0, ada: false, win: { w: 0, h: 0, mount: 'dis' }, ...(j.slat ? { tilt: 62 } : {}) }; // venetians: slats nearly closed, so the colour reads
  await ctx.addInitScript(s => { localStorage.setItem('oba-intro', '1'); localStorage.setItem('oba-isik', s); localStorage.setItem('oba-guide', '1'); }, JSON.stringify(st));
  const p = await ctx.newPage();
  await p.goto('http://localhost:5173/', { waitUntil: 'commit', timeout: 90000 }); await p.waitForSelector('#loading[hidden]', { state: 'attached', timeout: 120000 }); await p.waitForTimeout(2000);
  await p.addStyleTag({ content: '#box > *:not(canvas){visibility:hidden!important} .guide,.gtip{display:none!important}' });
  await p.evaluate(v => { const r = document.getElementById('blind'); r.value = String(v); r.dispatchEvent(new Event('input', { bubbles: true })); }, j.vertical ? 100 : 68);
  await p.waitForTimeout(1500);
  const shot = await p.locator('#box').screenshot();
  await sharp(shot).resize({ width: 1200, height: 900, fit: 'cover' }).webp({ quality: 82, effort: 6 }).toFile(`public/katalog/s/${j.k}.webp`);
  console.log('ok', j.k, j.room); await ctx.close();
}
await b.close();
