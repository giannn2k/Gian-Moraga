# Sound for "The Last Nugget" (1800 f @ 30 fps = 60 s): four ElevenLabs voices placed by nugget_voice.py (used as
# delivered: level only), an ORIGINAL synthesized score (dark intro drone + taiko -> phonk groove (808 slides, tuned
# cowbell riff, hats, clap) under the power-up + fight -> sad music box for the flashback -> heavier phonk drop for the
# final form -> slow-motion choir for the dive -> CUT DEAD on the record scratch -> bouncy walking tune -> a funky
# bass sting under TO BE CONTINUED) and synthesized SFX: vine booms on every meme card, aura roar, ground crack, glass
# shatter, punches, finger block, zips, bass boost, pigeon flaps + coo, crickets, power-down, footsteps, wind.
# Mix: voice first; music ducked under speech; master -16 LUFS integrated, true peak <= -1.3 dBTP.
import os
import sys
import json
import shutil
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(ROOT, "audio_tpl"))
from dsp import (SR, TAU, ns, tt, dbg, rng, lp, hp, bp, colored, smooth_noise, fades, pan, st, place, widen, phase,
                 integrated, true_peak, read_wav, write_wav)
import instruments as I
import sfx_gen as G
from lastmatch_sound import limiter, clicks
from stink_sound import whip_whoosh, record_scratch

VOICE_WAV = "/home/user/nugget-short/voice/voice.wav"
WORDS = json.load(open(os.path.join(ROOT, "src/videos/nugget/words.json")))
OUT = os.path.join(HERE, "nugget")
PUBLIC = os.path.join(ROOT, "public/nugget/mix.wav")
FPS, END = 30, 1800
N = END * SR // FPS
T = lambda f: f / FPS
m2f = I.m2f

# picture times (frames) - from src/videos/nugget/shots.ts + fx.tsx
CARDS = [8, 291, 784, 1012, 1402, 1724]           # vine boom on every meme card
CUTS = [106, 210, 330, 450, 520, 548, 600, 660, 1060, 1100, 1150, 1195, 1350, 1470, 1560]
CRACKS = [362, 392, 420]
GLASS = 443
PUNCH = [527, 535, 543, 556, 566]
BLOCK = 577
FLICK, LAND = 662, 688
SNATCH = 745
CHARGE = (900, 932)
BURST = 932
BASS = 1012
ZIP, POP = 1064, 1072
DIVE = (1205, 1350)
FLAPS = (1352, 1395)
COO = 1380
SCRATCH = 1395
CRICKETS = (1404, 1462)
THUD = 1464
POWERDOWN = 1548
STEPS = (1574, 1722)


def speech_env(pre=0.06, post=0.12):
    n_ctrl = int(N / SR * 1000) + 2
    va = np.zeros(n_ctrl)
    for w in WORDS:
        va[max(0, int((w["t0"] - pre) * 1000)): int((w["t1"] + post) * 1000)] = 1
    e, out = 0.0, np.zeros(n_ctrl)
    ka, kr = 1 - np.exp(-1 / 70), 1 - np.exp(-1 / 450)
    for i in range(n_ctrl):
        e += (va[i] - e) * (ka if va[i] > e else kr)
        out[i] = e
    return np.interp(np.arange(N) / SR, np.arange(n_ctrl) / 1000, out)


# ------------------------------------------------------------------ synth voices
def sat(x, k=2.5):
    return np.tanh(k * x) / np.tanh(k)


def b808(f, dur, vel=0.9, slide_to=None, dist=2.2):
    """808 bass: sine with a pitch-drop attack, optional glide to the next note, soft-clipped"""
    t = tt(dur)
    f1 = f if slide_to is None else slide_to
    fr = f * (1 + 1.6 * np.exp(-t / 0.012)) + (f1 - f) * np.clip((t - dur * 0.55) / (dur * 0.35), 0, 1)
    y = np.sin(phase(fr)) * np.exp(-t / (dur * 0.9 + 0.2))
    y = sat(y * 1.2, dist) * vel
    return fades(y, 0.001, 0.04)


