# Oba Işık Stüdyosu

Oba perde kumaşlarını fotogerçekçi bir odada; saat, cephe yönü, mevsim, mekanizma ve zincir seçenekleriyle
deneyimleten etkileşimli ışık simülatörü (konsept prototip).

## Çalıştırma

Sayfayı doğrudan çift tıklayarak açmayın (tarayıcı güvenliği bazı ışık hesaplarını engeller).
Yerel sunucuyla açın:

- VS Code'da **Live Server** eklentisini kurun → `index.html` üzerinde sağ tık → "Open with Live Server", ya da
- terminalde proje klasöründe: `npx serve .` veya `python -m http.server 8000` → http://localhost:8000

## Klasörler

- `index.html` — simülatörün tamamı
- `photo/` — oda ve dış cephe fotoğrafları
- `tex/`, `tilehi/` — kumaş dokuları (201 kumaş)
- `tools/` — yeni katalog eklemek için doku üretim ve kontrol betikleri

Ayrıntılı teknik rehber ve yol haritası: **CLAUDE.md**

## Doku betikleri için gereken

Python 3, `pip install pillow numpy playwright`, `python -m playwright install chromium`,
PDF kırpma için `pdftoppm` (Poppler).
