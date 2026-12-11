# Sound for "The Syrup Wave" (Great Molasses Flood, Boston 1919; 2110 f @ 30 fps = 70.333 s): synthesized SFX + an
# original score. Same pipeline and standards as audio/lastmatch_sound.py (whose synth + QA helpers are imported here):
# voice unchanged (gain only), music ~8.5 LU under the voice and ducked -4 dB under speech, SFX = naive level - 6 dB and
# ducked -5 dB, a speech-keyed 1-4 kHz pocket in the beds, a voice-keyed rider (beds >= 7 LU under the speaking voice),
# master -15 LUFS integrated, true peak <= -1.2 dBTP.
#
# Writes audio/molasses/: mix.wav, stem_voice.wav, stem_music.wav, stem_sfx.wav (at mix gain, pre-limiter), cues.md.
#
# RE-TIMING: every picture time lives in FR below (frames @ 30 fps; source src/videos/molasses/shots.ts + MKICKS and
# /home/user/molasses-short/voice/words.json). Change a number and re-run (~1 min).
import os
import sys
import json
import time
import numpy as np
from scipy import signal, ndimage

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(ROOT, "audio_tpl"))
from dsp import (SR, TAU, ns, tt, dbg, rng, lp, hp, bp, peq, reson, resbank, colored, smooth_noise, fades, curve, pan, st,
                 place, widen, make_ir, convolve_st, integrated, momentary, short_term, lra, true_peak, norm_to, read_wav,
                 write_wav, modal, phase, shape)
import instruments as I
import sfx_gen as G
from lastmatch_sound import (gull, lapping, metal_clank, thunder, splash, sparks, wind, reed, spic, lowpulse, bone, bell, M, Fq,
                             limiter, lufs, margins, band_db, voice_band_snr, clicks, BANDS, log)

VOICE_DIR = "/home/user/molasses-short/voice"
OUT = os.path.join(HERE, "molasses")

# =====================================================================================================================
# PICTURE CONSTANTS (frames @ 30 fps) - the ONLY place timing lives
# =====================================================================================================================
FR = dict(
    END=2110,
    # cold open (the wave, warm light)
    SPLAT=102,                    # syrup splat into the kid's tin cup (kick, "syrup!")
    FLY0=125, FLY1=232,           # flash -> fly-through with the wave front
    CALM=232,                     # hard tonal shift: calm winter harbour (dissolve 227-237)
    GIANT=308,                    # tilt up the tank on "giant"
    # leaks, kids, paint
    DRIP0=407, DRIP1=521,         # slow sticky drips (seam CU + kids)
    KIDS0=452, KIDS1=495,         # kids run on cobbles with cups
    COMPANY=521, POINT=537,       # company man, confident point
    ROLL0=568, ROLL1=620,         # paint-roller strokes (phase freezes at 620)
    SHOW_DRIP=652,                # deadpan: one drip right after "show." (word 641-650)
    WARM=654,                     # warm January day (dissolve 649-659): meltwater drips
    # pressure, rivets, burst
    GROAN0=712, GROAN1=803,       # tank groans + creaks building
    STRAIN=791,                   # heavy rivet strain (push-in "in" key)
    HEADS=859,                    # townsfolk heads snap to the tank
    MG0=862, MG1=884,             # machine-gun run of rivet pops (distant)
    RIV0=907, RIV1=940,           # CU: rivets fire one by one, with ricochets
    KICKS=(921, 926, 931, 936),   # camera kicks = the big rivets
    BURST=965,                    # tank splits: steel rip + gloop flood roar (kick 0.06)
    DEADPAN=1001,                 # near silence, "Luckily, molasses is slow."
    DRIP_SLOW=1049,               # one slow drip lands on "slow"
    WAVE=1057,                    # flash: the crest races at camera
    IMPACT=1120,                  # impact (kick 0.05) - fills frame on "not"
    HOUSE=1148,                   # house cracks off its foundation
    GIRDER=1190,                  # El girder twists: metal screech
    WAGON=1255,                   # wagon splashes into the harbour
    KITCHEN=1287,                 # dissolve 1282-1292 to the kitchen
    ICEBOX=1292,                  # icebox door clunk (door 1290-1300)
    POUR0=1343, POUR1=1380,       # honey pour
    SPOON=1420,                   # stuck spoon: comic tug "boing"
    FLOOD=1447,                   # flood setting, sticky struggles (dissolve 1442-1452)
    COOL=1500,                    # struggles freeze: sound dies as it cools (to ~1525)
    QUIET=1558,                   # respectful near-silence: wind + one bell
    BELL=1572,
    COURT=1609,                   # courtroom
    GAVEL=1663,
    DOOR=1741,                    # office door creaks open: twist reveal (kick 1745)
    DING=1830,                    # adding-machine ding ("accountant")
    PAPER=1872,                   # blueprint turned
    TANK=1898,                    # back at the tank (dissolve 1893-1903): ominous
    BUCKET=1930,                  # tiny bucket slosh
    PLIP=2016,                    # final drip into the tin cup on "molasses"
    CREAK=2050,                   # single low tank creak
)

FPS = 30
T = lambda f: f / FPS
DUR = FR["END"] / FPS
N = ns(DUR)                       # 3,376,000 samples

TARGET_LUFS, CEIL_DBTP = -15.0, -1.35
MUSIC_REL, SFX_REL = -8.5, -6.0
DUCK_MUSIC, DUCK_SFX = -4.0, -5.0
POCKET_DB, RIDE_MARGIN, RIDE_MAX = -5.0, 7.5, -12.0
MUSIC_TRIM = [(0, 232, 0.0), (232, 712, 7.0), (712, 1001, 0.0), (1057, 1287, 0.0), (1287, 1447, 5.0), (1447, 1609, 2.0),
              (1609, 1898, 5.0), (1898, 2110, 0.0)]
SFX_TRIM = [(0, 2110, 0.0)]

cues = []


def cue(f, name, note=""):
    cues.append((float(f), name, note))


# =====================================================================================================================
# SFX SYNTHESIS - viscous syrup (never watery), winter harbour, steel tank
# =====================================================================================================================
def glop(r, f0=None, dur=None, pop=0.5):
    """one viscous bubble: low, slow upward pitch glide, soft onset, sticky 'pop' release"""
    f0 = f0 or r.uniform(70, 220)
    dur = dur or r.uniform(0.08, 0.22)
    t = tt(dur + 0.05)
    f = f0 * (1 + r.uniform(0.8, 2.0) * (t / dur) ** 1.5)
    env = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 1.2
    y = np.sin(phase(f)) * env + 0.25 * np.sin(2 * phase(f)) * env ** 2
    k = ns(dur * 0.92)
    pp = bp(r.standard_normal(len(t)), 300, 2200, 1) * np.exp(-np.clip(t - dur * 0.92, 0, None) / 0.008) * (np.arange(len(t)) >= k)
    return fades(y + pop * 0.5 * pp, 0.004, 0.02)


def smack(r, dur=None, f0=None):
    """sticky suction smack: noise through a resonance sweeping up (lips / boot pulling out of syrup)"""
    dur = dur or r.uniform(0.06, 0.14)
    n = ns(dur)
    t = np.arange(n) / SR
    f0 = f0 or r.uniform(250, 600)
    x = r.standard_normal(n)
    y = np.zeros(n)
    # piecewise resonance sweep (8 slices, overlap via short fades)
    sl = n // 8
    for i in range(8):
        fc = f0 * (1 + 2.5 * i / 7)
        seg = reson(x[i * sl:(i + 1) * sl + 64], fc, 6)[: sl]
        y[i * sl:i * sl + len(seg)] += seg
    env = np.clip(t / 0.01, 0, 1) * np.exp(-t / (dur * 0.5))
    return fades(lp(y * env, 3500), 0.002, 0.01)


def gloop_bed(dur, r, density=12.0, env=None, low=1.0):
    """thick churning syrup: dense glops + smacks + a slow low 'glug' churn (low-passed noise AM 2-5 Hz)"""
    n = ns(dur)
    y = np.zeros(n)
    tm = 0.0
    while tm < dur:
        a = 1.0 if env is None else env[min(ns(tm), n - 1)]
        if a > 0.02:
            if r.uniform() < 0.75:
                G._place_mono(y, glop(r) * a * r.uniform(0.4, 1.0), tm)
            else:
                G._place_mono(y, smack(r) * a * r.uniform(0.3, 0.8), tm)
        tm += r.exponential(1 / density)
    tsec = np.arange(n) / SR
    am = 0.5 + 0.5 * np.sin(phase(3.2 + 1.5 * smooth_noise(n, r, 0.5)))
    churn = lp(colored(n, r, 1.3), 450, 2) * (0.3 + 0.7 * am ** 2)
    e = 1.0 if env is None else env
    return y + low * 0.6 * churn * e


def roar(dur, r, env_pts):
    """the syrup wave: sub rumble + heavy churning roar (no high hiss: viscous, not a breaking water wave)"""
    n = ns(dur)
    rum = hp(lp(colored(n, r, 1.9), 90, 2), 28, 2) * (0.7 + 0.3 * smooth_noise(n, r, 1.5))
    body = lp(colored(n, r, 1.1), 700, 2) * (0.6 + 0.4 * smooth_noise(n, r, 3.0))
    goo = gloop_bed(dur, r, 28, None, 0.8)
    e = curve(n, env_pts)
    y = (1.6 * rum + body + 0.9 * goo) * e
    return widen(fades(y, 0.02, 0.1), r, 15, 0.9)