def cowbell(f, vel=0.6, dur=0.28):
    """tuned 808-style cowbell: two detuned square-ish partials through a band-pass, fast decay"""
    t = tt(dur)
    sq = lambda ff: np.tanh(4 * np.sin(phase(np.full(len(t), ff))))
    y = sq(f) + 0.7 * sq(f * 1.48)
    y = bp(y, f * 0.8, f * 4.5, 2) * (np.exp(-t / 0.06) * 0.7 + np.exp(-t / 0.22) * 0.3)
    return fades(y * vel, 0.0005, 0.03)


def hat(r, vel=0.3, dur=0.05, open_=False):
    n = ns(0.3 if open_ else dur)
    t = np.arange(n) / SR
    y = hp(r.standard_normal(n), 7000, 2) * np.exp(-t / (0.09 if open_ else 0.012))
    return fades(y * vel, 0.0003, 0.01)


def clap(r, vel=0.6):
    n = ns(0.35)
    t = np.arange(n) / SR
    env = np.zeros(n)
    for k, d in enumerate([0, 0.011, 0.022, 0.034]):
        env += (t >= d) * np.exp(-np.clip(t - d, 0, None) / (0.006 if k < 3 else 0.12))
    y = bp(r.standard_normal(n), 900, 5000, 2) * env
    return fades(y * vel, 0.0003, 0.02)


def kick(vel=0.9):
    t = tt(0.45)
    y = np.sin(phase(48 + 140 * np.exp(-t / 0.03))) * np.exp(-t / 0.16)
    return fades(sat(y, 1.6) * vel, 0.0005, 0.02)


def taiko(r, vel=1.0):
    t = tt(2.0)
    y = np.sin(phase(62 * (1 + 0.5 * np.exp(-t / 0.02)))) * np.exp(-t / 0.45) + 0.4 * np.sin(phase(98 + 0 * t)) * np.exp(-t / 0.2)
    y += lp(r.standard_normal(len(t)), 600, 2) * np.exp(-t / 0.03) * 0.8
    return fades(y * vel, 0.0005, 0.2)


def vine_boom(r):
    """deep cartoon 'boom': sub sine drop 95 -> 38 Hz, saturated, long tail + a dull thud + room smear"""
    t = tt(2.2)
    y = np.sin(phase(38 + 57 * np.exp(-t / 0.09))) * (np.exp(-t / 0.55))
    y = sat(y * 1.4, 2.6)
    y += lp(r.standard_normal(len(t)), 250, 2) * np.exp(-t / 0.05) * 0.9
    y += 0.25 * lp(r.standard_normal(len(t)), 900, 1) * np.exp(-t / 0.5) * smooth_noise(len(t), r, 8)
    return widen(fades(y, 0.0005, 0.3), r, 17, 0.6)


def punch(r, big=1.0):
    t = tt(0.32)
    y = np.sin(phase(70 + 160 * np.exp(-t / 0.015))) * np.exp(-t / 0.07) * 1.2
    y += bp(r.standard_normal(len(t)), 600, 6000, 2) * np.exp(-t / 0.012) * 0.9
    y += lp(r.standard_normal(len(t)), 300) * np.exp(-t / 0.05) * 0.5
    return fades(sat(y * big, 2.0), 0.0003, 0.03)


def tink(r):
    """finger block: a bright tiny 'tink' on top of the huge impact"""
    t = tt(0.9)
    y = sum(a * np.sin(TAU * f * t) * np.exp(-t / d) for f, a, d in [(2650, 1.0, 0.25), (5300 * 1.01, 0.4, 0.12), (7900, 0.2, 0.06)])
    return fades(y * 0.6, 0.0003, 0.1)


def glass_shatter(r, dur=1.4):
    n = ns(dur)
    y = np.zeros(n)
    y += bp(r.standard_normal(n), 2500, 11000, 2) * np.exp(-np.arange(n) / (SR * 0.08)) * 1.2
    for _ in range(70):
        t0 = r.exponential(0.18)
        if t0 >= dur - 0.15:
            continue
        c = G.clink(r, f0=np.exp(r.uniform(np.log(2500), np.log(8000))), dur=0.12)
        i = int(t0 * SR)
        y[i:i + len(c)] += c[: n - i] * r.uniform(0.2, 0.8) * np.exp(-t0 / 0.4)
    return widen(fades(y, 0.0005, 0.1), r, 9, 0.9)


