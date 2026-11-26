// Oba's product image set ("Perde Uygulama Ürünler") → colour ids on the site.
// The set came from Windows as one flat folder: the file names carry the folder path ("STOR Perde\BLACKOUT\BU\BU1450.jpg").
// A file matches only when its folder gives the series and its name gives exactly that series' colour code; anything else
// is listed for a person to decide (no guessing).
//   node tools/match_scans.mjs "<image folder>" work/scans [id …]    writes work/scans/index.json; with ids, copies those
//                                                                     images to work/scans/<id>.<ext> for tools/make_textures.py
import fs from 'node:fs';
import path from 'node:path';

const DATA = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../src/data');
const all = ['fabrics', 'blinds', 'verticals', 'pleats', 'cells'].flatMap(f => JSON.parse(fs.readFileSync(`${DATA}/${f}.json`, 'utf8')));
const fold = s => String(s).normalize('NFC').replace(/[İIı]/g, 'I').replace(/[Şş]/g, 'S').replace(/[Çç]/g, 'C').replace(/[Ğğ]/g, 'G').replace(/[Üü]/g, 'U').replace(/[Öö]/g, 'O').replace(/̇/g, '');
const norm = s => fold(s).toUpperCase().replace(/[^A-Z0-9]/g, '');
const colorId = (k, code) => /* the rule of src/data/catalog.ts */ k + '-' + String(code).toLowerCase().replace(/[^a-z0-9]/g, '');

// last two folder names → series key (stor fabrics are found by series name)
const FOLDER = Object.fromEntries(Object.entries({
  'AHŞAP Jaluzi|50mm': 'aj50', 'AHŞAP Jaluzi|25mm': 'aj25', 'ALUMİNYUM Jaluzi|16mm': 'al16', 'ALUMİNYUM Jaluzi|25mm': 'al25',
  'ALUMİNYUM Jaluzi|25mm PERFORE': 'alp25', 'ALUMİNYUM Jaluzi|25mm AHŞAP DESENLİ': 'alw25', 'ALUMİNYUM Jaluzi|25mm VIP 4100-4200 Serisi': 'alv41',
  'ALUMİNYUM Jaluzi|25mm VIP 4300 seri': 'alv43', 'ALUMİNYUM Jaluzi|35mm Blackout': 'alb35',
  'DİKEY PVC|Bombeli Seri': 'dkb', 'DİKEY PVC|Desenli Seri': 'dkp', 'DİKEY PVC|Düz Seri': 'dkd', 'DİKEY PVC|Fırça Desenli': 'dkf', 'DİKEY PVC|Oluklu Seri': 'dko',
  'PLİSE PERDE|ALIA 15mm': 'pla', 'PLİSE PERDE|BELLA 15mm': 'plb', 'PLİSE PERDE|LANTANA 15mm': 'pll', 'PLİSE PERDE|VEGA 15mm': 'plv',
  'HONEYCOMB - DÜET PERDE|16mm Blackout': 'hcb16', 'HONEYCOMB - DÜET PERDE|25mm': 'hc25', 'HONEYCOMB - DÜET PERDE|25mm-Blackout': 'hcb25',
  'TRUWOOD|TRUWOOD 25MM': 'tw25', 'TRUWOOD|TRUWOOD 50MM': 'tw50',
}).map(([k, v]) => [k.split('|').map(norm).join('|'), v]));
const ROLLER = ['tul', 'screen', 'duz', 'stor'];

function seriesFor(parts) {
  const k = FOLDER[parts.slice(-2).map(norm).join('|')];
  if (k) return all.filter(s => s.k === k);
  if (norm(parts[0]) !== 'STORPERDE' || parts.length < 3) return [];
  const f = norm(parts[parts.length - 1]).replace(/SERISI$|BO$/, '').replace(/\d+$/, ''); // "NIGUEL 5000 Serisi" holds both Niguel series
  return all.filter(s => ROLLER.includes(s.cat) && (norm(s.name).replace(/BO$|\d+$/, '') === f || norm(s.k) === f));
}
function codeMatch(s, stem) {
  for (const c of s.colors) {
    const cc = norm(c.code), name = norm(s.name).replace(/\d+MM.*|SERI.*|BO$|\d+$/, '');
    if (stem === cc || stem === name + cc || stem === norm(s.k) + cc || (/^[A-Z]+\d+$/.test(cc) && stem === cc.replace(/^[A-Z]+/, '')) ||
        (/^\d+$/.test(cc) && stem.replace(/^[A-Z]+/, '') === cc && stem.replace(/\d+$/, '') !== '')) return c;
  }
  return null;
}

const [dir, out = 'work/scans', ...want] = process.argv.slice(2);
const index = {}, unmatched = [];
for (const f of fs.readdirSync(dir)) {
  const parts = f.split('\\'), file = parts.pop();
  if (!file || file.startsWith('.') || !/\.(jpe?g|png)$/i.test(file)) continue;
  const stem = norm(file.replace(/\.[a-z]+$/i, ''));
  let hit = null;
  for (const s of seriesFor(parts)) { const c = codeMatch(s, stem); if (c) { hit = colorId(s.k, c.code); break; } }
  if (!hit) { unmatched.push(f); continue; }
  if (index[hit]) throw new Error(`two images for ${hit}: ${index[hit]} and ${f}`);
  index[hit] = f;
}
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(`${out}/index.json`, JSON.stringify(index, null, 1) + '\n');
const missing = all.flatMap(s => s.colors.map(c => colorId(s.k, c.code)).filter(id => !index[id]).map(id => `${s.name} ${id}`));
console.log(`${Object.keys(index).length} eşleşti · ${unmatched.length} eşleşmedi · sitede görseli olmayan ${missing.length} renk`);
for (const f of unmatched) console.log('  eşleşmedi:', f);
for (const id of want) {
  if (!index[id]) { console.log('  görsel yok:', id); continue; }
  fs.copyFileSync(path.join(dir, index[id]), `${out}/${id}${path.extname(index[id]).toLowerCase()}`);
}
