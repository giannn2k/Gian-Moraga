import sys,numpy as np; from PIL import Image
# runs.py img axis(row|col) idx a b thr : list dark runs (luma<thr) along a line
im=np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(float)
ax,idx,a,b,thr=sys.argv[2],int(sys.argv[3]),int(sys.argv[4]),int(sys.argv[5]),float(sys.argv[6])
line=im[idx,a:b] if ax=='row' else im[a:b,idx]
Y=line@[.2126,.7152,.0722]
runs=[];s=None
for i,y in enumerate(Y):
    if y<thr and s is None: s=i
    if y>=thr and s is not None: runs.append((a+s,i-s,line[s:i].mean(0).astype(int).tolist(),int(Y[s:i].min())));s=None
print(runs)
