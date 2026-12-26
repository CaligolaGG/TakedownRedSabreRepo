"""Which sliding doors moved, when, and who was near. usage: python slides.py <log in work/ai, without .log> [log 2: compares the final word of both]"""
import os,re,sys
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))).replace('\\','/')+'/'
for f in sys.argv[1:]:
    T=open(R+'ai/%s.log'%f,errors='replace').read(); D={}; P={}
    for t,k,n,v in re.findall(r'^\[([\d.]+)\] Log: \d+\) (\w+) \S+PersistentLevel\.(\w+)\.Location = (.*)$',T,re.M):
        x=[float(q) for q in re.findall(r'=(-?[\d.]+)',v)]; (D if n.startswith('SlideLeaf') else P if 'pawn' in k.lower() else {}).setdefault(n,[]).append((float(t),x))
    print('==',f)
    for n,l in sorted(D.items()):
        a=l[0][1]; m=[max(abs(x[i]-min((y[1] for y in l),key=lambda q:0)[i]) for i in range(3)) for _,x in l]
        lo=[min(x[i] for _,x in l) for i in range(3)]; hi=[max(x[i] for _,x in l) for i in range(3)]; ax=max(range(3),key=lambda i:hi[i]-lo[i])
        if n.endswith('_0'): print(n,'range',round(hi[ax]-lo[ax]),'|',' '.join('%d:%d'%(t,round(x[ax]-a[ax])) for t,x in l))
        else: print(n,'range',round(hi[ax]-lo[ax]))
    for n,l in P.items(): print(n,' '.join('%d:%d,%d'%(t,x[0],x[1]) for t,x in l[::3]))
