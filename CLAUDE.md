# Oba Deneyim Stüdyosu (eski adları Işık Stüdyosu, Perde Stüdyosu) — proje rehberi

Bu dosya, bu projede çalışan yapay zekâ asistanı (Claude Code, Copilot, Cursor vb.) ve geliştiriciler içindir.
Her oturumun başında okuyun. Kullanıcıyla Türkçe konuşun; kod, değişken ve dosya adları İngilizce/ASCII kalabilir.

## 1. Proje ne

Oba Perdesan (1972'den beri Türk perde üreticisi, Gebze'de kendi kumaş üretimi, 53 ülkeye ihracat) için
etkileşimli bir web sitesi. Amaç müşterinin **"görmeden almam"** itirazını ortadan kaldırmak: kumaşın rengini,
ışık geçirgenliğini, dokusunu ve odada nasıl duracağını gerçeğe çok yakın göstermek.

Hedef kitle: **mimarlar** (teknik veri, karşılaştırma, paylaşılabilir seçim) ve **global son kullanıcılar**
(etkileyici, ikna edici deneyim, numune talebi). Site TR ve EN.

Elimizde çalışan bir **konsept prototip** var. Tek dosyalık ilk hâli (`reference/index.html`) Vite + TypeScript
modüllerine taşındı (§3); görünüm piksel piksel aynı kaldı. Sıradaki adımlar: yeni kumaş kategorileri
(ek kataloglar), yeni ürün modelleri ve canlıya alma.

## 2. Mevcut özellikler (korunmalı)

- **Fotogerçekçi oda**: AI ile üretilmiş, aynı kadrajda 6 iç mekan fotoğrafı (`photo/`) — sabah, öğle (açık),
  bulutlu, gün batımı, alacakaranlık, gece. Saat kaydırıcısına göre aralarında yumuşak geçiş.
  2 dış cephe fotoğrafı (gündüz/gece, içeride bir kişi) — "Dışarıdan" bakış ve mahremiyet.
- **Işık simülasyonu**: güneşin yüksekliği/azimutu (mevsim + cephe yönü), zeminde güneş lekesi,
  perde inikliğine göre oda kararması, kumaştan geçen ışık (kumaş rengini alır), blackout'ta kenar sızıntısı.
- **4 ürün grubu, 201 kumaş** (Oba kataloglarından): Tül (13 seri), Screen (9), Düz (6), Blackout (9).
  Grup davranışları farklı (bkz. §4.4).
- **Mekanizma**: kasalı / kasasız (açık rulo + braket), 4 renk (toz boya / eloksal), oda ışığıyla aydınlanır.
- **Zincir / ip**: kapalı döngü, plastik zincir / metal zincir / kumaş ip, 5 renk (krom yalnızca metal).
- **Büyüteç**: imleç altında sahneyi yeniden çizer, kumaş makro ölçekte (2×–10×, tekerlekle).
- **Panel yakın çekimi**: "Önden ışık" / "Işığa tut" (piksel bazlı geri ışık modeli: iplik araları parlar).
- **Karşılaştırma modu**: sahne ikiye bölünür, sürüklenebilir ayraç, A/B kumaşı.
- **TR/EN**: tüm arayüz, teknik tablo ve açıklamalar (`I18N` sözlüğü).
- **Paylaşılabilir bağlantı**: tüm görünüm `#v1-...` token'ına yazılır, bağlantıdan aynen açılır.
- ~~Numune kutusu~~ kullanıcı isteğiyle KALDIRILDI (Kasım 2026). Yerine panelin sonunda **İletişime geç**: Oba'ya hazır bir
  e-posta açar (mailto; ürün, teknik tablo, ölçü ve görünümün paylaşım bağlantısı). Adres `CONTACT_EMAIL` (`src/data/options.ts`):
  info@obaperdesan.com.tr (kullanıcı doğruladı, Kasım 2026).
- Mobil uyumlu, açık/koyu tema, `localStorage` yalnızca kişisel kolaylık için.

## 3. Dosya yapısı (şu an)

```
index.html                 HTML iskeleti (öğe id'leri JS'in kullandığı adlar; değiştirmeyin)
src/main.ts                başlatma; window.__oba = araçlar/konsol için iç değişkenler
src/styles.css             tüm CSS
src/data/fabrics.json      37 seri / 201 renk: katalog teknik tablosu + renk başına rgb (bir satır = bir seri)
src/data/categories.json   kumaş grupları (tül, screen, düz, blackout…) ve ışık modelleri (§4.4)
src/data/catalog.ts        yukarıdaki iki dosyayı yükler; SERIES, CAT, ID2
src/data/scenes.json       oda/cephe: ölçülmüş sabitler + fotoğraf ışık değerleri (PH); scene.ts yükler
src/data/options.ts        mekanizma ve zincir renkleri
src/i18n/{tr,en}.json      arayüz metinleri; index.ts: t(), tv(), pct(), mname()
src/state.ts               tek global durum, withSide, localStorage
src/share.ts               paylaşım token'ı (token / applyToken), SHARE_BASE
src/light/sun.ts           güneş konumu, fotoğraf karışımı (keyframes, photoBlend, blendStats)
src/light/fabric.ts        fabric() kumaş ışık modeli
src/render/context.ts      R: ortak çizim bağlamı (R.ctx, R.pattern, R.photos, R.ready), ara canvas'lar
src/render/scene.ts        render(), drawScene; karşılaştırma bölmesi
src/render/room.ts         ürünlerden bağımsız oda efektleri: sunPatch, paneGlow, lightLeak, fotoğraf karışımı
src/render/fabric.ts       doku: patFor, stepDown, mirrorTile, fabricLayer (moiré kuralları)
src/render/mechanism.ts    kasa/rulo/braket, alt çubuk, mixTint
src/render/cord.ts         zincir / ip
src/render/lens.ts         büyüteç
src/render/backlit.ts      panel yakın çekimi, "Işığa tut"
src/products/types.ts      ProductRenderer arayüzü
src/products/roller.ts     stor perde
src/products/venetian.ts   jaluzi (ahşap + alüminyum + Truwood): lameller, açı, toplama paketi, çizgili güneş
src/products/vertical.ts   dikey perde (PVC): açık ray, dönen kanatlar, tek tarafa toplanma, dik güneş şeritleri
src/render/slatTexture.ts  lamel/kanat dokusu (ortak): dikişsiz, ışık eşitlenmiş, cihaz ölçeğine kademeli küçültülmüş
src/data/verticals.json    dikey perde serileri ve renkleri (ÜRETİLİR: specs/dikey.json → tools/crop_slats.mjs)
src/data/blinds.json       jaluzi serileri ve renkleri (ÜRETİLİR: specs/jaluzi.json → tools/crop_slats.mjs)
src/light/slats.ts         lamel geometrisi ve ışık; PITCH_RATIO / PERF_OPEN = katalogda olmayan VARSAYIMLAR
specs/jaluzi.json          jaluzi kataloglarının birebir aktarımı (renk kodları, en, toplama mesafesi, sayfa koordinatları)
tools/crop_slats.mjs       jaluzi katalog PDF'inden lamel kırpımı + blinds.json (pdf.js + Chrome; poppler gerekmez)
catalogs/                  katalog PDF'leri (git'e girmez): ahsap-jaluzi.pdf, aluminyum-jaluzi.pdf, truwood-jaluzi.pdf, dikey-pvc.pdf, plise.pdf, honeycomb.pdf
src/products/index.ts      ürün tipi kaydı
src/ui/                    text.ts (altyazı, statik metin), panel.ts, compare.ts, events.ts
public/photo/*.jpg         8 sahne fotoğrafı, 2000 px (orijinal koordinatlar 2528×1696 üzerinden ölçeklenir)
public/tex/<kod>.jpg       Doku (300 dpi'ın %80'i): yakın çekim (loupe), büyüteç, desenli tüller, lameller. Stor (screen/düz/blackout), jaluzi ve
                           dikey: Oba'nın numune taramalarından (Kasım 2026, §5.1); tül, plise, petek: katalog kırpımı.
public/thumb/<kod>.jpg     Paneldeki renk düğmesi önizlemesi (≤300 px, `tools/make_thumbs.mjs`); büyük doku yalnızca seçilince iner.
public/tilehi/<kod>.jpg    Sahnede kullanılan dikişsiz karo (tam numune genişliği, 4 sıra istif).
public/logo-oba.png        Oba logosu, katalog sayfasındaki vektörden çıkarılmış saydam maske; CSS'te vurgu rengiyle boyanır (açık/koyu tema)
reference/index.html       (Aralık 2026'da depodan kaldırıldı: teslimde yanlışlıkla açıldı. Gerekirse: git show d284043:reference/index.html)
scripts/snapshots.mjs      önce/sonra ekran görüntüsü karşılaştırması (§4.8)
tools/                     Doku üretim ve kontrol betikleri (Python). legacy/ = kullanılmış kırpma koordinatları.
```

