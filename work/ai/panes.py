"""The glass prefabs of FX_Glass with every value they inherit: model, cracks, effect, broken model."""
import sys,json;sys.path[:0]=['tools','work/ai']
f='editor/TakedownGame/Content/FX/FX_Glass.upk';sys.argv=['x',f,'-']
import seq_dump as sd
p=sd.p
def own(i):
    e=p.exports[i]
    for s in range(4,80):
        if p._props(e['off']+s,e['off']+e['size']):
            try:return sd.tags(e['off']+s,e['off']+e['size'])[0]
            except Exception:return {}
    return {}
def full(i,depth=0):
    e=p.exports[i];t=full(e['arch']-1,depth+1) if e['arch']>0 and depth<9 else {}
    return {**t,**own(i)}
L=('Links','VariableLinks','OutputLinks','InputLinks','EventLinks','ObjPosX','ObjPosY','ObjInstanceVersion','ParentSequence','DrawWidth','DrawHeight','ObjName')
if __name__=='__main__':
    for i,e in enumerate(p.exports):
        if p.cls(e)!='Prefab': continue
        print('##',e['name'])
        for j,k in enumerate(p.exports):
            r=p.ref(j+1)
            if r.startswith(p.ref(i+1)+'.') and p.cls(k) in('ActorFactoryRigidBody','ActorFactoryEmitter','SeqAct_SetMaterial','SeqEvent_TakeDamage','SeqAct_AkPostEvent','SeqAct_Delay','StaticMeshComponent','InterpActor') :
                t={a:b for a,b in full(j).items() if a not in L}
                s=r.split('.'); 
                print('  ',s[-2] if 'Prefab' in s[-2] else s[-3],p.cls(k),{a:b for a,b in t.items()})
