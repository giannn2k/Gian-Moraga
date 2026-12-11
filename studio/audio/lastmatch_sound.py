# Sound for "The Last Match" (full short, 1757 f @ 30 fps = 58.567 s): synthesized SFX + an original score, built on the
# skill's own DSP / instrument kit (audio_tpl/dsp.py, instruments.py, sfx_gen.py). Same approach as the 10 s
# lighthouse_sound.py, extended to three acts.
#
# Mix standard (skill): voice unchanged (gain only), music "+3 dB" (bed ~10 LU under the voice, ducked -3 dB under
# speech), SFX "-6 dB" (every event/bed = naive level - 6 dB, ducked -5 dB under speech), plus a 1-4 kHz "voice pocket"
# carved out of the beds only while she speaks, and a voice-keyed rider that pulls the beds down wherever they come within
# RIDE_MARGIN LU of the speaking voice (stabs on sentence-final words). Master -15 LUFS integrated, true peak <= -1.2 dBTP.
#
# Writes audio/lastmatch/: mix.wav, stem_voice.wav, stem_music.wav, stem_sfx.wav (at mix gain, pre-limiter), cues.md.
#
# RE-TIMING: every picture time lives in FR below (frames @ 30 fps). Change a number there and re-run; all SFX, the score
# and the cue sheet follow. Run: <python> audio/lastmatch_sound.py   (~1-2 min on one core)
import os
import sys
import json
import time
import numpy as np
from scipy import signal, ndimage

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OUT = os.path.join(HERE, "lastmatch")
sys.path.insert(0, os.path.join(ROOT, "audio_tpl"))
from dsp import (SR, TAU, ns, tt, dbg, rng, lp, hp, bp, peq, reson, colored, smooth_noise, ramp, fades, curve, pan, st,
                 place, widen, make_ir, convolve_st, integrated, momentary, short_term, lra, true_peak, norm_to, read_wav,
                 write_wav, modal, phase, shape)
import instruments as I
import sfx_gen as G

# =====================================================================================================================
# PICTURE CONSTANTS (frames @ 30 fps) - the ONLY place timing lives. Source: compare/reports/motion.md "35-shot plan".
# =====================================================================================================================
FR = dict(
    END=1757,                     # total frames (58.567 s)
    # ---- act 1: day harbour
    HOOK_MATCH=32,                # shot 1 match flare (CU Ada)
    MASTER=40,                    # shot 2 "beat a rich man" -> comedic pomp starts
    RICH=51,                      # chest-out snap
    WORKERS=71,                   # shot 3 workers stroll
    CRANE_TILT=103,               # shot 4 tilt up the crane
    JIB_LAND=122,                 # crane jib lands (kick) -> chain clank
    BOLT1=143,                    # shot 5 flash cut, storm sky "Gull Harbor, 1906" (bolt 0.8)
    DROWNED=230,                  # shot 6 graves, "drowned"
    NO_LIGHT=262,                 # shot 7 the dark tower
    RACE_CUT=317,                 # shot 8 cut to the master on the dock (day returns)
    RACE=358,                     # "race" finger jab
    TOWER_TILT=378,               # shot 9 tilt up to the new tower
    WAGE=451,                     # "wage" (pay ledger)
    LIFE=476,                     # "life" head snap
    MARCH0=495,                   # shot 11 twenty men march (2.2 steps/s = 132 bpm)
    STEAM=550,                    # shot 12 crane steam burst
    ADA0=571,                     # shot 13 Ada mending nets (dissolve 566-576): the soft sad turn
    KNOTS=(590, 610, 625),        # knot pulls
    LANTERN=741,                  # CU lantern
    SIGN=763,                     # shot 16 sign-up table
    SIGNED=775,                   # pen scribble
    LAUGH0=801,                   # shot 17 master laughs (mouth every 3 f to f830)
    LAUGH1=830,
    # ---- act 2: storm
    STORM=853,                    # flash cut into the storm (bolt)
    BOLT2=884,                    # "storm": biggest bolt
    SWELLS=906,                   # fly over the swells
    BOATS=925,                    # three boat lanterns
    CRANE_RAIN=997,               # shot 21 crane jib in the rain
    SNAP=1022,                    # cable snaps (flash 2 f)
    HOOK_CRASH=1036,              # hook / jib hits the dock
    RUN0=1042, RUN1=1073,         # workers run off screen-left
    MASTER_TURN=1073,             # deadpan head snap
    EXIT0=1080, EXIT1=1092,       # master scurries out; frame empty to 1103
    LUCKILY=1103,                 # new tower from below
    UNLUCKILY=1168,
    TILT_TOP=1212,                # tilt up to the tower top, hard stop 1228
    BOLT3=1243,                   # flash: "Ada rowed out alone"
    ROW_FIRST=1250,               # first oar catch (stroke period = 2*pi/4.2 s = 44.9 f, world.ts)
    ROW_STOP=1353,                # stops rowing on "ten years"
    DOOR_SHOT=1379,               # shot 28 tower door, soaked
    SHIVER=1396,
    DOOR=1408,                    # door groans open
    CLIMB0=1420, CLIMB1=1450,     # iron stair boots (camera climbs, hard stop 1450)
    HUSH=1458,                    # near silence before the strike
    STRIKE=1471,                  # match scratch ("struck")
    FLARE=1493,                   # match flares (catches 1491, peak 1493)
    # ---- act 3: light and dawn
    LAMP=1515,                    # lamp catches: whoomp + burner
    BOATS_HOME=1538,
    DAWN=1581,                    # calm sea + gulls return, rain gone
    MONEY0=1609,                  # "The harbor master kept his money" (money@1645)
    MONEY=1645,
    ADA_END=1663,                 # "Ada kept the lighthouse"
    LIGHTHOUSE=1684,
)
ROW_PERIOD = 2 * np.pi / 4.2      # s, oar cycle from world.ts `sin(t*4.2)`

FPS = 30
T = lambda f: f / FPS
DUR = FR["END"] / FPS
N = ns(DUR)                       # 2,811,200 samples

# mix constants
TARGET_LUFS, CEIL_DBTP = -15.0, -1.2
MUSIC_REL = -8.5                  # music integrated LU vs voice (after ducking) = "+3 dB music"
SFX_REL = -6.0                    # every SFX naive level - 6 dB
DUCK_MUSIC, DUCK_SFX = -4.0, -5.0
POCKET_DB = -5.0                  # 1-4 kHz dip on the beds while speaking
RIDE_MARGIN = 7.0                 # auto-ride: beds pulled down wherever they come within this many LU of the speaking voice
RIDE_MAX = -9.0                   # ... by at most this much
# music trims per stretch (frames, dB) to keep the voice >= 6 dB on top / let swells bloom in gaps
MUSIC_TRIM = [(0, 143, 0.0), (143, 317, -1.0), (317, 495, -1.0), (495, 571, -2.0), (571, 763, 0.0), (763, 853, -1.0),
              (853, 997, -1.0), (997, 1103, -2.5), (1103, 1379, 0.0), (1379, 1466, -1.5), (1512, 1609, -1.5), (1609, 1663, -3.0),
              (1663, 1700, -3.0), (1700, 1757, -0.5)]
SFX_TRIM = [(0, 853, 0.0), (853, 1512, 0.0), (1512, 1757, 0.0)]

cues = []


def cue(f, name, note=""):
    cues.append((float(f), name, note))


def log(*a):
    print(f"[{time.strftime('%H:%M:%S')}]", *a, flush=True)


NOTE = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}


def M(s):
    """'C4' / 'F#3' / 'Bb2' -> midi"""
    n = NOTE[s[0]]
    i = 1
    while s[i] in "#b":
        n += 1 if s[i] == "#" else -1
        i += 1
    return n + 12 * (int(s[i:]) + 1)


def Fq(s):
    return I.m2f(M(s))


# =====================================================================================================================
# SFX SYNTHESIS (own; extends the 10 s version and sfx_gen.py)
# =====================================================================================================================
def gull(r):
    """herring-gull 'kyow' calls (1-3), rough harmonic source with a rise-fall pitch; mono"""
    out = np.zeros(ns(1.8))
    tm = 0.0
    for _ in range(r.integers(1, 4)):
        d = r.uniform(0.22, 0.4)
        t = tt(d)
        f0 = r.uniform(850, 1200)
        f = f0 * np.interp(t / d, [0, 0.22, 1], [0.8, 1.25, 0.72])
        ph = phase(f)
        y = sum(a * np.sin(k * ph + r.uniform(0, TAU)) for k, a in enumerate([1, 0.75, 0.45, 0.22, 0.1], 1))
        y *= 1 - 0.35 * (0.5 + 0.5 * np.sin(TAU * r.uniform(55, 80) * t))
        y *= np.sin(np.pi * t / d) ** 0.6
        G._place_mono(out, y, tm)
        tm += d + r.uniform(0.06, 0.18)
    return fades(lp(out, 5000), 0.002, 0.05)


def lapping(dur, r, rate=1.1, close=1.0):
    """calm harbour water: small slaps against pilings + soft swash + sparse bubbles; stereo"""
    n = ns(dur)
    out = np.zeros((2, n))
    tm = r.uniform(0, 0.5)
    while tm < dur:
        d = r.uniform(0.25, 0.6)
        t = tt(d)
        x = bp(r.standard_normal(len(t)), r.uniform(180, 300), r.uniform(1200, 2600), 2)
        x *= (1 - np.exp(-t / 0.025)) * np.exp(-t / r.uniform(0.08, 0.18))
        place(out, pan(fades(x, 0.003, 0.05) * r.uniform(0.4, 1.0), r.uniform(-0.7, 0.7)), tm)
        tm += r.exponential(1 / rate) + 0.15
    swash = lp(colored(n, r, 1.2), 700, 2) * (0.5 + 0.5 * np.sin(TAU * 0.18 * np.arange(n) / SR) ** 2)
    out += widen(swash * 0.5, r, 17, 1.0)
    out += widen(G.bubbles(dur, r, 2.0 * close, 500, 2500, (0.006, 0.02)) * 0.25, r, 7, 1.0)
    return out


def chuff(r, v=1.0):
    d = 0.3
    t = tt(d)
    x = bp(r.standard_normal(len(t)), 250, 3000, 2) * np.exp(-t / 0.06) * (1 - np.exp(-t / 0.004))
    x += lp(r.standard_normal(len(t)), 160, 2) * np.exp(-t / 0.035) * 0.8
    return fades(x * v, 0.001, 0.05)


def hiss(dur, r, env_pts):
    n = ns(dur)
    x = hp(colored(n, r, 0.3), 1800, 2) + 0.4 * bp(colored(n, r, 0.5), 600, 2000, 1)
    return fades(x * curve(n, env_pts), 0.01, 0.05)


def metal_clank(r, f0=180.0, big=1.0, dur=1.2):
    modes = [(f0, 1.0, 0.45), (f0 * 2.31, 0.7, 0.3), (f0 * 4.17, 0.45, 0.18), (f0 * 6.6, 0.3, 0.1), (f0 * 9.3, 0.18, 0.05)]
    y = modal(dur, modes, r)
    t = tt(dur)
    y += bp(r.standard_normal(len(t)), 300, 6000, 1) * np.exp(-t / 0.006) * 1.2
    y += np.exp(-t / 0.08) * np.sin(phase(58 * (1 + 0.3 * np.exp(-t / 0.01)))) * 1.4 * big
    return fades(y, 0.0, 0.1)


