# compiles the test package in the editor copy, leaving every other script file as it is
import sys,os,shutil,subprocess,glob,re
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../../tools')); import menu as m
src=os.path.dirname(os.path.abspath(__file__)); name='TDXTest'; d=os.path.join(m.E,'Development/Src',name,'Classes'); out=os.path.join(m.SCRIPT,name+'.u')
others={f:open(f,'rb').read() for f in glob.glob(os.path.join(m.SCRIPT,'*.*')) if f!=out}
shutil.rmtree(os.path.dirname(d),ignore_errors=True); os.makedirs(d)
for f in glob.glob(src+'/*.uc'): shutil.copy(f,d)
if os.path.exists(out): os.remove(out)
m.settings('TDX-MakeEngine.ini'); p=os.path.join(m.CFG,'TDX-MakeEngine.ini'); s=open(p,encoding='latin-1',newline='').read()
s=re.sub(r'(?m)^(EditPackages=TDXMenu)(\r?)$',r'\1\2\nEditPackages='+name+r'\2',s,count=1); open(p,'w',encoding='latin-1',newline='').write(s)
log=subprocess.run([os.path.join(m.E,'Binaries/Win64/TakedownGame.com'),'make',r'-ENGINEINI=..\..\TakedownGame\Config\TDX-MakeEngine.ini','-nopause','-unattended'],cwd=os.path.join(m.E,'Binaries/Win64'),stdin=subprocess.DEVNULL,capture_output=True,text=True,errors='replace',timeout=300).stdout
for f,b in others.items():
    if not os.path.exists(f) or open(f,'rb').read()!=b: open(f,'wb').write(b); print('put back',os.path.basename(f))
print('\n'.join(l for l in log.splitlines() if 'rror' in l or 'Success' in l)[-2500:]); print(os.path.exists(out))