def crack(r):
    t = tt(0.6)
    y = np.zeros(len(t))
    for k in range(9):
        i = int(r.uniform(0, 0.25) * SR)
        b = hp(r.standard_normal(ns(0.02)), 600) * np.exp(-np.arange(ns(0.02)) / (SR * 0.004))
        y[i:i + len(b)] += b * r.uniform(0.4, 1.0)
    y += lp(colored(len(t), r, -1.5), 120, 2) * np.exp(-t / 0.25) * 1.4
    return fades(y, 0.0005, 0.05)


def charge(r, dur, f0=80, f1=420):
    """aura charge-up: rising detuned saws + rising filtered noise with tremolo"""
    t = tt(dur)
    f = f0 * (f1 / f0) ** (t / dur)
    y = sum(np.sin(k * phase(f * d)) / k for d in (1.0, 1.007, 0.994) for k in range(1, 7))
    y = lp(y, 1600, 2) * 0.25
    nz = bp(r.standard_normal(len(t)), 300, 4000, 2) * (t / dur) ** 1.5 * 0.6
    trem = 0.75 + 0.25 * np.sin(TAU * (6 + 14 * t / dur) * t)
    return widen(fades((y + nz) * trem * (0.3 + 0.7 * t / dur), 0.05, 0.03), r, 11, 0.8)


def roar(r, dur):
    """anime power-up roar: a growl (distorted low saw with jitter) + wind-like noise rush"""
    t = tt(dur)
    f = 55 * (1 + 0.04 * smooth_noise(len(t), r, 9))
    y = sat(sum(np.sin(k * phase(f)) / k for k in range(1, 10)) * 0.6, 3.0) * 0.6
    y += bp(r.standard_normal(len(t)), 200, 2500, 2) * (0.4 + 0.6 * smooth_noise(len(t), r, 3) ** 2)
    env = np.clip(t / 0.4, 0, 1) * np.clip((dur - t) / 0.4, 0, 1)
    return widen(fades(y * env, 0.02, 0.1), r, 13, 0.8)


def zip_(r, up=True):
    t = tt(0.16)
    f = (300 * 10 ** (t / 0.16)) if up else (3000 * 0.1 ** (t / 0.16))
    y = np.sin(phase(f)) * 0.6 + bp(r.standard_normal(len(t)), 1500, 8000, 1) * 0.5
    return fades(y * np.sin(np.pi * t / 0.16), 0.002, 0.01)


def pop(r):
    t = tt(0.12)
    y = np.sin(phase(900 * np.exp(-t / 0.03) + 250)) * np.exp(-t / 0.03)
    return fades(y, 0.0005, 0.01)


def bass_boost(r):
    """'bass boosted' drop: a massive clipped sub + noise wall that dies over a second"""
    t = tt(1.6)
    y = sat(np.sin(phase(40 + 20 * np.exp(-t / 0.2))) * 2.5, 4.0) * np.exp(-t / 0.7)
    y += lp(r.standard_normal(len(t)), 400) * np.exp(-t / 0.12) * 0.8
    return fades(y, 0.0005, 0.2)


def flaps(r, dur):
    n = ns(dur)
    t = np.arange(n) / SR
    am = np.clip(np.sin(TAU * 9.5 * t), 0, None) ** 2
    y = bp(r.standard_normal(n), 400, 3500, 2) * am * 0.9
    return fades(y, 0.02, 0.05)


def coo(r):
    t = tt(0.7)
    f = 330 + 40 * np.sin(np.pi * t / 0.7)
    y = (np.sin(phase(f)) + 0.3 * np.sin(2 * phase(f))) * np.clip(np.sin(TAU * 4.2 * t), 0, None) ** 0.6 * np.sin(np.pi * t / 0.7)
    return fades(lp(y, 1400) * 0.7, 0.01, 0.05)


def power_down(r):
    t = tt(0.75)
    f = 1400 * (0.08 ** (t / 0.75))
    y = np.sin(phase(f)) * (1 - t / 0.75) + 0.3 * bp(r.standard_normal(len(t)), 500, 4000, 1) * np.exp(-t / 0.1)
    return fades(y * 0.7, 0.002, 0.05)


def slow_whoosh(r, dur):
    y = G.whoosh(dur, r, peak=dur * 0.6, f_lo=90, f_hi=700, width=0.9, tail=dur * 0.4, air=0.2)
    return widen(fades(y, 0.2, 0.3), r, 13, 0.9)


