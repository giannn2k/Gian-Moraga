import sys; from PIL import Image
# crop.py src x y w h zoom out
s,x,y,w,h,z,o=sys.argv[1],*map(int,sys.argv[2:7]),sys.argv[7]
Image.open(s).crop((x,y,x+w,y+h)).resize((w*z,h*z),Image.NEAREST).save(o)
