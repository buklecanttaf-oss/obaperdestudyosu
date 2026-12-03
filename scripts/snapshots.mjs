// Before/after screenshots: the same states rendered from two builds, compared pixel by pixel.
//   node scripts/snapshots.mjs capture ref  work/snap/ref    original prototype (reference/index.html — removed from the repo in Dec 2026 so nobody opens it
//   by mistake; restore it with  git show d284043:reference/index.html > reference/index.html  to use this mode)
//   node scripts/snapshots.mjs capture dist work/snap/new    production build (run `npm run build` first)
//   node scripts/snapshots.mjs compare work/snap/ref work/snap/new
// `npm run snapshots` does all of it (build + both captures + compare).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.avif': 'image/avif' };

// The prototype is an HTML fragment: the host it was published on wrapped it in this skeleton.
const SKELETON = '<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head><body>';

function serve(target) {
  const roots = target === 'ref' ? [path.join(ROOT, 'public'), ROOT] : [path.join(ROOT, 'dist')];
  const server = http.createServer((req, res) => {
    const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p === '/' || p === '/index.html') {
      if (target === 'ref') {
        res.writeHead(200, { 'content-type': TYPES['.html'] });
        return res.end(SKELETON + fs.readFileSync(path.join(ROOT, 'reference/index.html'), 'utf8') + '</body></html>');
      }
    }
    for (const r of roots) {
      const f = path.join(r, p === '/' ? 'index.html' : p);
      if (f.startsWith(r) && fs.existsSync(f) && fs.statSync(f).isFile()) {
        res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' });
        return fs.createReadStream(f).pipe(res);
      }
    }
    res.writeHead(404); res.end();
  });
  return new Promise(ok => server.listen(0, '127.0.0.1', () => ok(server)));
}

// v1-{A}-{B|x}-{hhmm}-{facade}-{season}-{sky}-{blind%}-{mech}{colour}-{view}-{lang}-{split%}-{cord}{colour}[-t{tilt+90}]
const tok = (o = {}) => {
  const d = { A: 'leon-7120', B: 'x', hm: '1530', fa: 270, se: 'yaz', we: 'acik', bl: 55, me: 'kaset1', vi: 'in', la: 'tr', sp: 50, co: 'pz0', ...o };
  return ['v1', d.A, d.B, d.hm, d.fa, d.se, d.we, d.bl, d.me, d.vi, d.la, d.sp, d.co, ...(d.ti !== undefined ? ['t' + (d.ti + 90)] : []), ...(d.ld ? [d.ld] : []), ...(d.vs ? [d.vs] : []), ...(d.pt !== undefined ? ['w0x0d', 'cx', 'p' + d.pt] : [])].join('-');
};

const DESK = { width: 1440, height: 1000, dpr: 1 };
const DESK2 = { width: 1440, height: 1000, dpr: 2 };
const MOB = { width: 390, height: 844, dpr: 2, mobile: true };