def tin_ring(r, damp=1.0):
    """small tin cup struck (syrup-damped when damp < 1)"""
    return modal(0.8, [(1180, 1.0, 0.12 * damp), (2950, 0.6, 0.06 * damp), (4870, 0.35, 0.03 * damp), (6900, 0.15, 0.015)], r)


def splat(r, big=1.0):
    """thick syrup landing in a tin cup: smack + damped tin ring + glop"""
    y = np.zeros(ns(0.9))
    G._place_mono(y, smack(r, 0.12, 220) * 1.4 * big, 0.0)
    G._place_mono(y, tin_ring(r, 0.4) * 0.5, 0.004)
    G._place_mono(y, lp(r.standard_normal(ns(0.08)), 300, 2) * np.exp(-tt(0.08) / 0.015) * 1.5 * big, 0.0)
    G._place_mono(y, glop(r, 140, 0.18) * 0.6, 0.08)
    return fades(y, 0.001, 0.1)


def plip(r, cup=False, f0=None):
    """one sticky drip: slow stretch squeak, then a soft low 'plip' (upward glide) - into a tin cup when cup=True"""
    f0 = f0 or r.uniform(500, 750)
    y = np.zeros(ns(1.2))
    st_ = 0.22
    t = tt(st_)
    stretch = reson(r.standard_normal(len(t)), 1800, 20) * (t / st_) ** 3 * 0.08
    G._place_mono(y, stretch, 0.0)
    d = 0.09
    tp = tt(d)
    p = np.sin(phase(f0 * (1 + 1.2 * tp / d))) * np.exp(-tp / 0.025) * (1 - np.exp(-tp / 0.002))
    G._place_mono(y, p, st_)
    G._place_mono(y, smack(r, 0.05, 400) * 0.25, st_)
    if cup:
        G._place_mono(y, tin_ring(r, 0.8) * 0.35, st_ + 0.002)
    return fades(y, 0.002, 0.1), st_


def water_drip(r):
    """meltwater drip: bright, clean (contrast with the syrup)"""
    d = 0.08
    t = tt(d)
    f0 = r.uniform(1100, 1900)
    return fades(np.sin(phase(f0 * (1 + 2.0 * t / d))) * np.exp(-t / 0.018), 0.0005, 0.01)


def hoof(r, v=1.0):
    d = 0.12
    t = tt(d)
    y = modal(d, [(r.uniform(650, 900), 1.0, 0.012), (r.uniform(1500, 2100), 0.6, 0.008), (r.uniform(2900, 3800), 0.3, 0.005)], r)
    y += lp(r.standard_normal(len(t)), 500) * np.exp(-t / 0.01) * 0.8
    return fades(y * v, 0.0005, 0.01)


def train_clatter(dur, r):
    """distant El: wheels over rail joints (clack-clack pairs) + low rumble, moving across"""
    n = ns(dur)
    y = np.zeros(n)
    tm = 0.1
    while tm < dur - 0.3:
        for j, dt in enumerate((0.0, 0.11)):
            G._place_mono(y, hoof(r, 0.9) * 0.8 + metal_clank(r, r.uniform(500, 700), 0.0, 0.12) * 0.15, tm + dt)
        tm += 0.42 * r.uniform(0.97, 1.03)
    rum = lp(colored(n, r, 1.6), 250, 2)
    y = lp(y, 2500) + 0.6 * rum
    e = curve(n, [(0, 0), (dur * 0.3, 1), (dur * 0.7, 1), (dur, 0)])
    return y * e


def kid_step(r):
    d = 0.1
    t = tt(d)
    y = modal(d, [(r.uniform(400, 650), 0.8, 0.012), (r.uniform(1200, 1800), 0.4, 0.006)], r)
    y += bp(r.standard_normal(len(t)), 800, 5000, 1) * np.exp(-t / 0.006) * 0.5
    return fades(y, 0.0005, 0.01)


def rivet_pop(r, big=1.0):
    """rivet head shearing: sharp crack + short high ring (slight Doppler) + low tank 'tunk'"""
    d = 0.5
    t = tt(d)
    crack = bp(r.standard_normal(len(t)), 1500, 14000, 2) * np.exp(-t / 0.0025) * 2.0
    f0 = r.uniform(2600, 3800)
    ring = np.sin(phase(f0 * (1 - 0.05 * t / d))) * np.exp(-t / 0.06) + 0.4 * np.sin(phase(f0 * 2.7 * (1 - 0.05 * t / d))) * np.exp(-t / 0.03)
    tunk = np.exp(-t / 0.05) * np.sin(phase(r.uniform(90, 130) * (1 + 0.3 * np.exp(-t / 0.01)))) * 0.8 * big
    return fades(crack + 0.5 * ring + tunk, 0.0, 0.05)


def ricochet(r):
    """the classic 'pyeew': whining glide down with a noisy edge"""
    d = 0.42
    t = tt(d)
    f = r.uniform(3200, 4200) * (1 - 0.6 * (t / d) ** 0.8)
    y = np.sin(phase(f)) * np.exp(-t / 0.18) * np.clip(t / 0.01, 0, 1)
    y += bp(r.standard_normal(len(t)), 2000, 8000, 1) * np.exp(-t / 0.05) * 0.2
    return fades(y, 0.0, 0.05)


def steel_rip(r, dur=1.6):
    """the tank tearing: high-rate stick-slip through plate modes + crackling + low boom"""
    n = ns(dur)
    t = np.arange(n) / SR
    PLATE = [(140, 10, 1.0), (310, 12, 0.9), (620, 16, 0.8), (1150, 20, 0.6), (2100, 25, 0.4), (3600, 30, 0.25)]
    c = G.creak(dur, r, 180, 520, PLATE, [(0, 0), (0.05, 1), (0.6, 0.9), (1, 0)], rough=0.3, noise=0.1, scale=1.0)
    cr = np.zeros(n)
    tm = 0.0
    while tm < dur * 0.8:
        G._place_mono(cr, rivet_pop(r, 0.6) * r.uniform(0.2, 0.7), tm)
        tm += r.exponential(0.035)
    boom = np.exp(-t / 0.5) * np.sin(phase(42 * (1 + 0.5 * np.exp(-t / 0.04)))) * 3.0
    return fades(c + 0.5 * cr + boom, 0.0, 0.2)


def screech(r, dur=1.4):
    """El girder twisting: metal-on-metal squeal (narrow resonances, rising) + groan"""
    n = ns(dur)
    t = np.arange(n) / SR
    sq = G.creak(dur, r, 700, 1300, G.SMALLMETAL, [(0, 0), (0.1, 1), (0.7, 1), (1, 0)], rough=0.05, noise=0.02, scale=0.9)
    gr = G.creak(dur, r, 30, 55, G.CHAIN, [(0, 0), (0.2, 1), (1, 0.2)], rough=0.2, scale=0.6)
    return fades(sq * 0.7 + gr, 0.01, 0.15)


def boing(r):
    """stuck-spoon comic tug: suction 'thwock' then a jaw-harp-ish spring wobble"""
    d = 1.0
    t = tt(d)
    f = 220 * (1 + 0.25 * np.exp(-t / 0.3) * np.sin(TAU * 9 * t))
    ph = phase(f)
    y = (np.sin(ph) + 0.5 * np.sin(2 * ph) + 0.3 * np.sin(3 * ph)) * np.exp(-t / 0.35) * np.clip(t / 0.005, 0, 1)
    y = resbank(y, [(900, 4, 0.6), (1700, 5, 0.4)]) * 0.6 + 0.5 * y
    out = np.zeros(ns(1.2))
    G._place_mono(out, smack(r, 0.14, 180) * 1.5, 0.0)
    G._place_mono(out, y, 0.05)
    return fades(out, 0.002, 0.1)


def gavel(r):
    d = 0.6
    t = tt(d)
    y = modal(d, [(310, 1.0, 0.05), (720, 0.7, 0.03), (1320, 0.4, 0.02), (2400, 0.2, 0.01)], r)
    y += bp(r.standard_normal(len(t)), 500, 5000, 1) * np.exp(-t / 0.004) * 0.8
    y += np.exp(-t / 0.04) * np.sin(phase(120 * (1 + 0.2 * np.exp(-t / 0.01)))) * 0.8
    return fades(y, 0.0, 0.05)


def adding_machine(r):
    """crank clatter (7 ratchet clicks) then the bell ding; ding lands at the end of the returned 'pre' seconds"""
    pre = 0.28
    y = np.zeros(ns(pre + 1.6))
    for j in range(7):
        G._place_mono(y, G.clink(r, r.uniform(2500, 3500), 0.12) * 0.4 + hoof(r, 0.2), j * 0.035)
    G._place_mono(y, modal(1.5, [(2640, 1.0, 0.6), (6300, 0.35, 0.25), (9100, 0.12, 0.1)], r) * 0.9, pre)
    return fades(y, 0.001, 0.1), pre


def rustle(r, dur=0.5):
    n = ns(dur)
    t = np.arange(n) / SR
    x = bp(r.standard_normal(n), 1500, 9000, 1) * (0.4 + 0.6 * np.abs(smooth_noise(n, r, 25))) ** 2
    return fades(x * np.sin(np.pi * t / dur), 0.005, 0.05)


def room_tone(n, r, warm=400):
    return widen(lp(colored(n, r, 1.0), warm, 2) + 0.05 * bp(colored(n, r, 0.3), 1500, 5000, 1), r, 11, 0.8)


