# Sound for "One Match" (10.000 s): synthesized SFX + an original score, built on the skill's own DSP / instrument kit
# (audio_tpl/dsp.py, instruments.py). Events are locked to the picture constants in story.ts (frames / 30).
# Mix standard from the skill: voice unchanged, music bed ducked -3 dB under speech, SFX stem placed under the voice;
# master to -15 LUFS integrated, true peak <= -1.2 dBTP. Writes mix.wav, stem_*.wav and cues.md next to this file.
import os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, os.path.join(ROOT, "audio_tpl"))
from dsp import (SR, ns, dbg, rng, lp, hp, bp, colored, smooth_noise, ramp, fades, curve, pan, st, place, widen, make_ir,
                 convolve_st, integrated, momentary_max, true_peak, norm_to, read_wav, write_wav, peq)
from instruments import m2f, pad, vibes, glock, timpani, pluck
import json
from scipy import signal

DUR = 10.0
N = ns(DUR)
F = lambda f: f / 30.0  # frame -> seconds
# picture constants (story.ts)
FLASH, STORM_BOLT, SLAM, ROW0, ROW1, DOOR, CLIMB0, CLIMB1, STRIKE, MATCH, LAMP = 46, 135, 136, 104, 200, 200, 207, 243, 247, 261, 274
SHOT_ROOM = 244
cues = []
def cue(t, name, note=""):
    cues.append((t, name, note))

# ---------------------------------------------------------------- SFX
def rain_bed(r):
    """steady rain: pink hiss + dense droplet ticks; outdoors until the lantern room, then muffled on the glass"""
    hiss = bp(colored(N, r, 0.6), 500, 11000, 2)
    ticks = np.zeros(N); idx = r.integers(0, N, 9000); ticks[idx] = r.uniform(0.3, 1.0, len(idx)) * r.choice([-1, 1], len(idx))
    ticks = bp(ticks, 2500, 9000, 2) * 6
    x = hiss * 0.5 + ticks * 0.35
    out = widen(x, r, 13, 0.9)
    inside = curve(N, [(0, 0), (F(SHOT_ROOM) - 0.01, 0), (F(SHOT_ROOM), 1), (F(272), 1), (F(299), 0.45), (DUR, 0.45)])
    muff = widen(lp(x, 900, 2) * 1.3, r, 13, 0.6)
    return out * (1 - inside) + muff * inside * 0.8

def wind(r):
    """gusting wind: band-passed noise with slow gust and pitch-like resonance drift"""
    g = 0.55 + 0.45 * smooth_noise(N, r, 0.35)
    x = bp(colored(N, r, 1.0), 180, 1400, 2) * g
    howl = signal.lfilter(*signal.iirpeak(520 / (SR / 2), 6), colored(N, r, 1.0)) * (0.3 + 0.7 * np.clip(g, 0, 1))
    y = widen(x + 0.6 * howl, r, 17, 1.0)
    return y * curve(N, [(0, 1), (F(SHOT_ROOM) - 0.01, 1), (F(SHOT_ROOM), 0.5), (DUR, 0.6)])[None, :]

def sea(r):
    """swell: brown noise with slow surges; loudest on the open water (shot 3)"""
    surge = 0.5 + 0.5 * np.sin(2 * np.pi * np.arange(N) / SR / 2.4) ** 2
    x = lp(colored(N, r, 1.6), 900, 2) * surge
    crash = bp(colored(N, r, 0.8), 400, 4000, 2) * np.clip(smooth_noise(N, r, 0.6), 0, 1) ** 2
    lvl = curve(N, [(0, 0.6), (F(46), 0.8), (F(104), 1.2), (F(200), 1.0), (F(244), 0.35), (DUR, 0.45)])
    return widen((x + 0.5 * crash) * lvl, r, 21, 1.0)

def thunder(r, dur=3.2, crack=1.0):
    t = np.arange(ns(dur)) / SR
    rum = lp(colored(len(t), r, 1.8), 180, 2) * (np.exp(-t / 1.1) * (1 - np.exp(-t / 0.08))) * (0.7 + 0.3 * smooth_noise(len(t), r, 3))
    ck = bp(r.standard_normal(len(t)), 800, 7000, 2) * np.exp(-t / 0.05) * crack
    return widen(fades(rum * 2.2 + ck, 0.001, 0.4), r, 9, 1.0)

