"""Do both players see the same? Compares what host and friend logged in the test coop-breaks.txt."""
import re
def read(f):
    t=open(f,errors='ignore').read(); o={}
    for m in re.finditer(r'(?:InterpActor|TDObj_Bomb) \S*?TDX_\S*?PersistentLevel\.(\S+?)\.(bHidden|bCollideActors|bIsActive) = (\w+)',t): o[m[1],m[2]]=m[3]
    return o
a,b=read('work/ai/coop-client1.log'),read('work/ai/coop-client2.log'); mine=[k for k in a if k[0].startswith(('Break','Goal','Slide'))]
print(len(mine),'values, friend has',sum(k in b for k in mine),'different:',[(k,a[k],b[k]) for k in mine if k in b and a[k]!=b[k]][:20])
for w,d in(('host',a),('friend',b)): print(w,'broken:',[k[0] for k in d if k[0].startswith('Break') and k[1]=='bHidden' and d[k]=='True'],'objectives there:',sorted({int(k[0].split('_')[1]) for k in d if k[0].startswith('GoalOn') and k[1]=='bHidden' and d[k]=='False'}),'active:',[k[0] for k in d if k[1]=='bIsActive' and d[k]=='True'])
