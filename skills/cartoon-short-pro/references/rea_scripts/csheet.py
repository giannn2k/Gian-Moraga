import sys,glob
from PIL import Image,ImageDraw
d,start,end,step,cols,out=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),int(sys.argv[4]),int(sys.argv[5]),sys.argv[6]
w=int(sys.argv[7]) if len(sys.argv)>7 else 144
idx=list(range(start,end+1,step)); h=int(w*1024/576)
rows=(len(idx)+cols-1)//cols; S=Image.new('RGB',(cols*w,rows*(h+14)),'white'); D=ImageDraw.Draw(S)
for k,i in enumerate(idx):
    try: im=Image.open(f'{d}/f{i:04d}.jpg').resize((w,h))
    except: continue
    x,y=(k%cols)*w,(k//cols)*(h+14); S.paste(im,(x,y+14)); D.text((x+2,y+1),f'{i-1} {(i-1)/30:.2f}s',fill='black')
S.save(out,quality=85)
