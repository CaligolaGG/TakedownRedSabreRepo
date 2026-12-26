import os,re,sys
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))).replace('\\','/')+'/'
T=open(R+'ai/%s.log'%sys.argv[1],errors='replace').read(); P={}
for t,k,n,v in re.findall(r'^\[([\d.]+)\] Log: \d+\) (\w+) \S+PersistentLevel\.(\w+)\.Location = (.*)$',T,re.M):
    if 'pawn' in k.lower(): P.setdefault(n,[]).append((float(t),*[round(float(x)) for x in re.findall(r'=(-?[\d.]+)',v)]))
for n,l in P.items(): print(n,' '.join('%d:%d,%d,%d'%(a[0],*a[1:]) for a in l[::2]))
