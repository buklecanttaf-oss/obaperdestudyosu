// Before/after page for the realism steps: every state side by side, with the measured difference.
//   node scripts/compare-page.mjs work/real/A0 work/real/A1 "A1 · WebGL" → work/real/A1.html (opens in the browser)
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';

const [before, after, title = after] = process.argv.slice(2);
const rb = JSON.parse(fs.readFileSync(path.join(before, 'report.json'), 'utf8'));
const ra = JSON.parse(fs.readFileSync(path.join(after, 'report.json'), 'utf8'));
const out = path.join(path.dirname(after), path.basename(after) + '.html');
const rel = f => path.relative(path.dirname(out), f);

function stats(fa, fb) {
  if (!fs.existsSync(fa) || !fs.existsSync(fb)) return null;
  const A = PNG.sync.read(fs.readFileSync(fa)), B = PNG.sync.read(fs.readFileSync(fb));
  if (A.width !== B.width || A.height !== B.height) return { size: true };
  let n = 0, max = 0, sum = 0;
  for (let i = 0; i < A.data.length; i += 4) {
    const d = Math.max(Math.abs(A.data[i] - B.data[i]), Math.abs(A.data[i + 1] - B.data[i + 1]), Math.abs(A.data[i + 2] - B.data[i + 2]));
    if (d) n++; if (d > max) max = d; sum += d;
  }
  const px = A.width * A.height;
  return { changed: (100 * n / px).toFixed(2), max, mean: (sum / px).toFixed(3) };
}

const rows = Object.keys(ra).filter(k => rb[k]).map(k => {
  const s = stats(path.join(before, k + '.canvas.png'), path.join(after, k + '.canvas.png'));
  const meta = s ? (s.size ? 'boyut farklı' : `değişen piksel %${s.changed} · en büyük fark ${s.max}/255 · ortalama ${s.mean}`) : '';
  const glB = rb[k].gl?.used ? 'WebGL' : '2D', glA = ra[k].gl?.used ? 'WebGL' : '2D';
  const err = [...(ra[k].errors || [])].join(' · ');
  return `<section><h2>${k}</h2><p class="m">${meta} · çizim: önce ${glB}, sonra ${glA}${err ? ` · <b class="e">hata: ${err}</b>` : ''}</p>
  <div class="pair"><figure><figcaption>Önce</figcaption><a href="${rel(path.join(before, k + '.scene.png'))}"><img loading="lazy" src="${rel(path.join(before, k + '.scene.png'))}"></a></figure>
  <figure><figcaption>Sonra</figcaption><a href="${rel(path.join(after, k + '.scene.png'))}"><img loading="lazy" src="${rel(path.join(after, k + '.scene.png'))}"></a></figure></div></section>`;
}).join('\n');

fs.writeFileSync(out, `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title><style>
:root{--bg:#f3f4f6;--ink:#15181c;--muted:#5d6670;--line:#d6dbe0;--card:#fff}
@media (prefers-color-scheme:dark){:root{--bg:#111417;--ink:#e7ebee;--muted:#9aa4ae;--line:#2b3238;--card:#191d21}}
body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.5 system-ui,sans-serif;padding:16px}
h1{font-size:22px;margin:0 0 4px}p.lead{color:var(--muted);margin:0 0 18px}
section{background:var(--card);border:1px solid var(--line);border-radius:8px;padding:12px;margin:0 0 14px}
h2{font:600 14px ui-monospace,monospace;margin:0}.m{color:var(--muted);font-size:13px;margin:2px 0 8px}.e{color:#c0392b}
.pair{display:grid;grid-template-columns:1fr 1fr;gap:10px}@media (max-width:800px){.pair{grid-template-columns:1fr}}
figure{margin:0}figcaption{font-size:12px;color:var(--muted);margin-bottom:3px}img{width:100%;height:auto;display:block;border-radius:4px}
</style></head><body><h1>${title}</h1><p class="lead">Solda önceki adım, sağda bu adım. Görsele tıklayınca tam boyutu açılır. Ölçüler yalnızca sahne çiziminin (canvas) farkıdır.</p>
${rows}</body></html>`);
console.log('→', out);
