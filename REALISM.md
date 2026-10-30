# Gerçekçilik planı — "render gibi değil, fotoğraf gibi"

Amaç: perde görüntüsünü, satın almaya ikna edecek kadar fotoğraf gerçekliğine taşımak.
Bu dosya CLAUDE.md'nin ekidir. Önce CLAUDE.md'yi okuyun.

## Sorunun teşhisi

Şu anki görüntü "yapıştırılmış katman" gibi algılanıyor. Nedenleri (önem sırasıyla):

1. **Netlik uyumsuzluğu.** Oda fotoğrafı yumuşak (AI üretimi, hafif bulanık, grenli); kumaş dokusu ise
   keskin ve temiz. Göz, farklı netlik ve gren seviyesini anında "montaj" olarak okur.
2. **Kumaş tamamen düz.** Gerçek stor perde hiçbir zaman kusursuz düz değildir: hafif dalgalanma,
   alt çubuğun ağırlığıyla oluşan gerilim, kenarlarda hafif kıvrılma, rulodan çıkışta yumuşak geçiş vardır.
3. **Yüzey ışığı yok.** Doku yalnızca renk olarak uygulanıyor; ipliklerin kabartması pencereden gelen
   ışığa göre gölge/parlaklık üretmiyor.
4. **Gamma hatası.** Işık hesapları sRGB değerler üzerinde yapılıyor; fiziksel olarak doğru olan lineer
   ışık uzayında çarpmak/toplamaktır. sRGB'de çarpma koyu tonları fazla karartır, geçişleri yapay yapar.
5. **Çevreyle etkileşim eksik.** Kasanın altında ve kumaşın duvara yakın kenarlarında ortam gölgesi
   (ambient occlusion), kumaştan duvara/pervaza yansıyan renkli ışık, alt çubuğun pervaza düşen gölgesi yok.
6. **Kaynak verinin sınırı.** Dokular katalog sayfasından (~150 dpi) kırpıldı; açıklık oranları çoğu seride
   tahmini. Kodla aşılamayacak tavan budur → Faz B.

## Faz A — kodla yapılabilecekler (yeni varlık gerekmez)

Sırayla yapın; her adımdan sonra önce/sonra ekran görüntüsü alıp kullanıcıya gösterin
(14:00, 19:54, 20:48, 22:30 · iç/dış · her gruptan 2 kumaş · büyüteç).

**A1. WebGL'e geçiş.** Canvas 2D ile piksel bazlı ışık hesabı yapılamaz. Kumaş katmanını bir fragment
shader'da çizin (Three.js, regl ya da saf WebGL2). Oda fotoğrafı arka plan dokusu olarak kalır.
Mevcut görünüm A1 sonunda birebir korunmalı; sonraki adımlar shader'a eklenir.

**A2. Lineer ışık akışı.** Tüm dokuları sRGB→lineer çevirip hesaplayın, çıkışta lineer→sRGB
(+ yumuşak ton eşleme, ör. ACES ya da basit Reinhard). Önden ışık, cam arkası geçiş, güneş lekesi lineerde.

**A3. Netlik ve gren eşleme (en büyük tek kazanç).** Fotoğrafın netliğini ölçün (ör. duvar bölgesinde
yüksek frekans enerjisi) ve kumaşa aynı düzeyde hafif bulanıklık + fotoğrafla aynı karakterde gren
(luminans gürültüsü, ~1 px, düşük genlik) uygulayın. Kumaş, fotoğraftan daha keskin olmamalı.
Büyüteçte bu kural gevşetilir (orada makro netlik istenir).

**A4. Kumaş geometrisi.** Kumaşı düz bir dikdörtgen yerine ince bir ızgara (mesh) olarak çizin:
- düşük frekanslı yumuşak dalgalanma (yükseklik ±2–4 mm ölçeğinde, kumaş ağırlığına göre),
- alt çubuk ağırlığından kaynaklı hafif dikey gerilim çizgileri,
- rulo çıkışında 1–2 cm'lik yumuşak bükülme, kenarlarda çok hafif kıvrılma,
- perde inip kalktıkça dalgaların kumaşla birlikte hareket etmesi.
Dalgalanma yüzey normalini değiştirir → pencereye bakan eğimler hafif aydınlık, karşı eğimler hafif gölgeli.

