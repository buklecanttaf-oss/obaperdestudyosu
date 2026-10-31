"""Kumaş tarama: iki fotoğraftan doku, geçirgenlik haritası ve ÖLÇÜLMÜŞ açıklık oranı (REALISM.md B3).

Çekim nasıl yapılır: docs/CEKIM_REHBERI.md

Klasördeki dosyalar (aynı tripod, aynı kadraj, aynı pozlama):
  <kod>_front.jpg   önden ışık: numune koyu, mat bir zeminin önünde; kadrajda %18 gri kart da var
  <kod>_back.jpg    arkadan ışık: numune ışık panosunun üstünde
  panel.jpg         aynı pozlamayla boş ışık panosu (oturum başına bir kez; varsa <kod>_panel.jpg önceliklidir)

Kullanım:
  python tools/scan_fabric.py tarama/2026-11-03 --ppi 1200 --card 40,40,200,200
  python tools/scan_fabric.py tarama/2026-11-03 --ppi 1200 --card 40,40,200,200 --apply

  --ppi N      fotoğrafın inç başına piksel sayısı (cetvelden ölçülür: 1 cm kaç piksel × 2.54)
  --card x,y,w,h   önden ışık fotoğrafında gri kartın bulunduğu dikdörtgen (piksel)
  --apply      ölçümleri src/data/measured.json'a yazar (site "tahmini" yerine ölçülen değeri gösterir)

Çıktılar (work/scan/):
  crops/<kod>.jpg        renk düzeltilmiş, 300 dpi'a getirilmiş numune → sonra:
                         python tools/make_textures.py work/scan/crops public
  <kod>_transmission.png geçirgenlik haritası (beyaz = ışık doğrudan geçiyor)
  measured.json          kod başına: açıklık oranı (%), toplam ışık geçirgenliği (%), çözünürlük, tarih

Açıklık oranı nasıl ölçülür: arkadan ışıklı görüntü, boş panoya bölünür (lineer ışıkta). İplik aralarından ışık
doğrudan geçtiği için o pikseller panoyla neredeyse aynı parlaklıktadır (≥ %90). Bu piksellerin oranı = açıklık oranı.
Çözünürlük yetersizse (delikler piksellerden küçükse) değer düşük çıkar: betik 20 px/mm altında uyarır.
"""
import argparse, datetime, json, os, re, sys
import numpy as np
from PIL import Image, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GREY18 = 118.0  # %18 gri kartın sRGB değeri


def lin(a):  # sRGB 0..255 → lineer 0..1
    a = a / 255.0
    return np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)


def load(path):
    im = Image.open(path)
    im = im.convert("RGB")
    return np.asarray(im).astype(np.float32)


def central(a, border=0.08):
    h, w = a.shape[:2]; by, bx = int(h * border), int(w * border)
    return a[by:h - by, bx:w - bx]


