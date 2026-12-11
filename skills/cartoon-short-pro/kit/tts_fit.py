"""Re-voice with another piper speaker, fitting each script line into the slot it had before (sentences_ryan.json), so
every picture beat keeps its frame. usage: tts_fit.py <voice.onnx> <speaker_id> <length_scale>"""
import json, re, sys, wave, subprocess, tempfile, os
from pathlib import Path
import numpy as np, scipy.io.wavfile as wf
from piper_tts import PiperVoice, SynthesisConfig
HERE = Path(__file__).parent
v = PiperVoice.load(sys.argv[1]); spk = int(sys.argv[2]); LS = float(sys.argv[3])
SR = v.config.sample_rate
SAY = {"1858.": "eighteen fifty eight.", "Bazalgette": "Bazzle-jet", "Now?": "But now?"}
old = json.loads((HERE / "sentences_ryan.json").read_text())["sentences"]
lines = json.loads((HERE / "script.json").read_text())
def trim(a, thr=0.01):
    i = np.where(np.abs(a) > thr)[0]; return a[max(i[0] - 150, 0): i[-1] + 300]
def synth(text, ls, ns=0.75):
    return trim(np.concatenate([c.audio_float_array for c in v.synthesize(text, SynthesisConfig(length_scale=ls, noise_scale=ns, noise_w_scale=0.9, speaker_id=spk))]))
def atempo(a, r):
    with tempfile.TemporaryDirectory() as d:
        wf.write(f"{d}/i.wav", SR, (a * 32767).astype(np.int16))
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f"{d}/i.wav", "-filter:a", f"atempo={r:.4f}", f"{d}/o.wav"], check=True)
        return wf.read(f"{d}/o.wav")[1].astype(np.float32) / 32768
total = int(round((old[-1]["t1"] + 0.73) * SR)); out = np.zeros(total, np.float32); info = []
for li, line in enumerate(lines):
    o = old[li]; slot = o["t1"] - o["t0"]
    spoken = " ".join(SAY.get(w, w) for w in line["text"].split())
    tk = HERE / f"take{spk}_line{li}.wav"
    a = wf.read(tk)[1].astype(np.float32) / 32768 if tk.exists() else synth(spoken, LS)
    r = (len(a) / SR) / slot
    if r > 1.18 or r < 0.85: a = synth(spoken, LS / r * 1.0); r = (len(a) / SR) / slot
    if abs(r - 1) > 0.01: a = atempo(a, r)
    s = int(o["t0"] * SR); out[s:s + len(a)] += a[: total - s]
    info.append((li, round(r, 3)))
out = out / np.abs(out).max() * 0.89
with wave.open(str(HERE / "voice.wav"), "wb") as f:
    f.setnchannels(1); f.setsampwidth(2); f.setframerate(SR); f.writeframes((out * 32767).astype(np.int16).tobytes())
print("SR", SR, "dur %.2f" % (total / SR), "stretch per line", info)
