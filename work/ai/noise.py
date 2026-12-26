import os,re,sys
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))).replace('\\','/')+'/'
T=open(R+'ai/%s.log'%sys.argv[1],errors='replace').read(); w={}; pos={}
own=dict(re.findall(r'PersistentLevel\.(TakedownAI_Cover_\d+)\.Pawn = \S*\.(TDEnemy\w+)',T,re.I)); door={}
for t,cls,n,p,l in re.findall(r'\[([\d.]+)\] Log: \d+\) (\w+) \S+PersistentLevel\.([\w.]+)\.(\w+) = (.*)',T):
    l=re.sub(r'\.0+(?=\b)|(\.\d)\d+|TDX_\w+\.TheWorld:PersistentLevel\.',r'\1',l.strip())
    if p=='Location': pos[n]=l; continue
    if p=='Pawn': continue
    k=(n,p)
    if k in w and w[k]!=l: a=n.split('.')[0]; who=own.get(a,a); print(t,who,pos.get(who,pos.get(n,'')),p,w[k],'->',l)
    w[k]=l
