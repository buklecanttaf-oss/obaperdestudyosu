import sys, json
from PIL import Image, ImageStat
S=sys.argv[1]
L5=[(168,265),(273,370),(377,473),(481,578),(585,683)]
LX=(85,471); LXa=(77,461); RX=(515,901)
spec={
 2:[(LXa,L5[i],c) for i,c in enumerate(['luna-610','luna-620','luna-630','luna-650','luna-660'])],
 3:[(LXa,L5[i+1],c) for i,c in enumerate(['luna-670','luna-680','luna-690'])],
 4:[(LX,L5[i],c) for i,c in enumerate(['niguel-5270','niguel-5570','niguel-5670','niguel-5760','niguel-5770'])],
 5:[(LX,r,c) for r,c in zip([(216,315),(321,418),(425,522),(528,625)],['niguel-8110','niguel-8150','niguel-8250','niguel-8570'])],
 6:[(LX,L5[i],c) for i,c in enumerate(['leon-7110','leon-7120','leon-7150','leon-7570','leon-7670'])],
 7:[(LX,(214,311),'leon-7750'),(RX,(214,311),'leon-7770')],
 8:[(LX,L5[i],c) for i,c in enumerate(['moon-1000','moon-1060','moon-1106','moon-7106','moon-8106'])],
 9:[(LX,L5[i],c) for i,c in enumerate(['cosmo-6110','cosmo-6210','cosmo-6170','cosmo-6270','cosmo-6470'])]+[(RX,(168,265),'cosmo-6450')],
 10:[(LXa,L5[i],c) for i,c in enumerate(['js-8000','js-8100','js-8200','js-8300','js-8400'])],
 11:[(LXa,r,c) for r,c in zip([(210,308),(315,411),(418,515),(521,619)],['ys-9600','ys-9100','ys-9300','ys-9400'])],
 12:[(LX,L5[i],c) for i,c in enumerate(['ns-1000','ns-1100','ns-1200','ns-1300','ns-1400'])],
 13:[(LX,(241,338),'ns-1500'),(RX,(241,338),'ns-1600')],
}
k=2953/984
out={}
for p,items in spec.items():
  im=Image.open(f'{S}/pages/p-{p:02d}.png').convert('RGB')
  for (x1,x2),(y1,y2),code in items:
    box=(int((x1+8)*k),int((y1+6)*k),int((x2-8)*k),int((y2-30)*k))
    c=im.crop(box)
    c.save(f'{S}/tex/{code}.jpg',quality=86)
    st=ImageStat.Stat(c); m=[round(v) for v in st.mean]
    out[code]={'rgb':m,'size':c.size,'std':round(sum(st.stddev)/3,1)}
json.dump(out,open(f'{S}/tex/meta.json','w'),indent=0)
print(len(out))
for k2,v in out.items(): print(k2,v)
