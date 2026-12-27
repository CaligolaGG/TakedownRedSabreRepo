"""Everything that belongs to one breakable pane of a stock map: python work/ai/pane.py <package> <part of a prefab's name> [which]"""
import sys;sys.path[:0]=['tools','work/ai']
f,word=sys.argv[1:3];which=int(sys.argv[3]) if len(sys.argv)>3 else 0;sys.argv=['x',f,'-']
import seq_dump as sd
p=sd.p; seen=set(); D={'bHasImpulse','bDisabled','bDisabledPIE','DrawY','DrawX','bHidden','bClampedMax','bClampedMin','OverrideDelta','ObjPosX','ObjPosY','DrawWidth','DrawHeight','ParentSequence','ObjInstanceVersion','MaxWidth','ActivateDelay','QueuedActivations','bSequenceNeverReadsOnlyWritesToThisVar','bModifiesLinkedObject','bWriteable','MinVars','MaxVars','bAllowAnyType','ExpectedType','LinkVar'}
def clean(t):
    if isinstance(t,dict): return {k:clean(v) for k,v in t.items() if (k not in D or (k=='ActivateDelay' and v)) and not (k=='LinkedOp' and v=='@None')}
    if isinstance(t,list): return [clean(x) for x in t]
    return t.replace('TheWorld.PersistentLevel.','') if isinstance(t,str) else t
def dump(i,ind=0):
    e=p.exports[i]; t='-'
    for s in range(4,80):
        if p._props(e['off']+s,e['off']+e['size']):
            try:t=clean(sd.tags(e['off']+s,e['off']+e['size'])[0])
            except Exception as x:t=repr(x)
            break
    print(' '*ind+p.cls(e),e['name'],'arch='+p.ref(e['arch']).split('.')[-1] if e['arch'] else '',t)
if __name__=='__main__':
    l=[i for i,e in enumerate(p.exports) if p.cls(e)=='PrefabSequence' and word in e['name']]
    print(len(l),[p.exports[i]['name'] for i in l][:40]); s=l[which]; print(p.ref(s+1))
    kids=[i for i,e in enumerate(p.exports) if e['outer']==s+1]
    for i in kids:
        if 'Frame' not in p.cls(p.exports[i]): dump(i); [dump(j,3) for j,e in enumerate(p.exports) if e['outer']==i+1]
