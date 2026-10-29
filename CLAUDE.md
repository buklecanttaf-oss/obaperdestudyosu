# Oba Işık Stüdyosu — proje rehberi

Bu dosya, bu projede çalışan yapay zekâ asistanı (Claude Code, Copilot, Cursor vb.) ve geliştiriciler içindir.
Her oturumun başında okuyun. Kullanıcıyla Türkçe konuşun; kod, değişken ve dosya adları İngilizce/ASCII kalabilir.

## 1. Proje ne

Oba Perdesan (1972'den beri Türk perde üreticisi, Gebze'de kendi kumaş üretimi, 53 ülkeye ihracat) için
etkileşimli bir web sitesi. Amaç müşterinin **"görmeden almam"** itirazını ortadan kaldırmak: kumaşın rengini,
ışık geçirgenliğini, dokusunu ve odada nasıl duracağını gerçeğe çok yakın göstermek.

Hedef kitle: **mimarlar** (teknik veri, karşılaştırma, paylaşılabilir seçim) ve **global son kullanıcılar**
(etkileyici, ikna edici deneyim, numune talebi). Site TR ve EN.

Şu an elimizde çalışan bir **konsept prototip** var (`index.html`). Bir sonraki aşama: kod tabanını
düzenlemek, yeni ürün modellerini eklemek ve canlıya almak.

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
- **Numune kutusu** (en fazla 3 kumaş; canlıda form/back-end bağlanacak).
- Mobil uyumlu, açık/koyu tema, `localStorage` yalnızca kişisel kolaylık için.

## 3. Dosya yapısı (şu an)

```
index.html          Tek dosya: HTML + CSS + JS (~1100 satır). Tüm mantık ve kumaş verisi burada.
photo/*.jpg         8 sahne fotoğrafı, 2000 px (orijinal koordinatlar 2528×1696 üzerinden ölçeklenir)
tex/<kod>.jpg       Katalog numunesi kırpımı (300 dpi'ın %80'i). Panel küçük resmi, loupe, büyüteç, desenli tüller.
tilehi/<kod>.jpg    Sahnede kullanılan dikişsiz karo (tam numune genişliği, 4 sıra istif).
tools/              Doku üretim ve kontrol betikleri (Python). legacy/ = kullanılmış kırpma koordinatları.
```

Kumaş kodu biçimi: `<seri anahtarı>-<renk kodu>`, ör. `leon-7120`, `bu-1000`, `tr27-27400`.

**Önemli:** Sayfa `file://` ile açılırsa tarayıcı canvas'ta `getImageData` engeller ("Işığa tut", ışık
hesapları bozulur). Her zaman yerel sunucuyla çalıştırın: VS Code **Live Server** eklentisi,
`npx serve .` ya da `python -m http.server 8000`.

## 4. Mimari — index.html nasıl çalışıyor

### 4.1 Koordinat sistemi
Tüm çizim, sahne fotoğrafının orijinal piksel uzayında yapılır: `W=2528, H=1696`. Canvas,
`ctx.setTransform(cv.width/W, …)` ile ölçeklenir. Ölçülmüş sabitler:
- `FAB` — kumaşın sol/sağ kenarı ve en alt noktası (`x0:726, x1:1802, bot:1143`)
- `CAS` — kasa kutusu (`y0:281, y1:327`)
- `PANES` — iç mekanda iki cam bölmesi; `XPANES` — dış cephede iki cam bölmesi
- `projF(X,Y,D)` — zemin projeksiyonu (metre → piksel), güneş lekesi için
Yeni bir oda/mekan eklenirse bu sabitler o fotoğraf için yeniden ölçülmeli (mekan başına bir nesne yapın).

### 4.2 Fotoğraf karışımı
`PH` her fotoğrafın ölçülmüş ışık değerlerini tutar (`sky`, `room`, `roomRGB`, `day`, `lamp`).
`keyframes(S)` gün doğumu/batımına göre hangi saatte hangi fotoğrafın olacağını belirler;
`photoBlend()` iki komşu fotoğraf ve karışım oranını, `blendStats()` karışık ışık değerlerini verir.

