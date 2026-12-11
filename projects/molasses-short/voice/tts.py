"""Synthesize the narration phrase by phrase and estimate per-word caption timings.

Writes voice.wav and timeline.json next to this script.
"""
import json, re, sys, wave
from pathlib import Path
import numpy as np
from piper_tts import PiperVoice, SynthesisConfig

HERE = Path(__file__).parent
VOICE = Path(sys.argv[1])
SR = 22050
SAY = {"1919.": "nineteen nineteen.", "Luckily,": "Lucky lee,", "Unluckily,": "Un lucky lee,"}  # spoken form for words that read badly
PAUSE = {",": 0.14, ".": 0.32, "!": 0.55, "?": 0.58}
LEAD_IN = 0.0

voice = PiperVoice.load(str(VOICE))
cfg = SynthesisConfig(length_scale=0.8, noise_scale=0.667, noise_w_scale=0.8)  # natural pace, slightly unhurried
lines = json.loads((HERE / "script.json").read_text())


def trim(a, thr=0.012):
    idx = np.where(np.abs(a) > thr)[0]
    return a[max(idx[0] - 200, 0): idx[-1] + 400] if len(idx) else a


def weight(word):
    spoken = SAY.get(word, word)
    ph = voice.phonemize(spoken)
    n = sum(len([p for p in s if p not in " ˈˌ"]) for s in ph)
    return max(n, 2)


audio = [np.zeros(int(LEAD_IN * SR), dtype=np.float32)]
t = LEAD_IN
timeline = []
for line in lines:
    text = line["text"].replace("“", "").replace("”", "").replace('"', "")
    # phrases end at , . ! ?
    phrases = re.findall(r"[^,.!?]+[,.!?]*", text)
    start = t
    words_out = []
    phrases_out = []
    for ph in phrases:
        ph = ph.strip()
        if not ph:
            continue
        cap_words = ph.split()
        ph_start = t
        spoken = " ".join(SAY.get(w, w) for w in cap_words)
        chunk = np.concatenate([c.audio_float_array for c in voice.synthesize(spoken, cfg)])
        chunk = trim(chunk)
        dur = len(chunk) / SR
        ws = [weight(w) for w in cap_words]
        tot = sum(ws)
        acc = t
        for w, wt in zip(cap_words, ws):
            d = dur * wt / tot
            words_out.append({"w": w, "t0": round(acc, 3), "t1": round(acc + d, 3)})
            acc += d
        audio.append(chunk.astype(np.float32))
        t += dur
        gap = PAUSE.get(ph[-1], 0.08)
        phrases_out.append({"text": ph, "t0": round(ph_start, 3), "t1": round(t, 3)})
        audio.append(np.zeros(int(gap * SR), dtype=np.float32))
        t += gap
    timeline.append({"scene": line["scene"], "text": text, "t0": round(start, 3), "t1": round(t, 3), "words": words_out, "phrases": phrases_out})

tail = np.zeros(int(1.5 * SR), dtype=np.float32)
audio.append(tail)
t += 1.5
wav = np.concatenate(audio)
wav = wav / max(np.abs(wav).max(), 1e-6) * 0.89
with wave.open(str(HERE / "voice.wav"), "wb") as f:
    f.setnchannels(1); f.setsampwidth(2); f.setframerate(SR)
    f.writeframes((wav * 32767).astype(np.int16).tobytes())
(HERE / "timeline.json").write_text(json.dumps({"duration": round(t, 3), "lines": timeline}, indent=1))
print(f"duration {t:.2f}s, {sum(len(l['words']) for l in timeline)} words")
for l in timeline:
    print(f"{l['t0']:6.2f}-{l['t1']:6.2f} {l['scene']:7} {l['text']}")
