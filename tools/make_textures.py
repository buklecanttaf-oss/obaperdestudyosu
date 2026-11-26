"""300 dpi numune kırpımlarından sitenin kullandığı iki doku dosyasını üretir.

Kullanım:
  python tools/make_textures.py work/crops public

  public/tex/<kod>.jpg     panel küçük resmi, yakın çekim (loupe), büyüteç ve desenli tüller için
                    (300 dpi kırpımın %80'i)
  public/tilehi/<kod>.jpg  sahnede kullanılan dikişsiz karo: numunenin TAM genişliği, büyütme yok,
                    ışık düzensizliği temizlenmiş, 4 sıra rastgele kaydırılarak istiflenmiş
                    (tekrar fark edilmesin diye). src/render/fabric.ts'de TILEK=0.28 bu ölçeğe göredir.

Kural: karoyu asla küçük kare bir kesitten üretip büyütmeyin; düzensiz dokularda (Vera, Polka, JS)
birkaç santimde bir tekrar eden yapay desen oluşur.
"""
import os, sys
import numpy as np
from PIL import Image, ImageFilter

src, root = sys.argv[1], sys.argv[2]
os.makedirs(f"{root}/tex", exist_ok=True); os.makedirs(f"{root}/tilehi", exist_ok=True)
K = 0.8
rng = np.random.default_rng(7)

def flat(a):
    low = np.asarray(Image.fromarray(a.clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(45))).astype(np.float32)
    return a / np.maximum(low, 1) * a.reshape(-1, 3).mean(0)

n = 0
for f in sorted(os.listdir(src)):
    if not f.endswith(".jpg"):
        continue
    im = Image.open(f"{src}/{f}").convert("RGB"); w, h = im.size
    im.resize((int(w * K), int(h * K)), Image.LANCZOS).save(f"{root}/tex/{f}", quality=84, optimize=True)
    im = im.crop((6, 6, w - 6, h - 6)); im = im.resize((int(im.width * K), int(im.height * K)), Image.LANCZOS)
    a = flat(np.asarray(im).astype(np.float32)); h, w, _ = a.shape
    bw = w // 6; t = np.linspace(0, 1, bw)[None, :, None]
    a2 = a[:, : w - bw].copy(); a2[:, :bw] = a[:, w - bw :] * (1 - t) + a[:, :bw] * t; a = a2; w = a.shape[1]
    # catalogue strips are short: 4 shifted rows hide the repeat. A square scan (Oba's 10 × 10 cm scans) already is
    # tall enough: 2 rows, so the tile is not 3× taller than it needs to be
    rows = [np.roll(a, int(rng.integers(0, w)), axis=1) for _ in range(4 if h < w / 2 else 2)]
    ov = h // 4; T = rows[0]
    for r in rows[1:] + [rows[0]]:
        tt = np.linspace(0, 1, ov)[:, None, None]
        T = np.concatenate([T[:-ov], T[-ov:] * (1 - tt) + r[:ov] * tt, r[ov:]], axis=0)
    T = T[ov:]; T = T[: T.shape[0] - (h - ov)]
    m = T.reshape(-1, 3).mean(0); T = ((T - m) * 1.08 + m).clip(0, 255).astype(np.uint8)
    Image.fromarray(T).save(f"{root}/tilehi/{f}", quality=84, optimize=True); n += 1
print(n, "doku üretildi")