const STATES = [
  // time of day, inside, one screen fabric
  ['in-0700-screen', tok({ hm: '0700', fa: 90 })],
  ['in-1400-screen', tok({ hm: '1400' })],
  ['in-1954-screen', tok({ hm: '1954' })],
  ['in-2048-screen', tok({ hm: '2048' })],
  ['in-2230-screen', tok({ hm: '2230' })],
  ['in-1400-winter-south', tok({ hm: '1400', se: 'kis', fa: 180 })],
  ['in-1400-overcast-north', tok({ hm: '1400', we: 'bulutlu', fa: 0, bl: 100 })],
  // each fabric group, a light and a dark colour, several blind heights
  ['in-screen-luna690-100', tok({ A: 'luna-690', hm: '1700', bl: 100 })],
  ['in-screen-js8000-0', tok({ A: 'js-8000', hm: '1700', bl: 0 })],
  ['in-tul-tr27-pattern', tok({ A: 'tr27-27400', hm: '1400', bl: 90 })],
  ['in-tul-tr5-1954', tok({ A: 'tr5-5970', hm: '1954', bl: 80 })],
  ['in-tul-vual-2230', tok({ A: 'vual-8710', hm: '2230', bl: 70 })],
  ['in-duz-ma801-1400', tok({ A: 'ma-801', hm: '1400', bl: 90 })],
  ['in-duz-nx945-1954', tok({ A: 'nx-945', hm: '1954', bl: 60 })],
  ['in-stor-bu1000-1400', tok({ A: 'bu-1000', hm: '1400', bl: 100 })],
  ['in-stor-bt7130-2048', tok({ A: 'bt-7130', hm: '2048', bl: 85 })],
  // mechanism and cord
  ['in-open-roll-white-ipcord', tok({ hm: '1400', me: 'acik0', co: 'ip3' })],
  ['in-cassette-grey-metal-chrome', tok({ hm: '1954', me: 'kaset2', co: 'mz4' })],
  ['in-open-roll-beige-metal', tok({ A: 'tr27-27500', hm: '1100', me: 'acik3', co: 'mz1', bl: 30 })],
  // outside
  ['out-1400-screen', tok({ hm: '1400', vi: 'out', bl: 80 })],
  ['out-2230-screen', tok({ hm: '2230', vi: 'out', bl: 80 })],
  ['out-2230-tul', tok({ A: 'tr5-5970', hm: '2230', vi: 'out', bl: 90 })],
  ['out-2230-duz', tok({ A: 'ma-801', hm: '2230', vi: 'out', bl: 90 })],
  ['out-2230-stor', tok({ A: 'bu-1000', hm: '2230', vi: 'out', bl: 100 })],
  ['out-1954-stor', tok({ A: 'bt-7130', hm: '1954', vi: 'out', bl: 60 })],
  // compare
  ['cmp-screen-vs-stor', tok({ A: 'leon-7120', B: 'bu-1000', hm: '1400', bl: 90 })],
  ['cmp-tul-vs-duz-split30-out', tok({ A: 'tr5-5970', B: 'ma-801', hm: '2230', vi: 'out', sp: 30, bl: 90 })],
  ['cmp-en-2048', tok({ A: 'luna-610', B: 'luna-690', hm: '2048', la: 'en', sp: 70 })],
  // language, theme, viewport
  ['en-1400', tok({ hm: '1400', la: 'en' })],
  ['en-dark-duz', tok({ A: 'nx-902', hm: '1954', la: 'en' }), { scheme: 'dark' }],
  ['tr-dark', tok({ hm: '1400' }), { scheme: 'dark' }],
  ['desk-dpr2-tul', tok({ A: 'tr34-3420', hm: '1400', bl: 90 }), { vp: DESK2 }],
  ['mob-tr-1400', tok({ hm: '1400' }), { vp: MOB }],
  ['mob-en-cmp', tok({ A: 'leon-7120', B: 'bm-7130', hm: '1954', la: 'en' }), { vp: MOB }],
  ['mob-dark-out', tok({ A: 'tr8-8160', hm: '2230', vi: 'out', bl: 90 }), { vp: MOB, scheme: 'dark' }],
  // panel interactions
  ['backlit-screen', tok({ hm: '1400' }), { act: 'backlit' }],
  ['backlit-tul', tok({ A: 'pj-10', hm: '1400' }), { act: 'backlit' }],
  ['backlit-stor', tok({ A: 'bu-1000', hm: '1400' }), { act: 'backlit' }],
  ['lens-screen', tok({ hm: '1400', bl: 90 }), { act: 'lens' }],
  ['lens-tul-pattern', tok({ A: 'gaia-7000', hm: '1400', bl: 90 }), { act: 'lens' }],
  ['samples-box', tok({ hm: '1400' }), { act: 'samples' }],
  // the same states reached by clicking instead of by link
  ['click-group-series-swatch', tok({ hm: '1400' }), { clicks: ['#cat button[data-v="stor"]', '#series button[data-i="12"]', '#swatches button[data-i="2"]'] }],
  ['click-lang-view-facade', tok({ hm: '1954' }), { clicks: ['#lang button[data-v="en"]', '#view button[data-v="out"]', '#facade button[data-v="90"]', '#season button[data-v="kis"]'] }],
  ['click-mech-cord', tok({ hm: '1400' }), { clicks: ['#mech button[data-v="acik"]', '#mcol button[data-i="2"]', '#cord button[data-v="mz"]', '#ccol button[data-i="1"]', '#cord button[data-v="ip"]'] }],
  ['click-compare-side', tok({ hm: '1400' }), { clicks: ['#cmpBtn', '#cat button[data-v="tul"]', '#side button[data-v="A"]', '#cat button[data-v="duz"]'] }],
  ['drag-blind', tok({ hm: '1400', bl: 20 }), { act: 'drag' }],
  ['mob-drag-blind', tok({ hm: '1400', bl: 20 }), { act: 'drag', vp: MOB }],
  // venetian blinds (added after the reference prototype: captured, compared only between later runs)
  ['j-wood50-1400', tok({ A: 'aj50-aj560', hm: '1400', bl: 100, ti: 25 }), { isNew: true }],
  ['j-wood50-1700-open', tok({ A: 'aj50-aj620', hm: '1700', bl: 100, ti: 30 }), { isNew: true }],
  ['j-wood25-1954-half', tok({ A: 'aj25-25550', hm: '1954', bl: 60, ti: -20 }), { isNew: true }],
  ['j-alu16-1400-closed', tok({ A: 'al16-p100', hm: '1400', bl: 100, ti: 80 }), { isNew: true }],
  ['j-alu25-0700-east', tok({ A: 'al25-p17', hm: '0700', fa: 90, bl: 100, ti: 10 }), { isNew: true }],
  ['j-perf-1400', tok({ A: 'alp25-p101', hm: '1400', bl: 100, ti: 45 }), { isNew: true }],
  ['j-alu-raised', tok({ A: 'alv41-p4111', hm: '1400', bl: 15, ti: 0 }), { isNew: true }],
  ['j-wood-2230', tok({ A: 'aj50-aj706', hm: '2230', bl: 100, ti: 20 }), { isNew: true }],
  ['j-out-2230-open', tok({ A: 'al25-p1', hm: '2230', vi: 'out', bl: 100, ti: 0 }), { isNew: true }],
  ['j-out-2230-closed', tok({ A: 'alb35-p35900', hm: '2230', vi: 'out', bl: 100, ti: -80 }), { isNew: true }],
  ['j-out-1400', tok({ A: 'aj50-aj560', hm: '1400', vi: 'out', bl: 100, ti: 25 }), { isNew: true }],
  ['j-cmp-roller-vs-wood', tok({ A: 'leon-7120', B: 'aj50-aj560', hm: '1400', bl: 90, ti: 30 }), { isNew: true }],
  ['j-en-mob', tok({ A: 'alw25-p1128', hm: '1700', bl: 100, la: 'en', ti: 35 }), { vp: MOB, isNew: true }],
  ['j-dark-backlit-perf', tok({ A: 'alp25-p170', hm: '1400', bl: 100, ti: 20 }), { scheme: 'dark', act: 'backlit', isNew: true }],
  ['j-lens', tok({ A: 'aj50-aj630', hm: '1400', bl: 100, ti: 20 }), { act: 'lens', isNew: true }],
  ['j-roller-open-setting', tok({ A: 'al25-p1', hm: '1400', bl: 100, ti: 25, me: 'acik2' }), { isNew: true }], // still a cassette
  ['j-cassette-white-wood', tok({ A: 'aj50-aj635', hm: '1400', bl: 100, ti: 30, me: 'kaset0' }), { isNew: true }],
  ['j-truwood50-1400', tok({ A: 'tw50-tru50', hm: '1400', bl: 100, ti: 25 }), { isNew: true }],
  ['j-truwood-x540-1954', tok({ A: 'tw50-trux540', hm: '1954', bl: 80, ti: 40, me: 'kaset0' }), { isNew: true }],
  ['j-truwood25-en-closed', tok({ A: 'tw25-tru670', hm: '1100', bl: 100, ti: -75, la: 'en' }), { isNew: true }],
  ['j-cmp-wood-vs-truwood', tok({ A: 'aj50-aj560', B: 'tw50-tru85', hm: '1700', bl: 100, ti: 20 }), { isNew: true }],
  ['j-wood-tape-beige', tok({ A: 'aj50-aj550', hm: '1400', bl: 100, ti: 20, ld: 'b2' }), { isNew: true }],
  ['j-truwood-tape-dark', tok({ A: 'tw50-tru100', hm: '1954', bl: 75, ti: 35, ld: 'b4', me: 'kaset0' }), { isNew: true }],
  ['j-wood-tape-out-night', tok({ A: 'aj50-aj560', hm: '2230', vi: 'out', bl: 100, ti: 0, ld: 'b6' }), { isNew: true }],
  ['j-click-ladder', tok({ A: 'aj50-aj640', hm: '1400', bl: 100, ti: 20 }), { clicks: ['#ladder button[data-v="bant"]', '#lcol button[data-i="4"]'], isNew: true }],
  ['v-flat-white-1400', tok({ A: 'dkd-701', hm: '1400', bl: 100, ti: 25, ld: 'i0', vs: 'vl' }), { isNew: true }],
  ['v-curved-right-60-1700', tok({ A: 'dkb-10704', hm: '1700', bl: 60, ti: 50, ld: 'i0', vs: 'vr' }), { isNew: true }],
  ['v-brushed-closed', tok({ A: 'dkf-30200', hm: '1400', bl: 100, ti: 75, me: 'kaset2', ld: 'i0', vs: 'vl' }), { isNew: true }],
  ['v-fluted-1954', tok({ A: 'dko-10814', hm: '1954', bl: 85, ti: -30, ld: 'i0', vs: 'vr' }), { isNew: true }],
  ['v-pattern-2230', tok({ A: 'dkp-20995', hm: '2230', bl: 100, ti: 10, ld: 'i0', vs: 'vl' }), { isNew: true }],
  ['v-out-night-open', tok({ A: 'dko-10818', hm: '2230', vi: 'out', bl: 100, ti: 0, ld: 'i0', vs: 'vl' }), { isNew: true }],
  ['v-out-night-closed', tok({ A: 'dkd-705', hm: '2230', vi: 'out', bl: 100, ti: -80, ld: 'i0', vs: 'vl' }), { isNew: true }],
  ['v-out-day', tok({ A: 'dkb-10701', hm: '1400', vi: 'out', bl: 70, ti: 30, ld: 'i0', vs: 'vr' }), { isNew: true }],
  ['v-cmp-roller-vs-vertical', tok({ A: 'leon-7120', B: 'dkd-702', hm: '1400', bl: 90, ti: 30, ld: 'i0', vs: 'vr' }), { isNew: true }],
  ['v-en-mob', tok({ A: 'dkb-10708', hm: '1700', bl: 70, la: 'en', ti: 40, ld: 'i0', vs: 'vl' }), { vp: MOB, isNew: true }],
  ['v-dark-lens', tok({ A: 'dkf-30550', hm: '1400', bl: 100, ti: 20, ld: 'i0', vs: 'vl' }), { scheme: 'dark', act: 'lens', isNew: true }],
  ['v-click-type-side', tok({ hm: '1400', bl: 100 }), { clicks: ['#ptype button[data-v="dikey"]', '#series button[data-i="49"]', '#vside button[data-v="sag"]'], act: 'tilt', isNew: true }],
  ['v-drag-sideways', tok({ A: 'dkd-702', hm: '1400', bl: 100, ti: 40, ld: 'i0', vs: 'vl' }), { act: 'dragx', isNew: true }],
  ['p-lantana-1400', tok({ A: 'pll-160', hm: '1400', bl: 60, ti: 25, ld: 'i0', vs: 'vl', pt: 0 }), { isNew: true }],
  ['p-vega-topdown-1400', tok({ A: 'plv-7106', hm: '1400', bl: 70, ti: 25, ld: 'i0', vs: 'vl', pt: 25 }), { isNew: true }],
  ['p-bella-1954-closed', tok({ A: 'plb-540', hm: '1954', bl: 100, ti: 25, ld: 'i0', vs: 'vl', pt: 0 }), { isNew: true }],
  ['p-out-2230', tok({ A: 'plv-1000', hm: '2230', vi: 'out', bl: 90, ti: 25, ld: 'i0', vs: 'vl', pt: 0 }), { isNew: true }],
  ['p-mob-en', tok({ A: 'pla-1070', hm: '1700', bl: 80, la: 'en', ti: 25, ld: 'i0', vs: 'vl', pt: 10 }), { vp: MOB, isNew: true }],
  ['p-cmp-roller-vs-plise', tok({ A: 'leon-7120', B: 'pll-170', hm: '1400', bl: 70, ti: 25, ld: 'i0', vs: 'vl', pt: 0 }), { isNew: true }],
  ['p-click-type', tok({ hm: '1400', bl: 70 }), { clicks: ['#ptype button[data-v="plise"]'], isNew: true }],
  ['h-bo16-1400-closed', tok({ A: 'hcb16-16ohcb001', hm: '1400', bl: 100, ti: 25, ld: 'i0', vs: 'vl', pt: 0 }), { isNew: true }],
  ['h-25-topdown-1400', tok({ A: 'hc25-25ohcb021', hm: '1400', bl: 70, ti: 25, ld: 'i0', vs: 'vl', pt: 20 }), { isNew: true }],
  ['h-bo25-1954', tok({ A: 'hcb25-25ohcb023', hm: '1954', bl: 100, ti: 25, ld: 'i0', vs: 'vl', pt: 0 }), { isNew: true }],
  ['h-out-night-bo', tok({ A: 'hcb16-16ohcb028', hm: '2230', vi: 'out', bl: 90, ti: 25, ld: 'i0', vs: 'vl', pt: 0 }), { isNew: true }],
  ['h-out-night-dim', tok({ A: 'hc25-25ohc001', hm: '2230', vi: 'out', bl: 90, ti: 25, ld: 'i0', vs: 'vl', pt: 0 }), { isNew: true }],
  ['h-mob-en', tok({ A: 'hc25-25ohc015', hm: '1700', bl: 80, la: 'en', ti: 25, ld: 'i0', vs: 'vl', pt: 30 }), { vp: MOB, isNew: true }],
  ['j-click-type-tilt', tok({ hm: '1400', bl: 100 }), { clicks: ['#ptype button[data-v="jaluzi"]', '#cat button[data-v="alu"]', '#series button[data-i="40"]'], act: 'tilt', isNew: true }],
];

