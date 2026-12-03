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

---

> **Önemli:** Sitedeki `index.html` dosyasına bilgisayarda çift tıklayarak (`file://`) açmak işe yaramaz. Tarayıcılar bu şekilde açılan dosyalarda sitenin JavaScript modüllerini ve fotoğraflarını yüklemeyi engeller; sayfa "Fotoğraflar yükleniyor…" yazısında kalır. Site bir web sunucusundan açılmalıdır (canlı sunucu ya da aşağıdaki `npm run preview`).

## 2. Yerelde çalıştırma ve derleme

Gereken: Node.js **20.19 veya üstü**. `.nvmrc` dosyasında 22 yazar.

```bash
PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm ci   # playwright yalnızca geliştirme betiklerinde; tarayıcı indirmesine gerek yok
npm run dev        # http://localhost:5173
npm run typecheck  # isteğe bağlı
npm run build      # çıktı: dist/
npm run preview    # derlenmiş siteyi yerelde dener
```

Derleme sonucu: `dist/` yaklaşık **323 MB**, **1.625 dosya**. En büyük tek dosya 20 MB'ın altındadır. Boyutun büyük kısmı fotoğraflar, kumaş/lamel taramaları ve katalog PDF'leridir. Derleme sırasındaki "chunk 500 kB'tan büyük" uyarısı beklenen bir durumdur, hata değildir.

---

## 3. Yayınlama (statik barındırma)

Site yalnızca dosyalardan oluşur. Yayınlamak, derlenmiş dosyaları alan adının web kök klasörüne kopyalamaktan ibarettir. PHP, Node.js ya da veritabanı gerekmez.

### Adımlar

