# OBA Deneyim Stüdyosu — Canlıya alma ve teslim notu

Bu belge, projeyi canlıya alacak ve alan adına bağlayacak yazılımcı içindir. Proje bitmiş durumdadır; aşağıdaki adımlar yalnızca yayınlama ile ilgilidir.

---

## 1. Proje nedir?

- **Tür:** Tamamen statik bir web sitesi. Sunucu tarafı kod, veritabanı, ortam değişkeni (env) ve API anahtarı **yoktur**.
- **Teknoloji:** Vite 8 + TypeScript (framework yok) ve 3B için three.js 0.180.
- **Sayfa yönlendirme:** Yalnızca adresteki `#` ile yapılır (`#katalog`, `#katalog/blackout`, `#teknik`, paylaşım linkleri `#v1-…`). Bu yüzden sunucuda **yönlendirme (rewrite) kuralı gerekmez**.
- **Göreli adresler:** `vite.config.ts` içinde `base: './'` ayarlıdır. Site bir alt alan adının kökünde de, bir alt klasörde de çalışır.
- **Dış bağlantılar:** Sayfa yalnızca YouTube (`youtube-nocookie.com`, `i.ytimg.com`, montaj videoları) ve `mailto:` bağlantısı kullanır. Site İçerik Güvenlik Politikası (CSP) ekleyecekseniz bu iki YouTube alan adına izin verilmelidir.

| | |
|---|---|
| Hedef alan adı | `deneyimstudyo.obaperdesan.com.tr` |
| Kaynak kod | GitHub: `buklecanttaf-oss/obaperdestudyosu` (`main` dalı) — ayrıca bu paketteki `…-kaynak.zip` |
| Derlenmiş site | Bu paketteki `…-site.zip` (`dist/` klasörünün içeriği) |
| Mevcut Vercel projesi | `oba-deneyim-studyosu` (eski bir sürüm canlıda: `oba-deneyim-studyosu.vercel.app`) |

---

## 2. Yerelde çalıştırma ve derleme

Gereken: Node.js **20.19 veya üstü**. `.nvmrc` dosyasında 22 yazar.

```bash
PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm ci   # playwright yalnızca geliştirme betiklerinde kullanılır; tarayıcı indirmesine gerek yok
npm run dev        # http://localhost:5173
npm run typecheck  # isteğe bağlı
npm run build      # çıktı: dist/
npm run preview    # derlenmiş siteyi yerelde dener
```

Derleme sonucu: `dist/` yaklaşık **323 MB**, **1.625 dosya**. En büyük tek dosya 20 MB'ın altındadır. Boyutun büyük kısmı fotoğraflar, kumaş/lamel taramaları ve katalog PDF'leridir. Derleme sırasındaki "chunk 500 kB'tan büyük" uyarısı beklenen bir durumdur, hata değildir.

---

## 3. Yayınlama

### Seçenek A — Vercel + GitHub bağlantısı (önerilen)

Repoda bir `vercel.json` vardır. Vite çerçevesini, `PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm ci` kurulum komutunu, `npm run build` derleme komutunu ve `dist` çıktı klasörünü tanımlar; ayrıca `assets/` için uzun süreli önbellek ayarlar.

1. Vercel'de mevcut `oba-deneyim-studyosu` projesini açın (ya da *Add New → Project* ile yeni bir proje oluşturun).
2. *Settings → Git* bölümünden GitHub reposunu bağlayın; *Production Branch* `main` olmalı.
3. Proje ayarlarında derleme komutu, çıktı klasörü ve kurulum komutu için ek bir şey girmeye gerek yoktur; `vercel.json` bunları zaten tanımlar.
4. `main` dalına yapılan her gönderim otomatik olarak yayınlanır.

**Neden bu yol?** Vercel belgelerine göre (vercel.com/docs/limits, Aralık 2026) **komut satırıyla dosya yükleyerek kurulumda kaynak boyutu sınırı Hobby planda 100 MB, Pro'da 1 GB'tır.** Bu proje 323 MB olduğu için `vercel deploy dist` komutu Hobby planda başarısız olur. Git bağlantısıyla Vercel projeyi kendisi derler; bunun için belgelenmiş bir çıktı boyutu sınırı yoktur, yalnızca derleme süresi en fazla 45 dakikadır (bu projede yaklaşık 1–2 dakika sürüyor).

**Plan konusunda doğrulanması gereken bir nokta:** Vercel'in ücretsiz Hobby planı kullanım şartlarında kişisel kullanım içindir. OBA'nın ticari sitesi için Pro plan gerekebilir. Bunu Vercel'in kullanım şartlarından (vercel.com/legal/terms) teyit edin.

### Seçenek B — Herhangi bir statik barındırma (OBA'nın kendi sunucusu, Netlify, S3/CloudFront vb.)

