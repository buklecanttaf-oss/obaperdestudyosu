import sys, json
from PIL import Image, ImageStat
S=sys.argv[1]
L5=[(168,265),(273,370),(377,473),(481,578),(585,683)]
T4=[(195,293),(312,410),(429,527),(545,643)]
T5=[(157,255),(263,360),(369,466),(474,572),(581,679)]
T3=[(252,350),(369,467),(487,585)]
R4b=[(211,308),(316,411),(420,516),(524,621)]
LX=(83,471); RX=(513,901)
def rows(r,codes,x=LX): return [(x,r[i],c) for i,c in enumerate(codes)]
pair=lambda a,b:[(LX,(241,338),a),(RX,(241,338),b)]
T={2:rows(T4,['tr27-27400','tr27-27500','tr27-27700','tr27-271000']),
 3:rows(T4,['pt-150','pt-160','pt-170','pt-180']),
 4:rows(T4,['tr8-8160','tr8-8200','tr8-8110','tr8-8140']),
 5:rows(T4,['gaia-7000','gaia-7100','gaia-7200','gaia-7300']),
 6:rows(T5,['tr5-5970','tr5-5920','tr5-5930','tr5-5940','tr5-5980']),
 7:rows(T3,['vt-950','vt-955','vt-970']),
 8:rows(T4,['nr-4120','nr-4130','nr-4140','nr-4160']),
 9:rows(T5,['tr6-6530','tr6-6520','tr6-6540','tr6-6560','tr6-6570']),
 10:rows(T4,['tr3-3071','tr3-3074','tr3-3072','tr3-3073']),
 11:rows(T4,['tulle-1000','tulle-1055','tulle-1038','tulle-1070']),
 12:rows(T4,['tr34-3410','tr34-3420','tr34-3440','tr34-3450']),
 13:rows([(311,409),(428,526)],['vual-8710','vual-8730']),
 14:rows(T3,['pj-10','pj-40','pj-50'])}
D={2:rows(R4b,['zx-6005','zx-6010','zx-6085','zx-6030']),3:pair('zx-6100','zx-6105'),
 4:rows(L5,['ma-801','ma-800','ma-812','ma-822','ma-930']),
 5:rows(L5,['ma-824','ma-826','ma-828','ma-830','ma-851']),
 6:rows(L5,['ma-818','ma-802','ma-804','ma-806','ma-808']),
 7:rows([(283,380),(387,484),(492,589)],['ma-809','ma-810','ma-854']),
 8:rows(L5,['ms-1700','ms-1702','ms-1708','ms-1712','ms-1718']),
 9:rows(L5,['nx-900','nx-902','nx-905','nx-930','nx-932']),10:pair('nx-934','nx-945'),
 11:rows(R4b,['np-9900','np-9905','np-9930','np-9932']),
 12:rows(R4b,['slb-4000','slb-4100','slb-4200','slb-4500']),13:pair('slb-4300','slb-4400')}
out={}
for d,spec in (('pt',T),('pd',D)):
  for p,items in spec.items():
    im=Image.open(f'{S}/{d}/p-{p:02d}.png').convert('RGB'); k=im.size[0]/984
    for (x1,x2),(y1,y2),code in items:
      c=im.crop((int((x1+10)*k),int((y1+7)*k),int((x2-10)*k),int((y2-30)*k)))
      c.save(f'{S}/tex3/{code}.jpg',quality=88); out[code]=[round(v) for v in ImageStat.Stat(c).mean]
json.dump(out,open(f'{S}/rgb3.json','w'),separators=(',',':')); print(len(out))