def build_sfx(vref):
    out = np.zeros((2, N))
    L = lambda naive: vref + naive + SFX_REL
    ir_room = make_ir(0.6, 51, pre=0.005, hf=1.5)
    ir_hall = make_ir(1.8, 52, pre=0.02, hf=1.3)
    ir_out = make_ir(1.4, 53, pre=0.03, hf=1.6)
    sends = {"room": np.zeros((2, N)), "hall": np.zeros((2, N)), "out": np.zeros((2, N))}

    def ev(x, f, naive, p=0.0, note="", name=None, send=None, wet=0.0, mode="momentary"):
        x = pan(x, p) if np.ndim(x) == 1 else x
        y = norm_to(x, L(naive), mode)
        t0 = T(f) if not isinstance(f, tuple) else f[1]
        place(out, y, t0)
        if send:
            place(sends[send], y * wet, t0)
        if name:
            cue(f if not isinstance(f, tuple) else f[1] * FPS, name, note)
        return y

    def env(pts):
        return curve(N, [(T(f), g) for f, g in pts])

    def bed(x, a, b, naive, name, note, fin=6, fout=6, send=None, wet=0.0):
        """place a full-length bed gated to frames a..b (fades in frames), normalised over its span"""
        g = env([(0, 0), (a, 0), (a + fin, 1), (b - fout, 1), (b, 0), (FR["END"], 0)])
        seg = slice(ns(T(a)), ns(T(b)))
        y = x * dbg(L(naive) - lufs(x[:, seg]))
        place(out, y * g, 0.0)
        if send:
            place(sends[send], y * g * wet, 0.0)
        cue(a, name, note)

    # ---------------- cold open f0-232: the wave
    r = rng(1)
    rr = roar(T(FR["CALM"] + 4), r, [(0, 0.7), (T(FR["SPLAT"]), 0.9), (T(FR["FLY0"]), 1.0), (T(FR["FLY0"] + 60), 1.25), (T(FR["CALM"]) - 0.15, 1.0), (T(FR["CALM"] + 4), 0)])
    ev(rr, 0, -6, 0.0, "sub rumble + churning syrup roar (no watery hiss); cut on the tonal shift f%d" % FR["CALM"],
       "the syrup wave: rumble + roar + gloop", mode="integrated")
    ev(splat(r), FR["SPLAT"], -2, 0.1, "smack + syrup-damped tin ring on the kick", "syrup splat into the tin cup")
    wh = G.whoosh(T(FR["FLY1"] - FR["FLY0"]), r, peak=1.2, f_lo=180, f_hi=1400, width=0.9, tail=1.0, air=0.05)
    wh = lp(wh, 4000)
    ev(widen(wh, r, 9, 0.9), FR["FLY0"], -6, 0.0, "fly-through with the wave front, broad + low (viscous)", "fast whoosh")
    for k, f in enumerate([FR["FLY0"] + 25, FR["FLY0"] + 55, FR["FLY0"] + 82]):
        ev(G.whoosh(0.7, rng(20 + k), peak=0.25, f_lo=300, f_hi=1800, width=0.7, tail=0.25, air=0.1), f, -10, [-0.6, 0.6, -0.3][k],
           "", "whoosh past (fence / lamp post)" if k == 0 else None)

    # ---------------- calm winter harbour f232-1001
    r = rng(2)
    calm_end = FR["DEADPAN"]
    bed(lapping(DUR, r, 0.9), FR["CALM"], calm_end, -12, "calm winter harbour: lapping", "under the whole calm + warm day", fin=4)
    w = wind(N, r)
    bed(w, FR["CALM"], calm_end, -16, "cold breeze", "light; very low in the warm day", fin=4)
    gl = np.zeros((2, N))
    tm = T(FR["CALM"]) + 0.4
    while tm < T(FR["GROAN0"]):
        place(gl, pan(gull(r), r.uniform(-0.8, 0.8)) * r.uniform(0.4, 1.0), tm)
        tm += r.uniform(1.4, 3.2)
    ev(gl, (None, 0), -8)
    place(sends["out"], gl * 0.4, 0)
    cue(FR["CALM"] + 12, "gulls (distant)", f"to f{FR['GROAN0']}")
    tr = train_clatter(5.5, r)
    ev(pan(tr, -0.5), FR["CALM"] + 8, -12, -0.5, "wheel-joint clack pairs + rumble, crossing far left", "distant El train clatter", send="out", wet=0.6)
    ev(pan(train_clatter(4.5, rng(22)), 0.4), FR["WARM"] + 5, -14, 0.4, "", "El train again (warm day)", send="out", wet=0.6)
    hv = np.zeros(ns(6.0))
    tm = 0.2
    while tm < 5.6:
        for dt, v_ in ((0.0, 1.0), (0.12, 0.7), (0.36, 0.9), (0.48, 0.6)):  # 4-beat walk clip-clop
            G._place_mono(hv, hoof(r, v_ * r.uniform(0.8, 1.0)), tm + dt)
        tm += 0.98
    hv *= curve(len(hv), [(0, 0.3), (2.0, 1), (4.0, 1), (6.0, 0.2)])
    ev(hv, FR["CALM"] + 30, -14, 0.3, "horse + cart walking past on cobbles", "horse hooves", send="out", wet=0.5)
    for f, p_ in [(FR["CALM"] + 20, 0.6), (FR["GIANT"] + 40, 0.7), (FR["WARM"] + 20, -0.6)]:
        ev(bell(Fq("A5"), 0.5, rng(f), 3.5), f, -14, p_, "distant buoy bell", "harbour bell", send="out", wet=0.8)

    # leaks
    r = rng(3)
    k = 0
    tm = T(FR["DRIP0"]) + 0.15
    while tm < T(FR["DRIP1"]):
        x, pre = plip(r, cup=tm > T(FR["KIDS1"]))
        ev(x, (None, tm - pre), -14, 0.1)
        tm += r.uniform(0.75, 1.1)
        k += 1
    cue(FR["DRIP0"], "slow sticky drips (stretch + soft plip)", f"{k} drips to f{FR['DRIP1']}; into tin cups once the kids arrive")
    ks = np.zeros((2, N))
    for kid in range(3):
        tm = T(FR["KIDS0"]) + kid * 0.07
        while tm < T(FR["KIDS1"]):
            place(ks, pan(kid_step(r), -0.4 + 0.4 * kid) * r.uniform(0.5, 1.0), tm)
            tm += 0.17 * r.uniform(0.9, 1.1)
    ev(ks, (None, 0), -12)
    cue(FR["KIDS0"], "kids' footsteps on cobbles", f"3 kids running, to f{FR['KIDS1']}")
    dch = T(FR["COMPANY"] - FR["KIDS0"]) + 0.3
    ch = np.zeros((2, ns(dch)))
    for i in range(3):
        b = G.babble(dch, r, r.uniform(260, 340), r.uniform(1.25, 1.4), rate=r.uniform(5, 6.5), active=0.55, fmax=4000)
        ch += pan(lp(b, 3200), -0.5 + 0.5 * i) * r.uniform(0.6, 1.0)
    ch *= curve(ch.shape[1], [(0, 0), (0.3, 1), (dch - 0.5, 1), (dch, 0)])
    ev(ch, FR["KIDS0"], -16, 0.0, "wordless, playful", "kid chatter murmur", mode="integrated")
    # paint roller
    rl = np.zeros(ns(T(FR["ROLL1"] - FR["ROLL0"]) + 0.5))
    tm, j = 0.0, 0
    while tm < T(FR["ROLL1"] - FR["ROLL0"]) - 0.2:
        d = 0.42
        n_ = ns(d)
        tq = np.arange(n_) / SR
        x = lp(colored(n_, r, 0.8), 1800, 2) * (0.6 + 0.4 * np.sin(TAU * 38 * tq) ** 2) * np.sin(np.pi * tq / d) ** 1.5
        G._place_mono(rl, x, tm)
        for _ in range(3):
            G._place_mono(rl, smack(r, 0.05, r.uniform(500, 900)) * 0.5, tm + r.uniform(0.02, d - 0.05))
        tm += d + 0.03
        j += 1
    ev(rl, FR["ROLL0"], -12, 0.15, f"{j} up/down strokes, sticky squelch; stops when the roller freezes f{FR['ROLL1']}", "paint roller squelch loop")
    x, pre = plip(r, f0=560)
    ev(x, (None, T(FR["SHOW_DRIP"]) - pre), -9, 0.0)
    cue(FR["SHOW_DRIP"], "deadpan: ONE drip", "in the hush right after 'show.'")
    # warm day: meltwater
    md = np.zeros((2, N))
    tm = T(FR["WARM"]) + 0.1
    while tm < T(FR["DEADPAN"]):
        place(md, pan(water_drip(r), r.uniform(-0.8, 0.8)) * r.uniform(0.3, 1.0), tm)
        tm += r.exponential(0.25) + 0.05
    ev(md, (None, 0), -16)
    cue(FR["WARM"], "warm day: meltwater dripping (bright, clean water)", "eaves + gutters, to the burst")

    # ---------------- pressure: groans, rivets, burst
    r = rng(4)
    dg = T(FR["HEADS"] - FR["GROAN0"])
    groan = np.zeros(ns(dg + 1.5))
    tm = 0.1
    while tm < dg - 0.6:
        u = tm / dg
        d = r.uniform(0.6, 1.3)
        c = G.creak(d, r, r.uniform(18, 30), r.uniform(35, 60), G.CHAIN, rough=0.2, scale=r.uniform(0.45, 0.7))
        G._place_mono(groan, c * (0.3 + 0.7 * u), tm)
        tm += r.uniform(0.5, 1.0) * (1.2 - 0.5 * u)
    moan = np.sin(phase(48 + 8 * smooth_noise(len(groan), r, 0.5))) * curve(len(groan), [(0, 0), (dg * 0.4, 0.3), (dg, 1), (dg + 1.4, 0)]) * 0.6
    groan = fades(groan, 0.0, 0.3)
    ev(widen(groan + moan, r, 13, 0.6), FR["GROAN0"], -8, 0.0, "slow steel creaks + a low moan, building to the heads snapping", "tank groans + creaks build")
    s_ = G.bolt_strain(r, 1.0, 0.6) + np.pad(G.creak(0.6, r, 60, 140, G.CHAIN, scale=0.8), (0, 0)) * 0.8
    ev(s_, FR["STRAIN"], -6, 0.1, "push-in hard stop", "heavy rivet strain")
    mg = np.zeros(ns(T(FR["MG1"] - FR["MG0"]) + 0.6))
    tm, k = 0.0, 0
    while tm < T(FR["MG1"] - FR["MG0"]):
        G._place_mono(mg, rivet_pop(r, 0.7) * r.uniform(0.5, 1.0), tm)
        tm += 1 / 16 * r.uniform(0.75, 1.25)
        k += 1
    ev(lp(mg, 7000), FR["MG0"], -4, 0.25, f"{k} pops at ~16/s (distant, like a machine gun)", "rivet machine-gun run", send="out", wet=0.7)
    singles = [FR["RIV0"] + 2, FR["RIV0"] + 8] + list(FR["KICKS"]) + [FR["RIV1"]]
    for i, f in enumerate(singles):
        big = f in FR["KICKS"]
        ev(rivet_pop(rng(400 + i), 1.0 if big else 0.6), f, -2 if big else -6, [-0.4, 0.3, -0.2, 0.4, -0.3, 0.2, 0.0][i % 7],
           "on the camera kick" if big else "", "rivet fires" + (" (kick)" if big else ""))
        if i % 2 == 0 or big:
            ev(ricochet(rng(500 + i)), (None, T(f) + 0.03), -10, [0.7, -0.7][i % 2])
    cue(FR["RIV0"], "ricochets ('pyeew') after most rivets", "")
    ev(steel_rip(r, 1.8), FR["BURST"], 0, 0.0, "tearing steel + rivet crackle + low boom on the kick", "TANK BURSTS: steel rip")
    fl = roar(T(FR["DEADPAN"] - FR["BURST"]) + 0.03, r, [(0, 0), (0.08, 1.2), (0.6, 1.0), (T(FR["DEADPAN"] - FR["BURST"]), 1.0), (T(FR["DEADPAN"] - FR["BURST"]) + 0.03, 0)])
    ev(fl, FR["BURST"], -3, 0.0, "roaring gloop flood; hard cut to near silence at f%d" % FR["DEADPAN"], "gloop flood roar")
    # deadpan
    x, pre = plip(r, cup=True, f0=480)
    pre_x = np.zeros(ns(1.4))
    G._place_mono(pre_x, reson(r.standard_normal(ns(1.2)), 1400, 25) * np.linspace(0, 1, ns(1.2)) ** 2 * 0.05, 0.0)
    G._place_mono(pre_x, x, 1.2 - pre)
    ev(pre_x, (None, T(FR["DRIP_SLOW"]) - 1.2), -10, 0.0)
    cue(FR["DRIP_SLOW"], "deadpan near-silence: ONE slow drip", "a long sticky stretch, the plip lands on 'slow'")

    # ---------------- the wave + destruction f1057-1287
    r = rng(5)
    dw = T(FR["KITCHEN"] + 6 - FR["WAVE"])
    pts = [(0, 0.35), (T(FR["IMPACT"] - FR["WAVE"]) - 0.4, 1.0), (T(FR["IMPACT"] - FR["WAVE"]), 1.35), (T(FR["IMPACT"] - FR["WAVE"]) + 0.5, 1.1),
           (T(FR["WAGON"] - FR["WAVE"]), 1.0), (dw - 0.3, 0.6), (dw, 0)]
    ev(roar(dw, r, pts), FR["WAVE"], -5, 0.0, "swells to the impact, rides under the destruction, gone in the dissolve to the kitchen",
       "the wave approaching: roar swells", mode="integrated")
    ev(thunder(rng(60), 2.5, crack=0.3, rolls=2), FR["IMPACT"], -1, 0.0, "deep thump + rolling sub, on the kick ('not')", "WAVE IMPACT")
    ev(splat(r, 1.5), FR["IMPACT"], -6, 0.0, "", "gloop slap")
    hc = G.wood_crack(r)
    hc = hc + np.pad(G.timber_tear(r, 0.8), (0, len(hc) - ns(0.8))) * 0.8
    ev(hc, FR["HOUSE"], -2, -0.3, "splinter burst + timber boom on the kick", "house cracks off its foundation")
    ev(screech(r), FR["GIRDER"] - 3, -3, 0.3, "squeal + groan, peaks on the kick", "El girder twists: metal screech")
    ev(metal_clank(r, 160, 1.2), FR["GIRDER"], -6, 0.3, "", "girder clank")
    wg = G.splash_big(r)
    wg = wg if np.ndim(wg) == 2 else pan(wg, 0.2)
    ev(wg, FR["WAGON"], -4, 0.2, "the harbour is water: a real splash", "wagon splashes into the harbour")
    ev(G.creak(0.6, r, 60, 110, G.WOOD, scale=0.8), FR["WAGON"] - 25, -12, 0.4, "", "wagon creaks over the wharf edge")

    # ---------------- kitchen f1287-1447
    r = rng(6)
    bed(room_tone(N, r), FR["KITCHEN"], FR["FLOOD"], -20, "kitchen room tone", "warm, small room", fin=10, fout=8)
    tick = np.zeros(N)
    tm = T(FR["KITCHEN"])
    while tm < T(FR["FLOOD"]):
        G._place_mono(tick, hoof(r, 0.15), tm)
        tm += 1.0
    ev(st(hp(tick, 1500)), (None, 0), -24)
    cue(FR["KITCHEN"] + 1, "clock tick (1/s)", "kitchen")
    ibx = np.zeros(ns(0.8))
    G._place_mono(ibx, G.creak(0.3, r, 60, 110, G.WOOD, scale=1.1) * 0.6, 0.0)
    G._place_mono(ibx, lp(r.standard_normal(ns(0.2)), 400, 2) * np.exp(-tt(0.2) / 0.03) * 2.0, 0.28)
    G._place_mono(ibx, G.clink(r, 1800, 0.1) * 0.8, 0.28)
    ev(ibx, FR["ICEBOX"], -6, 0.2, "hinge + heavy wooden door thunk + latch", "icebox door clunk", send="room", wet=0.4)
    dp = T(FR["POUR1"] - FR["POUR0"])
    n_ = ns(dp)
    stream = lp(colored(n_, r, 1.2), 900, 2) * (0.6 + 0.4 * smooth_noise(n_, r, 2))
    pr = stream * 0.4 + gloop_bed(dp, r, 6, None, 0.0) * 0.8
    pr *= curve(n_, [(0, 0), (0.15, 1), (dp - 0.3, 1), (dp, 0)])
    ev(pr, FR["POUR0"], -10, -0.1, "soft continuous ribbon + slow gloops", "warm honey pour")
    ev(boing(r), FR["SPOON"], -4, 0.0, "suction thwock + spring wobble: the spoon lifts the whole jar", "stuck spoon comic tug 'boing'")

    # ---------------- flood setting f1447-1558
    r = rng(7)
    a, b = T(FR["FLOOD"]), T(FR["QUIET"])
    e = curve(ns(b - a), [(0, 0), (0.3, 1), (T(FR["COOL"] - FR["FLOOD"]), 1), (T(FR["COOL"] + 25 - FR["FLOOD"]), 0.1), (b - a, 0)])
    gb = gloop_bed(b - a, r, 10, e, 0.5)
    ev(widen(gb, r, 9, 0.7), FR["FLOOD"], -12, 0.0, "slow glops; dies away as the syrup cools from f%d" % FR["COOL"], "flood: sticky gloop bed")
    tm = T(FR["FLOOD"]) + 0.25
    k = 0
    while tm < T(FR["COOL"]):
        x = np.zeros(ns(0.5))
        G._place_mono(x, smack(r, 0.13, r.uniform(200, 320)) * 1.2, 0.0)
        G._place_mono(x, glop(r, r.uniform(90, 140), 0.2), 0.06)
        ev(x, (None, tm), -10, r.uniform(-0.3, 0.3))
        tm += 1.26 * r.uniform(0.9, 1.1)
        k += 1
    cue(FR["FLOOD"] + 8, "sticky struggles: boot suction smacks", f"{k} pulls, freeze at f{FR['COOL']}")
    bed(w, FR["FLOOD"], FR["COURT"], -18, "cold wind returns", "dusk, through the respectful near-silence", fin=20, fout=6)
    ev(bell(Fq("E4"), 0.5, rng(9), 6.0), FR["BELL"], -10, -0.2, "single distant toll, no comedy", "one bell", send="out", wet=0.8)

    # ---------------- court + office f1609-1898
    r = rng(8)
    bed(room_tone(N, r, 300), FR["COURT"], FR["TANK"], -22, "courtroom / office room tone", "large quiet room", fin=3, fout=10)
    ev(gavel(r), FR["GAVEL"], -4, 0.0, "one sharp knock", "gavel", send="hall", wet=0.7)
    dc = G.creak(0.8, r, 40, 85, G.WOOD, [(0, 0), (0.1, 1), (0.7, 0.8), (1, 0)], rough=0.15, scale=1.2)
    ev(dc, FR["DOOR"], -6, -0.2, "swings open on the reveal", "office door creaks open", send="room", wet=0.5)
    am, pre = adding_machine(r)
    ev(am, (None, T(FR["DING"]) - pre), -6, 0.3)
    cue(FR["DING"], "adding machine: crank clatter + DING", "on 'accountant'")
    ev(rustle(r, 0.5), FR["PAPER"] - 3, -10, 0.1, "the blueprint turned 90 deg", "paper rustle")

    # ---------------- back at the tank f1898-2110
    r = rng(10)
    bed(lapping(DUR, r, 0.6), FR["TANK"], FR["END"], -16, "harbour lapping, winter", "quiet, under the ominous ending", fin=10, fout=30)
    bed(w, FR["TANK"], FR["END"], -18, "winter wind", "", fin=10, fout=30)
    sl = np.zeros(ns(0.8))
    G._place_mono(sl, splash(r, 0.4, 0.5) * 0.5, 0.0)
    G._place_mono(sl, lp(colored(ns(0.6), r, 1.0), 900) * np.sin(np.pi * np.linspace(0, 1, ns(0.6))) ** 2 * 0.6, 0.05)
    G._place_mono(sl, metal_clank(r, 420, 0.0, 0.3) * 0.1, 0.0)
    ev(sl, FR["BUCKET"], -12, 0.3, "a tiny bucket of water, in step with the worker's head shake", "bucket slosh")
    x, pre = plip(r, cup=True, f0=520)
    ev(x, (None, T(FR["PLIP"]) - pre), -6, 0.0)
    cue(FR["PLIP"], "final button: ONE drip 'plip' into the tin cup", "on 'molasses'")
    ev(G.creak(1.6, r, 16, 26, G.CHAIN, [(0, 0), (0.3, 1), (1, 0)], rough=0.25, scale=0.45), FR["CREAK"], -8, -0.1,
       "deep, slow; then the tail decays to the end", "single low tank creak", send="out", wet=0.5)

    out += convolve_st(sends["room"], ir_room) * 0.5 + convolve_st(sends["hall"], ir_hall) * 0.5 + convolve_st(sends["out"], ir_out) * 0.35
    return out


