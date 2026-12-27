"""Shows what is heard in the recordings of sound-test.ps1: python hear.py <name>... > hear.png (one spectrogram each) and the loudness per half second."""
import sys, os, wave
import numpy as np
from scipy.signal import spectrogram
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__)); rows = []
for n in sys.argv[1:]:
    w = wave.open(os.path.join(here, 'sound-%s.wav' % n)); r = w.getframerate(); d = np.frombuffer(w.readframes(w.getnframes()), '<i2').astype(float)
    k = r // 2; l = [int(np.sqrt((d[i:i + k] ** 2).mean())) for i in range(0, len(d) - k, k)]; print(n, len(d) / r, 's:', ' '.join(map(str, l)))
    f, t, s = spectrogram(d, r, nperseg=1024, noverlap=0); s = 10 * np.log10(s[f < 8000] + 1e-3); im = np.clip((s + 10) * 4, 0, 255).astype(np.uint8)[::-1]
    rows.append(Image.fromarray(im).resize((1500, 260)))
o = Image.new('L', (1500, 270 * len(rows)))
for i, m in enumerate(rows): o.paste(m, (0, 270 * i))
o.save(os.path.join(here, 'hear.png'))
