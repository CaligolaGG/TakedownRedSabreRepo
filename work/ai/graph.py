# what leads to mission messages and results, in stock maps: python graph.py <package> [depth]
import sys; sys.path[:0]=['tools','work/ai']; f=sys.argv[1]; D=int(sys.argv[2]) if len(sys.argv)>2 else 3; sys.argv=['x',f,'-']
import seq_dump as sd
p=sd.p; T={}
def props(i):
    e=p.exports[i]
    for s in range(4,80):
        if p._props(e['off']+s,e['off']+e['size']):
            try: return sd.tags(e['off']+s,e['off']+e['size'])[0]
            except Exception: return {}
    return {}
for i,e in enumerate(p.exports):
    c=p.cls(e)
    if c.startswith(('Seq','TDSeq','Prefab')) and c not in('SequenceFrame','SequenceFrameWrapped'): T[p.ref(i+1)]=(c,props(i))
up={}
for r,(c,t) in T.items():
    for l in t.get('OutputLinks',[]) if isinstance(t.get('OutputLinks'),list) else []:
        for k in l.get('Links',[]) if isinstance(l,dict) and isinstance(l.get('Links'),list) else []:
            up.setdefault(k.get('LinkedOp','')[1:],[]).append((r,l.get('LinkDesc'),l.get('ActivateDelay',0),k.get('InputLinkIdx',0)))
SK={'ObjPosX','ObjPosY','DrawWidth','DrawHeight','ParentSequence','ObjInstanceVersion','InputLinks','OutputLinks','VariableLinks','EventLinks','ObjName','ObjCategory','ObjColor','MaxWidth'}
def short(r):
    if r not in T: return r.split('.')[-1]
    c,t=T[r]; v=[]
    for l in t.get('VariableLinks',[]) if isinstance(t.get('VariableLinks'),list) else []:
        if isinstance(l,dict) and isinstance(l.get('LinkedVariables'),str):
            for n in l['LinkedVariables'].strip('[]').split(', '):
                q=next((T[x] for x in T if x.endswith('.'+n)),None) if n else None
                if q: v.append(l.get('LinkDesc','')+'='+str(q[1].get('ObjValue') or q[1].get('VarName') or q[1].get('IntValue') or q[1].get('ObjList') or q[0]).split('PersistentLevel.')[-1])
    return r.split('.')[-1]+' '+str({k:(str(x).split('PersistentLevel.')[-1]) for k,x in t.items() if k not in SK})+(' VARS '+'; '.join(v) if v else '')
def show(r,d,seen):
    for (u,desc,dl,ix) in up.get(r,[]):
        print('   '*(D-d+1)+'<- [%s%s >%s] '%(desc,' +%s'%dl if dl else '',ix)+short(u)[:420])
        if d>1 and u not in seen: show(u,d-1,seen|{u})
for r,(c,t) in T.items():
    if c in('TDSeqAct_BroadcastMessage','TDSeqAct_MissionCompleted','TDSeqAct_MissionFailed','TDSeqAct_SetTimeRemaining','TDSeqAct_SetObjectiveLockedState'): print(short(r)); show(r,D,{r})
