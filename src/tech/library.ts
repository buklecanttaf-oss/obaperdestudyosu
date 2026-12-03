/* The technical library: OBA Perdesan's product families and mechanisms with field-level sources (spec §3, §24–25).
   What is verified here comes from OBA's own catalogues held in this project and from obaperdesan.com.tr (checked 30.11.2026).
   Everything else is null + 'pending'. The general mounting matrix (§5) and the planning ranges (§6) are the brief's general
   references, kept as 'prelim' and never turned into a positive result by the engine.
   NOTE (30.11.2026): the four 2021 OBA PDFs linked in the brief (tumu_parca_katalogu, stor_2020, mini-sistem_2020,
   plise_perde_katalogu) return HTTP 404; no tube diameters, bracket codes, bracket loads or production limits could be read. */
import type { F, Family, MountId, Potential, Product, Status, Txt, Video, SpecKey } from './types';
import { pend } from './types';

export const SRC = {
  neowood: 'OBA NEOWOOD ürün fotoğrafları ve renk kartelası (Aralık 2026; NEO kodları ve el yazısı renk adları)',
  site: 'obaperdesan.com.tr — "Perde Üretimi" ürün grupları (erişim 30.11.2026)',
  ray: 'OBA Alüminyum Ray Kataloğu (Dergi) — kapalı kasa ve etek çıtası kesitleri',
  ahsap: 'OBA Ahşap Jaluzi Kataloğu — lamel, renk/en tablosu, toplama mesafesi tablosu',
  truwood: 'OBA Truwood Jaluzi Kataloğu — lamel, en, toplama mesafesi tablosu',
  alu: 'OBA Alüminyum Jaluzi Kataloğu — lamel genişlikleri, renk kodları',
  dikey: 'OBA PVC Dikey Perde Kataloğu — 89 mm kanat',
  plise: 'OBA Plise Perde Kataloğu — kumaş eni, pli ölçüsü',
  honey: 'OBA Düet / Honeycomb Kataloğu — hücre ölçüleri (16 / 25 mm)',
  fabric: 'OBA stor kumaş katalogları (Screen, Blackout, Düz, Tül) — kumaş topu eni',
  ada: 'OBA Ada Collection Kataloğu — alınlık yüksekliği, braket önerisi',
  brief: 'Teknik modül şartnamesi §5–6 — genel sektör / ön planlama referansı (OBA onaylı değil)',
  calc: 'Geometrik hesap (lamel genişliği / 2) — montaj mesafesi değildir',
  yt: 'YouTube sayfa başlığı (kanal ve zaman kodları doğrulanamadı)',
};

const ok = (v: any, src: string, note?: string): F<any> => ({ v, s: 'oba', src, note, date: '2026-11-30' });
const pre = (v: any, note?: string): F<any> => ({ v, s: 'prelim', src: SRC.brief, note });
const txt = (tr: string, en: string): Txt => ({ tr, en });
/* §5 matrix row: ceiling, wall, recess, sash, concealed */
const M = (c: Potential, w: Potential, r: Potential, s: Potential, h: Potential): Partial<Record<MountId, F<Potential>>> =>
  ({ ceiling: pre(c), wall: pre(w), recess: pre(r), sash: pre(s), concealed: pre(h), frame: pend('Profil ve mekanizma uyumu doğrulanmalı'), bead: pend(), nodrill: { v: 'no', s: 'prelim', src: SRC.brief, note: 'Delmeden montaj yalnızca destekleyen mekanizmada gösterilir' } });

/* official OBA installation videos (links + titles from the public channel, 30.11.2026); not watched → no values or time codes taken */
const VN = 'Resmî OBA YouTube kanalı; bağlantı ve başlık kanaldan alındı (30.11.2026). İçerik izlenmedi — ölçü veya zaman kodu çıkarılmadı.';
const SITE_VIDEOS: Record<string, Video> = {
  stor: { title: txt('Stor Perde Montaj', 'Roller blind installation'), url: 'https://www.youtube.com/watch?v=FRM6jVklzXE', s: 'pending', note: VN },
  zebra: { title: txt('Zebra Perde Montaj', 'Zebra blind installation'), url: 'https://www.youtube.com/watch?v=Xp_WUy5dAxY', s: 'pending', note: VN },
  dikey: { title: txt('Dikey Perde Montajı', 'Vertical blind installation'), url: 'https://www.youtube.com/watch?v=vVvoQvj93Ms', s: 'pending', note: VN },
  j25: { title: txt('25mm Ahşap Jaluzi / Truwood Montaj', '25 mm wood / Truwood venetian installation'), url: 'https://www.youtube.com/watch?v=yu9sl3WPBA4', s: 'pending', note: VN },
  j50: { title: txt('50mm Ahşap Jaluzi Montaj', '50 mm wood venetian installation'), url: 'https://www.youtube.com/watch?v=pnxMh-Xhe7Q', s: 'pending', note: VN },
};
export const CHANNEL = 'https://www.youtube.com/@obaperdesan';

