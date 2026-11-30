/* Compatibility engine (spec §17–18). Pure functions, no DOM: evaluate(product, site) → verdict + every check with what was
   there, what is needed and the gap. Rules:
   - a missing measurement is never 0: the check stays 'unknown' (→ VERIFICATION REQUIRED);
   - only OBA-verified values (or plain geometry that holds whatever the mechanism) can make a check pass or fail outright;
     preliminary / industry ranges only warn;
   - fail anywhere → NOT COMPATIBLE; else anything unknown → VERIFY; else a condition → CONDITIONAL; else COMPATIBLE. */
import type { Check, CheckState, MountId, Product, Result, Site, Status, Txt, Verdict, WindowType } from './types';
import { MOUNTS } from './types';
import { field } from './library';

const t = (tr: string, en: string): Txt => ({ tr, en });
const known = (n: number | null | undefined): n is number => typeof n === 'number' && isFinite(n);
const firm = (s: Status) => s === 'oba' || s === 'calc';
const mm = (n: number) => Math.round(n) + ' mm';

const INWARD: WindowType[] = ['inward', 'tiltturn', 'balcony', 'french'];      // a sash swinging into the room
const TILT: WindowType[] = ['tilt', 'tiltturn'];
const SLOPED: WindowType[] = ['sloped', 'roof'];
const DOOR: WindowType[] = ['balcony', 'slidingdoor', 'french'];
const SLIDING: WindowType[] = ['sliding', 'slidingdoor', 'glassbalcony'];
const SOFT: string[] = ['drywall', 'suspended', 'stretch', 'aac', 'hollowbrick'];

/* stack height (mm) for a drop from a verified table, only inside the table's range */
export function stackFor(p: Product, drop: number | null): { v: number | null; s: Status } {
  const f = field(p, 'stackHeightRules'); if (!known(drop) || !Array.isArray(f.v)) return { v: null, s: 'pending' };
  const T = f.v as number[][]; if (drop < T[0][0] || drop > T[T.length - 1][0]) return { v: null, s: 'pending' };
  for (let i = 1; i < T.length; i++) if (drop <= T[i][0]) { const [a, sa] = T[i - 1], [b, sb] = T[i]; return { v: sa + (sb - sa) * (drop - a) / (b - a), s: f.s }; }
  return { v: T[T.length - 1][1], s: f.s };
}