def splash(r, dur=0.55, v=1.0):
    t = np.arange(ns(dur)) / SR
    x = bp(r.standard_normal(len(t)), 700, 6000, 2) * (np.exp(-t / 0.12) * (1 - np.exp(-t / 0.01)))
    bub = np.zeros(len(t))
    for _ in range(6):
        f0, t0 = r.uniform(500, 1400), r.uniform(0.02, 0.3)
        tt = np.clip(t - t0, 0, None)
        bub += np.sin(2 * np.pi * f0 * (1 + 0.6 * tt) * tt) * np.exp(-tt / 0.03) * (t > t0)
    return fades((x + 0.15 * bub) * v, 0.002, 0.08)

def creak(r, dur=0.35, f0=180):
    t = np.arange(ns(dur)) / SR
    rate = f0 * (1 + 0.3 * np.sin(np.pi * t / dur))
    imp = np.zeros(len(t)); ph = np.cumsum(rate) / SR; imp[np.nonzero(np.diff(np.floor(ph)))[0]] = 1
    y = signal.lfilter(*signal.iirpeak(900 / (SR / 2), 8), imp) + 0.6 * signal.lfilter(*signal.iirpeak(2300 / (SR / 2), 10), imp)
    return fades(y * np.sin(np.pi * t / dur) * 0.6, 0.005, 0.05)

def clang_step(r, v=1.0):
    """boot on an iron spiral stair: dull thud + short metal ring"""
    t = np.arange(ns(0.4)) / SR
    thud = lp(r.standard_normal(len(t)), 300, 2) * np.exp(-t / 0.02)
    ring = sum(a * np.sin(2 * np.pi * f * t + r.uniform(0, 6)) * np.exp(-t / d) for f, a, d in [(410, 0.4, 0.09), (1130, 0.25, 0.05), (2380, 0.12, 0.03)])
    return fades((thud + ring) * v, 0.001, 0.05)

def match_strike(r):
    """scratch across the striker (8.23 s) then the head flaring (the 'fsss' at MATCH)"""
    d = F(MATCH) - F(STRIKE) + 0.6
    t = np.arange(ns(d)) / SR
    sc0 = F(MATCH) - F(STRIKE) - 0.16  # the scratch runs into the flare
    scratch = bp(r.standard_normal(len(t)), 2500, 9000, 2) * ((t > sc0) & (t < sc0 + 0.16)) * (0.6 + 0.4 * np.sin(np.pi * np.clip((t - sc0) / 0.16, 0, 1)))
    flare = bp(r.standard_normal(len(t)), 900, 6000, 2) * np.exp(-np.clip(t - sc0 - 0.14, 0, None) / 0.18) * (t > sc0 + 0.14)
    crackle = np.zeros(len(t)); k = r.integers(ns(sc0 + 0.15), len(t), 40); crackle[k] = r.uniform(-1, 1, 40); crackle = hp(crackle, 2000) * 3
    return fades(scratch * 1.0 + flare * 0.9 + crackle * 0.4, 0.001, 0.08), sc0

def lamp_whoomp(r):
    """the lamp takes the flame: low whoomp + air rush, then a warm steady burner hum"""
    t = np.arange(ns(DUR - F(LAMP))) / SR
    whoomp = lp(colored(len(t), r, 1.5), 260, 2) * np.exp(-t / 0.25) * (1 - np.exp(-t / 0.015)) * 2.2
    rush = bp(colored(len(t), r, 0.5), 600, 5000, 2) * np.exp(-t / 0.4) * (1 - np.exp(-t / 0.05))
    burner = lp(colored(len(t), r, 1.0), 400, 2) * 0.25 * (1 - np.exp(-t / 0.2))
    return widen(fades(whoomp + 0.7 * rush + burner, 0.001, 0.1), r, 7, 0.6)

