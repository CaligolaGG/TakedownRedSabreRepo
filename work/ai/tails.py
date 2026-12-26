# bytes that follow the properties of an object, per class; compares ours with stock ones
import sys; sys.path.insert(0,'tools'); sys.path.insert(0,'work/ai')
import collections
for f in sys.argv[1:]:
    sys.argv=['',f]; sys.modules.pop('seq_dump',None); import seq_dump as s; p=s.p; out=collections.defaultdict(collections.Counter); ex={}
    for i,e in enumerate(p.exports):
        c=p.cls(e)
        if c.startswith(('Interp','Seq','TDSeq')) and c!='InterpActor':
            for k in range(4,80):
                if p._props(e['off']+k,e['off']+e['size']):
                    try: _,o=s.tags(e['off']+k,e['off']+e['size'])
                    except Exception as x: out[c]['?']+=1; break
                    t=p.d[o:e['off']+e['size']]; out[c][(k,len(t),t[:16].hex())]+=1; break
    print('==',f)
    for c in out: print('  ',c,dict(out[c].most_common(4)))
