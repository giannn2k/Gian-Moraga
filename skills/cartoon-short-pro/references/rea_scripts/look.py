import cv2,numpy as np,glob,json,sys
from sklearn.cluster import KMeans
d,end,out=sys.argv[1],int(sys.argv[2]),sys.argv[3]
res=[]
for i in range(1,end,15):
    im=cv2.imread(f'{d}/f{i:04d}.jpg'); H,W=im.shape[:2]
    mask=np.ones((H,W),bool); mask[int(.62*H):int(.80*H)]=False  # caption band
    if d=='ref': mask[int(.74*H):int(.86*H),int(.82*W):]=False; mask[int(.46*H):int(.56*H),:int(.18*W)]=False
    lab=cv2.cvtColor(im,cv2.COLOR_BGR2LAB).astype(float); L=lab[...,0]*100/255; a=lab[...,1]-128; b=lab[...,2]-128; C=np.hypot(a,b)
    g=cv2.cvtColor(im,cv2.COLOR_BGR2GRAY)
    Y=g.astype(float)/255
    med=cv2.medianBlur(g,7).astype(float)*100/255
    ink=(L<25)&(med-L>15)&mask
    can=cv2.Canny(g,50,150)>0
    lap=cv2.Laplacian(g,cv2.CV_64F)
    # grain: std of highpass in flat regions
    hp=g.astype(float)-cv2.GaussianBlur(g.astype(float),(0,0),1.5)
    flat=(cv2.GaussianBlur(np.abs(lap),(0,0),4)<4)&mask
    grain=hp[flat].std() if flat.sum()>500 else np.nan
    sh=(L<30)&mask; hi=(L>75)&mask
    c=lambda m:(float(a[m].mean()),float(b[m].mean())) if m.sum()>100 else (np.nan,np.nan)
    cw,ch=int(W*.1),int(H*.1)
    corners=np.mean([Y[:ch,:cw].mean(),Y[:ch,-cw:].mean(),Y[-ch:,:cw].mean(),Y[-ch:,-cw:].mean()]); cen=Y[int(H*.4):int(H*.6),int(W*.4):int(W*.6)].mean()
    px=im[mask][::7][:,::-1].astype(float)
    km=KMeans(6,n_init=2,random_state=0).fit(px); cnt=np.bincount(km.labels_,minlength=6); o=np.argsort(-cnt)
    pal=['#%02x%02x%02x'%tuple(km.cluster_centers_[k].astype(int)) for k in o]
    res.append(dict(i=i-1,t=(i-1)/30,Yp5=float(np.percentile(Y[mask],5)),Yp50=float(np.percentile(Y[mask],50)),Yp95=float(np.percentile(Y[mask],95)),Ystd=float(Y[mask].std()),
      Cmean=float(C[mask].mean()),Cp90=float(np.percentile(C[mask],90)),ink=float(ink.sum()/mask.sum()*100),edge=float(can[mask].mean()*100),lapvar=float(lap[mask].var()),
      grain=float(grain),sh_ab=c(sh),hi_ab=c(hi),vig=float(corners/cen),pal=pal,palw=[float(cnt[k]/cnt.sum()) for k in o]))
json.dump(res,open(out,'w'))
