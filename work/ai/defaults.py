# class defaults: python defaults.py <Class> ...
import sys; sys.path[:0]=['tools','work/ai']; w=sys.argv[1:]; sys.argv=['x','game/TakedownGame/CookedPC/TakedownGame.u','-']
import seq_dump as sd
p=sd.p
for i,e in enumerate(p.exports):
    r=p.ref(i+1)
    if any(('Default__'+c) in r for c in w):
        for s in range(4,120):
            if p._props(e['off']+s,e['off']+e['size']):
                try: print(p.cls(e),r,s,sd.tags(e['off']+s,e['off']+e['size'])[0]); break
                except Exception: pass
        else: print(p.cls(e),r,'?',e['size'])