const CHAIN_SAFETY = [txt('Zincir/kordon güvenlik aparatı (zincir sabitleyici) kullanılmalı; zincir çocukların erişemeyeceği yükseklikte sabitlenmeli. Güncel EN 13120 / EN 16433 / EN 16434 gereksinimleri resmî kaynaktan doğrulanmalıdır.',
  'Use a chain / cord safety device (tensioner) fixed out of children\'s reach. Check the current EN 13120 / EN 16433 / EN 16434 requirements from the official sources.')];
const DRILL = txt('Delmeden önce elektrik, su ve diğer tesisatların konumu kontrol edilmelidir; cam ünitesine ve pencere profilinin zarar görebilecek bölgelerine montaj yapılmaz.',
  'Before drilling, check for electrical, water and other services; never fix into the glazing unit or vulnerable parts of the window profile.');

function product(p: Partial<Product> & Pick<Product, 'productId' | 'productFamily' | 'productName'>): Product {
  return {
    material: txt('—', '—'), mechanismType: txt('—', '—'), portfolio: pend(), chain: true, heavy: pend(), freeHanging: true,
    mounts: {}, specs: {}, planRecess: pend(), planPocket: pend(), warnings: [], safety: [DRILL], videos: [], sources: [],
    lastVerificationDate: '2026-11-30', dataVersion: 1, ...p,
  };
}
const inSite = ok(true, SRC.site);

/* roller cassettes from the rail catalogue: cross-section depth × height (mm) */
const CAS: [string, Txt, number, number][] = [
  ['5005', txt('Küçük kare kapalı kasa', 'Small square cassette'), 70, 75],
  ['5002', txt('Küçük oval kapalı kasa', 'Small rounded cassette'), 70, 80],
  ['5010', txt('Büyük kare kapalı kasa', 'Large square cassette'), 80, 90],
  ['5001', txt('Büyük oval kapalı kasa', 'Large rounded cassette'), 85, 90],
];
const fabricWidth = ok(3000, SRC.fabric, 'Kumaş topu eni seriye göre 2000–3000 mm (bazı serilerde talebe göre 3500 mm). Mekanizmanın kendi en sınırı doğrulanmadı.');
const STACK50 = [[1500, 250], [2000, 280], [2500, 320], [3000, 360]], STACK25 = [[1500, 320], [2000, 390], [2500, 470], [3000, 560]]; // drop → stack (mm)