export function evaluate(p: Product, site: Site, all?: Product[]): Result {
  const C: Check[] = [], add = (id: string, state: CheckState, msg: Txt, have?: number | null, need?: number | null, basis?: Status) => C.push({ id, state, msg, have, need, basis });
  const m = site.mount, w = site.window;
  // ── portfolio and data ──
  if (p.portfolio.v !== true) add('portfolio', 'unknown', t('Bu ürün OBA portföyünde doğrulanmadı; teknik veri bekleniyor.', 'Not confirmed in OBA\'s range; technical data pending.'));
  // ── general mounting potential (§5) ──
  const pot = p.mounts[m];
  if (!pot || pot.v === null) add('mount', 'unknown', t('Bu montaj türü için ürün verisi yok.', 'No product data for this mounting.'));
  else if (pot.v === 'no') add('mount', 'fail', t('Bu ürün bu montaj türü için önerilmez (genel referans).', 'Not recommended for this mounting (general reference).'), null, null, pot.s);
  else if (pot.v === 'cond') add('mount', 'cond', t('Bu montaj türü koşullu uygundur; ürün ve saha koşulları doğrulanmalı.', 'This mounting is conditional; product and site must be confirmed.'), null, null, pot.s);
  else if (pot.v === 'model' || pot.v === 'verify') add('mount', 'unknown', t('Montaj uygunluğu modele bağlı; mekanizma verisi gerekli.', 'Depends on the model; mechanism data needed.'), null, null, pot.s);
  else add('mount', 'info', t('Genel referansa göre bu montaj türü mümkündür (kesin onay değildir).', 'Possible in general (not an approval).'), null, null, pot.s);
  if (m === 'nodrill' && pot?.v !== 'ok') add('nodrill', pot?.v === 'no' ? 'fail' : 'unknown', t('Delmeden montaj yalnızca bunu destekleyen mekanizma ve profilde mümkündür.', 'No-drill mounting only where the mechanism and profile support it.'));
  // ── product limits ──
  for (const [k, inp, lbl, max] of [['maximumWidthMm', site.winW, t('Perde eni', 'Blind width'), true], ['minimumWidthMm', site.winW, t('Perde eni', 'Blind width'), false],
    ['maximumHeightMm', site.winH, t('Perde boyu', 'Blind drop'), true], ['minimumHeightMm', site.winH, t('Perde boyu', 'Blind drop'), false]] as const) {
    const f = field(p, k);
    if (!known(f.v)) { if (k === 'maximumWidthMm' || k === 'maximumHeightMm') add(k, 'unknown', t(`${lbl.tr} için üretim sınırı doğrulanmadı.`, `${lbl.en}: production limit not confirmed.`)); continue; }
    if (!known(inp)) { add(k, 'unknown', t(`${lbl.tr} girilmedi.`, `${lbl.en} not entered.`), null, f.v, f.s); continue; }
    const bad = max ? inp > f.v : inp < f.v;
    if (bad) add(k, max ? (firm(f.s) ? 'cond' : 'unknown') : 'fail', max ? t(`${lbl.tr} ${mm(inp)}, sınır ${mm(f.v)}: perde birden fazla bağımsız sisteme bölünmeli.`, `${lbl.en} ${mm(inp)} over the ${mm(f.v)} limit: split into more than one blind.`)
      : t(`${lbl.tr} ${mm(inp)}, alt sınır ${mm(f.v)}.`, `${lbl.en} ${mm(inp)} below the ${mm(f.v)} minimum.`), inp, f.v, f.s);
    else add(k, firm(f.s) ? 'pass' : 'unknown', t(`${lbl.tr} sınır içinde (${mm(inp)} / ${mm(f.v)}).`, `${lbl.en} within limit (${mm(inp)} / ${mm(f.v)}).`), inp, f.v, f.s);
  }
  // ── recess ──
  const mechD = field(p, 'mechanismDepthMm'), mechH = field(p, 'mechanismHeightMm'), slat = field(p, 'slatWidthMm');
  const handleIn = known(site.handleProj) ? site.handleProj : null;
  const svc = field(p, 'serviceClearanceMm'), svcOk = known(svc.v) && firm(svc.s); // with a verified service clearance a fit can pass
  if (m === 'recess' || m === 'frame') {
    if (!known(site.recessD)) add('recessD', 'unknown', t('Niş derinliği (F) girilmedi.', 'Recess depth (F) not entered.'));
    else {
      const free = handleIn === null ? null : site.recessD - handleIn; // depth in front of the handle
      if (known(mechD.v) && firm(mechD.s)) {
        if (free === null) add('recessD', 'unknown', t('Pencere kolu çıkıntısı bilinmeden niş yeterliliği kesinleşmez.', 'Without the handle projection the recess cannot be confirmed.'), site.recessD, mechD.v, mechD.s);
        else if (free < mechD.v) add('recessD', 'fail', t(`Niş, kol önünde ${mm(free)} bırakıyor; mekanizma ${mm(mechD.v)} istiyor (eksik ${mm(mechD.v - free)}).`, `The recess leaves ${mm(free)} in front of the handle; the mechanism needs ${mm(mechD.v)} (${mm(mechD.v - free)} short).`), free, mechD.v, mechD.s);
        else if (svcOk) add('recessD', free >= mechD.v + svc.v ? 'pass' : 'cond', free >= mechD.v + svc.v ? t(`Niş yeterli: ${mm(free)} ≥ mekanizma + servis ${mm(mechD.v + svc.v)}.`, `Recess deep enough: ${mm(free)} ≥ mechanism + service ${mm(mechD.v + svc.v)}.`) : t(`Mekanizma sığıyor ama servis boşluğu eksik (${mm(mechD.v + svc.v - free)}).`, `The mechanism fits but service clearance is ${mm(mechD.v + svc.v - free)} short.`), free, mechD.v + svc.v, mechD.s);
        else add('recessD', 'unknown', t(`Mekanizma kesiti nişe sığıyor (${mm(free)} ≥ ${mm(mechD.v)}); braket ve servis boşluğu doğrulanmalı.`, `The mechanism section fits (${mm(free)} ≥ ${mm(mechD.v)}); brackets and service clearance to confirm.`), free, mechD.v, mechD.s);
      } else {
        const r = p.planRecess.v;
        if (r && site.recessD < r[0]) add('recessD', 'unknown', t(`Ön planlama referansına göre niş yetersiz olabilir (${mm(site.recessD)} < ${mm(r[0])}). Kesin karar için mekanizma ölçüsü gerekli.`, `By the planning reference the recess may be too shallow (${mm(site.recessD)} < ${mm(r[0])}). Mechanism size needed to decide.`), site.recessD, r[0], 'prelim');
        else add('recessD', 'unknown', t('Gerekli montaj derinliği OBA tarafından doğrulanmadı.', 'Required mounting depth not confirmed by OBA.'), site.recessD, r ? r[0] : null, p.planRecess.s);
      }
      // slats turning need at least their own width front-to-back (geometry, whatever the mechanism)
      if ((p.productFamily === 'jaluzi' || p.productFamily === 'dikey') && known(slat.v) && free !== null) {
        if (free < slat.v) add('slatTurn', 'fail', t(`Lameller dönemez: kol önündeki derinlik ${mm(free)}, lamel ${mm(slat.v)}.`, `Slats cannot turn: ${mm(free)} in front of the handle, slat ${mm(slat.v)}.`), free, slat.v, 'calc');
        else add('slatTurn', svcOk ? 'pass' : 'unknown', svcOk ? t('Lamel dönüş hacmi sığıyor.', 'The slat sweep fits.') : t('Lamel dönüş hacmi geometrik olarak sığıyor; dönüş ekseni ve güvenli boşluk doğrulanmalı.', 'The slat sweep fits geometrically; axis and safety clearance to confirm.'), free, slat.v, 'calc');
      }
    }
    if (known(site.recessW) && known(site.winW) && site.winW > site.recessW) add('recessW', 'fail', t(`Perde eni (${mm(site.winW)}) niş eninden (${mm(site.recessW)}) büyük.`, `Blind width (${mm(site.winW)}) exceeds the recess width (${mm(site.recessW)}).`), site.recessW, site.winW);
  }
  // ── handle in front-mounted systems ──
  if (m === 'wall' || m === 'ceiling') {
    if (handleIn === null) add('handle', 'unknown', t('Pencere kolu çıkıntısı (C) bilinmiyor; nasıl ölçüleceğine bakın.', 'Handle projection (C) unknown; see how to measure it.'));
    else if (known(site.recessD) && handleIn <= site.recessD) add('handle', 'pass', t('Pencere kolu niş içinde kalıyor; önden montajda perdeye değmez.', 'The handle stays inside the recess; it cannot touch a face-fixed blind.'), site.recessD, handleIn);
    else if (known(site.recessD)) {
      const out = handleIn - site.recessD;
      if (known(mechD.v) && firm(mechD.s)) add('handle', out < mechD.v / 2 ? 'pass' : 'fail', out < mechD.v / 2 ? t(`Kol duvardan ${mm(out)} taşıyor; perde ekseni ~${mm(mechD.v / 2)} önde.`, `The handle stands ${mm(out)} proud; the blind runs ~${mm(mechD.v / 2)} out.`) : t(`Pencere kolu perde hareket alanıyla çakışıyor (kol ${mm(out)} taşıyor). Uzatma braketi veya tavan montajı değerlendirilebilir.`, `The handle clashes with the blind (${mm(out)} proud). Consider an extension bracket or ceiling mounting.`), mechD.v / 2, out, mechD.s);
      else add('handle', 'unknown', t(`Kol duvardan ${mm(out)} taşıyor; perdenin duvardan uzaklığı doğrulanmadan çakışma kesinleşmez.`, `The handle stands ${mm(out)} proud; the blind's offset is not confirmed.`), out, null);
    } else add('handle', 'unknown', t('Niş derinliği bilinmeden kol çakışması değerlendirilemez.', 'Recess depth needed to judge the handle.'));
  }
  // ── the sash swinging in (inward / tilt-turn / doors) ──
  if (INWARD.includes(w) && m !== 'sash' && m !== 'bead') {
    const stack = p.productFamily === 'jaluzi' ? stackFor(p, site.winH) : { v: null, s: 'pending' as Status };
    const head = known(mechH.v) ? mechH.v : null, room = m === 'wall' ? site.wallAbove : m === 'ceiling' || m === 'concealed' ? site.topClear : site.topClear;
    if (!known(room)) add('opening', 'unknown', t('Pencere üstü kullanılabilir boşluk (B) girilmedi; kanadın açılması kontrol edilemiyor.', 'Usable space above the window (B) not entered; the sash opening cannot be checked.'));
    else if (stack.v !== null && head !== null) {
      const need = head + stack.v;
      add('opening', need <= room ? 'pass' : 'fail', need <= room ? t(`Toplanmış perde (${mm(need)}) pencere üstünde kalıyor; kanat açılabilir.`, `The stacked blind (${mm(need)}) stays above the window; the sash can open.`)
        : t(`Toplanmış paket ve mekanizma ${mm(need)}, üstte ${mm(room)} var: pencere tamamen açılamayabilir (eksik ${mm(need - room)}). Kanat montajlı plise değerlendirilebilir.`, `Stack plus head ${mm(need)}, only ${mm(room)} above: the sash may not open fully (${mm(need - room)} short). Consider a sash-mounted pleated blind.`), room, need, 'oba');
    } else if (stack.v !== null && stack.v > room) add('opening', 'fail', t(`Yalnızca toplama mesafesi ${mm(stack.v)} (katalog), üstte ${mm(room)} var: üst kasa olmadan bile pencere tamamen açılamaz (eksik ${mm(stack.v - room)}). Kanat montajlı plise değerlendirilebilir.`, `The stack alone is ${mm(stack.v)} (catalogue) with only ${mm(room)} above: the sash cannot open fully even before the headrail (${mm(stack.v - room)} short). Consider a sash-mounted pleated blind.`), room, stack.v, stack.s);
    else if (stack.v !== null) add('opening', 'unknown', t(`Toplama mesafesi ${mm(stack.v)} (katalog); üst kasa yüksekliği doğrulanmadan kanat açılımı kesinleşmez.`, `Stack ${mm(stack.v)} (catalogue); headrail height not confirmed.`), room, stack.v, stack.s);
    else add('opening', 'cond', t('İçe açılan kanat: pencere yalnızca perde tamamen toplandığında açılabilir; toplama yüksekliği doğrulanmalı.', 'Inward sash: opens only with the blind fully raised; stack height to confirm.'), room, null);
  }
  if (TILT.includes(w) && p.freeHanging && (m === 'recess' || m === 'frame')) add('tilt', 'cond', t('Vasistas konumunda serbest sarkan perde camdan uzaklaşır; gergili veya kılavuzlu sistem değerlendirilmeli.', 'In tilt position a free-hanging blind falls away from the glass; consider a tensioned or guided system.'));
  if (SLOPED.includes(w) && p.freeHanging) add('slope', 'fail', t('Eğimli pencerede serbest sarkan sistem uygun değil; gergili / raylı / kılavuzlu ürün gerekir.', 'A free-hanging blind does not suit a sloped window; a tensioned or guided product is needed.'));
  if (SLIDING.includes(w) && m === 'sash') add('sliding', 'fail', t('Kanat üzerindeki ürün sürgü hareketini engeller.', 'A sash-mounted product would block the sliding sash.'));
  if (w === 'corner') add('corner', 'info', t('Köşede komşu mekanizmaların çakışması kontrol edilmeli; birleşimde ışık boşluğu oluşabilir.', 'Check that neighbouring heads clear each other; light gaps at the corner.'));
  if (w === 'glassbalcony') add('glassbalcony', 'cond', t('Katlanan / kayan cam panellerde her panele ayrı perde gerekebilir.', 'Folding / sliding panels may need a blind per panel.'));
  // ── vertical blind at a door ──
  if (p.productFamily === 'dikey' && DOOR.includes(w)) {
    if (site.stackSide === 'centre') add('door', 'unknown', t('Merkezde toplanma ürün tarafından desteklenmeli.', 'Centre stacking must be supported by the product.'));
    add('stack', 'unknown', t('Paket genişliği (J) tablosu yok: açık konumdaki net geçiş genişliği hesaplanamıyor. Lameller kapı tarafında toplanmamalı.', 'No stack width (J) table: the clear opening cannot be computed. Stack away from the door side.'), site.doorW, null);
  }
  // ── concealed pocket ──
  if (m === 'concealed') {
    if (!known(site.pocketW) || !known(site.pocketH)) add('pocket', 'unknown', t('Perde cebi genişliği (G) ve yüksekliği (H) ayrı ayrı girilmeli.', 'Enter pocket width (G) and height (H) separately.'));
    else {
      if (known(mechD.v) && firm(mechD.s)) add('pocketW', site.pocketW >= mechD.v ? (svcOk && site.pocketW >= mechD.v + svc.v ? 'pass' : 'unknown') : 'fail', site.pocketW >= mechD.v ? t(`Cep genişliği mekanizma kesitini alıyor (${mm(site.pocketW)} ≥ ${mm(mechD.v)}); montaj ve sökme erişimi doğrulanmalı.`, `The pocket takes the mechanism (${mm(site.pocketW)} ≥ ${mm(mechD.v)}); installation access to confirm.`)
        : t(`Gizli tavan cebi dar: ${mm(site.pocketW)}, mekanizma ${mm(mechD.v)} (eksik ${mm(mechD.v - site.pocketW)}).`, `Pocket too narrow: ${mm(site.pocketW)} vs ${mm(mechD.v)} (${mm(mechD.v - site.pocketW)} short).`), site.pocketW, mechD.v, mechD.s);
      else { const r = p.planPocket.v; add('pocketW', 'unknown', r && site.pocketW < r[0] ? t(`Ön planlama referansına göre cep dar olabilir (${mm(site.pocketW)} < ${mm(r[0])}).`, `By the planning reference the pocket may be narrow (${mm(site.pocketW)} < ${mm(r[0])}).`) : t('Cep için gerekli genişlik OBA tarafından doğrulanmadı.', 'Required pocket width not confirmed by OBA.'), site.pocketW, r ? r[0] : null, p.planPocket.s); }
      if (known(mechH.v) && firm(mechH.s)) add('pocketH', site.pocketH >= mechH.v ? (svcOk ? 'pass' : 'unknown') : 'fail', site.pocketH >= mechH.v ? t('Cep yüksekliği mekanizma kesitini alıyor; servis boşluğu doğrulanmalı.', 'Pocket height takes the section; service clearance to confirm.') : t(`Cep yüksekliği yetersiz (${mm(site.pocketH)} < ${mm(mechH.v)}).`, `Pocket height short (${mm(site.pocketH)} < ${mm(mechH.v)}).`), site.pocketH, mechH.v, mechH.s);
      else add('pocketH', 'unknown', t('Cep yüksekliği için mekanizma ölçüsü doğrulanmadı.', 'Mechanism height for the pocket not confirmed.'), site.pocketH, null);
    }
    if (site.motor || p.productId.includes('motor')) add('service', 'unknown', t('Motor bakımı ve sökümü için servis erişimi (K) ve elektrik bağlantısı doğrulanmalı.', 'Service access (K) and wiring for the motor to confirm.'));
  }
  // ── glazing bead ──
  if (m === 'bead') {
    const bd = field(p, 'minimumGlazingBeadDepthMm');
    if (!known(site.beadD)) add('bead', 'unknown', t('Cam çıtası derinliği girilmedi.', 'Glazing bead depth not entered.'));
    else if (!known(bd.v)) add('bead', 'unknown', t('Cam çıtası için minimum ölçü OBA tarafından doğrulanmadı (genel bir ölçü kullanılmaz).', 'No OBA minimum for the glazing bead (no general value is used).'), site.beadD, null);
    else add('bead', site.beadD >= bd.v ? 'pass' : 'fail', t(`Cam çıtası ${mm(site.beadD)}, gerekli ${mm(bd.v)}.`, `Bead ${mm(site.beadD)}, needed ${mm(bd.v)}.`), site.beadD, bd.v, bd.s);
  }
  // ── sill and radiator below a face-fixed blind ──
  if ((m === 'wall' || m === 'ceiling') && (known(site.sillProj) || known(site.radiatorProj))) {
    const proj = Math.max(site.sillProj ?? 0, site.radiatorProj ?? 0);
    if (known(mechD.v) && firm(mechD.s) && proj > mechD.v) add('sill', 'cond', t(`Denizlik/radyatör ${mm(proj)} çıkıntılı; perde üzerine sarkar. Perde boyu denizlik üstünde bitirilmeli veya uzatma braketi kullanılmalı.`, `Sill/radiator project ${mm(proj)}; the blind would rest on them. End above the sill or use extension brackets.`), mechD.v, proj, mechD.s);
    else if (!known(mechD.v)) add('sill', 'unknown', t('Denizlik/radyatör çıkıntısı ile perde düzlemi karşılaştırılamıyor (perde ofseti doğrulanmadı).', 'Sill/radiator cannot be compared with the blind plane (offset unconfirmed).'), null, proj);
  }
  // ── surface ──
  const heavy = p.heavy.v === true;
  if (site.surface === 'unknown') add('surface', 'unknown', t('Montaj yüzeyi bilinmiyor; taşıma kapasitesi doğrulanmalı.', 'Mounting surface unknown; load capacity to confirm.'));
  else if (site.surface === 'stretch') add('surface', 'cond', t('Gergi tavanda bağımsız taşıyıcı altyapı gerekir.', 'A stretch ceiling needs an independent support.'));
  else if (SOFT.includes(site.surface)) add('surface', heavy ? 'unknown' : 'cond', heavy ? t('Alçıpan / asma tavan / zayıf yüzeye ağır sistem doğrudan onaylanmaz; taşıyıcı takviye doğrulanmalı.', 'A heavy system is not approved straight onto plasterboard / suspended ceilings; reinforcement must be confirmed.') : t('Yüzeye uygun dübel ve gerekirse taşıyıcı takviye kullanılmalı.', 'Use suitable fixings and, if needed, reinforcement.'));
  else if ((site.surface === 'pvc' || site.surface === 'alu') && m !== 'frame' && m !== 'sash' && m !== 'bead' && m !== 'nodrill') add('surface', 'info', t('Pencere profiline montaj ayrı montaj türüdür; profil üreticisinin koşulları geçerlidir.', 'Fixing into the profile is a separate mounting type; the profile maker\'s terms apply.'));
  else add('surface', p.heavy.s === 'pending' ? 'unknown' : 'info', p.heavy.s === 'pending' ? t('Ürün ağırlığı doğrulanmadı; braket sayısı ve vida tipi kesinleşmez.', 'Product weight unconfirmed; bracket count and screws not settled.') : t('Braket sayısı ve vida tipi üretici verisine göre belirlenmeli.', 'Bracket count and screws per the maker\'s data.'));
  // ── motor / safety / blackout ──
  if (site.motor && p.specs.motorCompatibility?.v !== true) add('motor', 'unknown', t('Bu ürün için motor uyumu doğrulanmadı.', 'Motor compatibility not confirmed for this product.'));
  if (p.chain && !site.motor) add('safety', 'info', t('Zincir güvenlik aparatı gereklidir.', 'A chain safety device is required.'));
  // ── verdict ──
  const verdict: Verdict = C.some(c => c.state === 'fail') ? 'no' : C.some(c => c.state === 'unknown') ? 'verify' : C.some(c => c.state === 'cond') ? 'cond' : 'ok';
  const res: Result = { product: p, mount: m, verdict, checks: C, alternatives: [] };
  if (all && verdict !== 'ok') res.alternatives = alternatives(p, site, all);
  return res;
}

const RANK: Record<Verdict, number> = { ok: 0, cond: 1, verify: 2, no: 3 };
/* other products / mountings for the same site, best first (never more confident than the data allows) */
export function alternatives(p: Product, site: Site, all: Product[]) {
  const out: { product: Product; mount: MountId; verdict: Verdict; unk: number }[] = [];
  for (const q of all) for (const mt of MOUNTS) {
    if (q === p && mt === site.mount) continue;
    if (!q.mounts[mt] || q.mounts[mt]!.v === 'no' || q.portfolio.v !== true) continue;
    const r = evaluate(q, { ...site, mount: mt });
    if (r.verdict !== 'no') out.push({ product: q, mount: mt, verdict: r.verdict, unk: r.checks.filter(c => c.state === 'unknown' || c.state === 'cond').length });
  }
  // best verdict first, then the one with the fewest open questions; one entry per product
  const seen = new Set<string>();
  return out.sort((a, b) => RANK[a.verdict] - RANK[b.verdict] || a.unk - b.unk).filter(a => !seen.has(a.product.productId) && seen.add(a.product.productId)).slice(0, 6).map(({ unk, ...a }) => a);
}
export const rank = (v: Verdict) => RANK[v];