def build_sfx():
    r = rng(7)
    out = np.zeros((2, N))
    out += norm_to(rain_bed(rng(1)), -27, "integrated"); cue(0, "rain bed", "outdoors; muffled on the glass from 8.13 s")
    out += norm_to(wind(rng(2)), -30, "integrated"); cue(0, "wind gusts")
    out += norm_to(sea(rng(3)), -29, "integrated"); cue(0, "sea swell", "peaks on the open water 3.47-6.67 s")
    for f0, v in [(FLASH, 1.0), (STORM_BOLT, 0.85)]:
        place(out, norm_to(thunder(rng(10 + f0)), -16 + 20 * np.log10(v), "momentary"), F(f0) - 0.02); cue(F(f0), "thunder", "on the lightning flash")
    place(out, norm_to(pan(splash(rng(20), 0.9, 1.0), -0.2), -18), F(SLAM)); cue(F(SLAM), "wave slams the boat", "camera kick")
    # oar strokes: blades enter the water every 1.5 s (oar rotation 4.2 rad/s), creak on each pull
    t = F(ROW0) + 0.2
    while t < F(ROW1):
        place(out, norm_to(pan(splash(rng(int(t * 100)), 0.4, 0.7), -0.4), -24), t); place(out, norm_to(pan(splash(rng(int(t * 100) + 1), 0.4, 0.7), 0.4), -24), t + 0.03)
        place(out, norm_to(creak(rng(int(t * 7))), -27), t + 0.35)
        cue(t, "oar stroke + rowlock creak"); t += 2 * np.pi / 4.2
    place(out, norm_to(creak(rng(91), 0.7, 120), -22), F(DOOR) + 0.1); cue(F(DOOR) + 0.1, "tower door groans")
    for i, ts in enumerate(np.arange(F(CLIMB0), F(CLIMB1), 0.19)):
        place(out, norm_to(pan(clang_step(rng(100 + i), 0.8 + 0.2 * (i % 2)), (-0.3 if i % 2 else 0.3)), -28 - i * 0.2), ts)
    cue(F(CLIMB0), "boots on the iron stair", "accelerating climb up the shaft")
    m, sc0 = match_strike(rng(5)); place(out, norm_to(m, -17), F(STRIKE)); cue(F(STRIKE) + sc0, "match scratch", "-> flare at f261, 2 f before 'match'")
    place(out, norm_to(lamp_whoomp(rng(6)), -15), F(LAMP)); cue(F(LAMP), "lamp catches (whoomp + burner)")
    return out

# ---------------------------------------------------------------- music (original): A minor ache -> A major when the lamp lights
def build_music():
    r = rng(11)
    out = np.zeros((2, N + ns(2)))
    A = lambda *ms: [m2f(m) for m in ms]
    # low strings-like pad: Am (0-3.4) -> F (3.4-6.7) -> Dm/A (6.7-8.6) -> E sus (8.6-9.13) -> A major (9.13-)
    chords = [(0.0, 3.45, A(45, 52, 57, 60, 64)), (3.45, 3.3, A(41, 48, 53, 57, 60)), (6.75, 1.85, A(45, 50, 53, 57, 62)),
              (8.6, F(LAMP) - 8.6, A(40, 47, 52, 57, 59)), (F(LAMP), DUR - F(LAMP) + 0.5, A(45, 52, 57, 61, 64, 69))]
    for t0, d, fr in chords:
        v = 0.55 if t0 < F(LAMP) else 0.8
        p = pad(fr, d, v, r, att=0.5 if t0 else 0.05, rel=0.6, warm=700 if t0 < F(LAMP) else 1400, detune=8)
        i = ns(t0); out[:, i:i + p.shape[1]] += p[:, : out.shape[1] - i]
    # a slow, lonely vibraphone line (A minor) over the first half; the match answers on a high glock
    line = [(0.05, 76), (1.5, 72), (2.6, 71), (3.5, 69), (5.0, 72), (6.0, 71), (6.8, 67), (7.6, 69)]
    for t0, mnum in line:
        v = vibes(m2f(mnum), 0.35, r, dur=1.8); place(out, pan(v, 0.25), t0)
    place(out, pan(glock(m2f(88), 0.45, r, 1.6), 0.3), F(MATCH))
    for k, mnum in enumerate([69, 73, 76, 81]):  # the lamp: an A-major bloom, rising
        place(out, pan(vibes(m2f(mnum), 0.5, r, dur=1.4), -0.3 + 0.2 * k), F(LAMP) + 0.07 * k)
    place(out, timpani(m2f(33), 0.6, r, 2.0), F(LAMP))
    place(out, timpani(m2f(33), 0.35, r, 1.6), 0.0)  # the hook's low drum
    out = out[:, :N]
    ir = make_ir(2.4, 3, pre=0.02, hf=1.4)
    return out + 0.35 * convolve_st(out, ir)

