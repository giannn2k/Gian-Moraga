import sys,cv2,numpy as np
# head.py img x0 y0 x1 y1 : analyse the white head blob in the box
im=cv2.imread(sys.argv[1]); x0,y0,x1,y1=map(int,sys.argv[2:6])
roi=im[y0:y1,x0:x1]; hsv=cv2.cvtColor(roi,cv2.COLOR_BGR2HSV); Y=cv2.cvtColor(roi,cv2.COLOR_BGR2GRAY).astype(float)
col=np.array(sys.argv[6].split(','),int) if len(sys.argv)>6 else None
if col is None: m=((hsv[...,2]>200)&(hsv[...,1]<45)).astype(np.uint8)
else: m=(np.abs(roi.astype(int)-col[::-1]).sum(2)<70).astype(np.uint8)
m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((9,9),np.uint8))
n,lab,st,cen=cv2.connectedComponentsWithStats(m); k=1+np.argmax(st[1:,4])
b=(lab==k).astype(np.uint8)
# fill holes (eyes etc)
cs,_=cv2.findContours(b,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE); c=max(cs,key=cv2.contourArea)
f=np.zeros_like(b); cv2.drawContours(f,[c],-1,1,-1)
ys,xs=np.nonzero(f); W=xs.max()-xs.min()+1; H=ys.max()-ys.min()+1
rows=[(r, f[ys.min()+int(r*(H-1))].sum()/W) for r in (0.1,0.2,0.3,0.4,0.5,0.6,0.7,0.8,0.9)]
widest=np.argmax(f.sum(1)[ys.min():ys.max()+1])/H
# outline thickness along normals
cx,cy=xs.mean(),ys.mean(); th=[];cols=[]
for p in c[::4,0]:
    v=np.array([p[0]-cx,p[1]-cy],float); v/=np.linalg.norm(v)+1e-9
    prof=[];pts=[]
    for t in range(1,20):
        q=(p+v*t).round().astype(int)
        if not(0<=q[0]<roi.shape[1] and 0<=q[1]<roi.shape[0]): break
        prof.append(Y[q[1],q[0]]);pts.append(q)
    prof=np.array(prof)
    if len(prof)<10: continue
    d=prof<0.5*(prof.max()+prof[:2].min()) if False else prof<80
    if not d[:4].any(): continue
    s=np.argmax(d); e=s+np.argmin(d[s:]) if (~d[s:]).any() else None
    if e is None or e-s>14: continue
    th.append(e-s); cols.extend([roi[pt[1],pt[0]] for pt in pts[s:e]])
th=np.array(th); cc=np.median(np.array(cols),0)[::-1] if cols else None
face=np.median(roi[f.astype(bool)&(hsv[...,2]>200)],0)[::-1]
print(f"{sys.argv[1]} W={W} H={H} H/W={H/W:.2f} widest@{widest:.2f} rows={[round(w,2) for _,w in rows]} outline median={np.median(th) if len(th) else -1} p25/p75={np.percentile(th,25) if len(th) else -1}/{np.percentile(th,75) if len(th) else -1} n={len(th)} ol/H={np.median(th)/H if len(th) else 0:.3f} ink_rgb={cc} face_rgb={face}")
cv2.imwrite(sys.argv[1].replace('/','_').replace('.jpg','')+'_mask.png',f*255)