const FONTS = path.join(ROOT, 'work/fontcache');
async function cachedFont(route) {
  const key = Buffer.from(route.request().url()).toString('base64url').slice(-120);
  const f = path.join(FONTS, key);
  if (fs.existsSync(f)) { const { headers, body } = JSON.parse(fs.readFileSync(f, 'utf8'));
    return route.fulfill({ status: 200, headers, body: Buffer.from(body, 'base64') }); }
  const r = await route.fetch(); const body = await r.body();
  const headers = { 'content-type': r.headers()['content-type'], 'access-control-allow-origin': '*' };
  fs.mkdirSync(FONTS, { recursive: true }); fs.writeFileSync(f, JSON.stringify({ headers, body: body.toString('base64') }));
  return route.fulfill({ status: 200, headers, body });
}

/* states for the realism work (REALISM.md, Faz A): every step is compared before/after on these */
const RS = [];
for (const hm of ['1400', '1954', '2048', '2230']) {
  RS.push([`r-in-${hm}-leon`, tok({ hm, bl: 70 })]);
  RS.push([`r-out-${hm}-leon`, tok({ hm, vi: 'out', bl: 85 })]);
}
const PAIRS = { tul: ['tr5-5970', 'tr27-27400'], screen: ['luna-690', 'js-8000'], duz: ['ma-801', 'nx-945'], stor: ['bu-1000', 'bt-7130'] };
for (const [g, ids] of Object.entries(PAIRS)) {
  for (const A of ids) for (const hm of ['1400', '2048']) RS.push([`r-${g}-${A}-${hm}`, tok({ A, hm, bl: 90 })]);
  RS.push([`r-${g}-out-2230`, tok({ A: ids[0], hm: '2230', vi: 'out', bl: 90 })]);
}
RS.push(['r-lens-screen', tok({ hm: '1400', bl: 90 }), { act: 'lens' }]);
RS.push(['r-lens-tul-pattern', tok({ A: 'tr27-27400', hm: '1400', bl: 90 }), { act: 'lens' }]);
RS.push(['r-mob-1400', tok({ hm: '1400', bl: 80 }), { vp: MOB }]);
RS.push(['r-mob-en-2048', tok({ A: 'ma-801', hm: '2048', bl: 80, la: 'en' }), { vp: MOB }]);
RS.push(['r-dark-1954', tok({ A: 'tr5-5970', hm: '1954', bl: 80 }), { scheme: 'dark' }]);
RS.push(['r-retina-leon-1400', tok({ hm: '1400', bl: 70 }), { vp: DESK2 }]);
RS.push(['r-retina-tul-pattern-1954', tok({ A: 'tr27-27400', hm: '1954', bl: 85 }), { vp: DESK2 }]);
RS.push(['r-retina-jaluzi-1400', tok({ A: 'aj50-aj620', hm: '1400', bl: 100, ti: 25 }), { vp: DESK2 }]);
RS.push(['r-jaluzi-wood-1400', tok({ A: 'aj50-aj560', hm: '1400', bl: 100, ti: 25 })]);
RS.push(['r-jaluzi-alu-1954', tok({ A: 'al25-p1', hm: '1954', bl: 100, ti: 30 })]);
RS.push(['r-dikey-1700', tok({ A: 'dkb-10704', hm: '1700', bl: 60, ti: 50, ld: 'i0', vs: 'vr' })]);
RS.push(['r-dikey-out-2230', tok({ A: 'dkd-701', hm: '2230', vi: 'out', bl: 100, ti: 20, ld: 'i0', vs: 'vl' })]);
export const REALISM_STATES = RS;