def thunder(r, dur=4.0, crack=1.0, rolls=3):
    t = tt(dur)
    n = len(t)
    rum = np.zeros(n)
    for k in range(rolls):  # rolling: several overlapping rumbles
        t0 = 0.0 if k == 0 else r.uniform(0.25, 1.6)
        tk = np.clip(t - t0, 0, None)
        e = np.exp(-tk / r.uniform(0.7, 1.3)) * (1 - np.exp(-tk / 0.07)) * (t >= t0)
        rum += lp(colored(n, r, 1.8), r.uniform(140, 220), 2) * e * (1.0 if k == 0 else r.uniform(0.4, 0.8))
    rum *= 0.7 + 0.3 * smooth_noise(n, r, 3)
    ck = bp(r.standard_normal(n), 700, 7500, 2) * np.exp(-t / 0.05) * crack
    ck += bp(r.standard_normal(n), 400, 3000, 2) * np.exp(-np.clip(t - 0.06, 0, None) / 0.15) * (t > 0.06) * 0.4 * crack
    return widen(fades(rum * 2.4 + ck, 0.001, 0.5), r, 9, 1.0)


def rain_bed(n, r):
    hissx = bp(colored(n, r, 0.6), 500, 11000, 2)
    ticks = np.zeros(n)
    idx = r.integers(0, n, int(n / SR * 900))
    ticks[idx] = r.uniform(0.3, 1.0, len(idx)) * r.choice([-1, 1], len(idx))
    ticks = bp(ticks, 2500, 9000, 2) * 6
    x = hissx * 0.5 + ticks * 0.35
    return x


def wind(n, r):
    g = 0.55 + 0.45 * smooth_noise(n, r, 0.35)
    x = bp(colored(n, r, 1.0), 180, 1400, 2) * g
    howl = signal.lfilter(*signal.iirpeak(520 / (SR / 2), 6), colored(n, r, 1.0)) * (0.3 + 0.7 * np.clip(g, 0, 1))
    return widen(x + 0.6 * howl, r, 17, 1.0)


def storm_sea(n, r):
    tsec = np.arange(n) / SR
    surge = 0.45 + 0.55 * np.sin(TAU * tsec / 2.6 / 2) ** 2
    x = lp(colored(n, r, 1.6), 800, 2) * surge
    crash = bp(colored(n, r, 0.8), 400, 4000, 2) * np.clip(smooth_noise(n, r, 0.6), 0, 1) ** 2
    return widen(hp(x + 0.5 * crash, 45, 2), r, 21, 1.0)


def splash(r, dur=0.55, v=1.0):
    t = tt(dur)
    x = bp(r.standard_normal(len(t)), 700, 6000, 2) * (np.exp(-t / 0.12) * (1 - np.exp(-t / 0.01)))
    bub = np.zeros(len(t))
    for _ in range(6):
        f0, t0 = r.uniform(500, 1400), r.uniform(0.02, 0.3)
        tq = np.clip(t - t0, 0, None)
        bub += np.sin(TAU * f0 * (1 + 0.6 * tq) * tq) * np.exp(-tq / 0.03) * (t > t0)
    return fades((x + 0.15 * bub) * v, 0.002, 0.08)


def oar_pull(r):
    """blade drawn through the water: a short swirl + gurgle"""
    d = 0.6
    t = tt(d)
    x = G.whoosh(d, r, peak=0.18, f_lo=250, f_hi=900, width=0.7, tail=0.25, air=0.05)
    x += G.bubbles(d, r, 25, 300, 1200, (0.01, 0.03)) * 0.3 * np.exp(-t / 0.3)
    return fades(x, 0.01, 0.05)


def rowlock(r, f0=1.0):
    """wooden rowlock / thole-pin creak"""
    return G.creak(r.uniform(0.18, 0.28), r, 140 * f0, 220 * f0, G.WOOD, rough=0.1, scale=r.uniform(1.1, 1.4))


def clang_step(r, v=1.0):
    t = tt(0.4)
    thud = lp(r.standard_normal(len(t)), 300, 2) * np.exp(-t / 0.02)
    ring = sum(a * np.sin(TAU * f * t + r.uniform(0, 6)) * np.exp(-t / d) for f, a, d in [(410, 0.4, 0.09), (1130, 0.25, 0.05), (2380, 0.12, 0.03)])
    return fades((thud + ring) * v, 0.001, 0.05)


def cable_twang(r):
    """steel cable letting go: sharp crack + a falling 'pyoinng' twang with beating partials"""
    d = 1.4
    t = tt(d)
    f = 240 * (1 - 0.35 * (1 - np.exp(-t / 0.25)))
    ph = phase(f)
    y = sum(a * np.exp(-t / dk) * np.sin(k * ph * (1 + 0.004 * k * k) + r.uniform(0, TAU))
            for k, a, dk in [(1, 1.0, 0.5), (2, 0.7, 0.35), (3, 0.5, 0.25), (5, 0.3, 0.12), (8, 0.15, 0.06)])
    y *= 1 + 0.3 * np.sin(TAU * 9 * t)
    crk = bp(r.standard_normal(len(t)), 1000, 14000, 2) * np.exp(-t / 0.003) * 2.5
    return fades(y + crk, 0.0, 0.1)


def sparks(n, r, a, b, count):
    """match-head crackle: short (1.5-3 ms) band-passed noise ticks, soft-edged"""
    y = np.zeros(n)
    for _ in range(count):
        L = ns(r.uniform(0.0015, 0.003))
        x = bp(r.standard_normal(L + 64), 2500, 9000, 2)[64:] * np.hanning(L)
        G._place_mono(y, x * r.uniform(0.3, 1.0), r.uniform(a, b))
    return y


def match_fx(r):
    """scratch at STRIKE (t=0), spark sputter, then the head flaring at FLARE; returns mono from STRIKE"""
    d = T(FR["FLARE"]) - T(FR["STRIKE"]) + 0.9
    t = tt(d)
    n = len(t)
    scratch = bp(r.standard_normal(n), 2500, 9000, 2) * np.sin(np.pi * np.clip(t / 0.13, 0, 1)) ** 0.4
    fl0 = T(FR["FLARE"]) - T(FR["STRIKE"]) - 2 / FPS
    sput = sparks(n, r, 0.1, fl0, 25) * 2.0
    smoke = bp(r.standard_normal(n), 1500, 5000, 1) * np.clip((t - 0.1) / max(fl0, 0.2), 0, 1) * (t < fl0) * 0.15
    flare = bp(r.standard_normal(n), 800, 6000, 2) * np.exp(-np.clip(t - fl0 - 0.05, 0, None) / 0.22) * np.clip((t - fl0) / 0.05, 0, 1)
    crackle = sparks(n, r, fl0, n / SR - 0.05, 50) * 3
    return fades(scratch + sput + smoke + 0.9 * flare + 0.35 * crackle, 0.001, 0.1)


def match_quick(r):
    """hook: scratch (0.13 s) running straight into the flare"""
    t = tt(1.0)
    n = len(t)
    scratch = bp(r.standard_normal(n), 2500, 9000, 2) * np.sin(np.pi * np.clip(t / 0.13, 0, 1)) ** 0.4
    flare = bp(r.standard_normal(n), 800, 6000, 2) * np.exp(-np.clip(t - 0.15, 0, None) / 0.2) * np.clip((t - 0.11) / 0.04, 0, 1)
    return fades(scratch + 0.9 * flare, 0.001, 0.2)


def lamp_whoomp(r, dur):
    t = tt(dur)
    n = len(t)
    whoomp = lp(colored(n, r, 1.5), 260, 2) * np.exp(-t / 0.25) * (1 - np.exp(-t / 0.015)) * 2.2
    rush = bp(colored(n, r, 0.5), 600, 5000, 2) * np.exp(-t / 0.4) * (1 - np.exp(-t / 0.05))
    burner = lp(colored(n, r, 1.0), 400, 2) * 0.22 * (1 - np.exp(-t / 0.2)) * (0.9 + 0.1 * smooth_noise(n, r, 4))
    return widen(fades(hp(whoomp + 0.7 * rush + burner, 40), 0.001, 1.2), r, 7, 0.6)


def laugh(r, dur, base, rate=5.0, scale=1.0, decay=1.0):
    """'ha-ha-ha': formant voice with aspirated pulses at `rate`/s, pitch falling over the laugh"""
    n = ns(dur)
    t = np.arange(n) / SR
    ph = (t * rate + r.uniform(0, 1)) % 1
    amp = np.clip(np.sin(np.pi * np.clip(ph / 0.65, 0, 1)), 0, 1) ** 1.5 * np.exp(-t / (dur * decay))
    amp *= np.clip(t / 0.03, 0, 1)
    f0 = base * (1.25 - 0.35 * t / dur) * (1 + 0.06 * np.sin(TAU * rate * t))
    forms = G.vowel_track(n, [(0, "a"), (dur, "A")])
    y = G.vox(f0, forms, amp, r, scale, tilt=1.05, breath=0.45, fmax=4500)
    return fades(y, 0.005, 0.05)


