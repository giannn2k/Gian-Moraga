# allstats.py DIR [content_end_s] -> DIR/data/summary.json ; needs DIR/f, DIR/data/motion.json, a16k.wav
import sys,json,glob,os,cv2,numpy as np
from sklearn.cluster import KMeans
from scipy.ndimage import binary_dilation
D=sys.argv[1]; fs=sorted(glob.glob(D+'/f/f*.jpg')); N=len(fs)
M=json.load(open(D+'/data/motion.json'))[1:]
d=np.array([r['diff'] for r in M]); hc=np.array([r.get('hc',1) for r in M]); inl=np.array([r.get('inl',0) for r in M])
# end card: detect TikTok end card = dark frames with low std at the tail
def isend(i):
    g=cv2.cvtColor(cv2.imread(fs[i]),cv2.COLOR_BGR2GRAY); return g.mean()<40 and g.std()<35
end=N
while end>1 and isend(end-1): end-=1
if len(sys.argv)>2: end=int(float(sys.argv[2])*30)
d=d[:end-1]; hc=hc[:end-1]; inl=inl[:end-1]; Mc=M[:end-1]
hard=[i+1 for i in range(len(d)) if hc[i]<0.6 and d[i]>20 and inl[i]<25]
# merge hard cuts within 3 frames
hc2=[];
for h in hard:
    if not hc2 or h-hc2[-1]>3: hc2.append(h)
# dissolve: runs of >=4 frames with hist corr dips <0.85 and moderate diff, not hard
soft=[]; run=0
for i in range(len(d)):
    if hc[i]<0.85 and 3<d[i]<20: run+=1
    else:
        if run>=4: soft.append(i-run+1)
        run=0
R=[r for r in Mc if r['inl']>=20 and abs(r['zoom'])<30]
sp=np.array([np.hypot(r['dx'],r['dy']) for r in R]); z=np.array([r['zoom'] for r in R])
cam=dict(static=float(((sp<0.5)&(np.abs(z)<0.15)).mean()),push=float((z>0.15).mean()),pull=float((z<-0.15).mean()),
    pan=float(((sp>=0.5)&(np.abs(z)<0.15)).mean()),speed_p50=float(np.median(sp)),speed_p90=float(np.percentile(sp,90)),speed_p99=float(np.percentile(sp,99)),
    push_p50=float(np.median(z[z>0.15])) if (z>0.15).any() else 0,frozen=float((d<1.5).mean()),diff_med=float(np.median(d)))
# look stats
L=[];pals=[]; ol=[]; subs=[]
for i in range(0,end,15):
    im=cv2.imread(fs[i]); H,W=im.shape[:2]
    mask=np.ones((H,W),bool); mask[int(.62*H):int(.80*H)]=False; mask[int(.74*H):int(.86*H),int(.82*W):]=False; mask[int(.46*H):int(.56*H),:int(.18*W)]=False
    lab=cv2.cvtColor(im,cv2.COLOR_BGR2LAB).astype(float); Ls=lab[...,0]*100/255; a=lab[...,1]-128; b=lab[...,2]-128; C=np.hypot(a,b)
    g=cv2.cvtColor(im,cv2.COLOR_BGR2GRAY); Y=g/255.
    can=cv2.Canny(g,50,150)>0; lap=cv2.Laplacian(g,cv2.CV_64F)
    sh=(Ls<30)&mask
    L.append(dict(Yp5=np.percentile(Y[mask],5),Yp50=np.percentile(Y[mask],50),Yp95=np.percentile(Y[mask],95),Ystd=Y[mask].std(),Cmean=C[mask].mean(),Cp90=np.percentile(C[mask],90),
        edge=can[mask].mean()*100,lap=lap[mask].var(),sha=a[sh].mean() if sh.sum()>200 else np.nan,shb=b[sh].mean() if sh.sum()>200 else np.nan))
    if i%45==0:
        px=im[mask][::25][:,::-1].astype(float); pals.append(px)
    # white heads: outline measure
    hsv=cv2.cvtColor(im,cv2.COLOR_BGR2HSV); wm=((hsv[...,2]>225)&(hsv[...,1]<40)).astype(np.uint8); wm[int(.62*H):int(.80*H)]=0
    n,lb,st,cen=cv2.connectedComponentsWithStats(wm)
    for k in range(1,n):
        x,y,w,h,ar=st[k]
        if w<40 or h<30 or ar<0.6*w*h*0.785 or w>0.9*W or h>1.3*w or w>1.6*h: continue
        cy=int(cen[k][1]); row=g[cy]; xl=x
        run=0; j=xl-1
        while j>0 and row[j]<100 and run<40: run+=1; j-=1
        if 1<=run<40 and row[max(j,0)]>row[xl-1]+30: ol.append((w,run))
    # subtitles: white glyph pixels adjacent to dark stroke, within band .55-.88
    band=im[int(.55*H):int(.88*H)].astype(int); wh=band.min(2)>235; yl=(band[...,2]>220)&(band[...,1]>170)&(band[...,0]<90)
    m=(wh|yl)&binary_dilation(band.max(2)<50,iterations=3)
    if m.sum()>150:
        ys,xs=np.nonzero(m); rows=np.nonzero(m.sum(1)>2)[0]
        subs.append(dict(y0=(rows.min()+int(.55*H))/H,y1=(rows.max()+int(.55*H))/H,w=(xs.max()-xs.min())/W,yellow=int(yl.sum()>50)))
Lk={k:float(np.nanmedian([l[k] for l in L])) for k in L[0]}
px=np.vstack(pals); km=KMeans(8,n_init=2,random_state=0).fit(px); cnt=np.bincount(km.labels_); o=np.argsort(-cnt)
pal=['#%02x%02x%02x'%tuple(km.cluster_centers_[k].astype(int)) for k in o]
ol=np.array(ol) if ol else np.zeros((0,2))
olr=float(np.median(ol[:,1]/ol[:,0])) if len(ol) else None
sub=dict(n=len(subs),y_center=float(np.median([(s['y0']+s['y1'])/2 for s in subs])) if subs else None,
  height=float(np.median([s['y1']-s['y0'] for s in subs])) if subs else None,yellow_frac=float(np.mean([s['yellow'] for s in subs])) if subs else None)
# cards per second: changes of glyph mask between consecutive frames in band (every frame)
prev=None; ch=0
for i in range(0,end):
    im=cv2.imread(fs[i])[int(.62*1024):int(.80*1024)].astype(int)
    m=(im.min(2)>235)&binary_dilation(im.max(2)<50,iterations=3)
    if prev is not None:
        u=max(m.sum(),prev.sum())
        if u>30 and (m^prev).sum()/u>0.5: ch+=1
    prev=m
out=dict(frames=N,content_end_s=end/30,hard_cuts=len(hc2),hard_cut_frames=hc2,dissolves=len(soft),dissolve_frames=soft,
  mean_shot_s=(end/30)/(len(hc2)+len(soft)+1),cam=cam,look=Lk,palette=pal,palette_w=[float(cnt[k]/cnt.sum()) for k in o],
  outline=dict(n=len(ol),ratio_to_headW=olr,px_median=float(np.median(ol[:,1])) if len(ol) else None,headW_median=float(np.median(ol[:,0])) if len(ol) else None),
  subs=sub,sub_changes=ch)
json.dump(out,open(D+'/data/summary.json','w'),indent=1,default=float)
print(json.dumps({k:v for k,v in out.items() if k not in('hard_cut_frames','dissolve_frames')},default=float))
