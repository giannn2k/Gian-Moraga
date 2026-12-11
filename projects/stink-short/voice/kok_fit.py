"""Re-voice with Kokoro (natural neural TTS), fitting each script line into its old slot (sentences_ryan.json).
usage: kok_fit.py <kokoro dir> <male voice> <female blend 0..1> <out.wav>"""
import json, sys, subprocess, tempfile
from pathlib import Path
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
HERE = Path(__file__).parent; D = Path(sys.argv[1])
k = Kokoro(str(D / "model.onnx"), str(D / "voices.bin")); V = np.load(D / "voices.bin")
w = float(sys.argv[3]); VO = (1 - w) * V[sys.argv[2]] + w * V["af_heart"]
SAY = {"Bazalgette": "Bazzle-jet", "Now?": "But now?"}
old = json.loads((HERE / "sentences_ryan.json").read_text())["sentences"]
lines = json.loads((HERE / "script.json").read_text())
def trim(a, sr, thr=0.01):
    i = np.where(np.abs(a) > thr)[0]; return a[max(i[0] - int(0.007 * sr), 0): i[-1] + int(0.014 * sr)]
def synth(t, sp):
    a, sr = k.create(t, voice=VO, speed=sp, lang="en-us"); return trim(a, sr), sr
def atempo(a, sr, r):
    with tempfile.TemporaryDirectory() as d:
        sf.write(f"{d}/i.wav", a, sr); subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f"{d}/i.wav", "-filter:a", f"atempo={r:.4f}", f"{d}/o.wav"], check=True)
        return sf.read(f"{d}/o.wav")[0].astype(np.float32)
SR = 24000; total = int(round((old[-1]["t1"] + 0.73) * SR)); out = np.zeros(total, np.float32); info = []
for li, line in enumerate(lines):
    o = old[li]; slot = o["t1"] - o["t0"]
    spoken = " ".join(SAY.get(x, x) for x in line["text"].split())
    sp = 1.15; a, sr = synth(spoken, sp); r = len(a) / sr / slot
    if r > 1.08 or r < 0.92: sp = min(max(sp * r, 0.8), 1.6); a, sr = synth(spoken, sp); r = len(a) / sr / slot
    if abs(r - 1) > 0.01: a = atempo(a, sr, r)
    s = int(o["t0"] * SR); out[s:s + len(a)] += a[: total - s]; info.append((li, round(sp, 2), round(r, 3)))
sf.write(sys.argv[4], out / np.abs(out).max() * 0.89, SR, subtype="PCM_16")
print("dur %.2f" % (total / SR), info)
