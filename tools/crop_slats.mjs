// Venetian blind (jaluzi) catalogues → slat images + data.
//   node tools/crop_slats.mjs specs/jaluzi.json            crops public/tex/<id>.jpg, writes the spec's "out" file
//   (specs/jaluzi.json → src/data/blinds.json, specs/dikey.json → src/data/verticals.json)
//   node tools/crop_slats.mjs specs/jaluzi.json --probe    prints the colour-code labels found on each page (pt)
// Pages are rendered with pdf.js inside Chrome (no poppler needed). Coordinates in the spec are PDF points from
// the top-left of the page. A swatch is cropped from its interior (no rounded ends, no edge shadow).
// The catalogue values themselves live in the spec; this script only adds the mean rgb and the image crops.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const [specPath, flag] = process.argv.slice(2);
const spec = JSON.parse(fs.readFileSync(specPath, 'utf8'));
const DPI = 300, S = DPI / 72;

const server = http.createServer((q, r) => {
  const u = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if (u === '/') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end('<!doctype html><body></body>'); }
  const f = u.startsWith('/pdf/') ? path.join(ROOT, spec.catalogs[u.slice(5)]) : path.join(ROOT, 'node_modules', u);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': f.endsWith('.mjs') ? 'text/javascript' : 'application/pdf' }); fs.createReadStream(f).pipe(r);
}).listen(0);
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage();
await page.goto(`http://127.0.0.1:${server.address().port}/`);
await page.evaluate(async () => {
  const pdfjs = await import('/pdfjs-dist/build/pdf.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = '/pdfjs-dist/build/pdf.worker.mjs';
  window.pdfjs = pdfjs; window.docs = {};
});

/* render one page and return label positions; crop swatches if boxes are given */
async function runPage(pdf, num, boxes) {
  return page.evaluate(async ({ pdf, num, S, boxes }) => {
    const doc = window.docs[pdf] ||= await window.pdfjs.getDocument({ url: '/pdf/' + pdf, isEvalSupported: false }).promise;
    const p = await doc.getPage(num), v = p.getViewport({ scale: S }), H = p.getViewport({ scale: 1 }).height;
    const labels = (await p.getTextContent()).items.filter(i => i.str.trim())
      .map(i => ({ code: i.str.trim(), x: +(i.transform[4] + i.width / 2).toFixed(1), y: +(H - i.transform[5]).toFixed(1) }));
    if (!boxes) return { labels };
    const c = document.createElement('canvas'); c.width = v.width; c.height = v.height;
    await p.render({ canvasContext: c.getContext('2d'), viewport: v }).promise;
    const out = [];
    for (const b of boxes) {
      const x0 = Math.round(b.x0 * S), y0 = Math.round(b.y0 * S), w = Math.round((b.x1 - b.x0) * S), h = Math.round((b.y1 - b.y0) * S);
      const o = document.createElement('canvas'); o.width = w; o.height = h; const ox = o.getContext('2d');
      ox.drawImage(c, x0, y0, w, h, 0, 0, w, h);
      const d = ox.getImageData(0, 0, w, h).data; let r = 0, g = 0, bl = 0, l = 0, l2 = 0; const n = w * h;
      for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; bl += d[i + 2]; const L = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]; l += L; l2 += L * L; }
      out.push({ jpg: o.toDataURL('image/jpeg', 0.9), rgb: [r / n, g / n, bl / n].map(Math.round), std: +Math.sqrt(l2 / n - (l / n) ** 2).toFixed(1), w, h });
    }
    return { labels, out };
  }, { pdf, num, S, boxes });
}

if (flag === '--probe') {
  for (const s of spec.series) for (const pg of s.pages) {
    const { labels } = await runPage(pg.pdf, pg.page);
    console.log(s.k, 'page', pg.page, labels.filter(l => pg.colors.some(([c]) => c.replace(/\s+/g, ' ') === l.code.replace(/\s+/g, ' '))).map(l => `${l.code}@${l.x},${l.y}`).join('  ') || '(no matching labels)');
  }
} else {
  const series = [];
  for (const s of spec.series) {
    const colors = [];
    for (const pg of s.pages) {
      let xs = pg.x;
      if (xs === 'labels') { // swatch centres from the colour-code labels under them
        const { labels } = await runPage(pg.pdf, pg.page);
        const norm = (c) => c.replace(/\s+/g, ' ').trim();
        // a code can appear twice on a page (e.g. in hidden text of a photo): take the label just under the swatches
        xs = pg.colors.map(([code]) => { const l = labels.filter(l => norm(l.code) === norm(code)).sort((a, b) => Math.abs(a.y - pg.y[1] - 16) - Math.abs(b.y - pg.y[1] - 16))[0]; if (!l) throw new Error(`${s.k} p${pg.page}: label ${code} not found`); return l.x; });
      }
      if (xs.length !== pg.colors.length) throw new Error(`${s.k} p${pg.page}: ${xs.length} positions for ${pg.colors.length} colours`);
      const [y0, y1] = pg.y, ih = (y1 - y0) * 0.08;
      const boxes = xs.map(x => ({ x0: x - pg.w * 0.3, x1: x + pg.w * 0.3, y0: y0 + ih, y1: y1 - ih }));
      const { out } = await runPage(pg.pdf, pg.page, boxes);
      pg.colors.forEach(([code, name], i) => {
        const id = s.k + '-' + code.toLowerCase().replace(/[^a-z0-9]/g, ''), o = out[i]; // same rule as src/data/catalog.ts
        fs.writeFileSync(path.join(ROOT, 'public/tex', id + '.jpg'), Buffer.from(o.jpg.split(',')[1], 'base64'));
        const c = { code, rgb: o.rgb };
        if (name) c.name = name;
        const wd = s.colorWidth && Object.entries(s.colorWidth).find(([, codes]) => codes.includes(code));
        if (s.colorWidth) c.width = wd ? wd[0] : null;
        // texture scale: tile pixels per mm of slat width (the crop is the middle 60 % of the printed swatch)
        if (s.slat) c.texPxPerMm = +(o.w / (s.slat * 0.6)).toFixed(3); // pleated fabric swatches have no slat scale
        colors.push(c);
        console.log(id.padEnd(16), String(o.rgb));
      });
    }
    const { pages, colorWidth, ...rest } = s;
    series.push({ ...rest, colors });
  }
  const outFile = spec.out || 'src/data/blinds.json';
  fs.writeFileSync(path.join(ROOT, outFile), '[\n' + series.map(s => '  ' + JSON.stringify(s)).join(',\n') + '\n]\n');
  console.log('series', series.length, 'colours', series.reduce((a, s) => a + s.colors.length, 0), '→', outFile);
}
await browser.close(); server.close();
