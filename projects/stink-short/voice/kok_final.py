"""Natural voice for the sped-up cut: Kokoro speaks each line at a speed chosen so its NATURAL length fits the line's slot
on the final (x SPEED) timeline. No time-stretch, no pitch shift, no effects. usage: kok_final.py <kokoro dir> <voice> <speedup> <out.wav>"""
import json, sys
from pathlib import Path
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
HERE = Path(__file__).parent; D = Path(sys.argv[1]); SPD = float(sys.argv[3])
k = Kokoro(str(D / "model.onnx"), str(D / "voices.bin")); VO = np.load(D / "voices.bin")[sys.argv[2]]
SAY = {"Bazalgette": "Bazzle-jet", "Now?": "But now?"}
old = json.loads((HERE / "sentences_ryan.json").read_text())["sentences"]
lines = json.loads((HERE / "script.json").read_text())
def trim(a, sr, thr=0.01):
    i = np.where(np.abs(a) > thr)[0]; return a[max(i[0] - int(0.01 * sr), 0): i[-1] + int(0.03 * sr)]
SR = 24000; total = int(round((old[-1]["t1"] + 0.73) / SPD * SR)); out = np.zeros(total, np.float32); info = []
for li, line in enumerate(lines):
    t0 = old[li]["t0"] / SPD; nxt = old[li + 1]["t0"] / SPD if li + 1 < len(old) else total / SR
    slot = (old[li]["t1"] - old[li]["t0"]) / SPD; room = nxt - t0 - 0.06
    spoken = " ".join(SAY.get(x, x) for x in line["text"].split()); sp = 1.25
    for _ in range(4):
        a, sr = k.create(spoken, voice=VO, speed=sp, lang="en-us"); a = trim(a, sr); L = len(a) / sr
        if L <= room and L >= slot * 0.94: break
        sp = float(np.clip(sp * L / slot, 0.9, 1.7))
    s = int(t0 * SR); out[s:s + len(a)] += a[: total - s]; info.append((li, round(sp, 2), round(L / slot, 2), round(room - L, 2)))
sf.write(sys.argv[4], out / np.abs(out).max() * 0.89, SR, subtype="PCM_16")
print("dur %.2f" % (total / SR), info)