export const PRODUCTS: Product[] = [
  // ── Stor ──
  product({ productId: 'stor-std', productFamily: 'stor', productName: txt('Standart stor (açık mekanizma)', 'Roller blind (open roll)'), mechanismType: txt('Açık rulo, braketli / Ada alınlık opsiyonu', 'Open roll on brackets / Ada valance option'),
    portfolio: inSite, heavy: { v: false, s: 'industry', src: SRC.brief }, mounts: M('ok', 'ok', 'cond', 'cond', 'ok'),
    specs: { maximumWidthMm: fabricWidth, modelCode: pend('Mekanizma kodu OBA\'dan alınmalı') }, planRecess: pre([50, 80]), planPocket: pre([120, 150]),
    warnings: [txt('Blackout kumaş tek başına tam karartma sağlamaz; kenarlardan ışık sızabilir. Tam karartma için kasalı + yan kılavuzlu sistem değerlendirilmelidir.', 'A blackout fabric alone does not black a room out; light leaks at the edges. For full blackout consider a cassette with side guides.'),
      txt('Ters sarım otomatik çözüm değildir; mekanizma ve kumaş desteklemelidir.', 'Reverse roll is not an automatic fix; the mechanism and fabric must support it.')],
    safety: [...CHAIN_SAFETY, DRILL], videos: [SITE_VIDEOS.stor], sources: [SRC.site, SRC.fabric] }),
  ...CAS.map(([code, name, d, h]) => product({ productId: 'stor-kasa-' + code, productFamily: 'stor', productName: txt('Kasalı stor · ' + code + ' ' + name.tr, 'Cassette roller · ' + code + ' ' + name.en),
    mechanismType: txt('Kapalı alüminyum kasa ' + code, 'Closed aluminium cassette ' + code), portfolio: ok(true, SRC.ray), heavy: { v: false, s: 'industry', src: SRC.brief },
    mounts: M('ok', 'ok', 'cond', 'cond', 'ok'),
    specs: { modelCode: ok(code, SRC.ray), mechanismDepthMm: ok(d, SRC.ray, 'Kasa kesiti (duvardan derinlik)'), mechanismHeightMm: ok(h, SRC.ray, 'Kasa kesiti yüksekliği'), maximumWidthMm: fabricWidth },
    planRecess: pre([60, 100]), planPocket: pre([150, 180]),
    warnings: [txt('Kasa kesiti doğrulandı; braket/kapak dahil toplam montaj derinliği ve servis boşluğu doğrulanmalıdır.', 'The cassette section is verified; the total depth with brackets / end caps and the service clearance still need confirming.')],
    safety: [...CHAIN_SAFETY, DRILL], videos: [SITE_VIDEOS.stor], sources: [SRC.ray, SRC.fabric] })),
  product({ productId: 'stor-cift', productFamily: 'stor', productName: txt('Çift mekanizmalı stor · 3071 çiftli kasa', 'Double roller · 3071 double cassette'), mechanismType: txt('İki rulo, tek kasa', 'Two rolls, one cassette'),
    portfolio: ok(true, SRC.ray), heavy: { v: true, s: 'industry', src: SRC.brief }, mounts: M('ok', 'ok', 'cond', 'no', 'ok'),
    specs: { modelCode: ok('3071', SRC.ray), mechanismDepthMm: { v: 120, s: 'prelim', src: SRC.ray, note: 'Katalog kesiti 55 × 120 mm; hangi kenarın derinlik olduğu doğrulanmalı' }, mechanismHeightMm: { v: 55, s: 'prelim', src: SRC.ray, note: 'Bkz. derinlik notu' }, maximumWidthMm: fabricWidth },
    planRecess: pre([120, 180]), planPocket: pre([200, 250]), safety: [...CHAIN_SAFETY, DRILL], videos: [SITE_VIDEOS.stor], sources: [SRC.ray] }),
  product({ productId: 'stor-motor', productFamily: 'stor', productName: txt('Motorlu stor', 'Motorised roller'), mechanismType: txt('Motorlu sarım', 'Motorised tube'),
    portfolio: ok(true, SRC.site, '"Motorlu Perde Sistemleri" ürün grubu'), chain: false, heavy: pend(), mounts: M('model', 'model', 'model', 'model', 'model'),
    specs: { motorCompatibility: ok(true, SRC.site), tubeDiameterMm: pend('Motor çapı / boru uyumu OBA\'dan alınmalı') }, planRecess: pend('Mekanizmaya bağlı'), planPocket: pre([150, 250]),
    warnings: [txt('Montaj cebi motorun bakımı ve sökülmesi için de yeterli olmalı. Şebeke bağlantısı yetkili elektrikçi tarafından yapılmalıdır.', 'The pocket must also allow the motor to be serviced and removed. Mains wiring by a qualified electrician.')],
    safety: [DRILL], sources: [SRC.site] }),
  product({ productId: 'stor-mini', productFamily: 'stor', productName: txt('Mini sistem stor', 'Mini system roller'), portfolio: pend('Mini sistem kataloğu (2021) bağlantısı 404; güncel portföy doğrulanmalı'), mounts: M('verify', 'verify', 'verify', 'verify', 'verify'), safety: [...CHAIN_SAFETY, DRILL] }),
  product({ productId: 'stor-guide', productFamily: 'stor', productName: txt('Yan kılavuzlu stor', 'Roller with side guides'), portfolio: pend(), freeHanging: false, mounts: M('verify', 'verify', 'verify', 'verify', 'verify'), safety: [...CHAIN_SAFETY, DRILL] }),
  // ── Zebra ──
  product({ productId: 'zebra', productFamily: 'zebra', productName: txt('Zebra perde', 'Zebra blind'), mechanismType: txt('Çift katman, sarım', 'Dual layer, rolled'),
    portfolio: inSite, mounts: M('ok', 'ok', 'cond', 'cond', 'ok'), planRecess: pre([70, 100]), planPocket: pre([150, 180]),
    warnings: [txt('İki kumaş katmanının toplam hareket hacmi ve alt profil pencere koluna değmemeli; ışık kontrolü şerit hizasına bağlıdır.', 'The two fabric layers and the bottom bar must clear the handle; light control depends on stripe alignment.')],
    safety: [...CHAIN_SAFETY, DRILL], videos: [SITE_VIDEOS.zebra], sources: [SRC.site] }),
  product({ productId: 'zebra-kasa', productFamily: 'zebra', productName: txt('Kasalı zebra', 'Cassette zebra'), portfolio: pend(), mounts: M('verify', 'verify', 'verify', 'verify', 'verify'), safety: [...CHAIN_SAFETY, DRILL] }),
  // ── Plise ──
  product({ productId: 'plise', productFamily: 'plise', productName: txt('Plise perde', 'Pleated blind'), mechanismType: txt('Üst/alt profil, gergi ipli', 'Top / bottom rail, tension cords'),
    portfolio: ok(true, SRC.plise), chain: false, freeHanging: false, heavy: { v: false, s: 'industry', src: SRC.brief }, mounts: { ...M('ok', 'ok', 'ok', 'ok', 'cond'), bead: pend('Cam çıtası ölçü gereksinimi OBA\'dan alınmalı') },
    specs: { maximumWidthMm: ok(3000, SRC.plise, 'Kumaş eni'), fabricThicknessMm: { v: 0.24, s: 'oba', src: SRC.plise, note: 'Lantana serisi' } }, planRecess: pre([30, 50]), planPocket: pre([60, 100]),
    warnings: [txt('Her plise mekanizması her montaj türüne uygun değildir. Profile delik açmak pencere üreticisinin garanti koşullarına bağlıdır. Cam ile perde arasında ısı birikmesi cam üreticisinin kurallarına göre değerlendirilmelidir.', 'Not every pleated mechanism suits every mounting. Drilling the profile depends on the window maker\'s warranty. Heat build-up between glass and blind must follow the glazing maker\'s rules.')],
    sources: [SRC.plise] }),
  ...(['gergili', 'bead', 'sash', 'nodrill', 'sloped'] as const).map(k => product({ productId: 'plise-' + k, productFamily: 'plise' as Family,
    productName: ({ gergili: txt('Gergili plise', 'Tensioned pleated'), bead: txt('Cam çıtası montajlı plise', 'Glazing-bead pleated'), sash: txt('Kanat montajlı plise', 'Sash-mounted pleated'), nodrill: txt('Delmeden montajlı plise', 'No-drill pleated'), sloped: txt('Eğimli pencere plisesi', 'Pleated for sloped windows') })[k],
    portfolio: pend('Bu varyant OBA portföyünde doğrulanmadı'), chain: false, freeHanging: false, mounts: { [k === 'bead' ? 'bead' : k === 'nodrill' ? 'nodrill' : k === 'sash' ? 'sash' : 'recess']: pend() } })),
  product({ productId: 'duet', productFamily: 'plise', productName: txt('Düet (honeycomb) perde', 'Duette (honeycomb) blind'), mechanismType: txt('Petek hücreli, üst/alt profil', 'Cellular, top / bottom rail'),
    portfolio: inSite, chain: false, freeHanging: false, mounts: M('ok', 'ok', 'ok', 'model', 'cond'), specs: { slatWidthMm: { v: null, s: 'pending', note: 'Hücre ölçüsü 16 / 25 mm katalogda; profil derinliği ve paket yüksekliği plise ile aynı varsayılmaz' } },
    warnings: [txt('Profil derinliği ve paket yüksekliği standart pliseyle aynı kabul edilmez.', 'Not assumed to share the pleated blind\'s profile depth or stack height.')], sources: [SRC.site, SRC.honey] }),
  // ── Jaluzi ──
  ...([16, 25, 35] as const).map(w => product({ productId: 'alu-' + w, productFamily: 'jaluzi' as Family, productName: txt(`Alüminyum jaluzi ${w} mm`, `Aluminium venetian ${w} mm`), material: txt('Alüminyum', 'Aluminium'),
    mechanismType: txt('Üst kasa, merdiven ipi, kaldırma ipi', 'Headrail, ladder cord, lift cord'), portfolio: ok(true, SRC.alu), heavy: { v: false, s: 'industry', src: SRC.brief },
    mounts: M('ok', 'ok', 'ok', 'cond', 'ok'), specs: { slatWidthMm: ok(w, SRC.alu), slatRotationEnvelope: { v: w / 2, s: 'calc', src: SRC.calc } },
    planRecess: w === 25 ? pre([40, 50]) : pend(), planPocket: w === 25 ? pre([80, 120]) : pend(), safety: [...CHAIN_SAFETY, DRILL], sources: [SRC.alu, SRC.site] })),
  ...([25, 50] as const).map(w => product({ productId: 'ahsap-' + w, productFamily: 'jaluzi' as Family, productName: txt(`Ahşap jaluzi ${w} mm`, `Wood venetian ${w} mm`), material: txt('Ahşap', 'Wood'),
    mechanismType: txt('Üst kasa, merdiven ip / bant', 'Headrail, ladder cord / tape'), portfolio: ok(true, SRC.ahsap), heavy: { v: true, s: 'industry', src: SRC.brief, note: 'Ahşap lamel; gerçek ağırlık verisi yok' },
    mounts: M('ok', 'ok', 'cond', 'cond', 'ok'),
    specs: { slatWidthMm: ok(w, SRC.ahsap), slatRotationEnvelope: { v: w / 2, s: 'calc', src: SRC.calc },
      maximumWidthMm: w === 50 ? ok(3600, SRC.ahsap, 'Renge göre 2450 mm veya 2450–3600 mm') : ok(2450, SRC.ahsap), stackHeightRules: ok(w === 50 ? STACK50 : STACK25, SRC.ahsap, 'Perde boyu → toplama mesafesi (mm), tablo 1500–3000 mm') },
    planRecess: w === 50 ? pre([60, 80]) : pend(), planPocket: w === 50 ? pre([120, 150]) : pend(), safety: [...CHAIN_SAFETY, DRILL], videos: [w === 50 ? SITE_VIDEOS.j50 : SITE_VIDEOS.j25], sources: [SRC.ahsap, SRC.site] })),
  ...([25, 50] as const).map(w => product({ productId: 'truwood-' + w, productFamily: 'jaluzi' as Family, productName: txt(`TRUWOOD jaluzi ${w} mm`, `TRUWOOD venetian ${w} mm`), material: txt('Truwood (ayrı malzeme ailesi)', 'Truwood (own material family)'),
    mechanismType: txt('Üst kasa, merdiven ip / bant', 'Headrail, ladder cord / tape'), portfolio: ok(true, SRC.truwood), heavy: pend('Truwood ağırlığı doğrulanmadı'),
    mounts: M('cond', 'cond', 'cond', 'cond', 'cond'),
    specs: { slatWidthMm: ok(w, SRC.truwood), slatRotationEnvelope: { v: w / 2, s: 'calc', src: SRC.calc }, maximumWidthMm: ok(3000, SRC.truwood), stackHeightRules: ok(w === 50 ? STACK50 : STACK25, SRC.truwood, 'Perde boyu → toplama mesafesi (mm)'),
      moistureResistance: pend('Nem dayanımı üreticiden doğrulanmalı (ahşap / PVC ile aynı kabul edilmez)') },
    warnings: [txt('TRUWOOD, ahşap veya PVC jaluziyle aynı teknik özelliklere sahip kabul edilmez.', 'TRUWOOD is not assumed to share wood or PVC properties.')],
    safety: [...CHAIN_SAFETY, DRILL], videos: [SITE_VIDEOS.j25], sources: [SRC.truwood, SRC.site] })),
  product({ productId: 'neowood', productFamily: 'jaluzi', productName: txt('NEOWOOD jaluzi', 'NEOWOOD venetian'), material: txt('Neowood (ayrı malzeme ailesi)', 'Neowood (own material family)'),
    mechanismType: txt('Üst kasa, kurdele (merdiven bandı) ve ip', 'Headrail, ladder tape and cord'),
    portfolio: { v: true, s: 'oba', src: SRC.neowood, date: '2026-12-03' }, mounts: M('verify', 'verify', 'verify', 'verify', 'verify'),
    specs: { slatWidthMm: { v: 50, s: 'oba', src: 'OBA / kullanıcı onayı (03.12.2026)', date: '2026-12-03' }, slatRotationEnvelope: { v: 25, s: 'calc', src: SRC.calc } },
    warnings: [txt('NEOWOOD; ahşap, Truwood veya PVC jaluziyle aynı teknik özelliklere sahip kabul edilmez. En sınırları, toplama mesafesi ve bazı renk adları OBA\'dan bekleniyor.',
      'NEOWOOD is not assumed to share wood, Truwood or PVC properties. Width limits, stack heights and some colour names are awaited from OBA.')],
    safety: [...CHAIN_SAFETY, DRILL], sources: [SRC.neowood] }),
  product({ productId: 'pvc-jaluzi', productFamily: 'jaluzi', productName: txt('PVC jaluzi', 'PVC venetian'), portfolio: pend(), mounts: M('ok', 'ok', 'cond', 'cond', 'ok'), safety: [...CHAIN_SAFETY, DRILL] }),
  product({ productId: 'jaluzi-63', productFamily: 'jaluzi', productName: txt('63 mm jaluzi', '63 mm venetian'), portfolio: pend(), mounts: M('verify', 'verify', 'verify', 'verify', 'verify'), safety: [...CHAIN_SAFETY, DRILL] }),
  // ── Dikey ──
  product({ productId: 'dikey-89', productFamily: 'dikey', productName: txt('PVC dikey perde 89 mm', 'PVC vertical blind 89 mm'), material: txt('PVC', 'PVC'), mechanismType: txt('Üst ray, taşıyıcı arabalar, alt ağırlık', 'Head rail, carriers, bottom weights'),
    portfolio: ok(true, SRC.dikey), heavy: { v: false, s: 'industry', src: SRC.brief }, mounts: M('ok', 'cond', 'cond', 'no', 'ok'),
    specs: { slatWidthMm: ok(89, SRC.dikey), slatRotationEnvelope: { v: 44.5, s: 'calc', src: SRC.calc, note: 'Dönüş ekseninden her yana; ray ekseni ve güvenli boşluk ayrıca' } },
    planRecess: pre([100, 100]), planPocket: pre([150, 180]),
    warnings: [txt('Lameller zemine veya denizliğe sürtmemeli; toplanan paket kapı geçişini kapatmamalı.', 'Louvers must not drag on the floor or sill; the stack must not block a door.')],
    safety: [...CHAIN_SAFETY, DRILL], videos: [SITE_VIDEOS.dikey], sources: [SRC.dikey, SRC.site] }),
  product({ productId: 'dikey-kumas', productFamily: 'dikey', productName: txt('Kumaş dikey perde', 'Fabric vertical blind'), portfolio: ok(true, SRC.site, '"Kumaş / PVC Dikey Perde"'), mounts: M('ok', 'cond', 'cond', 'no', 'ok'),
    specs: { slatWidthMm: pend('Kumaş kanat genişliği doğrulanmadı') }, safety: [...CHAIN_SAFETY, DRILL], videos: [SITE_VIDEOS.dikey], sources: [SRC.site] }),
  product({ productId: 'dikey-127', productFamily: 'dikey', productName: txt('127 mm dikey perde', '127 mm vertical blind'), portfolio: pend(), mounts: M('ok', 'cond', 'cond', 'no', 'ok'),
    specs: { slatWidthMm: { v: 127, s: 'prelim', src: SRC.brief }, slatRotationEnvelope: { v: 63.5, s: 'calc', src: SRC.calc } }, planRecess: pre([140, 150]), planPocket: pre([180, 220]), safety: [...CHAIN_SAFETY, DRILL] }),
];