# =====================================================================================================================
# MUSIC (original): 1919 rag (own piano synth) + clarinet/bassoon/pizz for the calm parts; low pulses for the pressure;
# brass + percussion for the burst; sombre strings; investigative pizzicato; ominous button.
# =====================================================================================================================
def piano(f, vel=0.6, r=None, dur=0.3, ring=1.4):
    """upright-ish piano: inharmonic partials, two detuned strings per note, hammer thump, damper at `dur`"""
    r = r or rng(0)
    L_ = dur + 0.15 if dur < ring else ring
    t = tt(L_)
    K = int(min(24, 7000 / f))
    Bc = 3e-4 * (f / 262) ** 0.5
    y = np.zeros(len(t))
    tau0 = 1.2 * (262 / f) ** 0.6
    for k in range(1, K + 1):
        fk = k * f * np.sqrt(1 + Bc * k * k)
        ak = abs(np.sin(np.pi * k / 7.5)) / k ** (1.4 - 0.7 * vel)
        tau = tau0 / (1 + 0.35 * (k - 1))
        y += ak * np.exp(-t / tau) * 0.5 * (np.sin(TAU * fk * t + r.uniform(0, TAU)) + np.sin(TAU * fk * 1.0006 * t + r.uniform(0, TAU)))
    y += lp(r.standard_normal(len(t)), 1200) * np.exp(-t / 0.004) * 0.3 * vel
    damp = np.where(t > dur, np.exp(-(t - dur) / 0.06), 1.0)
    return fades(lp(y * damp * vel * (1 - np.exp(-t / 0.001)), 3200), 0.0, 0.03)   # period "upright through a horn" top