- `…-site.zip` dosyasını açın ve içeriğini web kök klasörüne yükleyin. İçerikte `index.html` ile `assets/`, `photo/`, `tex/`, `katalog/` gibi klasörler bulunur.
- Sunucunun `.webp`, `.avif`, `.glb`, `.pdf` ve `.json` dosyalarını doğru MIME türüyle sunduğundan emin olun.
- `assets/` içindeki dosya adları içerik özeti (hash) taşıdığı için bu klasöre uzun süreli önbellek verilebilir. Diğer klasörler için kısa önbellek (örneğin 1 gün) önerilir.

---

## 4. Alan adını bağlama (`deneyimstudyo.obaperdesan.com.tr`)

**Vercel ile:**
1. Vercel'de *Project → Settings → Domains* bölümüne gidin ve `deneyimstudyo.obaperdesan.com.tr` adresini ekleyin. Daha önce eklenmişse orada görünür.
2. Vercel'in gösterdiği DNS kaydını alan adının DNS yönetim paneline (Doruk Net) girin:
   - Tür: **CNAME**
   - Ad/Host: **deneyimstudyo**
   - Değer: Vercel'in o ekranda gösterdiği hedef (genelde `cname.vercel-dns.com`; projeye özel farklı bir değer gösterirse onu kullanın)
3. DNS yayıldıktan sonra Vercel SSL sertifikasını kendisi düzenler. Bu genelde dakikalar sürer, en fazla birkaç saat.
4. İsteğe bağlı: eski `oba-deneyim-studyosu.vercel.app` adresinden yeni alan adına yönlendirme.

**Başka bir barındırma ile:** `deneyimstudyo` alt alan adını barındırmanın verdiği adrese CNAME (ya da A kaydı) ile yönlendirin ve SSL sertifikası tanımlayın.

Sitede alan adı **sabit olarak yazılı değildir**. Paylaşım linkleri hangi adreste açılıyorsa o adresi kullanır; alan adı değişince kodda bir şey değiştirmek gerekmez.

---

## 5. Canlıya alındıktan sonra kontrol listesi

- [ ] Ana sayfa (giriş) açılıyor; "Deneyimle" stüdyoya geçiyor
- [ ] Stüdyoda oda değişimi (Salon, Yatak odası, Otel, Ofis, Mutfak, Balkon kapısı, Çatı katı, Kendi odan) ve fotoğraflar yükleniyor
- [ ] Perde türleri (stor, jaluzi, NEOWOOD dahil, dikey, plise) ve renkler değişiyor; 3B görünüm açılıyor; GLB/OBJ iniyor
- [ ] Paylaş linki yeni alan adıyla oluşuyor ve başka bir tarayıcıda aynı görünümü açıyor
- [ ] `#katalog`: 14 katalog görünüyor; bir katalog açılıyor; "PDF indir" çalışıyor (TR ve EN)
- [ ] `#teknik`: "Perdem uyar mı?" adımları ve sonuç sayfası çalışıyor; bir montaj videosu sayfa içinde oynuyor
- [ ] Telefonda (dar ekran) yatay kaydırma olmuyor
- [ ] Koyu tema ve TR/EN dil geçişi çalışıyor

---

## 6. Bilinmesi gerekenler

- **"Veri Yönetimi"** (Teknik Stüdyo → Uzman araçları) yalnızca o tarayıcıda (localStorage) kayıt tutar. Ekipçe ortak düzenleme için sunucu gerekir. Şu an bunun yerine JSON dışa aktarılıp projeye işlenir.
- **İletişim düğmesi** `info@obaperdesan.com.tr` adresine e-posta açar (`src/data/options.ts → CONTACT_EMAIL`).
- **OBA'dan beklenen veriler.** Bunlar gelene kadar sitede "tahmini" ya da "doğrulama bekliyor" olarak işaretlidir:
  - NEOWOOD'da 7 rengin adı (NEO 10, 25, 30, 45, 55, 60, 85) ve toplama tablosu
  - Mekanizma ölçüleri, braket kapasiteleri ve üretim sınırları
  - Teknik Stüdyo → Uzman araçları → **Eksik Teknik Veri** sayfasında tam liste var
- **Veriyi güncelleme:**
  - Ürün, renk ve teknik değerler `src/data/*.json`, `src/data/options.ts` ve `src/tech/library.ts` dosyalarındadır.
  - Katalog PDF'leri ve görselleri betiklerle üretilir; çalıştırırken geliştirme sunucusu açık olmalıdır:
    - `node scripts/make-catalog-covers.mjs`
    - `node scripts/make-catalog-series.mjs`
    - `node scripts/make-catalog-pdfs.mjs`
    - `LANG_CAT=en node scripts/make-catalog-pdfs.mjs`
  - Ayrıntılar `CLAUDE.md` dosyasındadır (bölüm 5.4–5.6).
- **Git dışında tutulan klasörler.** `catalogs/` (OBA'nın kaynak PDF ve fotoğrafları) ve `work/` (ara dosyalar) depoda yoktur. Siteyi çalıştırmak ve yayınlamak için gerekmezler; yalnızca bazı görselleri yeniden üretmek için kullanılırlar.
- **Testler:** `node scripts/tech-tests.mjs` komutu Teknik Stüdyo'nun 10 test senaryosunu çalıştırır (hepsi geçiyor).