# =====================================================================================================================
def build_sfx(vref):
    """all SFX at final (pre-duck) level: naive LU vs the voice - 6 dB"""
    out = np.zeros((2, N))
    L = lambda naive: vref + naive + SFX_REL                    # target LUFS for a naive level
    tsec = np.arange(N) / SR
    ir_out = make_ir(1.6, 41, pre=0.03, hf=1.6)                 # open harbour / distance
    ir_tower = make_ir(2.8, 42, pre=0.01, hf=1.2, early=[(0.011, 0.6, -0.3), (0.019, 0.5, 0.4)])
    send_out = np.zeros((2, N))
    send_tower = np.zeros((2, N))

    def ev(x, f, naive, p=0.0, note="", name=None, send=None, wet=0.0, mode="momentary"):
        x = pan(x, p) if np.ndim(x) == 1 else x
        y = norm_to(x, L(naive), mode)
        place(out, y, T(f) if not isinstance(f, tuple) else f[1])
        if send is not None and wet:
            place(send, y * wet, T(f) if not isinstance(f, tuple) else f[1])
        if name:
            cue(f if not isinstance(f, tuple) else f[1] * FPS, name, note)
        return y

    # ---------------- envelopes (frames -> gain)
    def env(pts):
        return curve(N, [(T(f), g) for f, g in pts])
    # day harbour beds: hook (night CU) has none; flashback f143-317 is grey (no gulls / dock work)
    day = env([(0, 0), (FR["HOOK_MATCH"], 0), (FR["MASTER"], 1), (FR["BOLT1"] - 1, 1), (FR["BOLT1"], 0),
               (FR["RACE_CUT"], 0), (FR["RACE_CUT"] + 6, 1), (FR["STORM"] - 1, 1), (FR["STORM"], 0),
               (FR["DAWN"] - 5, 0), (FR["DAWN"] + 25, 0.85), (FR["END"], 0.85)])
    storm = env([(0, 0), (FR["STORM"] - 1, 0), (FR["STORM"], 1), (FR["LAMP"], 1), (FR["DAWN"], 0), (FR["END"], 0)])
    inside = env([(0, 0), (FR["DOOR"] + 6, 0), (FR["CLIMB0"], 1), (FR["LAMP"] - 3, 1), (FR["LAMP"] + 8, 0.35), (FR["END"], 0.35)])
    grey = env([(0, 0), (FR["BOLT1"] - 1, 0), (FR["BOLT1"], 1), (FR["RACE_CUT"] - 1, 1), (FR["RACE_CUT"], 0), (FR["END"], 0)])

    # ---------------- beds
    r = rng(1)
    rain = rain_bed(N, r)
    rain_out = widen(rain, r, 13, 0.9)
    rain_in = widen(lp(rain, 900, 2) * 1.3, r, 13, 0.6)
    rain_st = rain_out * (1 - inside) + rain_in * inside * 0.8
    lvl = env([(FR["STORM"], 1.0), (FR["SNAP"], 1.15), (FR["BOLT3"], 1.1), (FR["LAMP"], 1.0), (FR["BOATS_HOME"], 0.6), (FR["DAWN"], 0.0)])
    seg = slice(ns(T(FR["STORM"])), ns(T(FR["LAMP"])))
    g = dbg(L(-8) - integrated(rain_st[:, seg]))
    out += rain_st * g * storm * lvl
    cue(FR["STORM"], "rain bed in (hard, on the flash cut)", "muffled through the tower walls f%d-%d; fades from the lamp, gone by dawn f%d" % (FR["CLIMB0"], FR["LAMP"], FR["DAWN"]))

    r = rng(2)
    w = wind(N, r)
    wl = env([(0, 0.35), (FR["BOLT1"], 0.6), (FR["RACE_CUT"], 0.25), (FR["STORM"], 1.0), (FR["CLIMB0"], 1.1), (FR["HUSH"], 0.7),
              (FR["LAMP"], 0.8), (FR["DAWN"], 0.25), (FR["END"], 0.2)])
    gw = dbg(L(-11) - integrated(w[:, seg]))
    out += w * gw * wl * np.clip(storm + grey * 0.8 + day * 0.35 + (tsec < T(FR["MASTER"])) * 0.4, 0, 1.2)
    cue(0, "wind", "light breeze by day, gusting howl in the storm, whistling up the shaft on the climb")
    cue(FR["BOLT1"], "grey wind + slow swell (flashback)", "no gulls, no dock work until the cut at f%d" % FR["RACE_CUT"])

    r = rng(3)
    s = storm_sea(N, r)
    sl = env([(FR["STORM"], 0.9), (FR["SWELLS"], 1.35), (FR["BOATS"] + 20, 1.0), (FR["CRANE_RAIN"], 0.6), (FR["BOLT3"], 1.1),
              (FR["DOOR_SHOT"], 0.6), (FR["CLIMB0"], 0.25), (FR["LAMP"], 0.4), (FR["BOATS_HOME"], 0.7), (FR["DAWN"], 0.0)])
    gs = dbg(L(-10) - integrated(s[:, seg]))
    out += s * gs * (storm * sl + grey * 0.35)
    cue(FR["SWELLS"], "sea swells peak (fly over the swells)", "heavy again while she rows f%d-%d" % (FR["BOLT3"], FR["DOOR_SHOT"]))

    r = rng(4)
    lap = lapping(DUR, r)
    out += norm_to(lap, L(-12), "integrated") * day
    cue(FR["MASTER"], "harbour lapping water", "calm day harbour; returns at dawn f%d" % FR["DAWN"])

    # gulls (day + dawn)
    r = rng(5)
    gl = np.zeros((2, N))
    tm = T(FR["MASTER"]) + 0.3
    while tm < DUR:
        dg = float(day[min(ns(tm), N - 1)])
        if dg > 0.5:
            gl_one = pan(gull(r), r.uniform(-0.8, 0.8)) * r.uniform(0.4, 1.0)
            place(gl, gl_one, tm)
        tm += r.uniform(1.2, 3.0)
    gl = norm_to(gl, L(-6), "momentary")
    out += gl
    place(send_out, gl * 0.5, 0)
    cue(FR["MASTER"] + 10, "gulls (distant, random calls)", "act 1 day and from dawn")

    # distant dock work: hammering in pairs + a steam crane chuffing
    r = rng(6)
    dock = np.zeros((2, N))
    tm = T(FR["MASTER"]) + 0.4
    while tm < T(FR["STORM"]):
        if day[ns(tm)] > 0.5:
            for j in range(r.integers(1, 4)):
                place(dock, pan(lp(G.hammer_hit(r, r.uniform(0.5, 0.9)), 2800), r.uniform(-0.9, -0.3)), tm + j * r.uniform(0.32, 0.42))
        tm += r.uniform(1.2, 2.4)
    dock = norm_to(dock, L(-12), "momentary")
    out += dock
    place(send_out, dock * 1.2, 0)
    cue(FR["MASTER"] + 12, "distant dock hammering", "pairs/triplets of blows, far left, through act 1 day")

    # steam crane: chuffs (3/s) + hiss while it works (shots 3-4 and 11-12)
    r = rng(7)
    cr = np.zeros(N)
    for a, b in [(FR["WORKERS"], FR["BOLT1"] - 2), (FR["MARCH0"] + 10, FR["ADA0"] + 5)]:
        tm = T(a)
        k = 0
        while tm < T(b):
            G._place_mono(cr, chuff(r, 0.7 + 0.3 * (k % 2)), tm)
            tm += 0.33
            k += 1
    cr_e = env([(FR["WORKERS"], 0.3), (FR["CRANE_TILT"], 1.0), (FR["BOLT1"] - 2, 1.0), (FR["BOLT1"], 0), (FR["MARCH0"], 0.3),
                (FR["STEAM"], 0.8), (FR["ADA0"] + 5, 0)])
    crs = widen(cr * cr_e, r, 9, 0.5)
    out += norm_to(crs, L(-8), "momentary")
    cue(FR["WORKERS"], "steam crane chuff", "3 chuffs/s, louder on the tilt up f%d" % FR["CRANE_TILT"])
    h = hiss(T(FR["BOLT1"] - FR["CRANE_TILT"]), r, [(0, 0), (0.3, 0.6), (T(FR["JIB_LAND"] - FR["CRANE_TILT"]), 1), (T(40), 0.4)])
    ev(h, FR["CRANE_TILT"], -12, 0.2, "under the tilt up the crane", "crane steam hiss")
    jib = metal_clank(r, 170, 1.0) + np.pad(G.rattle(0.9, r, 60, np.exp(-np.linspace(0, 3, ns(0.9))), heavy=True), (0, ns(0.3))) * 0.8
    ev(jib, FR["JIB_LAND"], -1, 0.1, "chain rattle + iron clank on the kick", "crane jib lands")

    # flashback thunder + all storm bolts
    for f, v, nm in [(FR["BOLT1"], 0.8, "thunder (flash cut, 'Gull Harbor')"), (FR["STORM"], 0.9, "thunder (flash cut into the storm)"),
                     (FR["BOLT2"], 1.0, "thunder, biggest bolt ('storm')"), (FR["BOLT3"], 0.75, "thunder (flash, 'Ada rowed out alone')")]:
        x = thunder(rng(100 + f), 4.5 if v >= 0.9 else 3.5, crack=1.0 if v >= 0.9 else 0.7)
        ev(x, f, (-5 if f in (FR["STORM"], FR["BOLT2"]) else -2) + 20 * np.log10(v), 0.0, "crack on the flash frame, rolling rumble", nm)
    ev(thunder(rng(77), 5.0, crack=0.15, rolls=2), FR["CRANE_RAIN"] - 15, -12, 0.3, "far rumble", "distant thunder roll")
    ev(thunder(rng(78), 5.0, crack=0.1, rolls=2), FR["UNLUCKILY"] - 10, -12, -0.3, "far rumble", "distant thunder roll")
    ev(thunder(rng(79), 4.0, crack=0.1, rolls=2), FR["DOOR_SHOT"] + 2, -14, 0.0, "far rumble outside the door", "distant thunder roll")

    # ---------------- act 1 events
    r = rng(8)
    ev(match_quick(r), FR["HOOK_MATCH"] - 4, -4, 0.1, "scratch 4 f before, flare on the kick", "hook: match flare")
    # march: twenty men in step (2.2 steps/s from f495, = 132 bpm music grid)
    st_ = np.zeros((2, N))
    k = 0
    while T(FR["MARCH0"]) + k * 60 / 132 < T(FR["ADA0"]) - 0.1:
        tk = T(FR["MARCH0"]) + k * 60 / 132
        stomp, pre = G.column_stomp(r, 0.55, k % 2, boots=14, spread=0.01, width=0.8, boom_gain=0.25)
        place(st_, stomp, tk - pre)
        k += 1
    ev(lp(st_, 5000), (None, 0.0), -8, note="", name=None)
    cue(FR["MARCH0"], "twenty men march in step on the dock planks", f"{k} footfalls at 2.2 steps/s (= the 132 bpm march grid)")
    sb = hiss(1.6, r, [(0, 0), (0.03, 1.0), (0.4, 0.6), (1.6, 0)])
    sb = sb + lp(r.standard_normal(len(sb)), 200, 2) * np.exp(-tt(1.6) / 0.08) * 1.5
    ev(widen(sb, r, 11, 0.8), FR["STEAM"], -2, 0.0, "kick 0.02 on the fly-in stop", "crane steam burst")
    for f in FR["KNOTS"]:
        x = G.creak(0.18, r, 90, 160, G.WOOD, rough=0.2, noise=0.15, scale=1.5) + bp(r.standard_normal(ns(0.18)), 1500, 6000, 1) * 0.1
        ev(x, f, -18, 0.1, "rope through the net", "net knot pull")
    ev(G.creak(0.6, r, 50, 90, G.WOOD, scale=0.9) * 0.6, FR["ADA0"] + 8, -20, -0.2, "she shifts on the crate", "crate creak")
    sc = np.zeros(ns(0.5))
    for j in range(3):  # pen scribble jitters
        x = bp(r.standard_normal(ns(0.1)), 2000, 7000, 1) * np.sin(np.pi * np.linspace(0, 1, ns(0.1))) ** 2
        G._place_mono(sc, x, j * 0.11)
    ev(sc, FR["SIGNED"], -14, 0.15, "3 scratches", "pen signs")
    # crowd murmur f763-853 + laughs
    r = rng(9)
    crowd = np.zeros((2, ns(T(FR["STORM"] - FR["SIGN"]) + 0.2)))
    dcr = crowd.shape[1] / SR
    for i in range(7):
        b = G.babble(dcr, r, r.uniform(95, 210), r.uniform(0.95, 1.2), rate=r.uniform(3.5, 5), active=0.6)
        crowd += pan(lp(b, 3000), r.uniform(-0.9, 0.9)) * r.uniform(0.5, 1.0)
    crowd *= curve(crowd.shape[1], [(0, 0), (0.5, 1), (dcr, 1)])
    crowd[:, -ns(0.02):] *= np.linspace(1, 0, ns(0.02))
    ev(crowd, FR["SIGN"], -14, 0.0, "dock crowd, distant babble; cut by the storm flash", "crowd murmur", mode="integrated")
    dl = T(FR["LAUGH1"] - FR["LAUGH0"]) + 0.3
    ml = laugh(r, dl, 120, rate=5.0, scale=1.0, decay=1.5)
    ev(ml, FR["LAUGH0"], -7, 0.05, "big belly laugh, 'ha' every 6 f = his mouth every 3 f", "master laughs")
    cl = np.zeros((2, ns(1.9)))
    for i in range(9):
        x = laugh(r, r.uniform(0.9, 1.5), r.uniform(110, 230), rate=r.uniform(4, 6), scale=r.uniform(0.95, 1.2), decay=0.8)
        place(cl, pan(lp(x, 3500), r.uniform(-0.9, 0.9)) * r.uniform(0.5, 1.0), r.uniform(0.05, 0.4))
    cl[:, -ns(0.3):] *= np.linspace(1, 0, ns(0.3))
    ev(cl, FR["LAUGH0"] + 4, -11, 0.0, "the whole dock joins in (to ~f853)", "crowd laughs")

    # ---------------- act 2 events
    r = rng(10)
    strain = G.creak(T(FR["SNAP"] - FR["CRANE_RAIN"]), r, 25, 70, G.CHAIN, [(0, 0), (0.4, 0.5), (0.95, 1), (1, 0.3)], rough=0.15, scale=0.8)
    ev(strain, FR["CRANE_RAIN"], -12, 0.2, "steel under rising load, up to the snap", "cable strain groan")
    ev(cable_twang(r), FR["SNAP"], -3, 0.15, "crack + falling twang on the 2 f flash", "cable SNAP twang")
    ev(G.chain_whip(r), FR["SNAP"] + 1, -6, -0.3, "swish + rattle along the cable + clank", "metal whip")
    crash = G.wood_crack(r)
    crash = crash + np.pad(metal_clank(r, 140, 1.4, 1.2), (0, len(crash) - ns(1.2)))
    crash = crash + np.pad(G.rattle(1.0, r, 80, np.exp(-np.linspace(0, 3, ns(1.0))), heavy=True), (0, len(crash) - ns(1.0))) * 0.8
    ev(crash, FR["HOOK_CRASH"], -1, 0.25, "hook + jib smash onto the dock", "crash")
    # workers run: ~20 men, 4 steps/s each, splashing on wet planks, sweeping off screen-left
    run = np.zeros((2, N))
    a, b = T(FR["RUN0"]), T(FR["RUN1"]) + 0.15
    for man in range(20):
        ph = r.uniform(0, 0.25)
        tm = a + ph
        while tm < b:
            u = (tm - a) / (b - a)
            p = np.clip(0.4 - 1.3 * u + r.normal(0, 0.15), -1, 1)
            x = G.boot(r, 0.8) * (1 - 0.6 * u) + splash(r, 0.25, 0.35)[: ns(0.22)]
            place(run, pan(x, p) * r.uniform(0.4, 1.0), tm)
            tm += 0.25 * r.uniform(0.92, 1.08)
    ev(run, (None, 0), -6)
    cue(FR["RUN0"], "running boots + splashes", f"20 men, 4 steps/s, panning to screen-left, gone by f{FR['RUN1']}")
    sc = np.zeros(ns(0.6))
    for j in range(5):
        G._place_mono(sc, G.stroll_step(r, 0.2) * (1 - 0.12 * j), j * 0.09)
    ev(sc, FR["EXIT0"] + 2, -10, -0.2, "5 quick little steps", "master scurries off")
    ev(G.whoosh(0.45, r, peak=0.12, f_lo=600, f_hi=2500, width=0.7, tail=0.12, air=0.2), FR["EXIT1"] - 6, -14, -0.6, "comic zip out of frame", "master exits whoosh")
    # rowing: catch splash + pull swirl + rowlock creak + recovery drip
    row_n = 0
    tc = T(FR["ROW_FIRST"])
    while tc < T(FR["ROW_STOP"]):
        f = tc * FPS
        ev(splash(rng(int(f * 10)), 0.4, 0.8), (None, tc), -9, -0.35)
        ev(splash(rng(int(f * 10) + 1), 0.4, 0.8), (None, tc + 0.03), -9, 0.35)
        ev(oar_pull(rng(int(f * 10) + 2)), (None, tc + 0.08), -13, 0.0)
        ev(rowlock(rng(int(f * 10) + 3)), (None, tc + 0.12), -12, -0.4)
        ev(rowlock(rng(int(f * 10) + 4), 1.1), (None, tc + 0.16), -13, 0.4)
        ev(G.bubbles(0.5, rng(int(f * 10) + 5), 18, 1500, 4000, (0.004, 0.012)), (None, tc + 0.6), -20, 0.0)
        cue(f, "oar stroke: catch splash + pull + rowlock creaks + drips", f"stroke {row_n + 1}, period {ROW_PERIOD:.3f} s")
        row_n += 1
        tc += ROW_PERIOD
    ev(G.bubbles(1.0, r, 10, 1200, 3500, (0.004, 0.012)), FR["ROW_STOP"] + 3, -20, 0.0, "oars rest, water drips", "oars stop ('ten years')")
    # tower door + shiver + stair
    door = G.creak(1.0, r, 32, 70, G.TIMBER, [(0, 0), (0.15, 1), (0.6, 0.8), (0.9, 0.9), (1, 0)], rough=0.2, noise=0.04, scale=1.3)
    latch = metal_clank(r, 520, 0.2, 0.4) * 0.6
    G._place_mono(door, latch[: len(door)], 0.0)
    ev(door, FR["DOOR"], -6, 0.1, "iron latch + long hinge groan", "tower door groans open", send=send_tower, wet=0.5)
    ev(hp(r.standard_normal(ns(0.55)), 1500) * curve(ns(0.55), [(0, 0), (0.05, 1), (0.5, 1), (0.55, 0)]) * (0.5 + 0.5 * np.sign(np.sin(TAU * 7.5 * tt(0.55)))),
       FR["SHIVER"], -24, 0.0, "wet cloth shiver, flips every 2 f", "shiver rustle")
    stair = np.zeros((2, ns(T(FR["CLIMB1"] - FR["CLIMB0"]) + 0.6)))
    tm, i = 0.0, 0
    dmax = T(FR["CLIMB1"] - FR["CLIMB0"])
    while tm < dmax:
        u = tm / dmax
        place(stair, pan(clang_step(rng(300 + i), (0.8 + 0.2 * (i % 2)) * (1 - 0.35 * u)), 0.3 if i % 2 else -0.3), tm)
        tm += 0.2 - 0.09 * u
        i += 1
    place(stair, pan(clang_step(rng(299), 1.2), 0.0), dmax)
    ev(stair, FR["CLIMB0"], -6, 0.0, f"{i + 1} boots on the iron spiral stair, accelerating; last one on the hard stop", "iron stair boots",
       send=send_tower, wet=0.8)
    # match + lamp
    ev(match_fx(r), FR["STRIKE"], -3, 0.15, "scratch on 'struck' (f1471-1475), spark sputter, flare peaks f%d" % FR["FLARE"],
       "match scratch -> flare", send=send_tower, wet=0.25)
    cue(FR["FLARE"] - 2, "match head flares", "2 f before 'match'")
    lw = lamp_whoomp(r, T(FR["MONEY0"] - FR["LAMP"]) + 1.0)
    lw *= curve(lw.shape[1], [(0, 1), (T(FR["BOATS_HOME"] - FR["LAMP"]), 1), (T(FR["MONEY0"] - FR["LAMP"]), 0.25), (lw.shape[1] / SR, 0)])[None, :]
    ev(lw, FR["LAMP"], -1, 0.0, "low whoomp + air rush, burner hum fading as the camera leaves", "lamp catches (whoomp + burner)", send=send_tower, wet=0.3)
    ev(metal_clank(r, 880, 0.0, 1.5) * 0.4, FR["LAMP"] + 2, -16, 0.2, "the lantern glass rings", "glass ring")
    cue(FR["DAWN"], "dawn: calm lapping + gulls return", "rain and storm sea gone")

    # reverbs
    out += convolve_st(send_out, ir_out) * 0.35 + convolve_st(send_tower, ir_tower) * 0.6
    return out, row_n


