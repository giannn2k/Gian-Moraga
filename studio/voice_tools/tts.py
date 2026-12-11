"""Narration: one continuous take, sentence by sentence, tiny gaps (ref: ~3.4 w/s in phrases, gaps <= 0.3 s)."""
import json, re, sys, wave
from pathlib import Path
import numpy as np
from piper_tts import PiperVoice, SynthesisConfig
HERE = Path(__file__).parent
VOICE = Path(sys.argv[1]); LS = float(sys.argv[2]) if len(sys.argv) > 2 else 0.9
SR = 22050
SAY = {"Now?": "But now?", "1858.": "eighteen fifty eight.", "Bazalgette": "Bazzle-jet", "Thames.": "Temz.", "Parliament's": "Parliament's"}
GAP = {",": 0.04, ".": 0.13, "?": 0.22, "!": 0.15}
voice = PiperVoice.load(str(VOICE))
cfg = SynthesisConfig(length_scale=LS, noise_scale=0.7, noise_w_scale=0.85)
def trim(a, thr=0.01):
    i = np.where(np.abs(a) > thr)[0]
    return a[max(i[0] - 150, 0): i[-1] + 300] if len(i) else a
out, t, lines = [], 0.0, []
for li, line in enumerate(json.loads((HERE / "script.json").read_text())):
    for sent in [line["text"]]:
        sent = sent.strip()
        if not sent: continue
        spoken = " ".join(SAY.get(w, w) for w in sent.split())
        tk = HERE / f"take_line{li}.wav"
        if tk.exists():
            import scipy.io.wavfile as wf; a = trim(wf.read(tk)[1].astype(np.float32) / 32768)
        else:
            a = trim(np.concatenate([c.audio_float_array for c in voice.synthesize(spoken, cfg)]))
        lines.append({"line": li, "text": sent, "t0": round(t, 3), "t1": round(t + len(a) / SR, 3)})
        out.append(a.astype(np.float32)); t += len(a) / SR
        g = GAP.get(sent[-1], 0.1); out.append(np.zeros(int(g * SR), np.float32)); t += g
out.append(np.zeros(int(0.6 * SR), np.float32)); t += 0.6
w = np.concatenate(out); w = w / np.abs(w).max() * 0.89
with wave.open(str(HERE / "voice.wav"), "wb") as f:
    f.setnchannels(1); f.setsampwidth(2); f.setframerate(SR); f.writeframes((w * 32767).astype(np.int16).tobytes())
(HERE / "sentences.json").write_text(json.dumps({"duration": round(t, 3), "sentences": lines}, indent=1))
print(f"duration {t:.2f}s")