1. Paketteki `OBA-Deneyim-Studyosu-site.zip` dosyasını açın (ya da kaynak koddan `npm run build` çalıştırıp `dist/` klasörünü kullanın).
2. İçindeki **her şeyi** (`index.html`, `.htaccess`, `assets/`, `photo/`, `tex/`, `thumb/`, `tilehi/`, `katalog/`, `intro/`, `life/`…) alt alan adının kök klasörüne yükleyin.
   - **cPanel / Plesk:** önce *Alt alan adları (Subdomains)* bölümünden `deneyimstudyo` alt alan adını oluşturun; panel bunun için bir klasör açar (örneğin `public_html/deneyimstudyo`). Dosyaları *Dosya Yöneticisi* ile zip olarak yükleyip orada açmak, FTP ile tek tek göndermekten çok daha hızlıdır (1.600'ü aşkın dosya, ≈ 323 MB).
   - **FTP/SFTP:** klasör yapısını koruyarak yükleyin.
3. **Disk kotası:** sitenin ≈ 330 MB yer kapladığını hesaba katın.
4. `.htaccess` dosyası gizli dosyadır (adı noktayla başlar). Bazı FTP programları ve dosya yöneticileri onu göstermez ya da atlar; yüklendiğinden emin olun.

### Sunucu ayarları

**Apache (cPanel/Plesk'in çoğu):** Pakette hazır bir `.htaccess` vardır. Yapılması gereken başka bir şey yoktur. Dosya şunları ayarlar:
- `.avif`, `.webp`, `.glb` gibi dosya türlerini tanıtır,
- metin dosyalarını sıkıştırır,
- önbelleği ayarlar,
- SSL kurulduktan sonra açılabilecek isteğe bağlı bir http→https yönlendirmesi içerir.

**Nginx:** `.htaccess` dosyası okunmaz; karşılığı şudur:

```nginx
server {
    server_name deneyimstudyo.obaperdesan.com.tr;
    root /var/www/deneyimstudyo;          # site.zip içeriğinin bulunduğu klasör
    index index.html;
    types { image/avif avif; image/webp webp; model/gltf-binary glb; }   # mime.types'ta yoksa
    gzip on; gzip_types text/css application/javascript application/json image/svg+xml;
    location ~* \.(js|css)$ { add_header Cache-Control "public, max-age=31536000, immutable"; }
    location ~* \.(webp|avif|jpg|jpeg|png|pdf|glb|json)$ { add_header Cache-Control "public, max-age=604800"; }
    location = /index.html { add_header Cache-Control "no-cache"; }
}
```

**IIS (Windows sunucu):** `.avif`, `.webp` ve `.glb` için *MIME Types* bölümünde tür tanımı ekleyin; aksi halde bu dosyalar 404 verir:
- `.avif` → `image/avif`
- `.webp` → `image/webp`
- `.glb` → `model/gltf-binary`

Herhangi bir sunucuda **yönlendirme (rewrite) kuralı gerekmez**. Sayfalar adresteki `#` ile çalışır (`#katalog`, `#teknik`).

### Güncelleme

Yeni bir sürümde `npm run build` ile `dist/` üretilir ve içeriği aynı klasöre yeniden yüklenir. Eski dosyaları silip yenilerini koymak en temizidir. `assets/` içindeki eski dosyalar kalsa da zarar vermez.

---

### Seçenek: GitHub Pages (sunucu gerekmez)

Kaynak kod zaten GitHub'da (`buklecanttaf-oss/obaperdestudyosu`). GitHub Pages siteyi oradan derleyip ücretsiz yayınlayabilir. Projede bunun için hazır bir iş akışı vardır: `.github/workflows/pages.yml`. Bu iş akışı **yalnızca elle başlatılır**; kendiliğinden yayın yapmaz.

1. **Erişim:** Repo şu an proje sahibinin kişisel GitHub hesabında. Yazılımcıya erişim vermenin iki yolu var:
   - repoyu OBA'nın GitHub organizasyonuna aktarmak (önerilen),
   - yazılımcıyı *Settings → Collaborators* bölümünden eklemek.
2. **Pages'i açma:** *Settings → Pages → Build and deployment → Source:* **GitHub Actions**.
3. **İlk yayın:** *Actions → "GitHub Pages yayını" → Run workflow*. Yaklaşık 2–3 dakika sürer. Her gönderimde otomatik yayın isteniyorsa iş akışı dosyasındaki `on:` altına `push: { branches: [main] }` eklenebilir.
4. **Alan adı:** *Settings → Pages → Custom domain* alanına `deneyimstudyo.obaperdesan.com.tr` yazın, ardından DNS'e (Doruk Net paneli) kaydı girin:
   - Tür: **CNAME**
   - Ad/Host: **deneyimstudyo**
   - Değer: **`<hesap-adı>.github.io`**. Repo hangi hesap ya da organizasyondaysa onun adı gelir; örneğin şu anki hesapla `buklecanttaf-oss.github.io`. Repo adı bu değere **eklenmez**.
   - GitHub, ayarlarda görünen `*.pages.github.io` adresine yönlendirme yapılmamasını açıkça belirtir.
5. **SSL:** Aynı sayfada **Enforce HTTPS** kutusunu işaretleyin. Bu seçeneğin açılması 24 saati bulabilir.

**Sınırlar** (docs.github.com, *GitHub Pages limits*, Aralık 2026):
- yayınlanan site en fazla 1 GB (bu site ≈ 323 MB),
- ayda 100 GB esnek trafik sınırı,
- yayın en fazla 10 dakika sürebilir.

`.htaccess` dosyası GitHub Pages'te kullanılmaz; dosya türleri ve SSL GitHub tarafından ayarlanır.

**Kullanım koşulu (OBA değerlendirmeli):** GitHub Pages; çevrimiçi bir işi yürütmek, e-ticaret ya da ağırlıklı olarak ticari işlem yapan siteler için ücretsiz barındırma olarak kullanılamaz. Bu site satış ya da ödeme almayan bir tanıtım ve deneyim sitesidir; yine de bu koşulun OBA tarafından değerlendirilmesi önerilir. Trafik çok yüksek olursa ayrıca kendi sunucunuz da düşünülebilir.

---

## 4. Alan adını bağlama (`deneyimstudyo.obaperdesan.com.tr`)

1. **DNS:** alan adının DNS yönetiminde (Doruk Net paneli) `deneyimstudyo` için bir kayıt girin:
   - site, ana sitenin barındığı sunucudaysa: **A** kaydı → sunucunun IP adresi; ya da **CNAME** → `obaperdesan.com.tr`
   - site başka bir sunucudaysa: **A** kaydı → o sunucunun IP adresi
   - (cPanel alt alan adını oluştururken bu kaydı çoğu zaman kendisi ekler.)
2. **SSL:** alan adı sunucuya ulaştıktan sonra sertifikayı kurun: cPanel *AutoSSL* / *Let's Encrypt*, Plesk *SSL It!* ya da sunucuda `certbot`. Sonra `.htaccess` içindeki http→https satırlarının başındaki `#` işaretini kaldırın.
3. DNS değişikliğinin yayılması birkaç dakika ile birkaç saat sürebilir.

Sitede alan adı **sabit olarak yazılı değildir**. Paylaşım linkleri hangi adreste açılıyorsa o adresi kullanır; kodda bir şey değiştirmek gerekmez.

**Eski deneme sürümü:** Projenin eski bir sürümü hâlâ `oba-deneyim-studyosu.vercel.app` adresinde yayında (proje sahibinin hesabında). Yeni site yayına girince bu kaldırılabilir; karar proje sahibinindir.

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