# =====================================================================================================================
# MUSIC (original). Act 1 C major comedic (132 bpm), Ada's theme A minor; act 2 D minor storm (120 bpm, rowing in 3/4
# locked to the oar); act 3 Ada's theme in D major. Instruments: own synthesis (instruments.py + reed/bassoon/strings here)
# =====================================================================================================================
def reed(f, dur, vel=0.6, r=None, kind="clar", rel=0.08, vib=9.0, scoop=-12.0):
    """clarinet (odd harmonics) or bassoon (nasal 500 Hz formant) by additive synthesis"""
    r = r or rng(0)
    n = ns(dur + rel)
    t = np.arange(n) / SR
    env = np.ones(n)
    a = ns(0.035 if kind == "clar" else 0.025)
    env[:a] = np.linspace(0, 1, a) ** 1.3
    d = ns(dur)
    if d < n:
        env[d:] *= np.linspace(1, 0, n - d) ** 2
    cents = scoop * np.exp(-t / 0.03) + vib * np.clip((t - 0.25) / 0.3, 0, 1) * np.sin(TAU * 5.2 * t + r.uniform(0, TAU)) + 3 * smooth_noise(n, r, 3)
    ph = phase(f * 2 ** (cents / 1200))
    K = max(1, int(min(22, 6500 / f)))
    y = np.zeros(n)
    for k in range(1, K + 1):
        fk = k * f
        if kind == "clar":
            ak = (1.0 if k % 2 else 0.15) / k ** 0.9
        else:
            ak = k ** -0.8 * (1 + 2.0 * np.exp(-((fk - 500) / 260) ** 2))
        ak /= 1 + (fk / (1400 + 1600 * vel)) ** 2.5
        y += ak * np.sin(k * ph + r.uniform(0, TAU))
    br = bp(r.standard_normal(n), min(f * 2, 4000), min(f * 6, 9000), 1) * 0.04
    return fades((y + br) * env * vel, 0.0, 0.01)


def spic(f, vel=0.6, r=None, dur=0.16):
    """string spiccato: two detuned saw voices, short bow envelope; stereo"""
    r = r or rng(0)
    n = ns(dur + 0.15)
    t = np.arange(n) / SR
    env = (1 - np.exp(-t / 0.006)) * np.exp(-t / (dur * 0.55))
    K = max(1, int(min(24, 5000 / f)))
    outp = np.zeros((2, n))
    for c, dc in enumerate((-6, 6)):
        ph = phase(f * 2 ** (dc / 1200) * np.ones(n))
        y = sum((1 / k) / (1 + (k * f / 2200) ** 2) * np.sin(k * ph + r.uniform(0, TAU)) for k in range(1, K + 1))
        outp[c] = y
    nz = bp(r.standard_normal(n), 1500, 6000, 1) * np.exp(-t / 0.01) * 0.1
    return fades((outp + nz) * env * vel, 0.0, 0.02)


def lowpulse(f, vel=0.6, r=None, dur=0.6):
    """soft low synth pulse / heartbeat (fundamental + 2nd harmonic, gentle thump)"""
    r = r or rng(0)
    t = tt(dur)
    ph = phase(f * (1 + 0.08 * np.exp(-t / 0.02)))
    y = (np.sin(ph) + 0.45 * np.sin(2 * ph) + 0.15 * np.sin(3 * ph)) * np.exp(-t / (dur * 0.35)) * (1 - np.exp(-t / 0.004))
    return fades(y * vel, 0.0, 0.05)


def bone(f, dur, vel=0.5, r=None, wobble=0.0, fall=0.0):
    """muted trombone-ish synth for the sad-trombone button: scoop in, optional wobble + droop"""
    r = r or rng(0)
    n = ns(dur + 0.08)
    t = np.arange(n) / SR
    env = np.clip(t / 0.05, 0, 1) * np.clip((dur + 0.08 - t) / 0.12, 0, 1)
    cents = -45 * np.exp(-t / 0.05) + wobble * np.clip((t - 0.15) / 0.2, 0, 1) * np.sin(TAU * 5.5 * t) + fall * 100 * np.clip((t - dur * 0.45) / (dur * 0.55), 0, 1) ** 2
    ph = phase(f * 2 ** (cents / 1200))
    K = int(min(24, 4000 / f))
    y = sum(k ** -0.7 / (1 + (k * f / 1100) ** 2.5) * (1 + 1.2 * np.exp(-((k * f - 650) / 300) ** 2)) * np.sin(k * ph + r.uniform(0, TAU))
            for k in range(1, K + 1))
    return fades(y * env * vel, 0.002, 0.02)


def bell(f, vel=0.5, r=None, dur=5.0):
    r = r or rng(0)
    y = modal(dur, [(f * 0.5, 0.6, 3.5), (f, 1.0, 2.5), (f * 1.19, 0.5, 1.6), (f * 1.5, 0.4, 1.2), (f * 2.0, 0.35, 0.9), (f * 2.51, 0.2, 0.6), (f * 2.66, 0.15, 0.5)], r)
    return fades(y * vel, 0.002, 0.2)


