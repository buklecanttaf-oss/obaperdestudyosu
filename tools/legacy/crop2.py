import sys, json
from PIL import Image, ImageStat
S=sys.argv[1]
L5=[(168,265),(273,370),(377,473),(481,578),(585,683)]
R4=[(208,305),(316,410),(420,516),(524,621)]
R4b=[(211,308),(316,411),(420,516),(524,621)]
LX=(83,471); RX=(513,901)
def rows(r,codes,x=LX): return [(x,r[i],c) for i,c in enumerate(codes)]
spec={
 2:rows(R4,['ymp-4000','ymp-4200','ymp-4300','ymp-4400']),
 3:rows([(277,374),(381,477),(485,582)],['ymx-3000','ymx-3200','ymx-3300']),
 4:rows(L5,['bn-2600','bn-2610','bn-2630','bn-2640','bn-2690']),
 5:[(LX,(241,338),'bn-2680'),(RX,(241,338),'bn-2685')],
 6:rows(L5,['polka-245','polka-250','polka-260','polka-270','polka-280']),
 7:rows(L5,['vera-1550','vera-1555','vera-1560','vera-1565','vera-1570']),
 8:rows(R4b,['noc-018','noc-100','noc-517','noc-442']),
 9:[(LX,(241,338),'noc-443'),(RX,(241,338),'noc-715')],
 10:rows(L5,['bt-7005','bt-7100','bt-7020','bt-7030','bt-7130']),
 11:rows(L5,['bu-1000','bu-1025','bu-1050','bu-1250','bu-1065']),
 12:rows(L5,['bu-1100','bu-1350','bu-1450','bu-1150','bu-1700']),
 13:rows(L5,['bm-7000','bm-7001','bm-7005','bm-7020','bm-7040']),
 14:rows(R4b,['bm-7095','bm-7100','bm-7035','bm-7130']),
}
out={}
for p,items in spec.items():
  im=Image.open(f'{S}/pages2/p-{p:02d}.png').convert('RGB'); k=im.size[0]/984
  for (x1,x2),(y1,y2),code in items:
    c=im.crop((int((x1+10)*k),int((y1+7)*k),int((x2-10)*k),int((y2-30)*k)))
    c.save(f'{S}/tex2/{code}.jpg',quality=88)
    out[code]=[round(v) for v in ImageStat.Stat(c).mean]
json.dump(out,open(f'{S}/rgb2.json','w'),separators=(',',':'))
print(len(out))
