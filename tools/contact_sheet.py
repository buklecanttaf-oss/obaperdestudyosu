"""Tüm kumaşları sahnede çizip ürün grubu başına bir kontrol sayfası üretir (doku/ölçek/moiré kontrolü).

Önce yerel sunucuyu başlatın:  npx serve .   (veya: python -m http.server 8000)
Sonra:  pip install playwright pillow && python -m playwright install chromium
        python tools/contact_sheet.py http://localhost:8000 work/check
"""
import asyncio, base64, os, sys
from PIL import Image, ImageDraw
from playwright.async_api import async_playwright

URL, OUT = sys.argv[1], sys.argv[2]
os.makedirs(f"{OUT}/all", exist_ok=True)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={"width": 1500, "height": 1100}, device_scale_factor=2)
        await pg.goto(URL); await pg.wait_for_function("ready===true", timeout=20000)
        await pg.evaluate("state.blind=0.9;state.hour=14;render()")
        ids = await pg.evaluate("SERIES.flatMap((s,si)=>s.colors.map((c,ci)=>[si,ci,c.id,s.cat]))")
        for si, ci, cid, cat in ids:
            await pg.evaluate(f"state.sel.A={{series:{si},color:{ci}}};render()")
            await pg.wait_for_function(f"patCache['{cid}']!==undefined", timeout=8000)
            await pg.evaluate("render()")
            data = await pg.evaluate("""(()=>{const k=cv.width/W;const c=document.createElement('canvas');c.width=360;c.height=240;
              c.getContext('2d').drawImage(cv,640*k,380*k,600*k,400*k,0,0,360,240);return c.toDataURL('image/jpeg',0.85);})()""")
            open(f"{OUT}/all/{cat}_{cid}.jpg", "wb").write(base64.b64decode(data.split(",")[1]))
        await b.close()
    for cat in sorted({f.split("_")[0] for f in os.listdir(f"{OUT}/all")}):
        fs = sorted(f for f in os.listdir(f"{OUT}/all") if f.startswith(cat + "_"))
        cols, w, h = 10, 180, 120; rows = (len(fs) + cols - 1) // cols
        o = Image.new("RGB", (cols * (w + 4), rows * (h + 16)), "white"); d = ImageDraw.Draw(o)
        for i, f in enumerate(fs):
            x, y = (i % cols) * (w + 4), (i // cols) * (h + 16)
            o.paste(Image.open(f"{OUT}/all/{f}").resize((w, h)), (x, y + 14)); d.text((x, y), f[len(cat) + 1 : -4], fill="black")
        o.save(f"{OUT}/sheet_{cat}.png"); print(cat, len(fs))

asyncio.run(main())
