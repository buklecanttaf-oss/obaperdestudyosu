"""Katalog PDF'inden numune şeritlerini kırpar.

Kullanım:
  python tools/crop_swatches.py catalogs/plise.pdf specs/plise.json work/crops

specs/plise.json örneği (koordinatlar 984 px genişliğe ölçeklenmiş sayfa üzerinde, Oba katalog
şablonu için sol kolon x=83..471, sağ kolon x=513..901):
  {"pages": {"2": [[83,471, 168,265, "pl-1000"], [83,471, 273,370, "pl-1010"]]}}

Her kırpım 300 dpi'dır; etiket şeridi (alttan 30 px) ve kenar payları otomatik çıkarılır.
Çıktı: work/crops/<kod>.jpg ve work/crops/rgb.json (ortalama renkler).
"""
import json, os, subprocess, sys, tempfile
from PIL import Image, ImageStat

pdf, spec_path, out = sys.argv[1], sys.argv[2], sys.argv[3]
os.makedirs(out, exist_ok=True)
spec = json.load(open(spec_path))
rgb = {}
with tempfile.TemporaryDirectory() as tmp:
    for page, items in spec["pages"].items():
        p = int(page)
        subprocess.run(["pdftoppm", "-r", "300", "-png", "-f", str(p), "-l", str(p), "-singlefile", pdf, f"{tmp}/p"], check=True)
        im = Image.open(f"{tmp}/p.png").convert("RGB"); k = im.size[0] / 984
        for x1, x2, y1, y2, code in items:
            c = im.crop((int((x1 + 10) * k), int((y1 + 7) * k), int((x2 - 10) * k), int((y2 - 30) * k)))
            c.save(f"{out}/{code}.jpg", quality=88)
            rgb[code] = [round(v) for v in ImageStat.Stat(c).mean]
json.dump(rgb, open(f"{out}/rgb.json", "w"), separators=(",", ":"))
print(len(rgb), "numune kırpıldı")
