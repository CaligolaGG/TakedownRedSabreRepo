"""What breaks in a stock map: model that takes damage > effects, new models, new surfaces, sounds. python work/ai/breaks.py  (all maps)"""
import sys,glob,os,collections;sys.path[:0]=['tools']
from concurrent.futures import ProcessPoolExecutor
def one(f):
    sys.path[:0]=['work/ai'];sys.argv=['x',f,'-']
    import importlib,seq_dump;sd=importlib.reload(seq_dump);p=sd.p;ex=p.exports
    def own(i):
        e=ex[i]
        for s in range(4,80):
            if p._props(e['off']+s,e['off']+e['size']):
                try:return sd.tags(e['off']+s,e['off']+e['size'])[0]
                except Exception:return {}
        return {}
    def full(i,d=0):
        e=ex[i];return {**(full(e['arch']-1,d+1) if e['arch']>0 and d<9 else {}),**own(i)}
    by={p.ref(i+1):i for i in range(len(ex))}; kids=collections.defaultdict(list)
    for i,e in enumerate(ex): kids[e['outer']].append(i)
    out=collections.Counter()
    seqs=collections.defaultdict(list)
    for i,e in enumerate(ex):
        if p.cls(e)=='SeqEvent_TakeDamage':seqs[e['outer']].append(i)
    for s,evs in seqs.items():
        if s<=0: continue
        what=collections.defaultdict(set); prefab='Prefab' in p.cls(ex[s-1])
        if not prefab and len(kids[s])>400: what['loose'].add(len(evs))
        for i in kids[s]:
            c=p.cls(ex[i])
            if c not in('SeqEvent_TakeDamage','SeqVar_Object','SeqAct_SetMaterial','SeqAct_SetMesh','SeqAct_ActorFactory','SeqAct_AkPostEvent','SeqAct_ToggleHidden','SeqAct_Destroy'):continue
            if c in('SeqAct_ToggleHidden','SeqAct_Destroy'): what[c].add(1);continue
            t=full(i)
            if c=='SeqVar_Object' and prefab:
                a=by.get(str(t.get('ObjValue'))[1:])
                if a is not None:
                    m=[full(k).get('StaticMesh') for k in kids[a+1] if p.cls(ex[k])=='StaticMeshComponent']; what['mesh:'+p.cls(ex[a])]|=set(map(str,m))
            for k in('Event','NewMaterial','NewStaticMesh'):
                if k in t: what[k].add(t[k])
            if c=='SeqEvent_TakeDamage': what['dmg'].add((t.get('MinDamageAmount'),t.get('DamageThreshold')))
            if c=='SeqAct_ActorFactory':
                for k in kids[i+1]:
                    q=full(k); what[p.cls(ex[k])]|={str(q.get(z)) for z in('ParticleSystem','StaticMesh') if q.get(z)}
        out[str({k:sorted(map(str,v)) for k,v in what.items()})]+=1
    return os.path.basename(f),out
if __name__=='__main__':
    fs=[f for f in glob.glob('game/TakedownGame/CookedPC/Maps/TD0[0-4]*.umap')+glob.glob('game/TakedownGame/CookedPC/DLC/*.umap')]
    fs=[f for f in fs if not any(x in f for x in('S_Glass','Doors0'))]
    tot={}
    with ProcessPoolExecutor(6) as ex:
        for f,o in ex.map(one,fs):
            for k,v in o.items(): tot.setdefault(k,[]).append((f,v))
    for k,v in sorted(tot.items(),key=lambda x:-len(x[1])): print(v[:3],k[:900])
