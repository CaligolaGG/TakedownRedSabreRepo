# sounds a stock map plays, and what starts them: python sounds.py <package>
import sys; sys.path[:0]=['tools','work/ai']; sys.argv=['x',sys.argv[1],'-']
import seq_dump as sd
p=sd.p
for i,e in enumerate(p.exports):
    if 'k' in p.cls(e) and p.cls(e) in('SeqAct_AkPostEvent','TDSeqAct_PlayAKEvent'):
        for s in range(4,80):
            if p._props(e['off']+s,e['off']+e['size']):
                try: print(p.ref(i+1).split('Sequence.')[-1],sd.tags(e['off']+s,e['off']+e['size'])[0].get('Event')); break
                except Exception: pass
