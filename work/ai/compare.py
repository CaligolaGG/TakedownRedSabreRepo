"""Puts the loud parts of recordings below each other, so doors can be compared: python compare.py <name>... > hear.png"""
import sys, wave, numpy as np
from scipy.signal import spectrogram
from PIL import Image
rows = []
for n in sys.argv[1:]:
    w = wave.open('work/ai/sound-%s.wav' % n); r = w.getframerate(); d = np.frombuffer(w.readframes(w.getnframes()), '<i2').astype(float); k = r // 10
    l = np.sqrt((d[:len(d) // k * k].reshape(-1, k) ** 2).mean(1)); on = np.nonzero(l > 30)[0]
    if not len(on): print(n, 'silent'); continue
    a = max(0, on[0] - 2); d = d[a * k:(a + 180) * k]; print(n, 'from', a / 10, 's:', ' '.join('%d' % v for v in l[a:a + 160]))
    f, t, s = spectrogram(d, r, nperseg=1024, noverlap=512); s = 10 * np.log10(s[f < 12000] + 1e-3); im = Image.fromarray(np.clip((s + 5) * 4, 0, 255).astype(np.uint8)[::-1]); rows.append(im.resize((int(1500 * len(d) / r / 18), 300)))
o = Image.new('L', (1500, 310 * max(1, len(rows))))
for i, m in enumerate(rows): o.paste(m, (0, 310 * i))
o.save('work/ai/hear.png')
