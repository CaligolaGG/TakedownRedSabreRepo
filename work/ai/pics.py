"""Puts test pictures side by side: pics.py <name> [columns] [numbers...] > pics.png"""
import glob, os, re, sys
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__)); name = sys.argv[1]; cols = int(sys.argv[2]) if len(sys.argv) > 2 else 2; pick = [int(a) for a in sys.argv[3:]]
f = sorted((int(re.search(r'-(\d+)\.png$', p)[1]), p) for p in glob.glob(os.path.join(here, name + '-*.png')) if re.search(re.escape(name) + r'-\d+\.png$', p))
ims = [Image.open(p).convert('RGB').resize((800, 450)) for n, p in f if not pick or n in pick]
o = Image.new('RGB', (800 * cols, 450 * -(-len(ims) // cols)))
for i, m in enumerate(ims): o.paste(m, (i % cols * 800, i // cols * 450))
o.save(os.path.join(here, 'pics.png')); print(len(ims), 'pictures')