# ------------------------------------------------------------------ SFX
def build_sfx():
    r = rng(2026)
    out = np.zeros((2, N))

    def ev(x, f, g_db, p=0.0, center=0.0):
        x = st(x) if x.ndim == 1 else x
        if p:
            x = pan(x.mean(0), p)
        place(out, x * dbg(g_db), max(0.0, T(f) - center))
    # wind on the roof (opening and the quiet ending)
    ev(G.breeze(T(330), r, 1.0, 0.25, 1100), 0, -18)
    ev(G.breeze(T(END - 1395), r, 0.8, 0.2, 900), 1395, -22)
    for f in CARDS:
        ev(vine_boom(r), f, -6)
    for f in CUTS:
        y, c = whip_whoosh(r, 0.3, 0.8)
        ev(y, f, -20, center=c)
    # Fanum powers up: roar + aura charge + cracks + glass
    ev(roar(r, T(450 - 345)), 345, -16)
    ev(charge(r, T(443 - 340), 60, 300), 340, -18)
    for i, f in enumerate(CRACKS):
        ev(crack(r), f, -9 + i)
    ev(glass_shatter(r), GLASS, -9)
    # the fight
    y, c = whip_whoosh(r, 0.5, 1.2)
    ev(y, 462, -14, center=c)
    for i, f in enumerate(PUNCH):
        y, c = whip_whoosh(r, 0.18, 1.3)
        ev(y, f - 2, -18, p=(-0.2 if i % 2 else 0.2), center=c)
        ev(punch(r, 0.8), f, -12, p=(-0.2 if i % 2 else 0.2))
    ev(punch(r, 1.4), BLOCK, -6)
    ev(tink(r), BLOCK, -14)
    y, c = whip_whoosh(r, 0.45, 1.3)
    ev(y, FLICK, -12, center=c)
    ev(punch(r, 1.0), FLICK, -10)
    ev(punch(r, 0.7), LAND, -12)
    # flashback: snatch
    y, c = whip_whoosh(r, 0.3, 1.0)
    ev(y, SNATCH, -14, center=c)
    ev(G.hurrah(r, 300, 1.3, kid=True) * 0.4, SNATCH + 6, -22, p=-0.3)
    # final form
    ev(charge(r, T(CHARGE[1] - CHARGE[0]), 90, 600), CHARGE[0], -12)
    ev(roar(r, T(1060 - BURST)), BURST, -19)
    ev(punch(r, 1.5), BURST, -9)
    ev(bass_boost(r), BASS, -6)
    # teleport
    ev(zip_(r, True), ZIP, -12)
    ev(pop(r), POP, -14)
    y, c = whip_whoosh(r, 0.35, 1.0)
    ev(y, POP + 2, -16, center=c)
    # slow-motion dive
    ev(slow_whoosh(r, T(DIVE[1] - DIVE[0])), DIVE[0], -12)
    # the pigeon
    ev(flaps(r, T(FLAPS[1] - FLAPS[0])), FLAPS[0], -14, p=0.2)
    ev(coo(r), COO, -14)
    ev(record_scratch(r), SCRATCH - 1, -8)
    ev(flaps(r, 1.4), SCRATCH + 4, -18, p=-0.3)
    ev(G.crickets(T(CRICKETS[1] - CRICKETS[0]), r, 3), CRICKETS[0], -20)
    ev(punch(r, 0.6), THUD, -14)
    ev(punch(r, 0.5), THUD + 3, -15)
    ev(power_down(r), POWERDOWN, -12)
    ev(pop(r), POWERDOWN + 20, -20)
    # footsteps of the two walking off
    t, k = T(STEPS[0]), 0
    while t < T(STEPS[1]):
        place(out, pan(G.stroll_step(r, 0.4), -0.15 if k % 2 else 0.15) * dbg(-24), t)
        t += 0.27 + 0.03 * (k % 3)
        k += 1
    return out


# ------------------------------------------------------------------ MUSIC
BPM = 140.0
B = 60 / BPM          # beat
S16 = B / 4
COW = [61, None, 64, None, 61, 56, None, 59, 61, None, None, 64, 66, 64, 61, None,
       61, None, 64, None, 68, 66, None, 64, 61, None, 59, None, 56, None, 59, 61]      # original riff (C# minor)