Kumaş kodu biçimi: `<seri anahtarı>-<renk kodu>`, ör. `leon-7120`, `bu-1000`, `tr27-27400`.

**Çalıştırma:** `npm install` (bir kez), sonra `npm run dev` → http://localhost:5173. Canlı sürüm: `npm run build`
→ `dist/` klasörü (göreli yollar; bir alt klasörde de çalışır). `index.html`'i çift tıklayarak açmak çalışmaz.

## 4. Mimari — nasıl çalışıyor

### 4.1 Koordinat sistemi
Tüm çizim, sahne fotoğrafının orijinal piksel uzayında yapılır: `W=2528, H=1696`. Canvas,
`ctx.setTransform(cv.width/W, …)` ile ölçeklenir. Ölçülmüş sabitler `src/data/scenes.json` içinde:
- `FAB` — kumaşın sol/sağ kenarı ve en alt noktası (`x0:726, x1:1802, bot:1143`)
- `CAS` — kasa kutusu (`y0:281, y1:327`)
- `PANES` — iç mekanda iki cam bölmesi; `XPANES` — dış cephede iki cam bölmesi
- `floor` + `projF(X,Y,D)` — zemin projeksiyonu (metre → piksel), güneş lekesi için; `sunArea` lekenin düşebileceği zemin
- `chainBottom`, `facadeGlow` — zincirin alt ucu, gece cepheye vuran sıcak ışığın merkezi
- `mobileView` — dar ekranlarda (<600 px) gösterilen yakın kadraj `[x, y, w, h]` (aynı en-boy oranı). Çizim `viewXf()` ile bu alana
  ölçeklenir; sürükleme ve büyüteç `R.view` üzerinden sahne koordinatına çevrilir. Masaüstü tüm odayı gösterir.
Yeni bir oda/mekan eklenirse bu sabitler o fotoğraf için yeniden ölçülüp `scenes.json`'a yeni bir kayıt olarak girilmeli.

### 4.2 Fotoğraf karışımı
`PH` her fotoğrafın ölçülmüş ışık değerlerini tutar (`sky`, `room`, `roomRGB`, `day`, `lamp`).
`keyframes(S)` gün doğumu/batımına göre hangi saatte hangi fotoğrafın olacağını belirler;
`photoBlend()` iki komşu fotoğraf ve karışım oranını, `blendStats()` karışık ışık değerlerini verir.

### 4.3 Kumaş modeli — `fabric()`
- `of` açıklık oranı (%), `diff` iplikten dağınık geçen ışık katsayısı, `L` kumaş tonunun parlaklığı.
- `Tv = o + (1-o)·diff·L^1.4` toplam görünür ışık geçirgenliği (yaklaşık).
- Türetilenler: `view` (dışarıyı görme), `glare`, `privDay`, `privNight`.
- `ofKnown:false` olan değerler **tahminidir** ve arayüzde "tahmini" etiketiyle gösterilmek zorundadır.

### 4.4 Kumaş grupları (`s.cat`) ve ışık modelleri
Gruplar `src/data/categories.json`'dadır: ad (TR/EN), teknik tablodaki ürün adı, altyazıdaki isim ve **ışık modeli**
(`light`). Kod grup adına değil modele bakar (`f.model`), bu yüzden yeni bir grup = bu dosyaya bir kayıt +
`fabrics.json`'a serileri. Modeller: `open` (açıklık oranlı: tül, screen), `diffuse` (ışık geçirgen, görüş kapalı:
düz), `opaque` (blackout). Gerçekten yeni bir ışık davranışı gerekiyorsa yeni bir model eklenir.

| cat | light | Ürün | İçeriden | Dışarıdan (gece) |
|---|---|---|---|---|
| `tul` | open | Tül stor | dışarısı sisli görünür; `pat:true` olan desenli seriler tam numuneyle aynalanarak döşenir | kişi seçilir |
| `screen` | open | Screen stor | dışarısı ince görünür, açık renk parlar | kişi seçilir |
| `duz` | diffuse | Düz stor (ışık geçirgen) | görüş kapalı, ışık panosu gibi parlar (`paneGlow`) | sıcak parlar, kişi görünmez |
| `stor` | opaque | Blackout | opak, oda kararır, kenar sızıntısı (`lightLeak`) | opak, cephedeki ışık söner |

Dikey perde grubu `dkpvc` (`light: louver`, `type: dikey`): 5 seri (Düz, Bombeli, Oluklu, Desenli, Fırça desenli),
28 renk. Katalogda teknik tablo yok; **89 mm kanat, her zaman açık ray (kasasız), tek tarafa toplanma (sol/sağ)**
Oba'dan (kullanıcı). Kanat aralığı (%90) ve paket kalınlığı VARSAYIM. Bombeli seride 10702 iki kez basılmış (s.3 açık
gri, s.4 beyaz): s.3'teki kullanılıyor, s.4'teki Oba netleştirene kadar dışarıda.
Jaluzi grupları `ahsap`, `alu`, `truwood` (`light: slat`, `type: jaluzi`). Renk kimliği = seri anahtarı + kod, yalnızca küçük harf ve rakam (`TRU X-300` → `tw50-trux300`): ışık ve görüş lamel genişliği, aralığı ve
açısından hesaplanır (`light/slats.ts`); tüm jaluzi ışık değerleri arayüzde "tahmini" etiketlidir.
Katalogdan gelen: lamel genişliği, renk kodu/adı, en (ahşap), toplama mesafesi (ahşap). Alüminyum katalogda
en/toplama tablosu yok; toplama paketi görsel tahminle çizilir, tabloda gösterilmez.

### 4.5 Çizim sırası ve ürün tipleri
Ürün **tipi** (`state.product`: stor, ileride plise, jaluzi…) kumaş grubundan ayrıdır. Her tip bir
`ProductRenderer` sağlar (`src/products/types.ts`): `drawInside`, `drawOutside`, `lightThrough` (odaya giren gün
ışığı payı), `fabricArea` (büyüteç), `dragTo` (sahnede sürükleme), `controls`. Yeni tip = yeni dosya +
`src/products/index.ts`'e kayıt. Oda efektleri (`sunPatch`, `paneGlow`, `lightLeak`) `src/render/room.ts`'te ortaktır.

Stor perde (`roller.ts`), içeriden: fotoğraf karışımı (`drawRoom`) → oda kararması (`dim`) → zemin güneş lekesi (`sunPatch`) → kumaş katmanı
(`fabricLayer` + önden ışık + cam arkası ışık geçişi + etek cebi + kenar gölgesi) → alt çubuk (`drawRail`)
→ kasa/rulo (`drawMechanism`) → zincir (`drawChain`). Dışarıdan: `drawFacade` → `roller.drawOutside`.
Tüm çizim `R.ctx` üzerinden yapılır; karşılaştırma ve büyüteç `R.ctx`'i geçici olarak kendi canvas'larına çevirir.

