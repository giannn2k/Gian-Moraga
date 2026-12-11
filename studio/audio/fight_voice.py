# Rooftop fight: cut the two ElevenLabs takes into lines by their word timestamps and lay them on the 60 s
# picture timeline (no processing: level only). Writes /home/user/fight-short/voice/voice.wav + src/videos/fight/words.json.
import json, os, subprocess, numpy as np, scipy.io.wavfile as wf
SR = 48000
V = "/home/user/fight-short/voice"
ROOT = "/home/user/lighthouse-short"
TAKES = {k: json.load(open(f"{V}/{k}.json")) for k in ("hero", "sword")}
def load(k):
    wav = f"{V}/{k}.wav"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", f"{V}/{k}.mp3", "-ac", "1", "-ar", str(SR), wav], check=True)
    r, a = wf.read(wav); return a.astype(np.float32) / 32768
# (take, first word index, last word index, timeline start of the first word in seconds, speaker)
LINES = [
    ("sword", "Black", "power?", 1.6, "SWORD"),
    ("sword", "Get", "demon!", 5.0, "SWORD"),
    ("hero", "Wait,", "a—", 7.2, "HERO"),
    ("sword", "I", "you.", 16.8, "SWORD"),
    ("hero", "I", "him?!", 35.0, "HERO"),
    ("hero", "ONE", "PERCENT!", 46.0, "HERO"),
    ("sword", "You", "wrong.", 52.5, "SWORD"),
    ("hero", "You", "does.", 58.6, "HERO"),
    ("hero", "...Is", "demon?", 64.4, "HERO"),
    ("sword", "It's", "complicated.", 66.2, "SWORD"),
]
END = 69.0
out = np.zeros(int(END * SR), np.float32); words = []; audio = {k: load(k) for k in TAKES}
for take, w0, w1, at, who in LINES:
    W = [w for w in TAKES[take] if not w["text"].startswith("[") and not w["text"].endswith("]")]
    i0 = next(i for i, w in enumerate(W) if w["text"] == w0); i1 = next(i for i, w in enumerate(W) if w["text"] == w1 and i >= i0)
    s0, s1 = W[i0]["start"] - 0.07, W[i1]["end"] + 0.14
    nxt = W[i1 + 1]["start"] - 0.04 if i1 + 1 < len(W) else 1e9
    s1 = min(s1, nxt); s0 = max(s0, (W[i0 - 1]["end"] + 0.02) if i0 > 0 else 0)
    seg = audio[take][int(s0 * SR): int(s1 * SR)].copy()
    n = len(seg); fi, fo = int(0.006 * SR), int(0.03 * SR)
    seg[:fi] *= np.linspace(0, 1, fi); seg[-fo:] *= np.linspace(1, 0, fo)
    d0 = at - (W[i0]["start"] - s0)
    out[int(d0 * SR): int(d0 * SR) + n] += seg
    for w in W[i0:i1 + 1]:
        words.append({"w": w["text"].strip("."*0), "t0": round(w["start"] - W[i0]["start"] + at, 3), "t1": round(w["end"] - W[i0]["start"] + at, 3), "who": who})
    print(f"{who:9s} {at:6.2f}-{W[i1]['end'] - W[i0]['start'] + at:6.2f}  " + " ".join(w["text"] for w in W[i0:i1 + 1]))
wf.write(f"{V}/voice.wav", SR, (np.clip(out, -1, 1) * 32767).astype(np.int16))
os.makedirs(f"{ROOT}/src/videos/fight", exist_ok=True)
json.dump(words, open(f"{ROOT}/src/videos/fight/words.json", "w"), indent=0)
print(len(words), "words")
