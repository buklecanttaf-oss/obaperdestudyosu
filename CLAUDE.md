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
public/tex/<kod>.jpg       Katalog numunesi kırpımı (300 dpi'ın %80'i). Panel küçük resmi, loupe, büyüteç, desenli tüller.
public/tilehi/<kod>.jpg    Sahnede kullanılan dikişsiz karo (tam numune genişliği, 4 sıra istif).
public/logo-oba.png        Oba logosu, katalog sayfasındaki vektörden çıkarılmış saydam maske; CSS'te vurgu rengiyle boyanır (açık/koyu tema)
reference/index.html       taşıma öncesi tek dosyalık prototip (karşılaştırma için; değiştirmeyin)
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
- Paylaşım token'ı: `v1-{A}-{B|x}-{hhmm}-{yön}-{mevsim}-{hava}-{inik%}-{mekanizma+renk}-{bakış}-{dil}-{ayraç%}-{zincir+renk}-t{açı+90}-{i|b}{bant rengi}-v{l|r}-w{en}x{boy}{d|i}-c{duvar}-p{üst%}-m{0|1}` (merdiven; dikey perde toplanma yönü; pencere ölçüsü cm + montaj duvar/iç; duvar rengi; plise üst kenar; motorlu).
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
Yapıldı: **honeycomb/petek** (16 mm blackout, 25 mm blackout, 25 mm ışık geçirgen; 27 renk; `specs/honeycomb.json` → `src/data/cells.json`; gruplar `petekbo` opaque, `petek` diffuse, ürün tipi `plise`; `s.cell` hücre görünümü). Katalogda içerik 'NON WOMEN' (non-woven alındı); 25 mm ışık geçirgen seride bazı kodlar OHCB ile basılmış — Oba'ya sorulacak. Yapıldı: **plise** (Lantana, Alia, Bella, Vega; 41 renk, 15 mm kat; `specs/plise.json` → `src/data/pleats.json`, `products/pleated.ts`): her cam bölmesine ayrı, ipsiz/tutamaklı, iki yönlü (üst kenar `state.ptop`, alt kenar `state.blind`, bağlantıda `-p{%}`); katalogda ışık değeri yok, `diff` ağırlıktan TAHMİN. Yapıldı: **dikey perde** (PVC, 89 mm; açık ray, tek tarafa toplanma, kanat açısı). Yapıldı: **jaluzi** (ahşap AJ 50/25 mm, alüminyum 16/25/35 mm, Truwood PVC ahşap görünümlü 50/25 mm; 145 renk). Ahşap ve Truwood'da merdiven seçimi var: ince ip / kumaş bant (bant renkleri `TAPE_COLORS`, ÖRNEK — Oba listesi gelince değişecek). Çekme ipi ve açı çubuğu sahnede okunsun diye gerçeğinden biraz kalın çizilir (stor zinciri gibi). Jaluzi **her zaman kasalıdır** (stor perdeyle aynı kasa; yalnızca kasa rengi seçilir, kasasız seçeneği yok). `controls` bir fonksiyon da olabilir (ayara göre kontrol göster/gizle). Merdiven bandı seçeneği ve kutu/ip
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

### 6.3 Veri (Oba'dan gelecek — gelmeden uydurmayın, "tahmini" etiketini koruyun)
- Laboratuvar ölçümlü ışık geçirgenliği / açıklık oranı (Tül, Düz, bazı Screen serileri şu an tahmini).
- Gerçek mekanizma renk listesi (RAL kodları), zincir/ip seçenek listesi.
- Eksik katalog alanları: Vera BO kalınlık, TR 27000 ağırlık.
- Kumaşların düz tarayıcıda/makro çekilmiş yüksek çözünürlüklü görüntüleri (şu an katalog sayfasından ~150 dpi).

### 6.4 Canlıya alma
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
