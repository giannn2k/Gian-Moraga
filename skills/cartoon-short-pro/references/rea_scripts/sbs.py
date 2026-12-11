import sys; from PIL import Image,ImageDraw
# sbs.py out H refimg x y w h ourimg x y w h
out,H=sys.argv[1],int(sys.argv[2])
bx=lambda v:(v[0],v[1],v[0]+v[2],v[1]+v[3])
a=Image.open(sys.argv[3]).crop(bx(list(map(int,sys.argv[4:8])))); b=Image.open(sys.argv[8]).crop(bx(list(map(int,sys.argv[9:13]))))
a=a.resize((int(a.width*H/a.height),H),Image.LANCZOS); b=b.resize((int(b.width*H/b.height),H),Image.LANCZOS)
S=Image.new('RGB',(a.width+b.width+10,H+24),'white'); S.paste(a,(0,24)); S.paste(b,(a.width+10,24))
D=ImageDraw.Draw(S); D.text((4,4),'REF '+sys.argv[3].split('/')[-1],fill='black'); D.text((a.width+14,4),'OURS '+sys.argv[8].split('/')[-1],fill='black'); S.save(out,quality=90)
