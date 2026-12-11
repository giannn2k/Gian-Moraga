import json, sys, numpy as np, scipy.io.wavfile as w, scipy.signal as sg
from faster_whisper import WhisperModel
r, a = w.read(sys.argv[1]); a = a.astype(np.float32) / 32768
a = sg.resample_poly(a, 16000, r)
m = WhisperModel("small.en", compute_type="int8")
segs, _ = m.transcribe(a, word_timestamps=True, initial_prompt="Parliament, Thames, Bazalgette, cholera, 1858")
words = [{"w": x.word.strip(), "t0": round(x.start, 3), "t1": round(x.end, 3)} for s in segs for x in s.words]
json.dump(words, open(sys.argv[2], "w"), indent=0)
print(" ".join(x["w"] for x in words)); print(len(words), words[-1]["t1"])
