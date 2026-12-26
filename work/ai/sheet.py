import os,sys,glob,re; from PIL import Image
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))).replace('\\','/')+'/'
# contact sheet of test pictures: python sheet.py <map> <columns>
fs=sorted(glob.glob(R+'ai/%s-*.png'%sys.argv[1]),key=lambda f:int(re.findall(r'-(\d+)\.png',f)[0])); c=int(sys.argv[2]); w=1440//c; h=w*9//16
o=Image.new('RGB',(w*c,h*((len(fs)+c-1)//c)))
for i,f in enumerate(fs): o.paste(Image.open(f).convert('RGB').resize((w,h)),(w*(i%c),h*(i//c)))
o.save(R+'ai/sheet.png')