RAG = [  # bar: (16th pos, 16ths, note) - own tune, C major, syncopated (short-long-short)
    [(0, 1, "E5"), (1, 2, "G5"), (3, 1, "E5"), (4, 2, "C6"), (6, 2, "G5")],
    [(0, 1, "F5"), (1, 2, "D5"), (3, 1, "F5"), (4, 2, "B5"), (6, 2, "G5")],
    [(0, 1, "E5"), (1, 2, "G5"), (3, 1, "C6"), (4, 1, "B5"), (5, 1, "C6"), (6, 2, "E6")],
    [(0, 2, "D6"), (2, 2, "B5"), (4, 2, "G5"), (6, 2, "F5")],
    [(0, 1, "A5"), (1, 2, "C6"), (3, 1, "A5"), (4, 2, "F5"), (6, 2, "C6")],
    [(0, 1, "G5"), (1, 2, "E5"), (3, 1, "G5"), (4, 2, "C6"), (6, 2, "E5")],
    [(0, 1, "D5"), (1, 2, "F5"), (3, 1, "B5"), (4, 2, "A5"), (6, 2, "G5")],
    [(0, 4, "C6"), (4, 2, "G5"), (6, 2, "C5")],
]
RAG_LH = ["C", "G7", "C", "G7", "F", "C", "G7", "C"]
LH = {"C": ("C2", "G2", ["G3", "C4", "E4"]), "G7": ("G2", "D2", ["G3", "B3", "F4"]), "F": ("F2", "C2", ["A3", "C4", "F4"])}


