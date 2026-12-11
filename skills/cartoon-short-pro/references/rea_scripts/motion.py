import cv2, numpy as np, glob, sys, json
d=sys.argv[1]; out=sys.argv[2]
fs=sorted(glob.glob(d+'/f*.jpg'))
orb=cv2.ORB_create(1500); bf=cv2.BFMatcher(cv2.NORM_HAMMING,crossCheck=True)
prev=None; rows=[]
for i,f in enumerate(fs):
    im=cv2.imread(f); g=cv2.cvtColor(cv2.resize(im,(288,512)),cv2.COLOR_BGR2GRAY)
    m=np.ones_like(g)*255; m[300:400]=0  # caption band mask approx (0.58-0.78)
    hsv=cv2.cvtColor(cv2.resize(im,(288,512)),cv2.COLOR_BGR2HSV)
    h=cv2.calcHist([hsv],[0,1],None,[30,16],[0,180,0,256]); cv2.normalize(h,h)
    kp,de=orb.detectAndCompute(g,m)
    r=dict(i=i,t=i/30)
    if prev is not None:
        pg,pkp,pde,ph=prev
        r['diff']=float(np.abs(g.astype(float)-pg).mean())
        r['hc']=float(cv2.compareHist(h,ph,cv2.HISTCMP_CORREL))
        dx=dy=z=rot=0; inl=0
        if de is not None and pde is not None and len(de)>10 and len(pde)>10:
            ms=bf.match(pde,de)
            if len(ms)>8:
                a=np.float32([pkp[x.queryIdx].pt for x in ms]); b=np.float32([kp[x.trainIdx].pt for x in ms])
                M,inm=cv2.estimateAffinePartial2D(a,b,method=cv2.RANSAC,ransacReprojThreshold=2)
                if M is not None:
                    inl=int(inm.sum()); s=np.hypot(M[0,0],M[1,0]); z=(s-1)*100; rot=np.degrees(np.arctan2(M[1,0],M[0,0]))
                    c=np.array([144,256]); cc=M[:,:2]@c+M[:,2]-c; dx,dy=cc*2  # px/frame at 576
        r.update(dx=float(dx),dy=float(dy),zoom=float(z),rot=float(rot),inl=inl)
    rows.append(r); prev=(g.astype(float),kp,de,h)
json.dump(rows,open(out,'w'))
