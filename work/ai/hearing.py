# Reads work\ai\hearing-<name>.log: which enemies (side and distance from the first room's middle) had a target, and who heard something new, at each moment.  hearing.py <name>...
import re,sys
for f in sys.argv[1:]:
    T=open('hearing-%s.log'%f,errors='replace').read(); pawn=dict(re.findall(r"\.(TakedownAI_Cover_\d+)\.Pawn = .*\.(TDEnemy\w+)'",T)); pos={}
    for n,x,y in re.findall(r'\.(TDEnemy\w+)\.Location = \(X=([-\d.]+),Y=([-\d.]+)',T): pos.setdefault(n,(float(x),float(y)))
    def who(a):
        if pawn.get(a) not in pos: return '?'
        x,y=pos[pawn[a]]; return 'E%d'%x if x>300 else 'W%d'%-x if x<-300 else 'N%d'%(y-300) if y>0 else 'S%d'%(300-y)
    print('==',f,'positions',len(pos)); last={}
    for p in ('Enemy','fLastHeardTime'):
        last={}; by={}
        for t,a,v in re.findall(r'\[([\d.]+)\] Log: \d+\) \w+ \S+\.(TakedownAI_Cover_\d+)\.'+p+' = (.*)',T): by.setdefault(t,[]).append((a,v.strip()))
        for t,l in by.items():
            r=sorted(who(a) for a,v in l if (v!='None' if p=='Enemy' else float(v)>float(last.get(a,0)))); last.update(l); print(p,t,len(r),*r)