def main():
    ap = argparse.ArgumentParser(description="Kumaş tarama: doku + geçirgenlik + ölçülmüş açıklık oranı")
    ap.add_argument("folder"); ap.add_argument("--ppi", type=float, required=True)
    ap.add_argument("--card", type=str, default=None); ap.add_argument("--apply", action="store_true")
    ap.add_argument("--out", default=os.path.join(ROOT, "work", "scan"))
    o = ap.parse_args()
    os.makedirs(os.path.join(o.out, "crops"), exist_ok=True)
    px_mm = o.ppi / 25.4
    if px_mm < 20:
        print(f"UYARI: çözünürlük {px_mm:.1f} px/mm. Açıklık oranı için en az 20 px/mm önerilir; değer düşük çıkabilir.")
    files = sorted(f for f in os.listdir(o.folder) if f.endswith("_front.jpg"))
    if not files:
        sys.exit("Klasörde <kod>_front.jpg bulunamadı.")
    results = {}
    for f in files:
        kod = f[: -len("_front.jpg")]
        back_p = os.path.join(o.folder, kod + "_back.jpg")
        panel_p = os.path.join(o.folder, kod + "_panel.jpg")
        if not os.path.exists(panel_p):
            panel_p = os.path.join(o.folder, "panel.jpg")
        front = load(os.path.join(o.folder, f))

        # 1) renk: gri kart %18 griye eşitlenir (kanal başına kazanç). Kart yoksa düzeltme yapılmaz.
        if o.card:
            x, y, w, h = [int(v) for v in o.card.split(",")]
            m = front[y:y + h, x:x + w].reshape(-1, 3).mean(0)
            front = (front * (GREY18 / np.maximum(m, 1))).clip(0, 255)
        else:
            print(f"{kod}: UYARI gri kart verilmedi (--card); renk düzeltmesi yapılmadı.")

        # 2) numune kırpımı: kenarlardan %8 içeride, 300 dpi'a getirilir (katalog kırpımlarıyla aynı ölçek)
        crop = central(front)
        k = 300.0 / o.ppi
        im = Image.fromarray(crop.astype(np.uint8))
        im = im.resize((max(8, int(im.width * k)), max(8, int(im.height * k))), Image.LANCZOS)
        im.save(os.path.join(o.out, "crops", kod + ".jpg"), quality=92)

        # 3) geçirgenlik: arkadan ışıklı / boş pano, lineer ışıkta
        res = {"kod": kod, "px_per_mm": round(px_mm, 1), "date": datetime.date.today().isoformat(), "method": "scan"}
        if os.path.exists(back_p) and os.path.exists(panel_p):
            back, panel = central(load(back_p)), central(load(panel_p))
            if back.shape != panel.shape:
                sys.exit(f"{kod}: arka ışık ve pano fotoğrafı aynı boyutta olmalı (aynı kadraj).")
            Y = lambda a: 0.2126 * a[..., 0] + 0.7152 * a[..., 1] + 0.0722 * a[..., 2]
            P = Y(lin(panel)); T = np.clip(Y(lin(back)) / np.maximum(P, 1e-4), 0, 1.5)
            if (P > 0.98).mean() > 0.01:
                print(f"{kod}: UYARI pano fotoğrafında patlamış (beyaza doymuş) pikseller var; pozlamayı düşürün.")
            Image.fromarray((np.clip(T, 0, 1) * 255).astype(np.uint8)).save(os.path.join(o.out, kod + "_transmission.png"))
            res["of"] = round(float((T >= 0.9).mean() * 100), 2)          # doğrudan geçen ışık: açıklık oranı
            res["tv"] = round(float(np.clip(T, 0, 1).mean() * 100), 2)    # toplam görünür ışık geçirgenliği
            res["of_range"] = [round(float((T >= 0.95).mean() * 100), 2), round(float((T >= 0.8).mean() * 100), 2)]
            print(f"{kod}: açıklık oranı %{res['of']} (eşik %95–80: %{res['of_range'][0]}–%{res['of_range'][1]}), "
                  f"ışık geçirgenliği %{res['tv']}")
        else:
            print(f"{kod}: arka ışık ({kod}_back.jpg) ya da pano (panel.jpg) yok; yalnızca doku üretildi.")
        results[kod] = res

    with open(os.path.join(o.out, "measured.json"), "w", encoding="utf-8") as fh:
        json.dump(results, fh, ensure_ascii=False, indent=1)
    print(f"{len(results)} numune → {o.out}. Doku için: python tools/make_textures.py {os.path.join(o.out, 'crops')} public")

    if o.apply:
        dst = os.path.join(ROOT, "src", "data", "measured.json")
        cur = json.load(open(dst, encoding="utf-8")) if os.path.exists(dst) else {}
        for kod, r in results.items():
            if "of" in r:
                cur[kod] = {k: r[k] for k in ("of", "tv", "px_per_mm", "date", "method")}
        with open(dst, "w", encoding="utf-8") as fh:
            json.dump(cur, fh, ensure_ascii=False, indent=1)
        print(f"Ölçümler yazıldı → {dst} (site bu kumaşlarda 'tahmini' yerine ölçülen değeri gösterir)")


if __name__ == "__main__":
    main()