### 4.3 Kumaş modeli — `fabric()`
- `of` açıklık oranı (%), `diff` iplikten dağınık geçen ışık katsayısı, `L` kumaş tonunun parlaklığı.
- `Tv = o + (1-o)·diff·L^1.4` toplam görünür ışık geçirgenliği (yaklaşık).
- Türetilenler: `view` (dışarıyı görme), `glare`, `privDay`, `privNight`.
- `ofKnown:false` olan değerler **tahminidir** ve arayüzde "tahmini" etiketiyle gösterilmek zorundadır.

### 4.4 Grup davranışları (`s.cat`)
| cat | Ürün | İçeriden | Dışarıdan (gece) |
|---|---|---|---|
| `tul` | Tül stor | dışarısı sisli görünür; `pat:true` olan desenli seriler tam numuneyle aynalanarak döşenir | kişi seçilir |
| `screen` | Screen stor | dışarısı ince görünür, açık renk parlar | kişi seçilir |
| `duz` | Düz stor (ışık geçirgen) | görüş kapalı, ışık panosu gibi parlar (`paneGlow`) | sıcak parlar, kişi görünmez |
| `stor` | Blackout | opak, oda kararır, kenar sızıntısı (`lightLeak`) | opak, cephedeki ışık söner |

### 4.5 Çizim sırası — `drawInside(e,f)`
fotoğraf karışımı → oda kararması (`dim`) → zemin güneş lekesi (`sunPatch`) → kumaş katmanı
(`fabricLayer` + önden ışık + cam arkası ışık geçişi + etek cebi + kenar gölgesi) → alt çubuk (`drawRail`)
→ kasa/rulo (`drawMechanism`) → zincir (`drawChain`). `drawOutside(e,f)` dış cephe için benzeri.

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

### 4.7 Durum, dil, paylaşım
- `state` — tek global durum. `state.sel.A/B` iki kumaş seçimi, `state.side` düzenlenen taraf;
  `state.series/color` getter'ları aktif tarafa yönlendirir. `withSide('B', fn)` geçici taraf değiştirir.
- `I18N.tr / I18N.en` + `t(key, vars)`; statik metinler `data-i` / `data-ia` öznitelikleriyle.
  Katalog değerleri `tv()` ile çevrilir (Opsiyonel→Optional, ondalık virgül→nokta). **Her yeni metin iki dilde.**
- Paylaşım token'ı: `v1-{A}-{B|x}-{hhmm}-{yön}-{mevsim}-{hava}-{inik%}-{mekanizma+renk}-{bakış}-{dil}-{ayraç%}-{zincir+renk}`.
  Yeni alanları **sona** ekleyin, eski bağlantılar açılmaya devam etsin. `SHARE_BASE` canlı alan adıyla değiştirilmeli.

## 5. Yeni kumaş/seri ekleme süreci

1. Katalog PDF'ini `catalogs/` klasörüne koyun (git'e eklemeyin, büyük).
2. Sayfa koordinatlarını belirleyip `specs/<grup>.json` yazın; `python tools/crop_swatches.py ...`
   (Oba katalog şablonu sabit: sol kolon x 83–471, sağ kolon 513–901; satırlar `tools/legacy/` içinde örnekli).
3. `python tools/make_textures.py work/crops .` → `tex/` ve `tilehi/`.
4. `crop_swatches.py`'nin ürettiği `rgb.json` değerlerini kumaş verisine ekleyin.
5. Seri tanımı: `{k, name, cat, of, ofKnown, diff, comp, width, weight, thick, roll, fr, ab, codes:[…]}`
   — katalogdaki teknik tabloyu birebir girin; olmayan değeri `null` bırakın, uydurmayın.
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
- **Motorlu sistemler (D'elite)** — zinciri kaldır, motor başlığı, "uzaktan kumandayla in/çık" animasyonu,
  zamanlayıcı/akıllı ev senaryoları ("güneş batıya geçince otomatik in"). Stor ve diğer tiplerle birleşir.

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