**A5. Doku kabartması (normal map).** `tilehi` karosundan yükseklik haritası türetin (luminans yüksek
geçiren filtre), normal map'e çevirin. Işık yönü: gündüz pencereden (arkadan/yandan), gece lambadan
(odanın sol önü). PVC içerikli screen (JS, YS, NS) ve blackout kaplamalarda düşük şiddetli yansıma (specular).

**A6. Ortam gölgesi ve yansıyan ışık.**
- Kasa altında, kumaşın üst 3–5 cm'sinde yumuşak gölge; kumaşın duvara bakan kenarlarında hafif koyulaşma.
- Alt çubuğun pervaza/duvara düşen yumuşak gölgesi (güneş yönüne göre kayar).
- Güneşli saatlerde kumaştan geçen ışığın kumaş rengini alarak duvara ve zemine hafif renk vermesi.

**A7. Kamera tutarlılığı.** Fotoğrafın vinyet ve renk tonunu kumaşa da uygulayın; kumaş kenarlarında
2–3 px'lik doğal geçiş (anti-aliasing + hafif bulanıklık), keskin vektör kenarı olmasın.

**A8. Tam çözünürlük.** `photo_src/` içinde sahne fotoğraflarının 2528 px orijinalleri var.
WebP/AVIF'e çevirip 2 boyutta sunun (mobil 1280 px, masaüstü 2528 px; `srcset` mantığı).

## Faz B — gerçek varlıklarla (en ikna edici kısım)

**B1. "Uygulama örnekleri" galerisi — şimdi yapılabilir.** `life/` klasöründe Oba kataloglarından
çıkarılmış 50 uygulama/ürün fotoğrafı ve `life/index.json` (anahtar `"<grup>:<seri>"`, ör. `"screen:leon"`)
var. Kumaş panelinde seçili serinin fotoğraflarını küçük resim + büyütülebilir görüntü olarak gösterin
(TR/EN başlık, kaynak etiketi). Kullanıcı yeni gerçek fotoğraf topladıkça bu klasöre ve index'e eklenecek;
şema `{"file","w","h","source","fabric"?: "leon-7120"}` — kumaş kodu bilinirse o kumaş seçiliyken öne çıkar.

**B2. "Gerçek fotoğraf" modu altyapısı.** Bazı kumaşlar sabit kadrajlı gerçek pencerede farklı saatlerde
fotoğraflanacak. Veri şeması: `real/<kod>/<sahne>-<saat>.jpg` + kadraj sabitleri. Bir kumaşın gerçek
fotoğrafları varsa simülatör hesap yerine bunları karıştırsın ve "Gerçek fotoğraf" rozeti göstersin;
yoksa mevcut hesaplı görünüme dönsün. Şimdiden boş şemayla kurun.

**B3. Kumaş tarama betiği ve çekim rehberi.** `tools/scan_fabric.py` yazın: her kumaş için iki fotoğraf
(önden ışık + ışık panosunda arkadan ışık, aynı tripod/kadraj, renk kartı ile) alır ve üretir:
- renk düzeltilmiş albedo karosu (dikişsiz, `make_textures.py` kurallarıyla),
- geçirgenlik haritası (arkadan ışıklı görüntüden),
- **ölçülmüş açıklık oranı** (arkadan ışıklı görüntüde doygun piksel oranı) → `ofKnown:true` yapılabilir
  ve "tahmini" etiketleri gerçek değerle değişir.
Ayrıca `docs/CEKIM_REHBERI.md`: Oba ekibi için ekipman (telefon + tripod + ışık panosu veya kuzey pencere
+ gri/renk kartı), mesafe, pozlama kilidi, dosya adlandırma (`<kod>_front.jpg`, `<kod>_back.jpg`),
takılı perde çekimi için sabit kadraj ve saat listesi. Sade Türkçe, adım adım.

**B4. Kalibrasyon.** Gerçek takılı perde fotoğrafı gelen ilk kumaş için, aynı saat ve kadrajda simülatör
çıktısını gerçek fotoğrafla yan yana koyan bir geliştirici sayfası (`dev/calibrate.html`) yapın; renk,
parlaklık ve geçirgenlik parametrelerini buna göre ayarlayın.

## Yapılmayacaklar
- Başka markaların / sosyal medyanın fotoğraflarını sitede kullanmak ya da yapay zekâya referans vermek.
- Katalogda olmayan teknik değeri gerçekmiş gibi göstermek.
- Oda fotoğrafını kumaşa göre bulanıklaştırmak (tersi yapılır: kumaş fotoğrafa uyar).
