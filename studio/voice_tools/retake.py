"""retake.py <onnx> <spk> <ls> <line> <must words,comma> [say override]: loop until whisper hears all must-words; saves take<spk>_line<N>.wav"""
import sys, json, numpy as np, scipy.signal as sg, wave, re
from piper_tts import PiperVoice, SynthesisConfig
from faster_whisper import WhisperModel
v = PiperVoice.load(sys.argv[1]); spk, LS, li = int(sys.argv[2]), float(sys.argv[3]), int(sys.argv[4]); must = sys.argv[5].lower().split(",")
text = sys.argv[6] if len(sys.argv) > 6 else json.load(open("script.json"))[li]["text"]
m = WhisperModel("small.en", compute_type="int8"); SR = v.config.sample_rate
for k in range(16):
    a = np.concatenate([c.audio_float_array for c in v.synthesize(text, SynthesisConfig(length_scale=LS, noise_scale=0.45 + 0.04 * k, noise_w_scale=0.8, speaker_id=spk))])
    s, _ = m.transcribe(sg.resample_poly(a, 16000, SR).astype(np.float32), temperature=0)
    t = " ".join(x.text for x in s).lower(); ok = all(w in t for w in must); print(k, ok, t)
    if ok:
        b = (a / np.abs(a).max() * 0.89 * 32767).astype(np.int16)
        with wave.open(f"take{spk}_line{li}.wav", "wb") as f: f.setnchannels(1); f.setsampwidth(2); f.setframerate(SR); f.writeframes(b.tobytes())
        break