BASSLINE = [(0, 37, 0.75), (3, 37, 0.5), (6, 40, 0.5, 37), (8, 32, 0.75), (11, 35, 0.5), (14, 37, 0.25)]   # (16th, midi, dur beats, slide)


def phonk(out, r, t0, t1, heavy=False, gain=1.0):
    """phonk groove from t0 to t1 (s): 808 bass, cowbell riff, 16th hats with rolls, clap on 3 (half-time), kick"""
    def put(x, t, p=0.0, g=1.0):
        if t < t1 and t * SR < N:
            place(out, pan(x * g * gain, p) if x.ndim == 1 else x * g * gain, t)
    bars = int(np.ceil((t1 - t0) / (16 * S16)))
    for b in range(bars):
        tb = t0 + b * 16 * S16
        for item in BASSLINE:
            s16, m, d = item[0], item[1], item[2]
            sl = m2f(item[3]) if len(item) > 3 else None
            put(b808(m2f(m - 12), d * B, 0.9, sl and sl / 2, 3.2 if heavy else 2.2), tb + s16 * S16, 0.0, 1.0)
        for s16 in (0, 6, 10):
            put(kick(0.8), tb + s16 * S16, 0.0, 0.7)
        put(clap(r, 0.7), tb + 8 * S16, 0.05)
        if heavy:
            put(clap(r, 0.5), tb + 12 * S16, -0.05, 0.6)
        for s16 in range(16):
            roll = (b % 2 == 1 and s16 >= 12)
            put(hat(r, 0.22 if s16 % 2 else 0.32), tb + s16 * S16, 0.25)
            if roll:
                put(hat(r, 0.18), tb + (s16 + 0.5) * S16, 0.25)
        for s16 in range(16):
            n_ = COW[(b % 2) * 16 + s16]
            if n_ is not None:
                put(cowbell(m2f(n_ + 12), 0.5 if heavy else 0.42), tb + s16 * S16, -0.2)
                if heavy:
                    put(cowbell(m2f(n_ + 24), 0.18), tb + s16 * S16 + 0.004, 0.3)
        if heavy and b % 2 == 0:
            put(I.pad([m2f(49), m2f(52), m2f(56)], 16 * S16 * 2, vel=0.22, r=r, att=0.3, rel=0.6, warm=1400.0), tb, 0.0)