def build_music():
    out = np.zeros((2, N + ns(3)))
    r = rng(11)
    cm = []                                                  # music cue list

    def put(x, t, p=0.0, g=1.0):
        place(out, pan(x, p) if np.ndim(x) == 1 else x, t, g)

    def padc(notes, t0, t1, vel, att=0.6, rel=0.9, warm=900, trem=None, p=0.0):
        x = I.pad([Fq(n) for n in notes], max(0.05, t1 - t0), vel, r, att=att, rel=rel, warm=warm, detune=7, trem=trem)
        put(x, t0)

    def mcue(f, txt):
        cm.append((float(f), txt))

    B = 60 / 132                                             # act 1 beat
    # ---------------- hook f0-40: soft Am9 + match glock
    padc(["A2", "E3", "G3", "B3", "C4"], 0.0, T(FR["MASTER"]) + 0.1, 0.35, att=0.6, rel=0.4, warm=600)
    put(I.timpani(Fq("A1"), 0.35, r, 2.0), 0.0)
    put(I.glock(Fq("E6"), 0.45, r, 1.6), T(FR["HOOK_MATCH"]), 0.3)
    mcue(0, "hook: soft A minor 9 pad + low timpani; glock ping on the match flare f%d" % FR["HOOK_MATCH"])
    # ---------------- f40-143 comedic pomp (C major)
    t0 = T(FR["MASTER"])
    k = 0
    while t0 + k * B < T(FR["CRANE_TILT"]):
        tk = t0 + k * B
        if k % 2 == 0:
            put(I.brass(Fq(["C2", "G1"][(k // 2) % 2]), 0.28, 0.55, r, kind="tuba"), tk, 0.0)
        else:
            for n_ in ["E3", "G3", "C4"]:
                put(I.pluck(Fq(n_), 0.35, r, 0.5, 0.4), tk, -0.3)
        k += 1
    for n_ in ["C4", "E4", "G4"]:
        put(I.brass(Fq(n_), 0.22, 0.5, r, kind="stab"), T(FR["RICH"]), 0.2)
    for j, n_ in enumerate(["G4", "A4", "B4", "C5", "D5"]):
        put(reed(Fq(n_), B / 2 * 0.8, 0.45, r, "clar", vib=0), T(FR["WORKERS"]) + j * B / 2, 0.25)
    run = ["G4", "G#4", "A4", "A#4", "B4", "C5", "C#5", "D5", "D#5", "E5", "F5", "F#5", "G5"]
    dr = (T(FR["JIB_LAND"]) - T(FR["CRANE_TILT"])) / len(run)
    for j, n_ in enumerate(run):
        put(I.pluck(Fq(n_), 0.3 + 0.03 * j, r, 0.4, 0.6), T(FR["CRANE_TILT"]) + j * dr, 0.2)
    for st_ in I.snare_roll(T(FR["CRANE_TILT"]) + 0.1, T(FR["JIB_LAND"]) - 0.02, 0.1, 0.4, r):
        put(I.snare(st_[1], r, 0.2, buzz=True), st_[0], -0.1)
    put(I.brass(Fq("C2"), 0.5, 0.65, r, kind="tuba", fall=-3.0), T(FR["JIB_LAND"]))
    put(I.timpani(Fq("G1"), 0.5, r, 1.2), T(FR["JIB_LAND"]))
    put(I.cymbal(0.25, r, 1.2), T(FR["JIB_LAND"]), 0.3)
    put(I.pluck(Fq("G4"), 0.3, r, 0.4), T(FR["JIB_LAND"] + 8), 0.3)
    put(I.pluck(Fq("C5"), 0.35, r, 0.5), T(FR["JIB_LAND"] + 13), 0.3)
    mcue(FR["MASTER"], "comic pomp, C major 132 bpm: tuba oom + pizz chords; horn stab on 'rich' f%d" % FR["RICH"])
    mcue(FR["WORKERS"], "clarinet scurry for the workers")
    mcue(FR["CRANE_TILT"], "rising chromatic pizz run + snare roll up the crane")
    mcue(FR["JIB_LAND"], "tuba BWOMP (falling) + timpani + soft cymbal on the jib landing")
    # ---------------- f143-317 sombre flashback
    padc(["D2", "A2", "D3", "F3", "A3"], T(FR["BOLT1"] + 8), T(FR["NO_LIGHT"]), 0.42, att=1.4, rel=1.2, warm=600)
    put(bell(Fq("D4"), 0.35, r), T(FR["DROWNED"]), -0.2)
    for j, (tb, d, n_) in enumerate([(0.0, 0.9, "D4"), (0.9, 0.5, "F4"), (1.4, 0.5, "E4"), (1.9, 1.3, "D4")]):
        put(reed(Fq(n_), d, 0.3, r, "clar", vib=7), T(FR["DROWNED"] - 18) + tb, 0.15)
    padc(["A3", "D4", "E4"], T(FR["NO_LIGHT"]), T(FR["RACE_CUT"] - 14), 0.25, att=0.8, rel=0.4, warm=1200)
    mcue(FR["BOLT1"] + 8, "sombre D minor pad (flashback); low clarinet line; one distant bell toll on 'drowned' f%d" % FR["DROWNED"])
    mcue(FR["NO_LIGHT"], "cold thin Dsus2 on the dark tower, gone before the cut")
    # ---------------- f317-495 the race (C major comedic)
    t0 = T(FR["RACE_CUT"])
    chords = {0: ("C2", ["E3", "G3", "C4"]), 4: ("G1", ["B2", "D3", "F3"]), 8: ("C2", ["E3", "G3", "C4"]), 12: ("G1", ["B2", "D3", "F3"])}
    k = 0
    while t0 + k * B < T(FR["MARCH0"]) - 0.05:
        bass, ch = chords[(k // 4) * 4 % 16]
        tk = t0 + k * B
        if k % 2 == 0:
            put(I.brass(Fq(bass) * (1.5 if k % 4 == 2 else 1), 0.25, 0.45, r, kind="tuba"), tk)
        else:
            for n_ in ch:
                put(I.pluck(Fq(n_), 0.3, r, 0.45, 0.4), tk, -0.3)
        k += 1
    for (b_, d, n_) in [(0, 1, "C3"), (1, 1, "G2"), (2, .5, "C3"), (2.5, .5, "D3"), (4, 1, "D3"), (5, .5, "B2"), (5.5, .5, "C3"), (6, 1, "D3"), (7, 1, "G2")]:
        put(reed(Fq(n_), d * B * 0.75, 0.42, r, "bsn", vib=0), t0 + b_ * B, 0.15)
    for n_ in ["G4", "B4", "D5"]:
        put(I.brass(Fq(n_), 0.2, 0.38, r, kind="stab"), T(FR["RACE"]), 0.15)
    put(I.snare(0.4, r), T(FR["RACE"]), -0.1)
    for j, n_ in enumerate(["C6", "E6", "G6", "C7"]):
        put(I.glock(Fq(n_), 0.3, r, 1.2), T(FR["TOWER_TILT"]) + 0.1 + j * B / 2, 0.3)
    put(I.glock(Fq("G6"), 0.4, r, 0.8), T(FR["WAGE"]), 0.3)
    put(I.glock(Fq("C7"), 0.45, r, 1.4), T(FR["WAGE"]) + 0.09, 0.3)
    put(I.triangle(0.4, r, 1.2), T(FR["WAGE"]) + 0.09, 0.4)
    put(reed(Fq("G2"), 0.14, 0.5, r, "bsn", vib=0), T(FR["LIFE"]), 0.1)
    put(reed(Fq("C2"), 0.3, 0.55, r, "bsn", vib=0), T(FR["LIFE"]) + 0.2, 0.1)
    mcue(FR["RACE_CUT"], "comic oom-pah (C major) + pompous bassoon line for the harbour master")
    mcue(FR["RACE"], "horn stab + snare on 'race'")
    mcue(FR["TOWER_TILT"], "glock arpeggio up to the new tower")
    mcue(FR["WAGE"], "glock 'cha-ching' + triangle on 'wage'")
    mcue(FR["LIFE"], "smug bassoon 'hm-hm' on 'life'")
    # ---------------- f495-571 the march (twenty men, in step at 132 bpm)
    t0 = T(FR["MARCH0"])
    k = 0
    while t0 + k * B < T(FR["ADA0"]):
        tk = t0 + k * B
        if k % 2 == 0:
            put(I.brass(Fq(["C2", "G1"][(k // 2) % 2]), 0.25, 0.6, r, kind="tuba"), tk)
        else:
            for n_ in ["E3", "G3", "C4"]:
                put(I.brass(Fq(n_), 0.15, 0.3, r, kind="horn"), tk, -0.25)
        put(I.snare(0.35 + 0.15 * (k % 2 == 0), r, 0.25), tk, -0.15)
        k += 1
    for (b_, d, n_) in [(0, .5, "E5"), (.5, .5, "F5"), (1, 1, "G5"), (2, .5, "E5"), (2.5, .5, "C5"), (3, 1, "D5"), (4, 1.5, "C6")]:
        put(I.fife(Fq(n_), d * B * 0.85, 0.35, r), t0 + b_ * B, 0.2)
    for n_ in ["C4", "E4", "G4", "C5"]:
        put(I.brass(Fq(n_), 0.3, 0.42, r, kind="stab"), T(FR["STEAM"]), 0.1)
    put(I.cymbal(0.3, r, 1.6), T(FR["STEAM"]), 0.3)
    put(I.timpani(Fq("C2"), 0.45, r, 1.5), T(FR["STEAM"]))
    mcue(FR["MARCH0"], "the march: tuba + horn after-beats + field snare + fife tune, locked to the workers' steps")
    mcue(FR["STEAM"], "tutti stab + cymbal + timpani on the steam burst")
    # ---------------- f571-763 Ada: soft, sad, solo (A minor)
    t0 = T(FR["ADA0"] + 7)
    Bs = 0.65
    padc(["A2", "E3", "A3", "C4"], T(FR["ADA0"] - 4), t0 + 4.2, 0.3, att=0.9, rel=1.0, warm=700)
    padc(["F2", "C3", "A3", "C4"], t0 + 4.2, t0 + 5.6, 0.28, att=0.7, rel=0.8, warm=700)
    padc(["E2", "B2", "G#3", "D4"], t0 + 5.6, T(FR["LANTERN"]), 0.26, att=0.6, rel=0.8, warm=700)
    padc(["A2", "E3", "A3", "C4"], T(FR["LANTERN"]), T(FR["SIGN"]) + 0.1, 0.24, att=0.4, rel=0.5, warm=800)
    tb = 0.0
    for d, n_ in [(1, "A4"), (.5, "C5"), (1.5, "E5"), (1, "D5"), (.5, "C5"), (.5, "B4"), (2, "A4"), (.5, "F4"), (.5, "A4"), (1, "C5"), (1.5, "B4")]:
        tn = t0 + tb * Bs
        if tn + d * Bs > T(FR["SIGN"]):
            break
        put(reed(Fq(n_), d * Bs * 0.95, 0.4, r, "clar", vib=10, scoop=-8), tn, 0.1)
        tb += d
    put(I.vibes(Fq("E5"), 0.35, r, 2.0), T(FR["LANTERN"]), -0.2)
    put(I.glock(Fq("A6"), 0.2, r, 1.6), T(FR["LANTERN"]) + 0.02, 0.3)
    mcue(FR["ADA0"] + 7, "Ada's theme (A minor), solo clarinet over a soft pad Am-F-E")
    mcue(FR["LANTERN"], "vibes + tiny glock on the lantern")
    # ---------------- f763-853 sign-up tiptoe, laugh, swell into the storm
    t0 = T(FR["SIGN"])
    for j, n_ in enumerate(["E4", "G4", "A4", "G4", "E4", "G4", "A4", "C5", "B4", "G4"]):
        tn = t0 + 0.1 + j * B / 2
        if tn > T(FR["LAUGH0"]) - 0.05:
            break
        put(I.pluck(Fq(n_), 0.32, r, 0.35, 0.6), tn, 0.25)
    for j, n_ in enumerate(["G3", "E3", "C3"]):
        put(reed(Fq(n_), 0.13, 0.5, r, "bsn", vib=0), T(FR["LAUGH0"]) + j * 0.2, 0.1)
    sw0, sw1 = T(FR["LAUGH1"] - 4), T(FR["STORM"])
    padc(["D2", "A2", "D3", "Eb3"], sw0, sw1 - 0.02, 0.4, att=sw1 - sw0, rel=0.02, warm=900,
         trem=lambda t: 1 - 0.4 * (0.5 + 0.5 * np.sin(TAU * 11 * t)))
    roll = I.snare_roll(sw0, sw1 - 0.03, 0.05, 0.45, r, rate=24)
    for st_ in roll:
        put(I.snare(st_[1], r, 0.2, buzz=True, snappy=0.4), st_[0], 0.0)
    mcue(FR["SIGN"], "pizz tiptoe as she signs")
    mcue(FR["LAUGH0"], "bassoon 'ho-ho-ho' with his laugh")
    mcue(FR["LAUGH1"] - 4, "tremolo + snare-roll swell cut dead by the storm flash f%d" % FR["STORM"])
    # hard stop at the flash: clear everything that rings into it (the act-2 hit starts on the flash)
    cut = ns(T(FR["STORM"]))
    out[:, cut - ns(0.012):cut] *= np.linspace(1, 0, ns(0.012))[None, :]
    out[:, cut:] = 0.0

    # ================= ACT 2: storm (D minor, 120 bpm = 15 f per beat)
    Bt = 0.5
    t0 = T(FR["STORM"])
    for n_ in ["D2", "A2", "D3", "F3"]:
        put(I.brass(Fq(n_), 0.5, 0.5, r, kind="stab"), t0, 0.0)
    put(I.timpani(Fq("D2"), 0.7, r, 2.5), t0)
    padc(["D2", "A2", "F3"], t0 + 0.2, T(FR["CRANE_RAIN"]), 0.35, att=2.0, rel=0.5, warm=500)
    k = 0
    tk = T(FR["BOLT2"])
    while tk < T(FR["CRANE_RAIN"]):
        put(lowpulse(Fq("D2"), 0.45 + 0.1 * (k % 2 == 0), r), tk)
        tk += Bt
        k += 1
    ost = ["D3", "F3", "A3", "F3", "D3", "F3", "Bb3", "F3"]
    tk, j = T(FR["BOATS"]), 0
    while tk < T(FR["SNAP"]) - 0.02:
        u = (tk - T(FR["BOATS"])) / (T(FR["SNAP"]) - T(FR["BOATS"]))
        put(spic(Fq(ost[j % 8]) * (2 if tk > T(FR["CRANE_RAIN"]) and j % 2 else 1), 0.18 + 0.35 * u ** 1.5, r), tk)
        tk += Bt / 2
        j += 1
    padc(["A3", "Bb3", "D4", "E4"], T(FR["CRANE_RAIN"]), T(FR["SNAP"]) - 0.01, 0.35, att=T(FR["SNAP"] - FR["CRANE_RAIN"]), rel=0.01,
         warm=1500, trem=lambda t: 1 - 0.5 * (0.5 + 0.5 * np.sin(TAU * 13 * t)))
    for st_ in I.snare_roll(T(FR["CRANE_RAIN"]) + 0.3, T(FR["SNAP"]) - 0.02, 0.05, 0.5, r, rate=26):
        put(I.snare(st_[1], r, 0.2, buzz=True, snappy=0.5), st_[0])
    mcue(FR["STORM"], "act 2 storm, D minor: low brass stab + timpani on the flash")
    mcue(FR["BOLT2"], "low pulse on every beat (120 bpm = 15 f)")
    mcue(FR["BOATS"], "spiccato ostinato starts, growing into the crane shot")
    mcue(FR["CRANE_RAIN"], "tremolo cluster + snare roll crescendo up to the snap")
    # the snap
    for n_ in ["D3", "Eb3", "A3", "D4"]:
        put(I.brass(Fq(n_), 0.6, 0.55, r, kind="stab", fall=-2.0), T(FR["SNAP"]), 0.0)
    put(I.timpani(Fq("D2"), 0.8, r, 2.5), T(FR["SNAP"]))
    put(I.cymbal(0.35, r, 2.4), T(FR["SNAP"]), 0.2)
    mcue(FR["SNAP"], "SNAP stinger: falling brass cluster + timpani + cymbal")
    # workers run: pizz scurry down (16ths), pulses
    scur = ["D5", "C5", "Bb4", "A4", "G4", "F4", "E4", "D4"]
    tk, j = T(FR["RUN0"]), 0
    while tk < T(FR["RUN1"]) - 0.05:
        put(I.pluck(Fq(scur[j % 8]) * (0.5 if j >= 8 else 1), 0.26, r, 0.25, 0.5), tk, 0.3 - 0.6 * (j % 2))
        if j % 4 == 0:
            put(lowpulse(Fq("D2"), 0.5, r, 0.4), tk)
        tk += Bt / 4
        j += 1
    mcue(FR["RUN0"], "pizz scurry tumbling down (16ths) as the men run")
    # deadpan: nothing until the frame is empty, then one low bassoon 'plop'
    put(reed(Fq("A2"), 0.1, 0.5, r, "bsn", vib=0), T(FR["EXIT1"]) + 0.03, 0.0)
    put(reed(Fq("D2"), 0.35, 0.55, r, "bsn", vib=0, scoop=-30), T(FR["EXIT1"]) + 0.2, 0.0)
    mcue(FR["MASTER_TURN"], "music drops out (deadpan 'So did he.')")
    mcue(FR["EXIT1"], "two-note bassoon 'plop' on the empty frame")
    # luckily / unluckily
    padc(["Bb2", "F3", "D4", "F4"], T(FR["LUCKILY"]), T(FR["UNLUCKILY"]) - 0.1, 0.3, att=0.6, rel=0.5, warm=1100)
    put(I.vibes(Fq("D5"), 0.3, r, 1.6), T(FR["LUCKILY"] + 40), 0.2)
    put(I.vibes(Fq("F5"), 0.3, r, 1.6), T(FR["LUCKILY"] + 40) + 0.25, 0.2)
    padc(["G2", "D3", "Bb3", "D4"], T(FR["UNLUCKILY"]), T(FR["TILT_TOP"]), 0.3, att=0.3, rel=0.5, warm=700)
    padc(["A2", "E3", "C#4", "G4"], T(FR["TILT_TOP"]), T(FR["BOLT3"]) - 0.03, 0.34, att=0.5, rel=0.03, warm=1300)
    tk = T(FR["UNLUCKILY"]) + 0.5
    while tk < T(FR["BOLT3"]) - 0.2:
        put(lowpulse(Fq("G2" if tk < T(FR["TILT_TOP"]) else "A2"), 0.35, r), tk)
        tk += Bt * 2
    mcue(FR["LUCKILY"], "brief hopeful Bb major colour, two vibes notes")
    mcue(FR["UNLUCKILY"], "back to G minor -> A7 (dominant) with slow pulses; lift on the tilt f%d" % FR["TILT_TOP"])
    # rowing: 3/4, one bar per oar stroke, downbeat on the catch; layers build
    Br = ROW_PERIOD / 3
    put(I.timpani(Fq("D2"), 0.7, r, 2.0), T(FR["BOLT3"]))
    ost = ["D3", "A3", "F3", "A3", "D4", "A3"]
    tb_ = T(FR["ROW_FIRST"]) - ROW_PERIOD
    bar = 0
    while tb_ < T(FR["ROW_STOP"]) - 0.05:
        for j in range(6):
            tk = tb_ + j * Br / 2
            if T(FR["BOLT3"]) + 0.05 < tk < T(FR["ROW_STOP"]) - 0.05:
                u = (tk - T(FR["BOLT3"])) / (T(FR["ROW_STOP"]) - T(FR["BOLT3"]))
                put(spic(Fq(ost[j]), 0.22 + 0.3 * u, r), tk, -0.2 if j % 2 else 0.2)
                if j == 0:
                    put(lowpulse(Fq("D2"), 0.55, r, 0.8), tk)
        bar += 1
        tb_ += ROW_PERIOD
    padc(["D3", "A3", "F4"], T(FR["BOLT3"] + 45), T(FR["ROW_STOP"]), 0.3, att=1.5, rel=0.5, warm=1000)
    for j, (d, n_) in enumerate([(1.0, "D4"), (0.5, "F4"), (1.5, "A4")]):
        put(I.brass(Fq(n_), d, 0.3, r, kind="soft"), T(FR["BOLT3"] + 50) + [0, 1.0, 1.5][j], 0.0)
    padc(["D3", "A3", "E4", "F4"], T(FR["ROW_STOP"]), T(FR["DOOR_SHOT"]) + 0.2, 0.3, att=0.3, rel=0.6, warm=900)
    for tb, d, n_ in [(0.1, 0.35, "A4"), (0.45, 0.3, "C5"), (0.75, 0.9, "E5")]:
        put(reed(Fq(n_), d, 0.3, r, "clar", vib=8), T(FR["ROW_STOP"]) + tb, 0.1)
    mcue(FR["BOLT3"], "rowing: 3/4 spiccato ostinato, one bar per oar stroke (downbeat = catch), pulse on each catch")
    mcue(FR["BOLT3"] + 50, "soft low horn line over the ostinato, building")
    mcue(FR["ROW_STOP"], "oars stop: ostinato stops, Ada's theme fragment on clarinet ('ten years')")
    # soaked + climb
    padc(["A4", "D5"], T(FR["DOOR_SHOT"]), T(FR["CLIMB0"]), 0.18, att=0.3, rel=0.3, warm=2500,
         trem=lambda t: 1 - 0.6 * (0.5 + 0.5 * np.sin(TAU * 12 * t)))
    tk = T(FR["DOOR_SHOT"]) + 0.2
    while tk < T(FR["CLIMB0"]) - 0.1:
        put(lowpulse(Fq("D2"), 0.4, r, 0.4), tk)
        put(lowpulse(Fq("D2"), 0.25, r, 0.4), tk + 0.22)
        tk += 0.8
    seq_climb = ["D3", "F3", "A3", "D4", "E3", "G3", "A#3", "E4", "F3", "A3", "C4", "F4", "G3", "A#3", "D4", "G4", "A3", "C#4", "E4", "A4"]
    tk, j = T(FR["CLIMB0"] - 6), 0
    while tk < T(FR["CLIMB1"]) - 0.03:
        u = (tk - T(FR["CLIMB0"] - 6)) / (T(FR["CLIMB1"] + 6) - T(FR["CLIMB0"]))
        put(spic(Fq(seq_climb[min(j, len(seq_climb) - 1)]), 0.3 + 0.4 * u, r, 0.12), tk, 0.25 if j % 2 else -0.25)
        tk += 0.2 - 0.13 * u
        j += 1
    padc(["D3", "A3", "D4", "F4", "A4"], T(FR["CLIMB0"]), T(FR["CLIMB1"]), 0.35, att=1.0, rel=0.02, warm=1800)
    for n_ in ["A2", "E3", "A3", "C#4"]:
        put(I.brass(Fq(n_), 0.35, 0.42, r, kind="stab"), T(FR["CLIMB1"]), 0.0)
    put(I.timpani(Fq("A1"), 0.7, r, 2.0), T(FR["CLIMB1"]))
    padc(["A5"], T(FR["CLIMB1"]) + 0.1, T(FR["HUSH"]) + 0.3, 0.12, att=0.2, rel=0.5, warm=3000)
    mcue(FR["DOOR_SHOT"], "soaked and shaking: thin high tremolo + heartbeat pulses")
    mcue(FR["CLIMB0"] - 6, "the climb: rising, accelerating ostinato + crescendo pad")
    mcue(FR["CLIMB1"], "hard stop: A major stab + timpani on the camera's stop; a thin high A dies away")
    mcue(FR["HUSH"], "near silence: no music through the strike f%d and the flare f%d" % (FR["STRIKE"], FR["FLARE"]))
    hush = ns(T(FR["HUSH"]) + 0.9)
    out[:, hush - ns(0.4):hush] *= np.linspace(1, 0, ns(0.4))[None, :]
    out[:, hush:] = 0.0

    # ================= ACT 3: the light (D major)
    tL = T(FR["LAMP"])
    put(I.timpani(Fq("D2"), 0.8, r, 2.5), tL)
    put(I.cymbal(0.35, r, 2.4), tL + 0.02, -0.2)
    for kk, n_ in enumerate(["D5", "F#5", "A5", "D6"]):
        put(I.vibes(Fq(n_), 0.45, r, 1.6), tL + 0.07 * kk, -0.3 + 0.2 * kk)
    put(I.glock(Fq("D7"), 0.3, r, 1.6), tL + 0.3, 0.3)
    padc(["D2", "A2", "F#3", "D4", "A4"], tL, T(FR["DAWN"]), 0.5, att=0.5, rel=0.8, warm=1800)
    Bm = 0.55
    th = [(0, 1, "D4"), (1, .5, "F#4"), (1.5, 1.5, "A4"), (3, 1, "G4"), (4, .5, "F#4"), (4.5, .5, "E4"), (5, 1, "D4"), (6, 1, "A4"), (7, 2, "D5")]
    for b_, d, n_ in th:
        tn = tL + 0.6 + b_ * Bm
        put(I.brass(Fq(n_), d * Bm * 0.95, 0.5, r, kind="horn", scoop=-15), tn, 0.1)
        put(I.brass(Fq(n_) / 2, d * Bm * 0.95, 0.12, r, kind="soft"), tn, -0.1)
    padc(["G2", "D3", "B3", "G4"], T(FR["DAWN"]), T(FR["MONEY0"]) + 0.2, 0.35, att=0.4, rel=0.6, warm=1400)
    for j, n_ in enumerate(["D5", "B4", "G4"]):
        put(I.vibes(Fq(n_), 0.3, r, 2.0), T(FR["DAWN"]) + 0.15 + j * 0.3, 0.2)
    mcue(FR["LAMP"], "the lamp: timpani + cymbal + rising vibes bloom; D major swell")
    mcue(FR["LAMP"] + 18, "triumphant theme = Ada's theme in D major on horns (low brass doubling)")
    mcue(FR["DAWN"], "dawn: calm G major pad + vibes")
    # the comedic button: small sad-trombone figure, quiet, under "kept his money"
    for t_, d, n_, wob, fall in [(T(FR["MONEY"]) - 1.1, 0.3, "A3", 0, 0), (T(FR["MONEY"]) - 0.75, 0.3, "G#3", 0, 0),
                                 (T(FR["MONEY"]) - 0.4, 0.3, "G3", 0, 0), (T(FR["MONEY"]) + 0.0, 0.62, "F#3", 35, -0.7)]:
        put(bone(Fq(n_), d, 0.34, r, wob, fall), t_, 0.1)
    mcue(FR["MONEY"] - 33, "small sad-trombone figure A-G#-G-F#(wobble, droop), ends on 'money'")
    # warm resolve
    tA = T(FR["ADA_END"])
    padc(["D3", "A3", "F#4"], tA, T(FR["LIGHTHOUSE"]) + 0.05, 0.3, att=0.25, rel=0.6, warm=1400)
    for b_, d, n_ in [(0, .5, "A4"), (.5, .5, "D5"), (1, 1, "F#5")]:
        put(I.vibes(Fq(n_), 0.35, r, 1.8), tA + 0.05 + b_ * 0.3, 0.2)
    tl = T(FR["LIGHTHOUSE"])
    padc(["D2", "A2", "F#3", "A3", "E4"], tl, DUR - 0.2, 0.5, att=0.9, rel=0.2, warm=1700)
    for n_ in ["D4", "F#4", "A4"]:
        put(I.brass(Fq(n_), 1.4, 0.24, r, kind="soft"), tl + 0.55, 0.0)
    put(I.timpani(Fq("D2"), 0.35, r, 2.4), tl)
    put(I.glock(Fq("D6"), 0.35, r, 2.0), tl + 0.05, 0.3)
    put(I.glock(Fq("A6"), 0.25, r, 1.8), tl + 0.45, 0.3)
    mcue(FR["ADA_END"], "warm resolve: D major pad, vibes A-D-F#")
    mcue(FR["LIGHTHOUSE"], "final D major (add9) chord: soft horns, timpani, glock; rings out and closes at 58.57 s")

    out = out[:, :N]
    # tame the low-mids of the score so it never clouds the voice: high-pass 55 Hz, -2.5 dB at 300 Hz
    out = hp(out, 55, 2)
    out = peq(out, 300, -2.5, 0.8)
    ir = make_ir(2.2, 3, pre=0.02, hf=1.4)
    wet = convolve_st(out, ir)
    out = out + 0.3 * wet
    # the hush stays silent (dry cut already; the hall tail decays naturally over ~0.9 s)
    return out, cm


# =====================================================================================================================
# MIX
# =====================================================================================================================
def load_voice():
    x, sr = read_wav(os.path.join(ROOT, "full", "voice", "voice.wav"))
    v = x[0] if x.shape[0] == 1 else x.mean(0)
    if sr != SR:
        from math import gcd
        gg = gcd(SR, sr)
        v = signal.resample_poly(v, SR // gg, sr // gg)
    o = np.zeros(N)
    o[: min(N, len(v))] = v[:N]
    o[-ns(0.005):] *= np.linspace(1, 0, ns(0.005))       # the file is 7 ms longer than the picture (tail silence)
    return st(o)


def speech_words():
    d = json.load(open(os.path.join(ROOT, "full", "voice", "timeline.json")))
    return [(w["t0"], w["t1"]) for l in d["lines"] for w in l["words"]]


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
    """dip 1-4 kHz of a bed by up to POCKET_DB while the voice speaks (STFT gain, per channel)"""
    def gain(Tt, Ff):
        s = np.interp(Tt, np.arange(N) / SR, sp)
        band = np.exp(-0.5 * (np.log2(np.maximum(Ff, 20) / 2000) / 0.9) ** 2)
        return dbg(POCKET_DB * band[:, None] * s[None, :])
    return np.stack([shape(x[c], gain, 2048, 512) for c in range(2)])


def auto_ride(v, bed, words):
    """voice-keyed rider: where the 400 ms bed loudness comes within RIDE_MARGIN of the speaking voice, pull the beds down by
    the excess (look-ahead min 250 ms, smoothed 120 ms). Returns a per-sample gain (linear)."""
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


def limiter(x, ceil_db=CEIL_DBTP, look=0.003, rel=0.08):
    c = dbg(ceil_db)
    n = x.shape[1]
    up = np.abs(signal.resample_poly(x, 4, 1, axis=-1)).max(0)
    pk = np.pad(up, (0, max(0, 4 * n - len(up))))[: 4 * n].reshape(n, 4).max(1)
    gr = np.minimum(1.0, c / np.maximum(pk, 1e-12))
    La = max(1, ns(look))
    g1 = ndimage.minimum_filter1d(gr, 2 * La + 1, mode="nearest")
    g2 = g1.copy()
    idx = np.flatnonzero(g1 < 1.0)
    if len(idx):
        kr = 1 - np.exp(-1 / (rel * SR))
        gap = ns(rel * 8)
        brk = np.flatnonzero(np.diff(idx) > gap)
        starts = np.concatenate([[idx[0]], idx[brk + 1]])
        ends = np.concatenate([idx[brk], [idx[-1]]])
        for a, b_ in zip(starts, ends):
            e = min(n, b_ + gap)
            seg = g1[a:e]
            o = np.empty(len(seg))
            g = 1.0
            for k in range(len(seg)):
                g = min(seg[k], g + (1 - g) * kr)
                o[k] = g
            g2[a:e] = o
    g3 = np.minimum(ndimage.uniform_filter1d(g2, 2 * La + 1, mode="nearest"), 1.0)
    return x * g3[None, :], g3


# ---------------------------------------------------------------- QA helpers
def lufs(x):
    v = integrated(x)
    return v if np.isfinite(v) else -99.0


ACTS = [("act 1 day harbour", 0, FR["STORM"]), ("act 2 storm", FR["STORM"], FR["LAMP"] - 3), ("act 3 light + dawn", FR["LAMP"] - 3, FR["END"])]
SECTIONS = [("hook f0-143", 0, 143), ("flashback f143-317", 143, 317), ("race f317-495", 317, 495), ("march f495-571", 495, 571),
            ("Ada f571-763", 571, 763), ("laugh f763-853", 763, 853), ("storm f853-997", 853, 997), ("snap/run f997-1103", 997, 1103),
            ("lucky f1103-1243", 1103, 1243), ("row f1243-1379", 1243, 1379), ("climb f1379-1512", 1379, 1512),
            ("light f1512-1609", 1512, 1609), ("money f1609-1663", 1609, 1663), ("end f1663-1757", 1663, 1757)]


def margins(v, bed, words, a, b):
    Mv, Mb = momentary(v), momentary(bed)
    tc = np.arange(len(Mv)) * 0.01 + 0.2
    sp = np.zeros(len(tc), bool)
    for s, e in words:
        sp |= (tc >= s + 0.03) & (tc <= e - 0.03)
    sp &= Mv > lufs(v) - 10
    k = sp & (tc >= T(a)) & (tc < T(b)) & (Mb > -70)
    if k.sum() < 5:
        return None
    d = Mv[k] - Mb[k]
    # integrated over the speech windows only
    return float(np.median(d)), float(np.percentile(d, 10)), float(d.min()), float(tc[k][np.argmin(d)])


def band_db(x, lo, hi):
    f, P = signal.welch(x.mean(0), SR, nperseg=8192)
    k = (f >= lo) & (f < hi)
    return 10 * np.log10(P[k].sum() + 1e-20)


BANDS = [("sub<60", 20, 60), ("low 60-200", 60, 200), ("lowmid 200-500", 200, 500), ("mid 0.5-1k", 500, 1000),
         ("voice 1-4k", 1000, 4000), ("high 4-12k", 4000, 12000)]


def voice_band_snr(v, bed, words, a, b):
    """median over speech STFT frames of (voice energy - bed energy) in 1-4 kHz"""
    f, t, V = signal.stft(v.mean(0)[ns(T(a)):ns(T(b))], SR, nperseg=2048, noverlap=1024)
    _, _, Bd = signal.stft(bed.mean(0)[ns(T(a)):ns(T(b))], SR, nperseg=2048, noverlap=1024)
    kf = (f >= 1000) & (f < 4000)
    ev = (np.abs(V[kf]) ** 2).sum(0)
    eb = (np.abs(Bd[kf]) ** 2).sum(0)
    tt_ = t + T(a)
    sp = np.zeros(len(tt_), bool)
    for s, e in words:
        sp |= (tt_ >= s + 0.03) & (tt_ <= e - 0.03)
    sp &= ev > ev.max() * 1e-3
    if sp.sum() < 3:
        return float("nan")
    return float(np.median(10 * np.log10(ev[sp] / (eb[sp] + 1e-20))))


def clicks(x, name, thr=10.0):
    """discontinuity detector: |2nd difference| far above its local (20 ms) RMS and above an absolute floor"""
    y = x.mean(0) if x.ndim == 2 else x
    d2 = np.abs(np.diff(y, 2))
    loc = np.sqrt(np.abs(ndimage.uniform_filter1d(d2 ** 2, ns(0.02), mode="nearest"))) + 1e-9
    hit = np.flatnonzero((d2 > thr * loc) & (d2 > 0.02))
    ev_ = []
    for h in hit:
        if not ev_ or h - ev_[-1] > ns(0.05):
            ev_.append(h)
    return [(round(h / SR, 3), round(h / SR * FPS)) for h in ev_]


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
    s_raw, row_n = build_sfx(vref)

    duck_m = dbg(DUCK_MUSIC * sp)
    duck_s = dbg(DUCK_SFX * sp)
    m = m_raw * duck_m[None, :]
    m *= dbg(vref + MUSIC_REL - lufs(m))
    m *= dbg(trim_curve(MUSIC_TRIM))[None, :]
    s = s_raw * duck_s[None, :] * dbg(trim_curve(SFX_TRIM))[None, :]
    log("voice pocket ...")
    m = pocket(m, sp)
    s = pocket(s, sp)
    for it in range(2):
        gr = auto_ride(v, m + s, words)
        m, s = m * gr[None, :], s * gr[None, :]
        log(f"auto-ride pass {it + 1}: max {20 * np.log10(gr.min()):.1f} dB, active on {(gr < dbg(-0.5)).mean() * 100:.1f} % of the time")
    # end: everything closes to zero exactly at the last sample
    endf = curve(N, [(0, 1), (DUR - 1.4, 1), (DUR - 0.02, 0), (DUR, 0)])
    endf = 0.5 - 0.5 * np.cos(np.pi * endf)
    m *= endf[None, :]
    s *= endf[None, :]
    mix0 = v + m + s
    Gm = TARGET_LUFS - lufs(mix0)
    for it in range(6):
        y, g3 = limiter(mix0 * dbg(Gm))
        Lm = lufs(y)
        if abs(Lm - TARGET_LUFS) < 0.02:
            break
        Gm += TARGET_LUFS - Lm
    y = fades(y, 0.002, 0.02)
    assert y.shape == (2, N)
    gv, gm, gs = v * dbg(Gm), m * dbg(Gm), s * dbg(Gm)
    write_wav(os.path.join(OUT, "mix.wav"), y)
    write_wav(os.path.join(OUT, "stem_voice.wav"), gv)
    write_wav(os.path.join(OUT, "stem_music.wav"), gm)
    write_wav(os.path.join(OUT, "stem_sfx.wav"), gs)
    log("wrote mix + stems")

    # ---------------- measurements
    Iy, TP, LR = lufs(y), true_peak(y), lra(y)
    grdb = -20 * np.log10(g3)
    bed = gm + gs
    rows = []
    for name, a, b in SECTIONS:
        seg = slice(ns(T(a)), ns(T(b)))
        mg = margins(gv, bed, words, a, b)
        rows.append((name, lufs(gv[:, seg]), lufs(gm[:, seg]), lufs(gs[:, seg]), lufs(bed[:, seg]), mg))
    spec = []
    for name, a, b in ACTS:
        seg = slice(ns(T(a)), ns(T(b)))
        spec.append((name, [band_db(gm[:, seg], lo, hi) for _, lo, hi in BANDS], [band_db(gs[:, seg], lo, hi) for _, lo, hi in BANDS],
                     [band_db(gv[:, seg], lo, hi) for _, lo, hi in BANDS], voice_band_snr(gv, bed, words, a, b)))
    ck = {k: clicks(x, k) for k, x in [("mix", y), ("music", gm), ("sfx", gs)]}
    edge = (np.abs(y[:, :10]).max(), np.abs(y[:, -10:]).max())
    stats = dict(I=Iy, TP=TP, LRA=LR, Mmax=float(momentary(y).max()), Smax=float(short_term(y).max()), G=Gm,
                 grmax=float(grdb.max()), gr01=float((grdb > 0.1).mean() * 100), voice=lufs(gv), music=lufs(gm), sfx=lufs(gs),
                 dur=y.shape[1] / SR, edge=edge)
    log(f"I {Iy:.2f} LUFS  TP {TP:.2f} dBTP  LRA {LR:.1f}  GR max {stats['grmax']:.2f} dB ({stats['gr01']:.2f} % > 0.1 dB)")
    for r_ in rows:
        mg = r_[5]
        log(f"{r_[0]:<22} v {r_[1]:6.1f} m {r_[2]:6.1f} s {r_[3]:6.1f} bed {r_[4]:6.1f} " +
            (f"speech margin med {mg[0]:5.1f} p10 {mg[1]:5.1f} min {mg[2]:5.1f} @{mg[3]:.2f}s" if mg else "(no speech)"))
    for name, mb, sb, vb, snr in spec:
        log(f"{name:<20} music " + " ".join(f"{x:6.1f}" for x in mb) + f" | voice-band SNR over beds {snr:5.1f} dB")
    for k, c in ck.items():
        log(f"clicks {k}: {len(c)} {c[:12]}")
    write_cues(stats, rows, spec, ck, mcues, row_n)
    log(f"done in {time.time() - t_start:.0f} s")


def write_cues(st_, rows, spec, ck, mcues, row_n):
    L = []
    w = L.append
    w("# The Last Match - sound cue sheet")
    w("")
    w("Built by `audio/lastmatch_sound.py` (all sound original: synthesized with numpy/scipy using `audio_tpl/` dsp, instruments, "
      "sfx_gen + own reed/bassoon/spiccato/pulse/trombone/gull/thunder/rain synths). Voice = `full/voice/voice.wav`, gain only "
      "(resampled 22.05 -> 48 kHz).")
    w("")
    w("**Re-timing:** all picture times are in the `FR` dict at the top of `audio/lastmatch_sound.py` (frames @ 30 fps). Edit and re-run.")
    w("")
    w("## Files")
    w(f"- `mix.wav`: 48 kHz, stereo, 24-bit, {int(round(st_['dur'] * SR))} samples = {st_['dur']:.4f} s (= 1757 / 30)")
    w("- `stem_voice.wav`, `stem_music.wav`, `stem_sfx.wav`: at mix gain, pre-limiter (they sum to the mix before the limiter)")
    w("")
    w("## Loudness (own BS.1770-4 meter)")
    w(f"- Integrated **{st_['I']:.1f} LUFS**, true peak **{st_['TP']:.2f} dBTP**, LRA {st_['LRA']:.1f} LU, max momentary {st_['Mmax']:.1f}, "
      f"max short-term {st_['Smax']:.1f} LUFS")
    w(f"- Stems: voice {st_['voice']:.1f}, music {st_['music']:.1f}, sfx {st_['sfx']:.1f} LUFS; master gain {st_['G']:+.2f} dB on all stems")
    w(f"- Limiter (4x oversampled look-ahead, ceiling {CEIL_DBTP} dBTP): max GR {st_['grmax']:.2f} dB, active > 0.1 dB on {st_['gr01']:.2f} % of samples")
    w(f"- Mix rules: music {MUSIC_REL:+.0f} LU vs voice ('+3 dB'), ducked {DUCK_MUSIC:+.0f} dB under speech; SFX = naive {SFX_REL:+.0f} dB, ducked "
      f"{DUCK_SFX:+.0f} dB; 1-4 kHz voice pocket {POCKET_DB:+.0f} dB on both beds while speaking; voice-keyed rider keeps the beds "
      f">= {RIDE_MARGIN} LU under the speaking voice (max {RIDE_MAX:+.0f} dB)")
    w("")
    w("## Voice on top (per section, at mix gain)")
    w("bed = music + sfx. Margins = 400 ms momentary voice - bed over windows centred on spoken words: median / 10th percentile / minimum.")
    w("")
    w("| section | voice LUFS | music | sfx | bed | margin median | p10 | min (at s) |")
    w("|---|---|---|---|---|---|---|---|")
    for r_ in rows:
        mg = r_[5]
        f_ = lambda x: "-" if x <= -98 else f"{x:.1f}"
        w(f"| {r_[0]} | {f_(r_[1])} | {f_(r_[2])} | {f_(r_[3])} | {f_(r_[4])} | " +
          (f"{mg[0]:.1f} | {mg[1]:.1f} | {mg[2]:.1f} ({mg[3]:.2f}) |" if mg else "- | - | - |"))
    w("")
    w("## Spectral balance per act (Welch power per band, dB, relative within a stem)")
    w("Listen-proxy: the score must not pile up in the low-mids (200-500 Hz) and the 1-4 kHz voice band must stay clear. "
      "Score treatment: HP 55 Hz, -2.5 dB at 300 Hz, plus the speech-keyed 1-4 kHz pocket.")
    w("")
    w("| act | stem | " + " | ".join(b[0] for b in BANDS) + " |")
    w("|---|---|" + "---|" * len(BANDS))
    for name, mb, sb, vb, snr in spec:
        ref = max(mb)
        w(f"| {name} | music | " + " | ".join(f"{x - ref:+.1f}" for x in mb) + " |")
        ref = max(sb)
        w(f"| {name} | sfx | " + " | ".join(f"{x - ref:+.1f}" for x in sb) + " |")
        ref = max(vb)
        w(f"| {name} | voice | " + " | ".join(f"{x - ref:+.1f}" for x in vb) + " |")
    w("")
    for name, mb, sb, vb, snr in spec:
        w(f"- {name}: voice 1-4 kHz energy over the beds' 1-4 kHz while speaking (median STFT frame): **{snr:.1f} dB**")
    w("")
    w("## Click / discontinuity check")
    w("2nd-difference spikes > 10x their local 20 ms RMS and > 0.02 FS. Hits on synthesized transients (thunder cracks, snap, clanks, "
      "match scratch) are intended attacks, not edits.")
    for k, c in ck.items():
        w(f"- {k}: {len(c)} " + (", ".join(f"{t}s/f{f}" for t, f in c[:30]) if c else "none"))
    w(f"- first/last 10 samples peak: {st_['edge'][0]:.5f} / {st_['edge'][1]:.5f}")
    w("")
    w("## SFX cues")
    w("| # | t (s) | frame | event | note |")
    w("|---|---|---|---|---|")
    for i, (f, n_, note) in enumerate(sorted(cues, key=lambda c: c[0])):
        w(f"| {i + 1} | {T(f):.2f} | {round(f)} | {n_} | {note} |")
    w("")
    w("## Music cues")
    w("| # | t (s) | frame | music |")
    w("|---|---|---|---|")
    for i, (f, txt) in enumerate(sorted(mcues)):
        w(f"| {i + 1} | {T(f):.2f} | {round(f)} | {txt} |")
    w("")
    w(f"Total: {len(cues)} SFX cues + {len(mcues)} music cues = {len(cues) + len(mcues)} ({row_n} oar strokes).")
    open(os.path.join(OUT, "cues.md"), "w", encoding="utf-8").write("\n".join(L) + "\n")


if __name__ == "__main__":
    main()
