# full nested property dump of one sequence: python seq_dump.py <package> <part of path>
import sys,struct; sys.path.insert(0,'tools')
from upk import Package
p=Package(sys.argv[1]); d=p.d
def val(o,size,ty,extra):
    r=d[o:o+size]
    if ty=='ArrayProperty':
        n=struct.unpack_from('<i',r)[0]
        if n==0: return '[]'
        if size==4+4*n:
            v=struct.unpack_from('<%di'%n,r,4)
            try: return '['+', '.join(p.ref(x).split('.')[-1] if x and abs(x)<1e6 else str(x) for x in v)+']'
            except Exception: return str(v)
        if size==4+8*n: return [p.nm(*struct.unpack_from('<2i',r,4+8*k)) for k in range(n)]
        out=[];q=o+4
        try:
            for _ in range(n):
                t,q=tags(q,o+size); out.append(t)
            return out
        except Exception: return r.hex()[:200]
    if ty=='StructProperty':
        if extra=='Vector': return struct.unpack('<3f',r)
        if extra=='Rotator': return struct.unpack('<3i',r)
        try: return tags(o,o+size)[0]
        except Exception: return r.hex()[:200]
    if ty=='FloatProperty': return round(struct.unpack('<f',r)[0],3)
    if ty=='IntProperty': return struct.unpack('<i',r)[0]
    if ty in('ObjectProperty','ComponentProperty','ClassProperty'): return '@'+p.ref(struct.unpack('<i',r)[0])
    if ty=='NameProperty' : return p.nm(*struct.unpack('<2i',r))
    if ty=='ByteProperty': return p.nm(*struct.unpack('<2i',r)) if size==8 else r[0]
    if ty=='StrProperty': return repr(p._str(o)[0])
    return r.hex()[:80]
def tags(o,end):
    out={}
    while True:
        a,b=struct.unpack_from('<2i',d,o); n=p.nm(a,b); o+=8
        if n=='None': return out,o
        t,_,size,idx=struct.unpack_from('<4i',d,o); o+=16; ty=p.names[t]; ex=''
        if not ty.endswith('Property') or o+size>end+1: raise ValueError
        if ty in('StructProperty','ByteProperty'): ex=p.nm(*struct.unpack_from('<2i',d,o)); o+=8
        if ty=='BoolProperty': v=bool(d[o]); o+=1
        else: v=val(o,size,ty,ex); o+=size
        out[n+('[%d]'%idx if idx else '')]=v
if __name__=='__main__':
    SKIP={'ObjPosX','ObjPosY','DrawWidth','DrawHeight','DrawX','DrawY','ParentSequence','ObjInstanceVersion','ExpectedType','OverrideDelta','ActivateDelay' }
    def show(v):
        if isinstance(v,dict): return '{'+', '.join('%s=%s'%(k,show(x)) for k,x in v.items() if k not in SKIP and not(x in('[]',0) and k!='InputLinkIdx'))+'}'
        if isinstance(v,list): return '['+'; '.join(show(x) for x in v)+']'
        return str(v)
    for i,e in enumerate(p.exports):
        if sys.argv[2] in p.ref(i+1):
            for s in range(4,80):
                if p._props(e['off']+s,e['off']+e['size']): 
                    t,_=tags(e['off']+s,e['off']+e['size']); print(p.cls(e),p.ref(i+1).split('Main_Sequence.')[-1],'skip',s,'\n    ',show(t)); break
            else: print(p.cls(e),p.ref(i+1),'(empty)',e['size'])