def build_music():
    out = np.zeros((2, N + ns(3)))
    r = rng(11)
    cm = []

    def put(x, t, p=0.0, g=1.0):
        place(out, pan(x, p) if np.ndim(x) == 1 else x, t, g)

    def padc(notes, t0, t1, vel, att=0.6, rel=0.9, warm=900, trem=None):
        put(I.pad([Fq(n) for n in notes], max(0.05, t1 - t0), vel, r, att=att, rel=rel, warm=warm, detune=7, trem=trem), t0)

    def mcue(f, txt):
        cm.append((float(f), txt))

    def hard_cut(f, fade=0.012):
        k = ns(T(f))
        out[:, k - ns(fade):k] *= np.linspace(1, 0, ns(fade))[None, :]
        out[:, k:] = 0.0

    trem = lambda rate, d: (lambda t: 1 - d * (0.5 + 0.5 * np.sin(TAU * rate * t)))

    # ---------------- cold open f0-232 (D minor, tense and big)
    padc(["D2", "A2", "D3", "F3"], 0.0, T(FR["FLY0"]), 0.45, att=0.4, rel=0.2, warm=700, trem=trem(10, 0.4))
    for st_ in I.snare_roll(0.2, T(FR["SPLAT"]) - 0.05, 0.08, 0.3, r, rate=22):
        put(I.timpani(Fq("D2"), st_[1] * 0.6, r, 0.5), st_[0])
    for n_ in ["D3", "F3", "A3", "D4"]:
        put(I.brass(Fq(n_), 0.35, 0.55, r, kind="stab"), T(FR["SPLAT"]), 0.0)
    put(I.timpani(Fq("D2"), 0.7, r, 1.8), T(FR["SPLAT"]))
    Bt = 60 / 150
    tk, j = T(FR["FLY0"]), 0
    ost = ["D3", "D4", "C4", "D4", "A3", "D4", "Bb3", "A3"]
    while tk < T(FR["CALM"]) - 0.05:
        put(spic(Fq(ost[j % 8]), 0.35 + 0.1 * (j % 4 == 0), r, 0.1), tk, 0.25 if j % 2 else -0.25)
        if j % 4 == 0:
            put(lowpulse(Fq("D2"), 0.55, r, 0.5), tk)
        if j % 8 == 0:
            for n_ in (["D3", "A3", "D4"] if (j // 8) % 2 == 0 else ["Bb2", "F3", "D4"]):
                put(I.brass(Fq(n_), Bt * 3.5, 0.45, r, kind="horn"), tk, 0.1)
        tk += Bt / 2
        j += 1
    put(I.cymbal(0.3, r, 2.0), T(FR["FLY0"]), 0.3)
    mcue(0, "cold open: low D minor tremolo + timpani roll")
    mcue(FR["SPLAT"], "brass stab + timpani on 'syrup!' splat")
    mcue(FR["FLY0"], "driving spiccato ostinato (150 bpm) + horns for the fly-through")
    hard_cut(FR["CALM"] - 1, 0.03)

    # ---------------- calm: 1919 rag (C major) f232-636
    def rag(t0, t1, vel=0.45, lh=0.35, start_bar=0, s16=0.1375, clar=False, bsn=False):
        bar_d = 8 * s16
        b = 0
        while t0 + b * bar_d < t1 - 0.05:
            bi = (start_bar + b) % 8
            tb = t0 + b * bar_d
            bass1, bass2, chord = LH[RAG_LH[bi]]
            for q in range(4):  # oom-pah in 8ths: bass, chord, bass, chord
                tq = tb + q * 2 * s16
                if tq >= t1:
                    break
                if q % 2 == 0:
                    put(piano(Fq(bass1 if q == 0 else bass2), lh, r, 0.22), tq, -0.2)
                else:
                    for n_ in chord:
                        put(piano(Fq(n_), lh * 0.6, r, 0.15), tq, -0.1)
            for pos, ln, n_ in RAG[bi]:
                tn = tb + pos * s16
                if tn >= t1:
                    break
                put(piano(Fq(n_) / 2, vel, r, ln * s16 * 0.85), tn, 0.15)   # RH an octave below the written tune: keeps 1-4 kHz clear
                if clar:
                    put(reed(Fq(n_) / 2, ln * s16 * 0.85, 0.28, r, "clar", vib=0, scoop=-6), tn, 0.3)
            if bsn:
                put(reed(Fq(bass1) * 2, s16 * 1.6, 0.35, r, "bsn", vib=0), tb, -0.3)
                put(reed(Fq(bass2) * 2, s16 * 1.6, 0.3, r, "bsn", vib=0), tb + 4 * s16, -0.3)
            b += 1

    rag(T(FR["CALM"] + 6), T(FR["DRIP0"]), 0.42, 0.32)
    rag(T(FR["DRIP0"]), T(FR["KIDS0"]), 0.32, 0.22, start_bar=4)
    for j, n_ in enumerate(["G6", "E6", "C6"]):
        put(I.glock(Fq(n_), 0.22, r, 1.0), T(FR["DRIP0"] + 15) + j * 0.55, 0.3)
    rag(T(FR["KIDS0"]), T(FR["COMPANY"]), 0.45, 0.3, start_bar=0, clar=True)
    rag(T(FR["COMPANY"]), T(FR["SHOW_DRIP"] - 14), 0.4, 0.3, start_bar=4, bsn=True)
    hard_cut(FR["SHOW_DRIP"] - 14, 0.08)
    mcue(FR["CALM"] + 6, "1919 rag (own tune, C major): piano oom-pah + syncopated right hand")
    mcue(FR["DRIP0"], "rag thins for the drips; glock tinks")
    mcue(FR["KIDS0"], "clarinet doubles the rag for the kids")
    mcue(FR["COMPANY"], "bassoon joins (the company man)")
    mcue(FR["SHOW_DRIP"] - 14, "music stops dead before the deadpan drip")
    # warm day: gentle, slower, a little uneasy
    rag(T(FR["WARM"] + 4), T(FR["GROAN0"] + 6), 0.32, 0.22, start_bar=0, s16=0.16)
    padc(["C3", "G3", "E4"], T(FR["WARM"]), T(FR["GROAN0"]), 0.2, att=0.6, rel=0.4, warm=1200)
    mcue(FR["WARM"] + 4, "warm day: the rag, slower and softer")

    # ---------------- pressure f712-965 (D minor pulses)
    tk = T(FR["GROAN0"])
    beat = 0.6
    while tk < T(FR["BURST"]) - 0.02:
        u = (tk - T(FR["GROAN0"])) / (T(FR["BURST"]) - T(FR["GROAN0"]))
        put(lowpulse(Fq("D2"), 0.35 + 0.35 * u, r, 0.5), tk)
        tk += beat * (1 - 0.55 * u)
    padc(["D2", "A2", "Eb3"], T(FR["GROAN0"]), T(FR["HEADS"]), 0.3, att=2.5, rel=0.3, warm=600)
    for n_ in ["D2", "A2"]:
        put(I.brass(Fq(n_), 0.8, 0.4, r, kind="soft"), T(FR["STRAIN"]), 0.0)
    tk, j = T(FR["HEADS"]), 0
    ost = ["D3", "Eb3", "D3", "F3", "D3", "Eb3", "D3", "A3"]
    while tk < T(FR["BURST"]) - 0.05:
        u = (tk - T(FR["HEADS"])) / (T(FR["BURST"]) - T(FR["HEADS"]))
        put(spic(Fq(ost[j % 8]), 0.2 + 0.35 * u, r, 0.1), tk, 0.2 if j % 2 else -0.2)
        tk += 0.2 - 0.08 * u
        j += 1
    padc(["A3", "Bb3", "D4", "Eb4"], T(FR["MG0"]), T(FR["BURST"]) - 0.01, 0.3, att=T(FR["BURST"] - FR["MG0"]), rel=0.01, warm=1500, trem=trem(13, 0.5))
    for f in FR["KICKS"]:
        put(I.timpani(Fq("A1"), 0.5, r, 0.9), T(f))
    for st_ in I.snare_roll(T(FR["RIV1"]), T(FR["BURST"]) - 0.02, 0.1, 0.55, r, rate=26):
        put(I.snare(st_[1], r, 0.2, buzz=True), st_[0])
    mcue(FR["GROAN0"], "tense low pulses, accelerating to the burst")
    mcue(FR["STRAIN"], "low brass swell on the rivet strain")
    mcue(FR["HEADS"], "spiccato ostinato (D-Eb semitone), accelerating")
    mcue(FR["MG0"], "tremolo cluster crescendo under the rivets; timpani on each kick")
    # BURST
    tB = T(FR["BURST"])
    for n_ in ["D2", "A2", "D3", "F3", "Ab3", "D4"]:
        put(I.brass(Fq(n_), 1.0, 0.85, r, kind="stab", fall=-3.0), tB, 0.0)
    put(I.timpani(Fq("D2"), 1.0, r, 2.5), tB)
    put(I.cymbal(0.7, r, 2.5), tB, 0.25)
    put(lowpulse(Fq("D1"), 1.0, r, 1.2), tB)
    for k_ in range(1, 3):
        for n_ in ["D3", "F3", "A3"]:
            put(I.brass(Fq(n_), 0.3, 0.5, r, kind="stab"), tB + k_ * 0.36, 0.0)
        put(I.timpani(Fq("A1"), 0.6, r, 1.0), tB + k_ * 0.36)
    mcue(FR["BURST"], "BURST: full brass hit (falling) + timpani + cymbal + sub; two follow-up hits")
    hard_cut(FR["DEADPAN"], 0.015)
    mcue(FR["DEADPAN"], "music cut dead: deadpan near-silence")

    # ---------------- the wave + destruction f1057-1287
    t0 = T(FR["WAVE"])
    tI = T(FR["IMPACT"])
    for st_ in I.snare_roll(t0 + 0.1, tI - 0.03, 0.15, 0.7, r, rate=20):
        put(I.timpani(Fq("D2"), st_[1] * 0.6, r, 0.4), st_[0])
    padc(["D3", "Eb3", "A3", "D4"], t0, tI - 0.01, 0.4, att=tI - t0, rel=0.01, warm=1400, trem=trem(12, 0.4))
    for n_ in ["D2", "A2", "D3", "F3", "A3"]:
        put(I.brass(Fq(n_), 0.8, 0.8, r, kind="stab", fall=-1.5), tI, 0.0)
    put(I.timpani(Fq("D2"), 0.95, r, 2.5), tI)
    put(I.cymbal(0.55, r, 2.4), tI, -0.2)
    Bd = 60 / 150
    tk, j = tI + 0.6, 0
    ost = ["D3", "D3", "F3", "D3", "G3", "D3", "A3", "Bb3"]
    while tk < T(FR["KITCHEN"]) - 0.2:
        put(spic(Fq(ost[j % 8]), 0.35, r, 0.1), tk, 0.2 if j % 2 else -0.2)
        if j % 4 == 0:
            put(lowpulse(Fq("D2"), 0.5, r, 0.4), tk)
        tk += Bd / 2
        j += 1
    for f, ch in [(FR["HOUSE"], ["D3", "F3", "A3"]), (FR["GIRDER"], ["Eb3", "G3", "Bb3"]), (FR["WAGON"], ["D3", "F#3", "A3"])]:
        for n_ in ch:
            put(I.brass(Fq(n_), 0.4, 0.55, r, kind="stab"), T(f), 0.0)
        put(I.timpani(Fq("D2"), 0.6, r, 1.2), T(f))
    k_ = ns(T(FR["KITCHEN"]) - 0.35)
    out[:, k_:k_ + ns(0.3)] *= np.linspace(1, 0, ns(0.3))[None, :]
    out[:, k_ + ns(0.3):] = 0.0
    mcue(FR["WAVE"], "timpani roll + tremolo crescendo as the wave comes")
    mcue(FR["IMPACT"], "IMPACT hit on 'not': brass + timpani + cymbal")
    mcue(FR["IMPACT"] + 18, "driving destruction ostinato; stabs on house f%d, girder f%d, wagon f%d" % (FR["HOUSE"], FR["GIRDER"], FR["WAGON"]))

    # ---------------- kitchen f1287-1447 (F major, light)
    tK = T(FR["KITCHEN"] + 6)
    s8 = 0.3
    tk, j = tK, 0
    walk = ["F3", "A3", "C4", "A3", "Bb3", "D4", "C4", "A3"]
    while tk < T(FR["SPOON"]) - 0.1:
        u = max(0.0, (tk - T(FR["POUR1"])) / (T(FR["SPOON"]) - T(FR["POUR1"])))
        put(I.pluck(Fq(walk[j % 8]), 0.3, r, 0.35, 0.5), tk, -0.2)
        tk += s8 * (1 + 1.2 * u ** 1.5)      # ritardando: the music turns to glue
        j += 1
    tb = T(FR["POUR0"])
    for d, n_ in [(0.5, "C6"), (0.4, "A5"), (0.4, "F5"), (0.6, "D5"), (0.9, "C5")]:
        put(reed(Fq(n_), d, 0.3, r, "clar", vib=6, scoop=-25), tb, 0.2)
        tb += d * 0.92
    put(reed(Fq("C4"), 0.9, 0.35, r, "clar", vib=0, scoop=0), T(FR["SPOON"]) - 0.9, 0.2)
    put(I.pluck(Fq("F3"), 0.4, r, 0.5), T(FR["SPOON"]) + 0.6, -0.2)
    put(I.pluck(Fq("C3"), 0.35, r, 0.5), T(FR["SPOON"]) + 0.85, -0.2)
    mcue(FR["KITCHEN"] + 6, "kitchen: light pizz walk (F major)")
    mcue(FR["POUR0"], "clarinet pours down with scoops (honey)")
    mcue(FR["POUR1"], "pizz ritardando: the music turns to glue")
    mcue(FR["SPOON"] - 27, "held clarinet note 'sticks'; two pizz after the boing")

    # ---------------- flood aftermath f1447-1609 (sombre D minor)
    tF = T(FR["FLOOD"])
    padc(["D2", "A2", "F3", "A3"], tF, T(FR["COOL"]), 0.35, att=1.0, rel=0.6, warm=700)
    padc(["D2", "A2", "E3", "F3"], T(FR["COOL"]), T(FR["QUIET"]) + 0.3, 0.3, att=0.6, rel=1.2, warm=600)
    for b_, d, n_ in [(0.4, 1.0, "A3"), (1.4, 0.6, "C4"), (2.0, 0.6, "Bb3"), (2.6, 1.4, "A3")]:
        put(I.brass(Fq(n_), d, 0.28, r, kind="soft"), tF + b_, 0.0)
    put(reed(Fq("F4"), 0.8, 0.25, r, "clar", vib=8), T(FR["COOL"]) + 0.6, 0.1)
    put(reed(Fq("E4"), 1.4, 0.22, r, "clar", vib=8), T(FR["COOL"]) + 1.4, 0.1)
    mcue(FR["FLOOD"], "sombre: low strings D minor + soft horn line")
    mcue(FR["COOL"], "thins as it cools; clarinet sigh F-E; nothing after f%d but wind and one bell" % FR["QUIET"])
    hard_cut(FR["COURT"] - 3, 0.6)

    # ---------------- court f1609-1741: investigative pizzicato (A minor, 112 bpm)
    s8 = 60 / 112 / 2
    tk, j = T(FR["COURT"]) + 0.1, 0
    inv = ["A2", "C3", "E3", "A3", "G#3", "E3", "B2", "E3"]
    while tk < T(FR["DOOR"]) - 0.1:
        if not (T(FR["GAVEL"]) - 0.05 < tk < T(FR["GAVEL"]) + 0.5):
            put(I.pluck(Fq(inv[j % 8]), 0.32, r, 0.3, 0.5), tk, -0.25)
            if j % 8 == 3:
                put(I.pluck(Fq("E5"), 0.18, r, 0.25, 0.7), tk + s8 / 2, 0.35)
        tk += s8
        j += 1
    for b_, d, n_ in [(0, 0.5, "A2"), (1.0, 0.25, "B2"), (1.3, 0.25, "C3"), (1.6, 0.8, "E3")]:
        put(reed(Fq(n_), d, 0.3, r, "bsn", vib=0), T(FR["GAVEL"]) + 0.6 + b_, 0.1)
    mcue(FR["COURT"], "curious investigative pizzicato (A minor, 112 bpm), rests on the gavel")
    mcue(FR["GAVEL"] + 18, "bassoon 'snooping' line")
    # twist sting
    tD = T(FR["DOOR"])
    for n_ in ["E3", "G#3", "D4"]:
        put(I.pluck(Fq(n_), 0.45, r, 0.5, 0.6), tD + 0.12, 0.0)
    hm = reed(Fq("E4"), 0.18, 0.4, r, "clar", vib=0, scoop=0)
    put(hm, tD + 0.35, 0.2)
    # "hm?": a rising question glide E4 -> A4
    n_ = ns(0.45)
    tq = np.arange(n_) / SR
    f = Fq("E4") * 2 ** ((5 / 12) * np.clip((tq - 0.05) / 0.3, 0, 1) ** 2)
    ph = phase(f)
    q = sum((1.0 if k % 2 else 0.15) / k * np.sin(k * ph) for k in range(1, 12)) * np.clip(tq / 0.03, 0, 1) * np.clip((0.45 - tq) / 0.08, 0, 1)
    put(q * 0.4, tD + 0.58, 0.2)
    mcue(FR["DOOR"], "twist sting: pizz chord + clarinet 'hm?' (rising E-A glide)")
    # accountant: comic tiptoe pizz (C major)
    tk, j = T(FR["DOOR"] + 40), 0
    tip = ["C4", "E4", "G4", "E4", "F4", "A4", "G4", "E4"]
    while tk < T(FR["TANK"] - 4):
        if not (T(FR["DING"]) - 0.1 < tk < T(FR["DING"]) + 0.4):
            put(I.pluck(Fq(tip[j % 8]), 0.28, r, 0.3, 0.6), tk, 0.25)
        if j % 4 == 0:
            put(I.pluck(Fq("C3" if (j // 4) % 2 == 0 else "G2"), 0.3, r, 0.4, 0.4), tk, -0.25)
        tk += 60 / 120 / 2
        j += 1
    put(reed(Fq("G3"), 0.15, 0.4, r, "bsn", vib=0), T(FR["PAPER"]) + 0.15, 0.0)
    put(reed(Fq("C3"), 0.35, 0.4, r, "bsn", vib=0, scoop=-40), T(FR["PAPER"]) + 0.4, 0.0)
    mcue(FR["DOOR"] + 40, "comic tiptoe pizz for the accountant (C major)")
    mcue(FR["PAPER"] + 4, "bassoon 'huh' two notes after the blueprint turn")
    hard_cut(FR["TANK"] - 2, 0.3)

    # ---------------- back at the tank f1898-2110: ominous
    tT = T(FR["TANK"])
    padc(["D2", "A2", "D3"], tT, T(FR["PLIP"]), 0.35, att=1.5, rel=0.6, warm=500, trem=trem(7, 0.3))
    padc(["D2", "A2", "Eb3"], T(FR["PLIP"]) + 0.3, DUR - 0.3, 0.35, att=0.8, rel=0.3, warm=450)
    tk = tT + 0.8
    while tk < T(FR["PLIP"]) - 0.3:
        put(lowpulse(Fq("D2"), 0.35, r, 0.6), tk)
        put(lowpulse(Fq("D2"), 0.22, r, 0.6), tk + 0.3)
        tk += 1.5
    tE = T(FR["CREAK"]) - 0.6
    for n_ in ["D2", "A2", "Eb3"]:
        put(I.brass(Fq(n_), 1.4, 0.45, r, kind="soft"), tE, 0.0)
    put(I.timpani(Fq("D2"), 0.55, r, 2.5), tE)
    mcue(FR["TANK"], "ominous low strings (D minor tremolo) + slow heartbeat")
    mcue(FR["PLIP"] + 9, "after 'molasses': low strings slide to a D-A-Eb cluster")
    mcue(FR["CREAK"] - 18, "ominous button: low muted brass cluster + soft timpani, dies away to the end")

    out = out[:, :N]
    out = hp(out, 45, 2)
    out = peq(out, 300, -2.5, 0.8)
    out = out + 0.28 * convolve_st(out, make_ir(2.0, 3, pre=0.02, hf=1.4))
    return out, cm


# =====================================================================================================================
# MIX
# =====================================================================================================================
def load_voice():
    x, sr = read_wav(os.path.join(VOICE_DIR, "voice.wav"))
    v = x[0] if x.shape[0] == 1 else x.mean(0)
    if sr != SR:
        from math import gcd
        gg = gcd(SR, sr)
        v = signal.resample_poly(v, SR // gg, sr // gg)
    o = np.zeros(N)
    o[: min(N, len(v))] = v[:N]
    return st(o)


def speech_words():
    return [(w["t0"], max(w["t1"], w["t0"] + 0.05)) for w in json.load(open(os.path.join(VOICE_DIR, "words.json")))]


def speech_env(words, pre=0.08, post=0.12, att=0.07, rel=0.45):
    ctrl = 1000
    nc = int(DUR * ctrl) + 2
    va = np.zeros(nc)
    for s, e in words:
        va[max(0, int((s - pre) * ctrl)): int((e + post) * ctrl)] = 1.0
    ka, kr = 1 - np.exp(-1 / (att * ctrl)), 1 - np.exp(-1 / (rel * ctrl))
    env = np.zeros(nc)
    e = 0.0
    for i in range(nc):
        e += (va[i] - e) * (ka if va[i] > e else kr)
        env[i] = e
    return np.interp(np.arange(N) / SR, np.arange(nc) / ctrl, env)


def trim_curve(trims):
    c = np.zeros(N)
    for a, b, db in trims:
        c[ns(T(a)):ns(T(b))] = db
    return ndimage.uniform_filter1d(c, ns(0.3), mode="nearest")


def pocket(x, sp):
    def gain(Tt, Ff):
        s = np.interp(Tt, np.arange(N) / SR, sp)
        band = np.exp(-0.5 * (np.log2(np.maximum(Ff, 20) / 2000) / 0.9) ** 2)
        return dbg(POCKET_DB * band[:, None] * s[None, :])
    return np.stack([shape(x[c], gain, 2048, 512) for c in range(2)])


def auto_ride(v, bed, words):
    Mv, Mb = momentary(v), momentary(bed)
    tc = np.arange(len(Mv)) * 0.01 + 0.2
    spk = np.zeros(len(tc), bool)
    for s_, e_ in words:
        spk |= (tc >= s_ - 0.1) & (tc <= e_ + 0.1)
    need = np.where(spk & (Mv > integrated(v) - 14) & np.isfinite(Mb), np.minimum(0.0, (Mv - RIDE_MARGIN) - Mb), 0.0)
    need = np.maximum(need, RIDE_MAX)
    need = ndimage.minimum_filter1d(need, 25, mode="nearest")
    need = ndimage.uniform_filter1d(need, 12, mode="nearest")
    return dbg(np.interp(np.arange(N) / SR, tc, need))


SECTIONS = [("cold open f0-232", 0, 232), ("harbour f232-407", 232, 407), ("drips/kids f407-563", 407, 563), ("paint f563-654", 563, 654),
            ("warm day f654-803", 654, 803), ("rivets f803-965", 803, 965), ("burst/deadpan f965-1057", 965, 1057),
            ("wave f1057-1287", 1057, 1287), ("kitchen f1287-1447", 1287, 1447), ("flood f1447-1609", 1447, 1609),
            ("court f1609-1741", 1609, 1741), ("twist f1741-1898", 1741, 1898), ("tank f1898-2110", 1898, 2110)]
ACTS = [("cold open", 0, 232), ("calm past f232-712", 232, 712), ("pressure+flood f712-1287", 712, 1287),
        ("kitchen+aftermath f1287-1609", 1287, 1609), ("court+ending f1609-2110", 1609, 2110)]


def main():
    t_start = time.time()
    os.makedirs(OUT, exist_ok=True)
    words = speech_words()
    v = load_voice()
    vref = integrated(v)
    log(f"voice {vref:.2f} LUFS, TP {true_peak(v):.2f} dBTP")
    sp = speech_env(words)
    log("music ...")
    m_raw, mcues = build_music()
    log("sfx ...")
    s_raw = build_sfx(vref)
    m = m_raw * dbg(DUCK_MUSIC * sp)[None, :]
    m *= dbg(vref + MUSIC_REL - lufs(m))
    m *= dbg(trim_curve(MUSIC_TRIM))[None, :]
    s = s_raw * dbg(DUCK_SFX * sp)[None, :] * dbg(trim_curve(SFX_TRIM))[None, :]
    log("voice pocket ...")
    m, s = pocket(m, sp), pocket(s, sp)
    for it in range(2):
        gr = auto_ride(v, m + s, words)
        m, s = m * gr[None, :], s * gr[None, :]
        log(f"auto-ride pass {it + 1}: max {20 * np.log10(gr.min()):.1f} dB, active {(gr < dbg(-0.5)).mean() * 100:.1f} %")
    endf = curve(N, [(0, 1), (DUR - 1.2, 1), (DUR - 0.02, 0), (DUR, 0)])
    endf = 0.5 - 0.5 * np.cos(np.pi * endf)
    m *= endf[None, :]
    s *= endf[None, :]
    mix0 = v + m + s
    Gm = TARGET_LUFS - lufs(mix0)
    for it in range(6):
        y, g3 = limiter(mix0 * dbg(Gm), CEIL_DBTP)
        Lm = lufs(y)
        if abs(Lm - TARGET_LUFS) < 0.02:
            break
        Gm += TARGET_LUFS - Lm
    y = fades(y, 0.002, 0.02)
    assert y.shape == (2, N)
    gv, gm, gs = v * dbg(Gm), m * dbg(Gm), s * dbg(Gm)
    write_wav(os.path.join(OUT, "mix.wav"), y)
    for k, x in [("voice", gv), ("music", gm), ("sfx", gs)]:
        write_wav(os.path.join(OUT, f"stem_{k}.wav"), x)
    log("wrote mix + stems")

    Iy, TP, LR = lufs(y), true_peak(y), lra(y)
    grdb = -20 * np.log10(g3)
    bedx = gm + gs
    rows = []
    for name, a, b in SECTIONS:
        seg = slice(ns(T(a)), ns(T(b)))
        rows.append((name, lufs(gv[:, seg]), lufs(gm[:, seg]), lufs(gs[:, seg]), lufs(bedx[:, seg]), margins(gv, bedx, words, a, b)))
    spec = []
    for name, a, b in ACTS:
        seg = slice(ns(T(a)), ns(T(b)))
        spec.append((name, [band_db(gm[:, seg], lo, hi) for _, lo, hi in BANDS], [band_db(gs[:, seg], lo, hi) for _, lo, hi in BANDS],
                     voice_band_snr(gv, bedx, words, a, b)))
    ck = {k: clicks(x, k) for k, x in [("mix", y), ("music", gm), ("sfx", gs)]}
    stats = dict(I=Iy, TP=TP, LRA=LR, Mmax=float(momentary(y).max()), Smax=float(short_term(y).max()), G=Gm, grmax=float(grdb.max()),
                 gr01=float((grdb > 0.1).mean() * 100), voice=lufs(gv), music=lufs(gm), sfx=lufs(gs), dur=y.shape[1] / SR,
                 edge=(float(np.abs(y[:, :10]).max()), float(np.abs(y[:, -10:]).max())))
    log(f"I {Iy:.2f} LUFS  TP {TP:.2f} dBTP  LRA {LR:.1f}  GR max {stats['grmax']:.2f} dB")
    for r_ in rows:
        mg = r_[5]
        log(f"{r_[0]:<26} v {r_[1]:6.1f} m {r_[2]:6.1f} s {r_[3]:6.1f} bed {r_[4]:6.1f} " +
            (f"margin med {mg[0]:5.1f} p10 {mg[1]:5.1f} min {mg[2]:5.1f} @{mg[3]:.2f}s" if mg else "(no speech)"))
    for name, mb, sb, snr in spec:
        log(f"{name:<28} music " + " ".join(f"{x - max(mb):+5.1f}" for x in mb) + f" | voice-band SNR {snr:5.1f} dB")
    for k, c in ck.items():
        log(f"clicks {k}: {len(c)} {c[:12]}")
    write_cues(stats, rows, spec, ck, mcues)
    log(f"done in {time.time() - t_start:.0f} s")


def write_cues(st_, rows, spec, ck, mcues):
    L = []
    w = L.append
    w("# The Syrup Wave - sound cue sheet")
    w("")
    w("Built by `audio/molasses_sound.py` (all sound original, synthesized with numpy/scipy: `audio_tpl/` kit + the synths of "
      "`audio/lastmatch_sound.py` + own syrup/gloop, rivet, ricochet, steel-rip, piano, adding-machine synths). Voice = "
      "`/home/user/molasses-short/voice/voice.wav`, gain only (resampled 22.05 -> 48 kHz).")
    w("")
    w("**Re-timing:** all picture times are in the `FR` dict at the top of `audio/molasses_sound.py` (frames @ 30 fps). Edit and re-run.")
    w("")
    w(f"## Files\n- `mix.wav`: 48 kHz stereo 24-bit, {int(round(st_['dur'] * SR))} samples = {st_['dur']:.4f} s (= 2110 / 30)\n"
      "- `stem_voice.wav`, `stem_music.wav`, `stem_sfx.wav`: at mix gain, pre-limiter")
    w("")
    w("## Loudness (own BS.1770-4 meter)")
    w(f"- Integrated **{st_['I']:.1f} LUFS**, true peak **{st_['TP']:.2f} dBTP**, LRA {st_['LRA']:.1f} LU, max momentary {st_['Mmax']:.1f}, max short-term {st_['Smax']:.1f}")
    w(f"- Stems: voice {st_['voice']:.1f}, music {st_['music']:.1f}, sfx {st_['sfx']:.1f} LUFS; master gain {st_['G']:+.2f} dB; limiter max GR {st_['grmax']:.2f} dB")
    w(f"- Rules: music {MUSIC_REL:+.1f} LU vs voice, ducked {DUCK_MUSIC:+.0f} dB; SFX naive {SFX_REL:+.0f} dB, ducked {DUCK_SFX:+.0f} dB; "
      f"1-4 kHz pocket {POCKET_DB:+.0f} dB while speaking; voice-keyed rider keeps beds >= {RIDE_MARGIN} LU under the speaking voice")
    w("")
    w("## Voice on top (400 ms momentary voice - bed over spoken words)")
    w("| section | voice | music | sfx | bed | margin median | p10 | min (at s) |\n|---|---|---|---|---|---|---|---|")
    for r_ in rows:
        mg = r_[5]
        f_ = lambda x: "-" if x <= -98 else f"{x:.1f}"
        w(f"| {r_[0]} | {f_(r_[1])} | {f_(r_[2])} | {f_(r_[3])} | {f_(r_[4])} | " + (f"{mg[0]:.1f} | {mg[1]:.1f} | {mg[2]:.1f} ({mg[3]:.2f}) |" if mg else "- | - | - |"))
    w("")
    w("## Spectral balance per part (dB per band relative to the stem's loudest band)")
    w("| part | stem | " + " | ".join(b[0] for b in BANDS) + " |\n|---|---|" + "---|" * len(BANDS))
    for name, mb, sb, snr in spec:
        w(f"| {name} | music | " + " | ".join(f"{x - max(mb):+.1f}" for x in mb) + " |")
        w(f"| {name} | sfx | " + " | ".join(f"{x - max(sb):+.1f}" for x in sb) + " |")
    for name, mb, sb, snr in spec:
        w(f"- {name}: voice 1-4 kHz over the beds' 1-4 kHz while speaking: **{snr:.1f} dB**")
    w("")
    w("## Click check (2nd-difference spikes > 10x local RMS and > 0.02 FS; intended attacks such as rivet cracks are listed too)")
    for k, c in ck.items():
        w(f"- {k}: {len(c)} " + (", ".join(f"{t}s/f{f}" for t, f in c[:30]) if c else "none"))
    w(f"- first/last 10 samples peak: {st_['edge'][0]:.5f} / {st_['edge'][1]:.5f}")
    w("")
    w("## SFX cues\n| # | t (s) | frame | event | note |\n|---|---|---|---|---|")
    for i, (f, n_, note) in enumerate(sorted(cues, key=lambda c: c[0])):
        w(f"| {i + 1} | {T(f):.2f} | {round(f)} | {n_} | {note} |")
    w("")
    w("## Music cues\n| # | t (s) | frame | music |\n|---|---|---|---|")
    for i, (f, txt) in enumerate(sorted(mcues)):
        w(f"| {i + 1} | {T(f):.2f} | {round(f)} | {txt} |")
    w("")
    w(f"Total: {len(cues)} SFX cues + {len(mcues)} music cues = {len(cues) + len(mcues)}.")
    open(os.path.join(OUT, "cues.md"), "w", encoding="utf-8").write("\n".join(L) + "\n")


if __name__ == "__main__":
    main()