### 4.5.1 3D aşaması (Kasım 2026) — `src/render/three3d.ts` (three.js 0.180)
Kullanıcı "kumaş ve mekanizmalar sahte duruyor" dedi ve en gerçekçi yolu istedi: donanım ve lameller 3D'ye taşınıyor.
Kamera fotoğrafın kendisi (`floor`: camH 1,3 m, Z0 5,5 m, odak pxPerM·Z0, ana nokta cx/cy); `wx/wy` fotoğraf pikselini o düzlemdeki
metreye çevirir, bu yüzden 3D çizim 2D çizimle piksel piksel hizalı. `renderRegion` bölgeyi 2× çizer, 2×2 ortalayarak küçültür
(moiré yok), `putLayer` ile fotoğrafın netlik/greni eklenir. Işık birimi: three.js'te 1 birim beyazı 1/π gösterir (ölçüldü) →
`lightColor` + `UNIT = π`; 2D'deki önden ışık (renk × seviye, bir kez) doğrusal ışıkta aynen verilir. WebGL yoksa ürün 2D çizer.
- YAPILDI: jaluzi içeriden (`products/venetian3d.ts`): lameller (InstancedMesh, Oba tarama dokusu, katalog genişliği), paket
  (lameller hafif eğik üst üste), alt çubuk, kasa (`BLIND_CASSETTE`), bantlar/ipler lamellerin ön ve arka kenarlarından geçen
  şeritler, duvara ve birbirine gölge (yarım küre ışık 0,64 / alt yüz `under` + yukarıdan-önden anahtar ışık 0,45; VARSAYIM).
  Lamel merkezi duvardan 45 mm, kalınlık 2,6/0,8 mm, bant 38 mm: VARSAYIM. Kare başına ≈12 ms (masaüstü).
- Büyüteç (Kasım 2026): ×2–×40, tekerlek ×1,25 adım (`LENS_MIN/MAX`); 3D lameller gerçek ölçekte olduğu için damar ×15+ görünür.
  Stor kumaşı makro ölçekte döşenir ama en fazla ×6 ölçeğinde (`FABRIC_ZOOM_MAX`; 300 dpi tarama ötesini taşımaz). Kabartma artık
  dokunun yalnızca ayrıntısı (`detail()`: ortalama griye ortalanmış, sabit kontrast) ile 'overlay' yapılır; ham doku koyu kumaşı
  karartıyordu. Oba taramalı lamellerde (`texPxPerMm` ≥ 9) boyuna bulanıklaştırma 0,3 mm (katalog dikişleri yok); doku ≤20 px/mm, ≤4000 px.
- YAPILDI (Kasım 2026): stor donanımı içeriden 3D (`products/roller3d.ts`): kasa = katalog kesiti (`profiles.ts`) + uç kapaklar,
  kasasızda kumaşın kendi sahne karosuyla sarılı rulo(lar) + braketler, etek çıtası (2028 kare / 2037 yuvarlak). Kumaş 2D/GL'de kalır.
  Çift mekanizmada arka perdenin etek çıtası 2D (ön tülün arkasında kalmalı). Motor başlığı hâlâ 2D, 3D kasanın üstüne. Kare ≈20 ms.
- Metal yüzey: `three3d.ts` `roomEnv` (fotoğrafın ışığından tavan/duvar/zemin/pencere + tavan lambaları, VARSAYIM) ve `finish`:
  yalnızca Bronz metalik (Oba showroom fotoğrafları: şampanya-bronz, güçlü parlama; `BRONZE`), diğerleri saten toz boya ve
  yansımasız (ışık bir kez). Ada seçiliyken etek çıtası alınlık renginde. Kullanıcıya soruldu: showroom fotoğraflarındaki renklerin
  Oba adları ve fotoğrafların sitede kullanım izni (henüz cevap yok).
- SIRADA: dikey kanatlar 3D; jaluzi dışarıdan bakış hâlâ 2D.

### 4.6 Gerçekçilik kuralları (bunlar zor kazanıldı — bozmayın)
1. **Işık bir kez uygulanır.** Önden ışık = ışık rengi (kromatiklik, %45 korunur) × ışık seviyesi
   (`(room/0.655)^0.6`). Oda rengini ve parlaklığı iki kez çarpmak akşamları kumaşı katalog renginin
   dörtte birine düşürür.
2. **Moiré yok.** Doku asla tek adımda küçültülmez. `patFor()` karoyu çizileceği gerçek cihaz pikseline
   `stepDown()` ile kademeli (2×2 ortalama) küçültür ve 1:1 çizer. Canvas boyutu değişince desen önbelleği
   temizlenir.
3. **Karolar tam numune genişliğinden** üretilir, büyütülmez (`tools/make_textures.py`). Küçük kare kesit +
   büyütme = birkaç santimde bir tekrar eden yapay desen.
4. Mekanizma ve zincir `mixTint()` ile duvarın aldığı ışığa göre aydınlanır; saf beyaz/saf renk çizilmez.
5. Kumaştan geçen ışık görüntü detayı taşımaz (dağınık geçiş) → `paneGlow` yumuşak gradyan kullanır.
6. Değişiklikten sonra **görsel kontrol** yapın: farklı saatler (14:00, 19:54, 20:48, 22:30), iç/dış bakış,
   her ürün grubundan birkaç kumaş. Toplu kontrol: `tools/contact_sheet.py`.

### 4.10 Ölçü (pencere → perde) — `src/ui/size.ts`
Kullanıcı pencere eni/boyu ve montajı girer; perde ölçüsü = pencere + pay (`ALLOW`: duvara +10/+10 cm, pencere içine
−1/0 cm — genel uygulama, Oba kuralı DEĞİL, "tahmini" etiketli). Kontrol: katalog eni (stor kumaş, jaluzi rengi;
"talebe göre" ayrı), jaluzi toplama mesafesi yalnızca katalog tablosu aralığında, dikey kanat sayısı ve paket genişliği
(tahmini). Sahnedeki perde bu ölçüyle ölçeklenmez (yapılmadı). Ölçü numune talebine ve paylaşım bağlantısına eklenir.

### 4.11 Duvar rengi — `src/render/wall.ts`
Duvarlar fotoğrafta yeniden boyanır (yalnızca içeriden bakış, WebGL aşaması). Maske bir kez gündüz fotoğrafından
(`scenes.json` `wallPaintFrom`) yapılır ve her saatte kullanılır: `walls` çokgenleri − `wallExclude` (pencere doğraması,
kanepe ve sehpa hattı, saksı) + piksel renk testi (bitki, lamba ayıklanır). Boya = fotoğraf × (yeni boya / eski boya)
lineer ışıkta; ışık, gölge ve gece lamba parıltısı korunur. Hazır renkler `WALL_COLORS` (marka değil) + serbest seçici;
bağlantıda `-c{rrggbb|x}`. Yeni oda fotoğrafında bu çokgenler yeniden çizilmeli.

