# which objective classes stock maps use: python objs.py [game|editor]
import sys,glob,os,collections,concurrent.futures as f; sys.path.insert(0,'tools')
R={'game':'game/TakedownGame/CookedPC/**/*.u*','editor':'editor/TakedownGame/Content/Maps/*.umap'}
K=('Objective','Obj_','Bomb','Hostage','SeqAct_','SeqEvent_TD','TDSeq','Trigger')
def one(x):
    from upk import Package
    try:
        p=Package(x); c=collections.Counter(p.cls(e) for e in p.exports)
        return os.path.basename(x),{k:v for k,v in c.items() if 'Obj' in k and k not in('ObjectRedirector','ObjectReferencer') or k.startswith('TDSeq') or 'Bomb' in k}
    except Exception as e: return os.path.basename(x),{'ERR':str(e)[:60]}
if __name__=='__main__':
    l=[x for x in glob.glob(R[sys.argv[1]],recursive=True) if 'TDX' not in x and os.path.basename(x)[:2]=='TD']
    with f.ProcessPoolExecutor(6) as ex:
        for n,c in ex.map(one,l):
            if c: print(n,c)
