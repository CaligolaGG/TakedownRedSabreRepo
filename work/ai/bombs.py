# every objective object of the stock maps, with its meshes: python bombs.py
import sys,glob,os; sys.path[:0]=['tools','work/ai']; sys.argv=['x','editor/TakedownGame/Content/Maps/TD05AD_S_BombDisarm.umap','-']
import seq_dump as sd
from upk import Package
from concurrent.futures import ProcessPoolExecutor
def props(p,e):
    sd.p=p; sd.d=p.d
    for s in range(4,80):
        if p._props(e['off']+s,e['off']+e['size']):
            try: return sd.tags(e['off']+s,e['off']+e['size'])[0]
            except Exception: pass
    return {}
def one(x):
    p=Package(x); out=[]
    for i,e in enumerate(p.exports):
        if p.cls(e)!='TDObj_Bomb': continue
        t=props(p,e); kids=[]
        for j,k in enumerate(p.exports):
            if p.ref(j+1).startswith(p.ref(i+1)+'.'):
                q=props(p,k); kids.append((p.ref(j+1).split('.')[-1],{a:b for a,b in q.items() if a in('StaticMesh','Materials','Scale','Scale3D','CollisionRadius','CollisionHeight','Translation','Rotation','HiddenGame','AnimSets','SkeletalMesh')}))
        out.append((p.ref(i+1).split('.')[-1],{a:b for a,b in t.items() if a in('CaptureTime','ContextMessageClass','LockedContextMessageClass','bLocked','bIsActive','bAnyoneCanCapture','bResetIfNotCaptured','bSlowDrain','DrainRate','DrawScale','DrawScale3D','ArmedMesh','DisarmedMesh','Tag','bAllowMultipleCapture','Rotation','bCollideActors','BombKitModifier')},kids))
    return os.path.basename(x),out
if __name__=='__main__':
    l=[x for x in glob.glob('game/TakedownGame/CookedPC/**/TD*.umap',recursive=True) if 'TDX' not in x and any(k in x.lower() for k in('mission','bombdis','attdef','_ad','training'))]
    with ProcessPoolExecutor(6) as ex:
        for n,o in ex.map(one,l):
            print('==',n)
            for a in o: print(*a,sep='\n     ' if '-v' in sys.argv else '  ')