/* accessories with verified dimensions */
export const ACCESSORIES: { id: string; name: Txt; values: [Txt, F<any>][] }[] = [
  { id: 'ada', name: txt('Ada alınlık (stor / jaluzi önü)', 'Ada valance'), values: [[txt('Alınlık yüksekliği', 'Valance height'), ok(92, SRC.ada)], [txt('Braket (standart)', 'Bracket (standard)'), ok(130, SRC.ada)], [txt('Braket (tüllü kullanım)', 'Bracket (with a sheer)'), ok(180, SRC.ada)]] },
  { id: '2028', name: txt('Kare etek çıtası 2028', 'Flat bottom bar 2028'), values: [[txt('Yükseklik', 'Height'), ok(45, SRC.ray)], [txt('Derinlik', 'Depth'), ok(10, SRC.ray)]] },
  { id: '2037', name: txt('Yuvarlak etek çıtası 2037', 'Round bottom bar 2037'), values: [[txt('Yükseklik', 'Height'), ok(20, SRC.ray)], [txt('Derinlik', 'Depth'), ok(20, SRC.ray)]] },
];

/* the technical data OBA still has to supply (spec §30) */
export const MISSING: Txt[] = [
  ['Tüm aktif ürün mekanizma kodları', 'All active mechanism codes'], ['Ölçülendirilmiş mekanizma çizimleri', 'Dimensioned mechanism drawings'],
  ['Braket teknik çizimleri ve parça kodları', 'Bracket drawings and part codes'], ['Braket taşıma kapasiteleri ve montaj aralıkları', 'Bracket load capacities and spacing'],
  ['Minimum niş derinlikleri ve montaj yüzeyi ölçüleri', 'Minimum recess depths and mounting surface sizes'], ['Minimum / maksimum üretim ölçüleri ve ağırlıkları', 'Min / max production sizes and weights'],
  ['Stor boru çapları ve kumaş sarım çapı tabloları', 'Roller tube diameters and roll diameter tables'], ['Alüminyum jaluzi paket yüksekliği tabloları', 'Aluminium venetian stack height tables'],
  ['Dikey perde paket genişliği tabloları', 'Vertical blind stack width tables'], ['Plise cam çıtası montaj gereksinimleri', 'Pleated glazing-bead mounting requirements'],
  ['TRUWOOD ağırlık, nem ve ısı verileri', 'TRUWOOD weight, moisture and heat data'], ['NEOWOOD en sınırları, toplama tablosu ve 7 rengin adı (NEO 10, 25, 30, 45, 55, 60, 85)', 'NEOWOOD width limits, stack table and the names of 7 colours (NEO 10, 25, 30, 45, 55, 60, 85)'],
  ['Motorlu sistemlerin motor, tork ve boru verileri', 'Motor, torque and tube data'], ['Montaj ve üretim toleransları', 'Installation and production tolerances'],
  ['Güncel montaj kılavuzları ve montaj videolarındaki adımların teknik onayı (zaman kodlarıyla); video bağlantıları eklendi', 'Current installation guides and technical sign-off of the steps in the videos (with time codes); video links added'],
  ['Çocuk güvenliği uygulamaları (zincir sabitleyici tipi, kordonsuz seçenekler)', 'Child safety practice (chain tensioner type, cordless options)'], ['Bakım ve servis mesafeleri', 'Service clearances'],
  ['2021 parça / stor / mini sistem / plise kataloglarının güncel bağlantıları (eski bağlantılar 404)', 'Current links to the 2021 parts / roller / mini system / pleated catalogues (old links 404)'],
].map(([tr, en]) => ({ tr, en }));