def build_music():
    r = rng(4747)
    out = np.zeros((2, N))

    def put(x, t, p=0.0, g=1.0):
        if t * SR < N:
            place(out, pan(x * g, p) if x.ndim == 1 else x * g, t)
    # A 0..11 s: dark drone + taiko on "Two" and "nugget", heartbeat thumps, a riser into the power-up
    put(I.pad([m2f(37), m2f(44), m2f(49)], 11.2, vel=0.35, r=r, att=1.0, rel=0.4, warm=500.0), 0.0)
    put(taiko(r, 1.0), 0.5)
    put(taiko(r, 1.0), 2.75)
    for k, t in enumerate(np.arange(3.9, 10.9, 0.82)):
        put(kick(0.5), t, 0.0, 0.6)
        put(kick(0.35), t + 0.2, 0.0, 0.45)
    put(charge(r, 1.6, 120, 500), 9.6, 0.0, 0.5)
    # B 11..23.2 s: phonk groove (power-up + fight)
    phonk(out, r, 11.0, 23.2, heavy=False, gain=1.0)
    # C 23.2..27.4 s: flashback, sad music box (C# minor, slow)
    mb = [(61, 0.0), (64, 0.5), (68, 1.0), (66, 1.5), (64, 2.0), (61, 2.5), (59, 3.0), (61, 3.6)]
    for m, dt in mb:
        put(I.musicbox(m2f(m + 12), vel=0.5, r=r, dur=1.6), 23.3 + dt, 0.1)
    put(I.pad([m2f(49), m2f(52), m2f(56)], 4.2, vel=0.18, r=r, att=0.5, rel=0.8, warm=700.0), 23.2)
    # D 27.4..30 s: heartbeat + reverse riser into the drop
    for t in (27.6, 28.4, 29.1):
        put(kick(0.45), t, 0.0, 0.6)
        put(kick(0.32), t + 0.19, 0.0, 0.45)
    put(charge(r, 1.4, 150, 900), 28.6, 0.0, 0.5)
    # E 30..39.8 s: the phonk DROP (heavier)
    phonk(out, r, 30.0, 39.8, heavy=True, gain=1.15)
    # F 39.8..46.5 s: slow motion - choir pad + slow deep hits; CUT DEAD at the scratch (46.5 s)
    put(I.pad([m2f(37), m2f(44), m2f(49), m2f(56)], 6.8, vel=0.4, r=r, att=1.2, rel=0.05, warm=1100.0), 39.8)
    for t in np.arange(40.0, 46.4, 60 / 70):
        put(b808(m2f(25), 0.7, 0.7, None, 2.0), t, 0.0, 0.8)
        put(clap(r, 0.25), t + 30 / 70, 0.0, 0.5)
    # cut dead
    out[:, int(T(1395) * SR):int(52.0 * SR)] = 0.0
    # H 52..57.3 s: bouncy walking tune (100 bpm), light
    b2 = 0.6
    walk = [(61, 64, 68), (59, 63, 66), (57, 61, 64), (59, 63, 66)]
    mel = [73, 75, 76, 75, 73, 71, 73, None, 76, 78, 80, 78, 76, 75, 73, None]
    t, k = 52.0, 0
    while t < 57.3:
        ch = walk[(k // 4) % 4]
        put(I.pluck(m2f(ch[0] - 24), vel=0.5, r=r, dur=0.4, bright=0.35), t, -0.1)
        if k % 2:
            for n_ in ch:
                put(I.pluck(m2f(n_), vel=0.22, r=r, dur=0.25, bright=0.6), t, 0.15)
        m = mel[k % 16]
        if m:
            put(I.glock(m2f(m), vel=0.25, r=r, dur=0.8), t, 0.25)
        put(hat(r, 0.12), t + b2 / 2, 0.2)
        t += b2
        k += 1
    # I 57.4..60 s: TO BE CONTINUED - funky bass sting
    riff = [(37, 0.0), (37, 0.2), (40, 0.4), (42, 0.6), (44, 0.8), (42, 1.15), (40, 1.35), (37, 1.6), (35, 1.95), (37, 2.15)]
    for m, dt in riff:
        put(I.pluck(m2f(m), vel=0.85, r=r, dur=0.4, bright=0.55), 57.42 + dt, 0.0)
    for dt in (0.0, 0.4, 0.8, 1.2, 1.6, 2.0):
        put(kick(0.55), 57.42 + dt, 0.0, 0.7)
        put(clap(r, 0.35), 57.42 + dt + 0.2, 0.0, 0.5)
    out = hp(out, 30)
    return out


def main():
    os.makedirs(OUT, exist_ok=True)
    v, sr = read_wav(VOICE_WAV)
    v = v if v.ndim == 1 else v.mean(0)
    v = np.pad(v, (0, max(0, N - len(v))))[:N]
    vs = st(v)
    sp = speech_env()
    mus = build_music()
    sfx = build_sfx()
    lv = integrated(vs)
    mus *= dbg((lv - 12) - integrated(mus))
    mus *= dbg(-7.0 * sp)
    sfx *= dbg((lv - 8) - integrated(sfx))
    sfx *= dbg(-4.0 * sp)
    mix = vs + mus + sfx
    mix *= dbg(-16.0 - integrated(mix))
    mix = limiter(mix, -1.3)[0]
    mix *= dbg(-16.0 - integrated(mix))
    mix = limiter(mix, -1.3)[0]
    write_wav(os.path.join(OUT, "mix.wav"), mix)
    write_wav(os.path.join(OUT, "stem_voice.wav"), vs)
    write_wav(os.path.join(OUT, "stem_music.wav"), mus)
    write_wav(os.path.join(OUT, "stem_sfx.wav"), sfx)
    os.makedirs(os.path.dirname(PUBLIC), exist_ok=True)
    shutil.copy(os.path.join(OUT, "mix.wav"), PUBLIC)
    print("mix LUFS %.2f  TP %.2f  voice %.1f  music %.1f  sfx %.1f  dur %.2f" % (integrated(mix), true_peak(mix), integrated(vs),
          integrated(mus), integrated(sfx), mix.shape[1] / SR))
    clicks(mix, "mix")


if __name__ == "__main__":
    main()
