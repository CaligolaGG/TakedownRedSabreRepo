"""Which stock maps hold breakable things: every export class with Glass/Break in a name, and actors that use such models."""
import sys,re,glob,os,collections
sys.path.insert(0,'tools')
from concurrent.futures import ProcessPoolExecutor
from upk import Package
def one(f):
    C=collections.Counter()
    try:p=Package(f)
    except Exception as e: return f,str(e)
    for i,e in enumerate(p.exports):
        r=p.ref(i+1); c=p.cls(e)
        if re.search(r'glass|shatter|broken|break(?!er)|_State\d|destr',r+' '+c,re.I): C[(c,re.sub(r'\d+$','#',r.split('.')[-1]))]+=1
    for i in range(len(p.imports)):
        r=p.ref(-i-1)
        if re.search(r'shatter|broken|glassbreak|break_?glass|glass.*(fx|ps)|destr',r,re.I): C[('import',r)]+=1
    return os.path.basename(f),C
if __name__=='__main__':
    fs=[f for f in glob.glob('game/TakedownGame/CookedPC/**/*.umap',recursive=True) if 'TDX' not in f]
    with ProcessPoolExecutor(6) as ex:
        for f,C in ex.map(one,fs):
            if C: print('##',f); print('  ','; '.join('%s %s x%d'%(*k,v) for k,v in (C.most_common(25) if hasattr(C,'most_common') else [])))
