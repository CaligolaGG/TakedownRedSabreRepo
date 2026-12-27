"""What an event of the game's sound banks plays: python work/ai/bank.py <word>..."""
import glob,struct,os,sys
def fnv(s):
    h=2166136261
    for c in s.lower().encode(): h=(h*16777619)&0xffffffff; h^=c
    return h
def bank(f):
    d=open(f,'rb').read();o=0;out={};didx={}
    while o+8<=len(d):
        t,l=d[o:o+4],struct.unpack_from('<I',d,o+4)[0];b=o+8
        if t==b'BKHD': ver,bid=struct.unpack_from('<2I',d,b)
        if t==b'DIDX':
            for k in range(l//12): i,a,s=struct.unpack_from('<3I',d,b+12*k); didx[i]=s
        if t==b'HIRC':
            n=struct.unpack_from('<I',d,b)[0];q=b+4
            for _ in range(n):
                ty,sz,i=struct.unpack_from('<BII',d,q); out[i]=(ty,d[q+9:q+5+sz]); q+=5+sz
        o=b+l
    return ver,out,didx
def walk(h,didx,i,seen,depth=0):
    if i in seen or i not in h: return []
    seen.add(i); ty,b=h[i]; r=[]
    if ty==2: return [(i,b[:16].hex(),[v for v in (struct.unpack_from('<I',b,k)[0] for k in range(0,20)) if v in didx])]
    for k in range(0,len(b)-3):
        v=struct.unpack_from('<I',b,k)[0]
        if v in h and h[v][0]!=ty or (v in h and ty in(5,6,7)): r+=walk(h,didx,v,seen,depth+1)
    return r
if __name__=='__main__':
    for f in glob.glob('game/TakedownGame/CookedPC/*.bnk'):
        ver,h,dx=bank(f)
        for n in sys.argv[1:]:
            i=fnv(n)
            if i in h:
                r=walk(h,dx,i,set()); print(os.path.basename(f),ver,n,'event type',h[i][0],'acts',h[i][1].hex()); 
                for s in r: print('    sound',s[0],s[1],[(x,dx[x]) for x in s[2]])
