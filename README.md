# Oba Işık Stüdyosu

Oba perde kumaşlarını fotogerçekçi bir odada; saat, cephe yönü, mevsim, mekanizma ve zincir seçenekleriyle
deneyimleten etkileşimli ışık simülatörü (konsept prototip).

## Çalıştırma

Bir kez: [Node.js](https://nodejs.org) (LTS) kurulu olmalı. Proje klasöründe Terminal'de:

```
npm install        # ilk seferde: gerekli araçları indirir
npm run dev        # simülatörü açar → http://localhost:5173
```

Durdurmak için Terminal'de `Ctrl + C`. `index.html`'i çift tıklayarak açmak çalışmaz.

Canlıya alınacak sürüm: `npm run build` → `dist/` klasörü (olduğu gibi bir web sunucusuna yüklenir).

## Klasörler

- `src/` — simülatörün kodu (veri: `src/data/`, metinler: `src/i18n/`, çizim: `src/render/`, ürün tipleri: `src/products/`)
- `src/data/fabrics.json` — kumaş serileri ve teknik değerler; `src/data/categories.json` — kumaş grupları
- `public/photo/` — oda ve dış cephe fotoğrafları; `public/tex/`, `public/tilehi/` — kumaş dokuları (201 kumaş)
- `reference/index.html` — taşıma öncesi tek dosyalık prototip (karşılaştırma için)
- `scripts/snapshots.mjs` — önce/sonra ekran görüntüsü karşılaştırması (`npm run snapshots`)
- `tools/` — yeni katalog eklemek için doku üretim ve kontrol betikleri

Ayrıntılı teknik rehber ve yol haritası: **CLAUDE.md**

## Doku betikleri için gereken

Python 3, `pip install pillow numpy playwright`, `python -m playwright install chromium`,
PDF kırpma için `pdftoppm` (Poppler).