async function settle(page) {
  await page.waitForFunction(() => document.getElementById('loading').hidden, null, { timeout: 30000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(400);
  await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
}

async function capture(target, out, states = STATES) {
  fs.mkdirSync(out, { recursive: true });
  const server = target.startsWith('http') ? null : await serve(target);
  const base = server ? `http://127.0.0.1:${server.address().port}/` : target;
  // software rendering + cached web fonts: the same page gives the same pixels on every run
  const browser = await chromium.launch({ channel: 'chrome',
    args: ['--force-color-profile=srgb', '--font-render-hinting=none', '--disable-gpu', '--disable-lcd-text', '--disable-partial-raster',
      '--enable-unsafe-swiftshader', '--use-angle=swiftshader'] }); // WebGL on the software renderer, deterministic
  const report = {};
  for (const [name, token, opt = {}] of states) {
    if (opt.isNew && target === 'ref') continue; // the reference prototype has no venetian blinds
    const vp = opt.vp || DESK;
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: vp.dpr,
      isMobile: !!vp.mobile, hasTouch: !!vp.mobile, colorScheme: opt.scheme || 'light', locale: 'tr-TR' });
    await ctx.route(/fonts\.(googleapis|gstatic)\.com/, cachedFont);
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    page.on('console', m => { if (m.type() === 'error' && !/status of 404/.test(m.text())) errors.push(m.text()); });
    page.on('response', r => { if (r.status() >= 400 && !r.url().endsWith('/favicon.ico')) errors.push(r.status() + ' ' + r.url()); });
    await page.goto(base + '#' + token);
    await settle(page);
    for (const sel of opt.clicks || []) { await page.click(sel); await settle(page); }
    if (opt.act === 'dragx') {
      const b = await page.locator('#scene').boundingBox();
      await page.mouse.move(b.x + b.width * 0.65, b.y + b.height * 0.5); await page.mouse.down();
      await page.mouse.move(b.x + b.width * 0.45, b.y + b.height * 0.5, { steps: 5 }); await page.mouse.up();
      await settle(page);
    }
    if (opt.act === 'drag') {
      const b = await page.locator('#scene').boundingBox();
      await page.mouse.move(b.x + b.width * 0.5, b.y + b.height * 0.3); await page.mouse.down();
      await page.mouse.move(b.x + b.width * 0.5, b.y + b.height * 0.5, { steps: 5 }); await page.mouse.up();
      await settle(page);
    }
    if (opt.act === 'tilt') { await page.locator('#tilt').fill('-45'); await settle(page); }
    if (opt.act === 'backlit') { await page.click('#lit button[data-v="back"]'); await settle(page); }
    if (opt.act === 'samples') {
      await page.click('#addSample');
      await page.click('#swatches button[data-i="3"]'); await settle(page);
      await page.click('#addSample');
      await page.click('#sendSample'); await settle(page);
    }
    if (opt.act === 'lens') {
      await page.click('#lensBtn');
      const b = await page.locator('#scene').boundingBox();
      await page.mouse.move(b.x + b.width * 0.42, b.y + b.height * 0.45);
      await settle(page);
    }
    const hscroll = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    await page.screenshot({ path: path.join(out, name + '.png'), fullPage: true, animations: 'disabled', caret: 'hide' });
    await page.locator('#box').screenshot({ path: path.join(out, name + '.scene.png'), animations: 'disabled', caret: 'hide' });
    // the canvas itself, independent of where the page layout puts it
    const cvs = await page.evaluate(() => document.getElementById('scene').toDataURL('image/png'));
    fs.writeFileSync(path.join(out, name + '.canvas.png'), Buffer.from(cvs.split(',')[1], 'base64'));
    const caption = await page.locator('#caption').innerHTML();
    const gl = await page.evaluate(() => window.__oba?.gl?.() ?? null).catch(() => null);
    report[name] = { errors, hscroll, caption, gl };
    await ctx.close();
    process.stdout.write('.');
  }
  await browser.close(); server?.close();
  fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 1));
  const bad = Object.entries(report).filter(([, r]) => r.errors.length || r.hscroll);
  const glUsed = Object.values(report).filter(r => r.gl && r.gl.used).length;
  const glOff = Object.entries(report).filter(([, r]) => r.gl && r.gl.ok === false).map(([k]) => k);
  if (glOff.length) console.log(`\n!! UYARI: WebGL aşaması ${glOff.length} durumda devre dışı kaldı (derleme hatası?), eski 2D çizim kullanıldı: ${glOff.slice(0, 3).join(', ')}…`);
  console.log(`\n${target}: ${Object.keys(report).length} görüntü → ${out} · WebGL kumaş: ${glUsed} durumda` + (bad.length ? `\n  sorunlu: ${JSON.stringify(Object.fromEntries(bad))}` : '  (konsol hatası yok, yatay kaydırma yok)'));
}