### 4.9 Gerçekçilik (REALISM.md Faz A) — durum
Stor kumaşı ve oda ışığı `src/render/gl.ts` (WebGL2) aşamasında çizilir; WebGL yoksa 2D yola dönülür.
A1 WebGL ✓ · A2 lineer ışık + ton omzu ✓ · A3 netlik/gren eşleme (`render/camera.ts`, `render/layer.ts`) ✓ ·
A4 kumaş geometrisi (`clothGeo`, ağırlığa göre 2–4 mm, VARSAYIM) ✓. A5 iplik kabartması (dokuma kumaş; desenli tülde kapalı,
PVC/blackout'ta hafif parlama) ✓ · A6 ortam gölgesi, pervaz gölgesi, duvar yansıması (`shadowBand`, `wallBounce`) ✓ ·
A7 siyah seviyesi (ölçülür) + vinyet (%8, VARSAYIM) + yumuşak yan kenar ✓ · A8 `photo_src/` → `public/photo/<k>-<1280|2528>.<avif|webp>`
(`node tools/make_photos.mjs`; AVIF 75 greni korur), ekrana göre boyut seçilir, eski JPEG yedek ✓.
Faz B: B1 "Uygulama örnekleri" galerisi (`public/life/` + `index.json`, `src/ui/life.ts`) ✓ · B3 `tools/scan_fabric.py`
(önden + arkadan ışık → doku kırpımı, geçirgenlik haritası, ÖLÇÜLMÜŞ açıklık oranı; `--apply` → `src/data/measured.json`,
site o renkte "ölçüldü" gösterir) + `docs/CEKIM_REHBERI.md` (Oba ekibi için) ✓. B2 (gerçek fotoğraf modu) ve B4 (kalibrasyon) yapılmadı.
Dikkat: gölgelendirici derlenemezse site sessizce 2D'ye döner — `snapshots.mjs` bunu "!! UYARI" ile bildirir. Mekanizma/zincir de "göz uyumu" kuralıyla
aydınlanır (`mixTint`); zincir ve boncuklar gerçek ölçüde (plastik 4,5/6 mm, metal 3,2/4 mm). Adımlar arası kontrol:
`node scripts/snapshots.mjs capture dist work/real/<adım> --set realism` + `node scripts/compare-page.mjs <önce> <sonra>`.

### 4.8 Önce/sonra kontrolü — `npm run snapshots`
`scripts/snapshots.mjs` 47 durumu (saatler, iç/dış, her gruptan kumaşlar, karşılaştırma, büyüteç, "Işığa tut",
TR/EN, mobil 390 px, koyu tema, tıklama ve sürükleme) `reference/index.html` ve yeni build üzerinde çeker ve
karşılaştırır: canvas çizimi ve altyazı birebir aynı olmalı (asıl kanıt); sahnenin sayfadaki yeri ve tam sayfa bilerek yapılan arayüz değişikliklerinde farklı olabilir (`--strict` ile onlar da zorunlu); farkları `work/snap/new/diff/`'e kırmızıyla yazar, konsol hatası ve yatay kaydırmayı
raporlar. Tarayıcı GPU'suz ve fontlar önbellekten çalışır; aynı sayfa her seferinde aynı pikselleri verir.
Görünümü **bilerek** değiştiren işlerde (yeni ürün, yeni kategori) fark beklenir: farkın yalnızca beklenen yerde
olduğunu kontrol edin. Durum eklemek için `STATES` listesine bir satır yeter.

### 4.7 Durum, dil, paylaşım
- `state` — tek global durum. `state.sel.A/B` iki kumaş seçimi, `state.side` düzenlenen taraf;
  `state.series/color` getter'ları aktif tarafa yönlendirir. `withSide('B', fn)` geçici taraf değiştirir.
- `src/i18n/{tr,en}.json` + `t(key, vars)`; dil `i18n.lang`; statik metinler `data-i` / `data-ia` öznitelikleriyle.
  Katalog değerleri `tv()` ile çevrilir (Opsiyonel→Optional, ondalık virgül→nokta). **Her yeni metin iki dilde.**
- Paylaşım token'ı: `v1-{A}-{B|x}-{hhmm}-{yön}-{mevsim}-{hava}-{inik%}-{mekanizma+renk}-{bakış}-{dil}-{ayraç%}-{zincir+renk}-t{açı+90}-{i|b}{bant rengi}-v{l|r}-w{en}x{boy}{d|i}-c{duvar}-p{üst%}-m{0|1}-d{0|1}[-{arka kumaş}-b{arka inik%}]-k{kasa}-e{etek çıtası}` (merdiven; dikey perde toplanma yönü; pencere ölçüsü cm + montaj duvar/iç; duvar rengi; plise üst kenar; motorlu; çift mekanizma — `d` alanı olmayan eski bağlantılar tek mekanizma açılır).
  Bir tarafın ürün tipi seçili kumaş/lamel renginden çıkar (karşılaştırmada stor ile jaluzi yan yana olabilir).
  Yeni alanları **sona** ekleyin, eski bağlantılar açılmaya devam etsin. `SHARE_BASE()` sitenin açık olduğu adresi kullanır.

### 4.9 Arayüz düzeni (Kasım 2026)
- Ad: **Deneyim Stüdyosu** (Oba logosu + ad; iki dilde aynı, marka adı). Yazı tipi tek aile: Geist. Renk: sıva grisi zemin,
  grafit yazı, Oba laciverti vurgu (`--accent`); tek sıcak renk `--sun`, yalnızca ışık şeridinde (saat kaydırıcısı).
- Masaüstü: solda yapışkan sahne (`.stage`): üstte ortam çubuğu (bakış, yön, mevsim, hava, duvar rengi açılır kutusu),
  sahne + ışık şeridi (`.viewer`), altında perde konumu/lamel açısı/kumanda (`.posrow`) ve açıklama. Sahne boyu
  `--vw` ile ekran yüksekliğine sığdırılır. Sağda numaralı adımlar (Ürün → Kumaş → Mekanizma ve kullanım → Ölçü);
  teknik tablo ve uygulama örnekleri açılır bölümlerde; numune kutusu + paylaşım panelin altında yapışkan (`.dock`).
- ≤1080 px: tek, ortalanmış sütun; `.stage{display:contents}` sayesinde sahne sayfa boyunca üstte kalır (en fazla ~%52 ekran yüksekliği).
- `data-i` öğelerinin metni JS ile değiştirildiği için bunlara simge eklenmez; ürün simgeleri CSS maskesi (`#ptype button::before`).
- Kaydırıcı dolgusu CSS `--fill` değişkeniyle, `updateText()` içinde durumdan yazılır.

### 4.10 Giriş sayfası ve sıvı cam (Kasım 2026)
- Dış görünüm (Kasım 2026 düzeltmesi): camdaki yansıma `glassReflection()` (room.ts) ile perdenin üstüne %32 serilir
  (%55 iken fotoğrafın karanlık odası da gelip perdeyi siliyordu). Gece açık dokular (tül/screen) odayı
  `seeNight = o / (o + 0.3·dağınık)` kadar gösterir, üstüne yumuşak düz bir parlama (`paneGlow`) gelir; bulanık oda kopyası
  yalnızca lamba izi için hafifçe. Petek blackout gece kenarlardan ince ışık sızdırır.
- Dış cephe saatleri: yalnızca 2 cephe fotoğrafı var; saat `facadeLight()` (room.ts) ile verilir: gök ışığı seviyesi/rengi
  (alçak güneş, altın saat, alacakaranlık), güneş cepheye vuruyorsa duvara soft-light sıcak ışık + saçak gölgesi
  (≈0,35 m) + pencere kenarı gölgesi, güneş arkadaysa serin gölge. Ölçülen çizgiler: gök <172, saçak 172–205, duvar →1370.
  `dayOut = sstep(-9, 9, alt)` (yaklaşık bir saatlik alacakaranlık). Stor kumaşının dış yüzü de aynı saate göre aydınlanır;
  gece arkadan gelen ışık WebGL'de `Glow.tex = 1` ile ipliklerden geçer (kumaş dokusu parlar, açıklıklardan oda görünür).
- `#intro` (index.html) + `src/ui/intro.ts` (Kasım 2026, 2. sürüm): solda büyük başlık + iki düğme, sağda "pencere kartı":
  kart stüdyonun GERÇEK sahnesidir: giriş açıkken `#box` (tuval) karta taşınır (`showIntro`), stüdyoya geçerken geri
  konur (`enterStudio`); kaydırıcı (`#hhour`, 06:00–22:45) doğrudan `state.hour`'u değiştirir, perde kartta da sürüklenir.
  Hazır kareler (11 render) kaldırıldı: batı cephede sabah–öğleden sonra güneş içeri girmediği için kareler aynı görünüyordu.
  Açılışta saat bir kez 08:00 → 17:30 kayar (güneş zemine gelir); arkadaki ışık (`--glow`) saate göre renk alır; perde modelleri bento ızgarası; lacivert kapanış paneli.
  Düğmeler tek aile `.ibtn` (primary / glass / light). Logo yalnızca menüde (kullanıcı açılıştaki logoyu istemedi).
  Yalnızca ilk ziyarette (`localStorage 'oba-intro'`); paylaşım bağlantısıyla gelene gösterilmez; "Perde bul" geri getirir.
  Kart kaydırıcısı stüdyonun saatini yalnızca giriş açılırken ayarlar (Kasım 2026 düzeltmesi: önceden her açılışta saati 17:30'a
  çekiyor, paylaşılan bağlantının saatini eziyordu).
  Stüdyo `#studio` gizliyken `render()` çizmez (0 px tuval döngüye girerdi). "Kararsızım" kullanıcı isteğiyle kaldırıldı.
- Kart görselleri `public/intro/*.webp` stüdyonun kendisiyle üretildi (17:00, batı, yaz; Leon 7120, AJ560, 702, Lantana 165).
- `src/ui/glass.ts`: `.seg` seçicilerde ve menülerde kayan cam mercek (`.lens`, MutationObserver ile aria-pressed/aria-current izler),
  tema anahtarı (`.themetg`, `data-theme`, `localStorage 'oba-theme'`). Saat topuzu gece `#hour.night` ile ay.
- Dikkat: `.play` (oynat düğmesi) ve `.knob` (karşılaştırma ayracı) sınıf adları dolu; yeni öğelerde kullanmayın.
  Bir seçici kutusunun çocuklarını gezerken `querySelectorAll('button')` kullanın (mercek de orada bir öğe).

## 5. Yeni kumaş/seri ekleme süreci

1. Katalog PDF'ini `catalogs/` klasörüne koyun (git'e eklemeyin, büyük).
2. Sayfa koordinatlarını belirleyip `specs/<grup>.json` yazın; `python tools/crop_swatches.py ...`
   (Oba katalog şablonu sabit: sol kolon x 83–471, sağ kolon 513–901; satırlar `tools/legacy/` içinde örnekli).
