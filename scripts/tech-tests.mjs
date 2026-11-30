// Test scenarios of the technical module brief (§31): `node scripts/tech-tests.mjs`. Loads the engine through Vite (TypeScript as is).
import { createServer } from 'vite';
const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const { evaluate } = await vite.ssrLoadModule('/src/tech/engine.ts');
const { PRODUCTS, DEMO_PRODUCT } = await vite.ssrLoadModule('/src/tech/library.ts');
const { emptySite } = await vite.ssrLoadModule('/src/tech/types.ts');
const P = id => PRODUCTS.find(p => p.productId === id);
const site = o => ({ ...emptySite(), ...o });
let fails = 0;
function expect(name, r, want, extra = () => true) {
  const okV = Array.isArray(want) ? want.includes(r.verdict) : r.verdict === want, ok = okV && extra(r);
  if (!ok) fails++;
  console.log(`${ok ? 'GEÇTİ ' : 'KALDI '} ${name} → ${r.verdict}`);
  for (const c of r.checks.filter(c => c.state !== 'info' && c.state !== 'pass')) console.log(`      · [${c.state}] ${c.id}: ${c.msg.tr}`);
}
const has = (id, st) => r => r.checks.some(c => c.id === id && (!st || c.state === st));

// 1. inward window, little space above, 50 mm wood venetian: stack vs opening checked; pleated as alternative
expect('1 İçe açılan + az üst boşluk + 50 mm jaluzi', evaluate(P('ahsap-50'), site({ window: 'inward', mount: 'wall', winW: 1200, winH: 1500, wallAbove: 120, recessD: 120, handleProj: 60, surface: 'concrete' }), PRODUCTS),
  ['no', 'verify', 'cond'], r => has('opening')(r) && r.alternatives.some(a => a.product.productFamily === 'plise'));
// 2. concealed pocket, floor-to-ceiling, motorised roller
expect('2 Gizli cep + yerden tavana + motorlu stor', evaluate(P('stor-motor'), site({ window: 'floorceiling', mount: 'concealed', winW: 3200, winH: 2600, pocketW: 150, pocketH: 120, surface: 'reinforced', motor: true })),
  'verify', r => has('pocketW')(r) && has('service')(r));
// 3. big handle, shallow recess
expect('3 Belirgin kol + dar niş (kasalı stor, niş içi)', evaluate(P('stor-kasa-5010'), site({ window: 'inward', mount: 'recess', winW: 1000, winH: 1400, recessD: 110, handleProj: 60, surface: 'concrete' })), 'no', has('recessD', 'fail'));
// 4. sliding door, vertical
expect('4 Sürgülü balkon kapısı + dikey', evaluate(P('dikey-89'), site({ window: 'slidingdoor', mount: 'ceiling', winW: 2400, winH: 2300, doorW: 900, stackSide: 'right', surface: 'concrete', topClear: 100, handleProj: 40, recessD: 0 })), 'verify', has('stack'));
// 5. plasterboard ceiling, heavy wood venetian
expect('5 Alçıpan tavan + ağır ahşap jaluzi', evaluate(P('ahsap-50'), site({ window: 'fixed', mount: 'ceiling', winW: 1500, winH: 1600, surface: 'drywall', handleProj: 0, recessD: 50 })), ['verify', 'no'], r => r.verdict !== 'ok' && has('surface', 'unknown')(r));
// 6. tilt window, tensioned pleated (variant not confirmed)
expect('6 Vasistas + gergili plise', evaluate(P('plise-gergili'), site({ window: 'tilt', mount: 'recess', winW: 800, winH: 1000, beadD: 20, recessD: 120, handleProj: 50 })), 'verify', has('portfolio'));
// 7. NEOWOOD without data
expect('7 NEOWOOD (veri yok)', evaluate(P('neowood'), site({ window: 'fixed', mount: 'wall', winW: 1200, winH: 1400, surface: 'concrete' })), 'verify');
// 8. handle projection unknown → never zero, never approved
expect('8 Kol çıkıntısı bilinmiyor', evaluate(P('stor-kasa-5005'), site({ window: 'inward', mount: 'recess', winW: 900, winH: 1300, recessD: 150, handleProj: null, surface: 'concrete' })), 'verify', has('recessD', 'unknown'));
// 9. verified data (DEMO) and all checks pass → compatible
expect('9 Doğrulanmış veri + tüm kontroller (DEMO)', evaluate(DEMO_PRODUCT, site({ window: 'fixed', mount: 'recess', winW: 1200, winH: 1400, recessD: 140, handleProj: 40, recessW: 1300, surface: 'concrete' })), 'ok');
// 10. pocket width changes → result follows
const a = evaluate(P('stor-kasa-5010'), site({ window: 'fixed', mount: 'concealed', winW: 1500, winH: 1500, pocketW: 70, pocketH: 120, surface: 'reinforced' }));
const b = evaluate(P('stor-kasa-5010'), site({ window: 'fixed', mount: 'concealed', winW: 1500, winH: 1500, pocketW: 160, pocketH: 120, surface: 'reinforced' }));
expect('10a Perde cebi 70 mm', a, 'no', has('pocketW', 'fail'));
expect('10b Perde cebi 160 mm (sonuç değişmeli)', b, 'verify', r => !has('pocketW', 'fail')(r));
console.log(fails ? `\n${fails} senaryo KALDI` : '\nTüm senaryolar geçti');
await vite.close(); process.exit(fails ? 1 : 0);
