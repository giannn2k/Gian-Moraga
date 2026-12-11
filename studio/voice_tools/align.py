import json, re, difflib, sys
S=json.load(open('script.json')); W=json.load(open('words_raw.json'))
sw=[w for l in S for w in l["text"].split()]
norm=lambda s: re.sub(r"[^a-z0-9]","",s.lower().replace("eighteen","18"))
a=[norm(w) for w in sw]; b=[norm(w["w"]) for w in W]
T=[None]*len(sw)
for tag,i1,i2,j1,j2 in difflib.SequenceMatcher(None,a,b,autojunk=False).get_opcodes():
    if tag=="equal":
        for k in range(i2-i1): T[i1+k]=(W[j1+k]["t0"],W[j1+k]["t1"])
    elif tag=="replace":
        t0=W[j1]["t0"]; t1=W[j2-1]["t1"]; n=i2-i1
        for k in range(n): T[i1+k]=(t0+(t1-t0)*k/n, t0+(t1-t0)*(k+1)/n)
bad=[]
for i in range(len(T)):
    if T[i] is None:
        bad.append(sw[i]); p=T[i-1] if i else (0,0)
        T[i]=(p[1],p[1]+0.25)
out=[{"w":w,"t0":round(t[0],3),"t1":round(t[1],3)} for w,t in zip(sw,T)]
json.dump(out,open(sys.argv[1],'w'),indent=0)
print(len(out),"unmatched:",bad)