# ---------------------------------------------------------------- mix
def main():
    v, sr = read_wav(os.path.join(ROOT, "voice", "voice.wav"))
    v = st(v[0] if v.shape[0] > 1 else v[0])
    v = signal.resample_poly(v, SR, sr, axis=-1)[:, :N]
    v = np.pad(v, ((0, 0), (0, N - v.shape[1])))
    voice = v * 1.0  # voice unchanged
    words = json.load(open(os.path.join(ROOT, "voice", "words.json")))
    speech = np.zeros(N)
    for w in words: speech[ns(w["t0"]):ns(w["t1"] + 0.12)] = 1
    duck = dbg(-3.0 * signal.sosfiltfilt(signal.butter(1, 6 / (SR / 2), output="sos"), speech))  # -3 dB under speech, smoothed
    music = build_music()
    lv = integrated(voice)
    music = norm_to(music, lv - 10.0, "integrated") * duck[None, :]  # "+3 dB music": bed sits 10 LU under the voice
    sfx = build_sfx()
    duck_fx = dbg(-5.0 * signal.sosfiltfilt(signal.butter(1, 6 / (SR / 2), output="sos"), speech))
    sfx = sfx * dbg(-6.0) * dbg(lv - integrated(sfx)) * duck_fx[None, :]  # "SFX -6 dB" under the voice, dipped 5 dB more while she speaks
    mix = voice + music + sfx
    mix *= dbg(-15.0 - integrated(mix))
    # simple look-ahead peak limiter to -1.2 dBTP (4x oversampled detection)
    ceil = dbg(-1.2)
    up = np.abs(signal.resample_poly(mix, 4, 1, axis=-1)).max(axis=0).reshape(-1, 4).max(axis=1)[:N]
    g = np.minimum(1.0, ceil / np.maximum(up, 1e-9))
    g = ndmin(g, ns(0.005))
    g = signal.sosfiltfilt(signal.butter(1, 40 / (SR / 2), output="sos"), g)
    g = np.minimum(g, ndmin(np.minimum(1.0, ceil / np.maximum(up, 1e-9)), ns(0.002)))
    mix *= g[None, :]
    mix = fades(mix, 0.002, 0.25)
    write_wav(os.path.join(HERE, "mix.wav"), mix)
    for name, x in [("voice", voice), ("music", music), ("sfx", sfx)]:
        write_wav(os.path.join(HERE, f"stem_{name}.wav"), x)
    rep = f"integrated {integrated(mix):.1f} LUFS, true peak {true_peak(mix):.2f} dBTP, length {mix.shape[1] / SR:.3f} s"
    with open(os.path.join(HERE, "cues.md"), "w") as fh:
        fh.write("# One Match - sound cues\n\n| t (s) | frame | event | note |\n|---|---|---|---|\n")
        for t, n_, note in sorted(cues): fh.write(f"| {t:.2f} | {round(t * 30)} | {n_} | {note} |\n")
        fh.write(f"\nMusic: A minor pad + vibraphone line; glock on the match (f{MATCH}); A-major bloom + timpani when the lamp lights (f{LAMP}).\n\n{rep}\n")
    print(rep)

def ndmin(x, w):
    from scipy.ndimage import minimum_filter1d
    return minimum_filter1d(x, w, mode="nearest")

if __name__ == "__main__":
    main()
