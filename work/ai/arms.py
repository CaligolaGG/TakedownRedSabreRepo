# compares what each enemy holds with what work/TDX_<map>.json asked for
import json,os,re,sys
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))).replace('\\','/')+'/'; n=sys.argv[1]; T=open(R+'ai/%s.log'%n,errors='replace').read(); d=json.load(open(R+'TDX_%s.json'%n))
en=[i for i in d['items'] if i['type']=='enemy']; loc={}; held={}
for t,who,p,v in re.findall(r'\[([\d.]+)\] Log: \d+\) \w+ \S+PersistentLevel\.(TDEnemy\w+)\.(Location|Weapon) = (.*)',T):
    if p=='Location': loc.setdefault(who,[float(x) for x in re.findall(r'=(-?[\d.]+)',v)])
    else: held.setdefault(who,[]).append((t,v.strip().split("'")[0]))
ok=0
for who,l in loc.items():
    e=min(en,key=lambda e:abs(e['x']-l[0])+abs(e['y']-l[1])+abs(e['z']+92-l[2])); h=[x[1] for x in held[who] if x[1]!='None'] or ['None']; want=e.get('weapon'); good=want is None or h[-1].lower()=='tdweapon_'+want.lower(); ok+=good
    print('ok  ' if good else 'BAD ',want or 'random',list(dict.fromkeys(h)))
print(ok,'of',len(loc),'enemies as wanted;',len(en),'spawns')