export const STATUS_ORDER: Status[] = ['oba', 'video', 'industry', 'prelim', 'calc', 'pending'];
export const field = (p: Product, k: SpecKey): F<any> => p.specs[k] ?? { v: null, s: 'pending' };

/* DEMO DATA — a fictitious, fully specified product used only by the test scenarios (spec §31 #9) to show the COMPATIBLE path.
   Not in PRODUCTS: never shown in the library, compatibility lists or reports. */
export const DEMO_PRODUCT: Product = product({ productId: 'DEMO', productFamily: 'stor', productName: txt('DEMO VERİ — örnek stor', 'DEMO DATA — sample roller'),
  portfolio: { v: true, s: 'oba', src: 'DEMO' }, chain: false, heavy: { v: false, s: 'oba', src: 'DEMO' }, mounts: { recess: { v: 'ok', s: 'oba', src: 'DEMO' }, wall: { v: 'ok', s: 'oba', src: 'DEMO' } },
  specs: Object.fromEntries(([['minimumWidthMm', 400], ['maximumWidthMm', 2500], ['minimumHeightMm', 400], ['maximumHeightMm', 3000], ['mechanismDepthMm', 60], ['mechanismHeightMm', 60], ['serviceClearanceMm', 10]] as [SpecKey, number][]).map(([k, v]) => [k, { v, s: 'oba' as Status, src: 'DEMO' }])),
  sources: ['DEMO'] });