3. `python tools/make_textures.py work/crops public` → `public/tex/` ve `public/tilehi/`.
4. `crop_swatches.py`'nin ürettiği `rgb.json` değerlerini renklerin `rgb` alanına girin.
5. `src/data/fabrics.json`'a bir satır: `{k, name, cat, of, ofKnown, diff?, pat?, comp, width, weight, thick, roll, fr, ab,
   colors:[{code, rgb}]}` — katalogdaki teknik tabloyu birebir girin; olmayan değeri `null` bırakın, uydurmayın.
   Yeni bir grupsa önce `src/data/categories.json`'a grubu ekleyin (§4.4). Seri sırası önemlidir: eski bağlantılar
   kumaşı koduyla bulur ama localStorage seçimi sıra numarasıyla tutar — yeni serileri grubunun sonuna ekleyin.
6. Kırpımları kontak sayfasıyla kontrol edin (etiket/çerçeve kalıntısı olmamalı), sonra sahnede kontrol edin.

### 5.1 Oba'nın numune görselleri (Kasım 2026)
Oba "Perde Uygulama Ürünler" klasörü gönderdi (444 dosya; Windows'tan düz klasör olarak geldi, dosya adlarında `\` ile klasör yolu var).
`node tools/match_scans.mjs "<klasör>" work/scans [id …]` klasörden seriyi, dosya adından renk kodunu bulur (tahmin yok; eşleşmeyeni listeler):
381 eşleşti. Eşleşmeyen 7 dosya Oba'ya soruldu: dikey `3310` (30310 mu?), `10707` (sitede yok), petek blackout `16OHCB1023/1028`,
`25OHCB1015/1023/1028` (sitede 023/028/015). Tül taraması gelmedi; Cosmo 6450, BM 7095/7100/7035/7130 görseli yok.
- Stor: 10 × 10 cm düz tarama, 1181 px → **300 dpi VARSAYIMI** (örgü ölçümüyle uyumlu, Oba doğrulamadı). `work/venv/bin/python
  tools/make_textures.py work/scans <çıktı>` (kare taramada 2 sıra istif). Renk değerleri (`rgb`) DEĞİŞTİRİLMEDİ: taramalar ortalama ΔE 4,4
  (koyularda tarama daha açık); ışık/mahremiyet tahminleri katalog rengine göre kalır, sahnede taramanın rengi görünür.
- Jaluzi/dikey: tek lamel fotoğrafı; `tools/import_slat_scans.py` ortadaki %60 şerit + uçlardan %6 kırpar, `texPxPerMm` yazar (≤20 px/mm, ≤4000 px).
  Dikkat: `tools/crop_slats.mjs` yeniden çalıştırılırsa katalog kırpımları geri gelir; ardından bu araç tekrar çalıştırılmalı.
- Plise/petek görselleri katlı ürün fotoğrafı (düz numune değil): sahnede KULLANILMADI.
- Merdiven bandı renkleri `TAPE_COLORS` artık Oba'nın listesi (`Kurdelalar.pdf`, 9 renk, renkler PDF fotoğrafından ölçüldü). Sıra değişti:
  eski bağlantılardaki bant rengi numarası farklı renge denk gelebilir.

### 5.2 Alüminyum ray kataloğu (Kasım 2026) — kasa, etek çıtası, renkler
`Aluminyum Ray Katalogu Dergi.pdf` (proje klasörünün üstünde; 18 sayfa). Verisi `src/data/options.ts`:
- `CASSETTES` (stor, kasalı): 5005 küçük kare 70×75 mm, 5010 büyük kare 80×90, 5002 küçük oval 70×80, 5001 büyük oval 85×90 (s.13–14).
  Çift mekanizma kasalıda her zaman `DUAL_CASSETTE` 3071 çiftli kare 55×120. Sahnede yükseklik = katalog ölçüsü, alt kenar `CAS.y1`'de
  sabit (kumaş oradan çıkar), kasa yukarı doğru büyür. Çizim `profile()` (`render/mechanism.ts`): kesit biçimine göre (`kare`, `oval`,
  `tube`, `bar`) gölgelenir; gündüz alt kenar pencere ışığını alır (`mechLight.win`, `render/scene.ts` verir).
- `BOTTOM_BARS` (stor etek çıtası): 2028 kare 45×10 mm, 2037 yuvarlak Ø20 (s.15). Panelde "Etek çıtası: Kare / Yuvarlak".
- `MECH_COLORS`: kataloğun renk daireleri (RAL kodu yok): Beyaz, Siyah, Krem, Vizon, Bronz, Gri, Antrasit (kare kasa, etek), Kahve
  (yalnızca oval kasa). Dikey ray: Beyaz, Siyah, Gri (s.3). `mechChoices()` ekrandaki ürüne/modele göre listeyi verir, `fitMcol()` model
  değişince rengi koruyamazsa en yakınını seçer. İndeks sırası korunuyor (0 beyaz, 1 antrasit, 2 gri): eski bağlantılar için.
- Jaluzi ve plisenin kasası bu katalogda YOK: `BLIND_CASSETTE` = 5010 görünümü (VARSAYIM).
- Bağlantıda `-k{kasa}-e{çıta}` (sona eklendi). Katalogda ayrıca yan dikme (3049, blackout kenar profili), zebra, tirajlı ve dikey ray,
  Ada alınlık sistemleri var: henüz kullanılmadı.

### 5.3 Ada Collection kataloğu (Kasım 2026) — dekoratif alınlık
`oba/Ada Collection Katalog-convert.pdf` (16 sayfa, yalnız görüntü). `VALANCES` (`options.ts`): Ada 15 stor, Ada 10 ahşap/Truwood jaluzi
(alüminyumda yok), Ada 20 dikey. Kesit (s.5): 92 mm ön panel, üst dudak 16,8, alt 5,5, et 1,3 mm; perdeden 5 cm geniş; ayak 13/18 cm
(13 cm çizilir). 3D: `render/valance3d.ts` (panel + dudaklar + uç tıpalar, kutularla), `render/scene.ts` ürün çiziminden sonra çağırır;
alınlık açıkken stor mekanizması çizilmez (arkasında kalır). Renkler (s.2/s.4, `VALANCE_COLORS`): Beyaz, Krem, Gri, Antrasit, Siyah, Bronz,
Vizon, Açık Meşe, Koyu Meşe; ahşaplar `public/tex/ada-*.jpg` (katalog kutusundan kırpım; ölçek VARSAYIM ≈ 60 mm). Bağlantıda `-a{renk|x}`.
Renk düzeltmesi: ray kataloğunun küçük dairelerinde Vizon/Bronz karışık; `MECH_COLORS` Ada'nın büyük kutularındaki değerleri kullanır
(eski). Kasım 2026 düzeltme (kullanıcı onayı): ray kataloğu s.13–15 renk daireleri esas — Vizon koyu gri-kahve #6d645a, Bronz şampanya #d9bf94 (sahnede şampanya metal); showroom fotoğraflarıyla da uyumlu.
Açık Meşe / Koyu Meşe kullanıcı isteğiyle ÇIKARILDI (katalog kutusu sahte duruyordu; Oba'nın gerçek yüzey fotoğrafı beklenecek).
Stor dekoratif yan kapaklar (s.10–11) YAPILDI: kasasızda "Yan kapak: Standart braket / Oval / Kare" (`state.kapak`, bağlantıda `-y`),
renkler Beyaz/Siyah/Bej/Bronz; tek/çiftli kapak çift mekanizmaya göre; 3D `valance3d.ts` (rulonun iki ucunda). Ölçüler katalogda yok:
`profiles.ts` `CAP`: odaya bakan İNCE "D" PLAKA (8 mm) rulonun ucunun önünde: düz kenarı DIŞARIDA, kumaş kenarından 50 mm dışarıda (katalog notu), yuvarlak kenarı İÇERİDE rulonun ucunun önüne biner (kare: yuvarlatılmış kare); arkasında duvara giden 40 mm'lik gövde (katalog ürün fotoğrafındaki kutu). 150 (çiftli 225) × 165 mm (ilk tahminin 1,5 katı, kullanıcı istedi), gövde 60 mm, yüzü duvardan 95 mm: VARSAYIM. Kullanıcının showroom yakın fotoğrafıyla doğrulandı (Kasım 2026); ara sürümlerde yön iki kez yanlış çizildi. Yan kapak seçimi storda hep görünür; kapak seçmek Kasasız yapar, Kasalı seçmek kapağı kaldırır.
Panel (Kasım 2026, kullanıcı karıştırdı): "Mekanizma" + "Alınlık" tek seçim oldu: **Üst görünüm** kartları (`#ust`, `panel.ts buildUst`):
stor Kasalı / Açık rulo / Ada alınlık; jaluzi-dikey (Ada'sı olanlar) Standart başlık / Ada alınlık. Altında yalnız seçilenin ayarları:
Kasalı → kasa modeli, Açık rulo → yan kapak, Ada → alınlık rengi + tül. State aynı (`mech`, `ada`), bağlantı biçimi değişmedi.
Arayüz eklemeleri (Kasım 2026, kullanıcı "hepsini sırayla yap"): `ui/presets.ts` hazır görünümler (panel üstü, 5 showroom kombinasyonu);
`ui/summary.ts` seçim özeti (sahne altı çipler → ayara kaydırır + `.flash`); sahnede kasa/alınlık bandına tıklamak Üst görünümü açar
(`events.ts onHeadrail`); `ui/guide.ts` ilk ziyaret 3 adım rehber (`oba-guide`, `?` düğmesi; `navigator.webdriver`ta açılmaz);
`ui/stepbar.ts` ≤1080 px alta sabit bölüm çubuğu; "Perdesiz" düğmesi (`R.bare`: stor ışığıyla perde yukarıda, donanım çizilmez).
Yakınlaştırma (`ui/zoom.ts`, ×1–8): `R.base` (tam görünüm/telefon kırpımı) + `R.zoom` → `applyZoom()` `R.view`'u küçültür, sahne o boyutta yeniden çizilir. Kumaş deseni ölçek adımlarıyla (1,5×) yeniden yüklenir, yüklenirken eskisi gösterilir (`patStale`); döşeme kaynak çözünürlüğünü aşmaz. Yakınken sürükleme gezdirir (yakalama fazında, perde oynamaz).
Elçek (zincir ağırlığı; Ada s.13, ray kataloğu s.8): `state.elcek` '' | kare | oval, storda boncuk zincirde (kumaş ipte ve motorda yok), renk = kasa rengi (alınlıkta alınlık rengi). Çizim `render/cord.ts drawElcek`; ölçü VARSAYIM 70×16 mm. Bağlantıda en sonda `-h{kare|oval|x}`.
Kesitler tek yerde: `render/profiles.ts` (kasa 5001/5002/5005/5010/3071, Ada, kapaklar; `extrudeX`).
Yakın görünüm: `src/ui/detail3d.ts` (Mekanizma adımında, kendi WebGL'i, OrbitControls + RoomEnvironment): seçili parçanın ucu, duvar
parçası üzerinde, sürükleyerek döner. Odadan 5 m'de 9 cm'lik parçalar okunmadığı için kullanıcı "anlaşılmıyor" dedi; çözüm bu.
Henüz kullanılmayan: orta kapaklar, 2104/2105 etek çıtaları, renkli metal zincir, kare/oval elçek, 35 mm metal blackout jaluzi, honeycomb redüktörlü/cordless, şarjlı
motorlar + güneş paneli (s.13–15).

### 5.4 Teknik Stüdyo (Kasım 2026) — `src/tech/`, `#teknik`
Montaj / uygunluk danışmanı. Stüdyo menüsündeki ve giriş sayfasındaki "Teknik" bağlantısından açılır; modül ilk kullanımda ayrı dosya olarak yüklenir (`tech/nav.ts`).
- `types.ts`: her ölçü alan düzeyinde `F<T> = {v, s, src, note, date}`. Durumlar: oba / video / industry / prelim / calc / pending. **Bilinmeyen = null, asla 0.**
- `library.ts`: TEK veri kaynağı (ürünler, montaj matrisi, toplama tabloları, aksesuarlar, MISSING listesi). Arayüze değer yazmayın, buraya ekleyin. Doğrulanan değerler yalnızca projedeki OBA kataloglarından (ray kataloğu kasa kesitleri, Ada, kumaş topu eni, jaluzi max en/toplama). `DEMO_PRODUCT` yalnızca testlerde kullanılır.
- `engine.ts`: `evaluate(p, site)` → UYGUN / KOŞULLU / UYGUN DEĞİL / TEKNİK DOĞRULAMA GEREKLİ. Yalnızca `oba`/`calc` veriler kesin geçti/kaldı üretir; ön planlama değerleri sadece uyarır.
- `draw.ts`: parametrik SVG (yan kesit, ön, plan) + ölçü ipucu çizimleri; kırmızı = çakışma, turuncu = uyarı, gri kesikli = bilinmiyor. "ŞEMATİK" etiketi zorunlu.
- `ui.ts` (6 sekme), `report.ts` (yeni pencerede yazdırılabilir rapor → PDF), `db.ts` (Veri Yönetimi: tarayıcıda localStorage + geçmiş; ekip çapında kalıcılık için JSON dışa aktarılıp `library.ts`'e işlenmeli), `i18n.ts` (TR/EN).
- Test: `node scripts/tech-tests.mjs` (brief §31'deki 10 senaryo).
- Sade çerçeve (Aralık 2026, kullanıcı: teknik taraf zor anlaşılıyordu): herkese iki sekme ("Perdem uyar mı?", "Montaj videoları"); uzman sekmeleri tek "Uzman araçları" düğmesinin arkasında; yasal not tek satır + "Ayrıntılı bilgi". Sonuç: tek cümlelik cevap, en uygun perde büyük kart, diğerleri açılır satır; eksik ölçü sonuç sayfasında girilir (alandan çıkınca yeniden hesaplar). Ölçü adımında temel ölçüler açık, gerisi "İsteğe bağlı ölçüler" içinde.
- **Kolay kontrol** (`easy.ts`, varsayılan sekme): vatandaş için 5 adım (pencere tipi → takma yeri → perde → ölçü cm + yüzey → sonuç). Aynı motor; "doğrulama gerekli" ikiye ayrılır: "Birkaç ölçü daha gerekli" (kullanıcının boş bıraktığı ölçü) / "Sizin taraf tamam, OBA onayı gerekli" (ürün verisi bekliyor). Sık mesajların sade karşılıkları `PLAIN` tablosunda. Stüdyodaki "Pencereme uyar mı?" düğmeleri buraya ölçüyle gelir.
- **Videolar** (`videos.ts`): OBA YouTube kanalından 31 video (montaj / ürün / motorlu / aksesuar), tıklayınca youtube-nocookie ile sayfada oynar. Liste kanalın herkese açık sayfasından alındı (30.11.2026); videolar izlenmedi, içlerinden ölçü alınmadı.
- Erişilemeyenler (30.11.2026): sitedeki 4 PDF katalog bağlantısı 404; YouTube montaj videoları izlenemedi (zaman kodu yok, "izlenmedi" diye işaretli). NEOWOOD sitede yok.

### 5.5 Dijital kataloglar (Kasım 2026) — `src/catalog/`, `#katalog`, `#katalog/<id>`
OBA'nın 13 PDF kataloğu sitenin verisinden yeniden üretildi (Blackout, Düz, Tül, Screen, Plise, Honeycomb, Alüminyum/Ahşap/Truwood jaluzi, Dikey PVC, Alüminyum Ray, Ada Collection, Kurdelalar). `data.ts` hangi kataloğun hangi gruptan beslendiğini söyler; metinler yalnız ürün tipini anlatır, veride olmayan değer yazılmaz. Seri, teknik değer ve renkler `src/data/*.json` ve `options.ts`'ten gelir: veri değişince katalog da değişir.
- Kapaklar: `node scripts/make-catalog-covers.mjs [id]` (stüdyonun kendi odası + o ürün; ray/kurdele 3B görünüm) → `public/katalog/<id>.webp`.
- Seri örnek görselleri (her seri salonda, orta rengiyle — kullanıcı: bütün kataloglarda tek ortam; orijinal kataloglardaki uygulama fotoğrafları gibi): `node scripts/make-catalog-series.mjs [katalog id]` → `public/katalog/s/<seri>.webp`. Logo kataloglarda Oba mavisi `#1C407C` (`public/logo-oba-mavi.png`; basılı kataloglardan ölçüldü), site başlığında `--oba`.
- PDF: `node scripts/make-catalog-pdfs.mjs [id]` ve `LANG_CAT=en …` → `public/katalog/oba-<id>[-en].pdf` (sayfanın @media print kuralları, A4). Veri veya tasarım değişince ikisini yeniden çalıştırın (dev sunucu açık olmalı).
- NEOWOOD (Aralık 2026): OBA'nın 6 ürün fotoğrafı + renk kartelası (`catalogs/neowood/`, git dışı) → `node scripts/import-neowood.mjs`: 21 renk kartela fotoğrafından ölçüldü (beyaz şeride göre beyaz dengesi), doku düz yakın çekimden (4.jpg) bir lamel, her renk aynı doku yeniden boyanarak. `src/data/neowood.json` SERIES'in EN SONUNA okunur (blinds.json'a eklense dikey/plise/petek serilerinin sıra numarası kayar, kayıtlı görünümler sıra numarası tutar). Renkler OBA'nın 6 sayfalık kartelasından (k1–k6.jpeg, şerit başına el yazısı ad + NEO kodu, NEO 10…125 / 24 renk); 7 adı fotoğrafta okunamadı (NEO 10, 25, 30, 45, 55, 60, 85) → yalnız kod; lamel 50 mm (kullanıcı onayı 03.12.2026); toplama tablosu TAHMİNİ (`est`), arayüzde "tahmini" etiketli. Kalın lamel kuralı tek yerde: `thickSlat()` (data/catalog.ts). Ada 10'a eklenmedi (Ada kataloğunda yok).

### 5.6 Renk uyumu (Aralık 2026) — `src/ui/match.ts`
Mekanizma adımının başında "Renk uyumu: Otomatik / Elle". Otomatikken ürün, renk, kasa modeli, yan kapak, üst görünüm, merdiven veya zincir tipi değişince mekanizma/kasa rengi, kurdele, Ada alınlık ve zincir rengi kumaşa/lamele CIELAB'da en yakın olana geçer — yalnız o modelin katalogda sunduğu renkler arasından (`mechChoices`). Bu renklerden biri elle seçilince `state.autoHw = false` (seçim korunur); "Otomatik" yeniden eşleştirir. Hazır görünümler kendi renklerini koyar (eşleştirme yalnız kullanıcının seçim olaylarında çalışır).

## 6. Yol haritası

### 6.1 Önce: kod tabanını düzenle (görünüm değişmeden)
- Vite + vanilla TypeScript (ya da JS modülleri). Önerilen ayrım:
  `src/data/fabrics.json`, `src/data/scenes.json` (fotoğraflar + ölçülmüş sabitler),
  `src/i18n/{tr,en}.json`, `src/render/{scene,fabric,mechanism,cord,lens,backlit}.ts`,
  `src/ui/*.ts`, `src/state.ts`, `src/share.ts`.
- Ürün **tipi** (stor, plise, jaluzi…) ile **kumaş grubu** (tül, screen…) ayrı kavramlar olsun;
  her ürün tipi kendi çizim modülünü sağlar (`ProductRenderer` arayüzü: `draw(ctx, scene, state)`,
  `lightThrough(state)`, `controls`).
- Refaktörden önce ve sonra aynı durumlardan ekran görüntüsü alıp karşılaştırın (Playwright).

### 6.2 Yeni ürün modelleri (Oba ürün gamı; zebra satış hedefinde değil, eklenmeyecek)
Yapıldı: **honeycomb/petek** (16 mm blackout, 25 mm blackout, 25 mm ışık geçirgen; 27 renk; `specs/honeycomb.json` → `src/data/cells.json`; gruplar `petekbo` opaque, `petek` diffuse, ürün tipi `plise`; `s.cell` hücre görünümü). Katalogda içerik 'NON WOMEN' (non-woven alındı); 25 mm ışık geçirgen seride bazı kodlar OHCB ile basılmış — Oba'ya sorulacak. Yapıldı: **plise** (Lantana, Alia, Bella, Vega; 41 renk, 15 mm kat; `specs/plise.json` → `src/data/pleats.json`, `products/pleated.ts`): her cam bölmesine ayrı, ipsiz/tutamaklı, iki yönlü (üst kenar `state.ptop`, alt kenar `state.blind`, bağlantıda `-p{%}`); katalogda ışık değeri yok, `diff` ağırlıktan TAHMİN. Yapıldı: **dikey perde** (PVC, 89 mm; açık ray, tek tarafa toplanma, kanat açısı). Yapıldı: **jaluzi** (ahşap AJ 50/25 mm, alüminyum 16/25/35 mm, Truwood PVC ahşap görünümlü 50/25 mm; 145 renk). Ahşap ve Truwood'da merdiven seçimi var: ince ip / kumaş bant (bant renkleri `TAPE_COLORS`: Oba'nın 9 kurdelası, §5.1). Çekme ipi ve açı çubuğu sahnede okunsun diye gerçeğinden biraz kalın çizilir (stor zinciri gibi). Jaluzi **her zaman kasalıdır** (stor perdeyle aynı kasa; yalnızca kasa rengi seçilir, kasasız seçeneği yok). `controls` bir fonksiyon da olabilir (ayara göre kontrol göster/gizle). Merdiven bandı seçeneği ve kutu/ip
renkleri katalogda yok — gelince eklenecek.
Öncelik sırasını kullanıcıya sorun. Her biri için çizim yaklaşımı:
- **Plise perde** — akordeon katlı kumaş; ~2 cm aralıklı yatay katlar, ışık katların yüzlerinde dönüşümlü
  aydınlık/gölge; toplandığında üstte katlar sıkışır. Yukarıdan-aşağı / aşağıdan-yukarı (top-down bottom-up)
  seçeneği. Petek (honeycomb) varyantı varsa çift katman.
- **Katlamalı (Roma tipi) perde** — iniş yükseldikçe ~20–30 cm'lik büyük yumuşak katlar üstte birikir;
  katların alt kenarında yumuşak gölge, üst kenarında ışık.
- **Alüminyum jaluzi** (16/25 mm lamel) — yeni kontrol: **lamel açısı** (−80°…+80°). Işık ve görüş lamel
  aralığına ve açıya bağlı; zeminde ve duvarda çizgili güneş deseni; merdiven ipi; lamel renkleri.
- **Ahşap jaluzi** (50 mm lamel) — aynı jaluzi motoru, ahşap doku, merdiven bandı (kumaş şerit) seçeneği.
- **Dikey perde** (89/127 mm kanat) — dikey eksende dönen kanatlar, yana toplanma (sol/sağ/ortadan),
  açı kontrolü, kumaş/PVC kanat seçenekleri.
- **Tirajlı perde** — ray üzerinde yana çekilen kumaş, dalgalı/pileli döküm.
- **Japon (panel) perde** — kayar paneller, panel sayısı ve konumu.
- **Motorlu sistemler (D'elite)** — YAPILDI: `state.motor`, panelde "Kullanım: Manuel / Motorlu" (yalnızca stor, jaluzi,
  dikey: `MOTOR_TYPES`, kullanıcı seçti; Oba hangi tiplerde olduğunu yazmıyor). Motorluda zincir/ip/çekme ipi çizilmez,
  rayın ucunda motor başlığı (`drawMotorHead`, ≈55 mm genel ölçü, Oba çizimi değil; dikeyde toplanma tarafında),
  kumanda ▲ ■ ▼ (dikeyde Aç/Dur/Kapat) perdeyi `MOTOR_FULL_S` = 7 sn'de (gösterim hızı, ürün verisi değil) taşır.
  Akıllı senaryolar (zamanlayıcı, güneşe göre inme) kullanıcı isteğiyle EKLENMEDİ. Oba sitesindeki tek bilgi:
  "uzaktan kumanda veya akıllı ev entegrasyonu", "yüksek ve geniş cam alanlarda kullanım kolaylığı".

- **Çift mekanizmalı stor** — YAPILDI (Kasım 2026): `state.dual`, panelde "Sistem: Tek / Çift mekanizma" (yalnızca stor;
  açıkken karşılaştırma kapalı — kullanıcı seçti). Ön perde (oda tarafı) = `sel.A`, yalnızca tül/screen (`frontCat`); arka perde
  (cam tarafı) = `sel.K`, yalnızca blackout/düz (`backCat`) — kullanıcı seçti. Kumaş adımında "Düzenlenen perde: Ön / Arka"
  (`state.side = 'A' | 'K'`; `dualOn()` değilse K'ye geçilmez). İki ayrı iniklik: `state.blind` (ön), `state.bblind` (arka);
  sahnede sürükleme ve kumanda paneldeki seçili perdeyi taşır. Çizim (`roller.ts`): önce arka katman (`asBack` → `fabricIn`),
  sonra ön katman; ön katmana cam ışığı yalnızca arka perdenin inmediği yerden gelir. Oda kararması ve zemin güneşi iki katmanın
  örtüşmesinden hesaplanır. Dışarıdan: önce ön, üstüne arka (cama yakın olan). Mekanizma: kasalıda çift kasa `DUAL_CAS_UP`
  (yukarı uzar), kasasızda ön rulo `DUAL_DY` aşağıda, çift braket; arka perdenin zinciri solda. Bu ölçüler ve zincir yeri
  VARSAYIM (Oba çizimi yok), arayüzde notla/"tahmini" ile belirtilir.

### 6.3 Veri (Oba'dan gelecek — gelmeden uydurmayın, "tahmini" etiketini koruyun)
- Laboratuvar ölçümlü ışık geçirgenliği / açıklık oranı (Tül, Düz, bazı Screen serileri şu an tahmini).
- Mekanizma renklerinin RAL kodları (renkler katalog dairelerinden, §5.2), zincir/ip seçenek listesi, jaluzi/plise kasa çizimleri.
- Eksik katalog alanları: Vera BO kalınlık, TR 27000 ağırlık.
- Tüllerin yüksek çözünürlüklü taramaları (stor, jaluzi, dikey geldi: §5.1).

### 6.4 Canlıya alma
Aralık 2026: kullanıcı Vercel kullanılmayacağını söyledi. Yayın statik barındırmada (cPanel/Plesk, Apache/Nginx); ayrıntı `TESLIM.md`. Apache için `public/.htaccess` derlemeye kopyalanır (MIME, sıkıştırma, önbellek).
- Numune talebi formu + back-end (e-posta/CRM), bayi yönlendirme (ülkeye göre).
- Hosting (Vercel/Netlify), alan adı (Oba'nın sitesi altında), analitik (simülatörde geçen süre, numune
  talebi, paylaşım tıklaması), SEO, performans (fotoğraflar WebP/AVIF, tembel yükleme).
- Ek diller (Arapça RTL, Almanca vb.), ikinci mekan (ofis/kafe — mimarlar için), mimar portalı
  (teknik föy PDF, BIM/Revit indirmeleri).
- Oda/cephe görüntüleri AI üretimi; canlıda gerçek fotoğraf çekimi ya da 3D render ile değiştirilebilir
  (sadece `photo/` ve ölçülmüş sabitler değişir).

## 7. Çalışma kuralları
- Kullanıcı yazılımcı değil; açıklamaları sade Türkçeyle yapın, teknik terimleri kısaca açıklayın.
- Büyük değişiklikten önce kısa bir plan sunun; küçük düzeltmeleri doğrudan yapın.
- Katalogda olmayan teknik değer uydurmayın. Tahmin gerekiyorsa işaretleyin.
- Oba markasını, logosunu ve kataloglarını kullanma izni kullanıcının sorumluluğunda; sitede
  "konsept prototip" etiketi canlıya kadar kalsın.
- Her değişiklikten sonra: yerel sunucuda açın, TR/EN, masaüstü + 390 px mobil genişlik, açık/koyu tema,
  konsol hatası yok, yatay kaydırma yok.