function diffPng(a, b, file, out) {
  const A = PNG.sync.read(fs.readFileSync(path.join(a, file))), B = PNG.sync.read(fs.readFileSync(path.join(b, file)));
  if (A.width !== B.width || A.height !== B.height) return -1;
  const D = new PNG({ width: A.width, height: A.height });
  const n = pixelmatch(A.data, B.data, D.data, A.width, A.height, { threshold: 0 });
  if (n) fs.writeFileSync(path.join(out, file), PNG.sync.write(D));
  return n;
}
/* the drawing (canvas pixels) and the caption must match. The scene as shown (canvas + labels, screenshotted in
   place) is reported too: it can differ by sub-pixel resampling when the layout above it moves (e.g. the header
   logo) without the drawing changing. The whole page may differ where the UI was extended on purpose; whole-page
   and in-place differences count as failures only with --strict. States marked isNew are skipped against the
   reference prototype. */
function compare(a, b, strict = false) {
  const diffDir = path.join(b, 'diff'); fs.mkdirSync(diffDir, { recursive: true });
  const ra = JSON.parse(fs.readFileSync(path.join(a, 'report.json'), 'utf8')), rb = JSON.parse(fs.readFileSync(path.join(b, 'report.json'), 'utf8'));
  let fail = 0, n = 0, pageDiff = 0;
  for (const [name, , opt = {}] of STATES) {
    if (!ra[name] || !fs.existsSync(path.join(a, name + '.scene.png'))) { if (!opt.isNew) console.log(`– ${name}: karşılaştırma görüntüsü yok`); continue; }
    n++;
    const hasCv = fs.existsSync(path.join(a, name + '.canvas.png')) && fs.existsSync(path.join(b, name + '.canvas.png'));
    const cv = hasCv ? diffPng(a, b, name + '.canvas.png', diffDir) : null;
    const sc = diffPng(a, b, name + '.scene.png', diffDir), pg = diffPng(a, b, name + '.png', diffDir), cap = ra[name].caption === rb[name].caption;
    const bad = (cv !== null ? cv !== 0 : sc !== 0) || !cap || (strict && (pg !== 0 || sc !== 0)); if (bad) fail++; if (pg !== 0 || sc !== 0) pageDiff++;
    console.log(`${bad ? '✗' : '✓'} ${name}: çizim ${cv === null ? '—' : cv < 0 ? 'boyut farklı' : cv + ' px'} · sahne yerinde ${sc < 0 ? 'boyut farklı' : sc + ' px'} · altyazı ${cap ? 'aynı' : 'FARKLI'} · sayfa ${pg < 0 ? 'boyut farklı' : pg + ' px'}`);
  }
  console.log(fail ? `\n${fail} durumda çizim ya da altyazı farklı → ${diffDir}`
    : `\n${n} durumun hepsinde sahne çizimi ve altyazı piksel piksel aynı.` + (pageDiff ? ` (${pageDiff} durumda sayfa ya da sahnenin sayfadaki yeri farklı: arayüze bilerek eklenenler.)` : ''));
  return fail;
}

const [cmd, x, y] = process.argv.slice(2);
const set = process.argv.includes('--set') ? process.argv[process.argv.indexOf('--set') + 1] : '';
if (cmd === 'capture') await capture(x, y, set === 'realism' ? REALISM_STATES : STATES);
else if (cmd === 'compare') process.exit(compare(x, y, process.argv.includes('--strict')) ? 1 : 0);
else {
  await capture('ref', 'work/snap/ref');
  await capture('dist', 'work/snap/new');
  process.exit(compare('work/snap/ref', 'work/snap/new') ? 1 : 0);
}
