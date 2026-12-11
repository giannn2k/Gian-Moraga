# Sound for "The Smell That Saved London" (Great Stink 1858; 1546 f @ 30 fps = 51.533 s): synthesized SFX + an original
# comic score, on the same kit as audio/molasses_sound.py and audio/lastmatch_sound.py (audio_tpl/dsp.py, instruments.py,
# sfx_gen.py + their synths and QA helpers, imported here).
#
# Mix standard for this short (compare/rea/COMPARISON.md, Audio): voice first and full-band (TTS top end restored with a
# gentle exciter + high shelf, light compression, de-essed), music a quiet playful bed >= 15 dB under the speaking voice
# and high-passed at 80 Hz, SFX = naive level - 6 dB and never on top of words, master -16 LUFS integrated, true peak
# <= -1.0 dBTP (limiter ceiling -1.3).
#
# Writes audio/stink/: mix.wav, stem_voice.wav, stem_music.wav, stem_sfx.wav (at mix gain, pre-limiter), cues.txt,
# cues.json; copies mix.wav to public/stink/mix.wav.
#
# RE-TIMING: every picture time lives in FR below (frames @ 30 fps; source src/videos/stink/shots.ts + SKICKS and
# src/videos/stink/words.json). Change a number and re-run (~1 min).
import os
import sys
import json
import time
import shutil
import numpy as np
from scipy import signal, ndimage

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(ROOT, "audio_tpl"))
from dsp import (SR, TAU, ns, tt, dbg, rng, lp, hp, bp, peq, shelf, reson, resbank, colored, smooth_noise, fades, curve, pan,
                 st, place, widen, make_ir, convolve_st, integrated, momentary, short_term, lra, true_peak, norm_to, read_wav,
                 write_wav, modal, phase, shape)
import instruments as I
import sfx_gen as G
from lastmatch_sound import (lapping, metal_clank, splash, hiss, reed, spic, bone, Fq, limiter, lufs, margins, band_db,
                             voice_band_snr, clicks, BANDS, log)
from molasses_sound import glop, smack, gloop_bed, boing, gavel, rustle, room_tone

VOICE_WAV = "/home/user/stink-short/voice/voice.wav"
WORDS_JSON = os.path.join(ROOT, "src/videos/stink/words.json")
OUT = os.path.join(HERE, "stink")
PUBLIC = os.path.join(ROOT, "public/stink/mix.wav")

# =====================================================================================================================
# PICTURE CONSTANTS (frames @ 30 fps) - the ONLY place timing lives
# =====================================================================================================================
FR = dict(
    END=1576,
    CORRIDOR1=120,                # corridor (bleach tub, curtain wringing, steam) f0-120
    WRING=(8, 44, 80),            # wring cycles (servant1 'wring' pose)
    WHIPS=(122, 506, 545, 848, 1012, 1072, 1367, 1392),
    STREET=186,                   # street + privy (dissolve 181-191)
    PRIVY=198,                    # privy door snaps open
    FLUSH=205,                    # toilet flush (to ~215 and on into the dive)
    DIVE0=240, DIVE1=288,         # dive along the drain, out of the outfall
    OUTFALL=280,
    RIVER=288,                    # low over the water, boatman cooks
    BUBBLE0=360,                  # bubbles start, growing
    BLORPS=(398, 409, 419, 428),  # big wet pops; 409 = kick on "Poop"
    POOP=409,
    RETCH=412,                    # boatman retch + gulp
    FLIES0=434, FLIES1=640,
    FISH_UP=511, FISH_PUFF=524, FISH_DOWN=538,
    RUSH0=614, RUSH1=640,         # rush at the lit window
    CHAMBER=640,                  # into the chamber (dissolve)
    GAG0=652, GAG1=672,           # gagging MPs
    RUN0=728, RUN1=764,           # MPs sprint for the door
    DOOR=738, DOOR_BANG=749,      # door snaps open (738-748), bangs into the wall
    DOCTOR=764, AHEM=805,         # doctor, smug 'ahem' sting
    MURDER=918,                   # panic sting (kick 0.06)
    ARGUE0=936, ARGUE1=1010,      # bickering
    CAL0=1020, CAL1=1040,         # calendar pages fly
    GAVEL=1052,                   # gavel BANG (kick 0.09)
    TUNNEL0=1072, TUNNEL1=1190,   # works / tunnel
    BAZ=1109,                     # fanfare for "Bazalgette" (word 36.96 s)
    FLY0=1134, FLY1=1190,         # fly-through down the tunnel
    CLEAN=1190,                   # cleaned river, embankment, birds
    TWIST=1291,                   # record-scratch stop ("But here's the twist", music drops out)
    SHOCK=1318,                   # shocked boing (kick 0.05), face drops
    GLASS=1367, GERM=1374,        # whip to the glass, germ 'hi' chirp
    HOUSE=1392,                   # the House cheers
    CHEER0=1436, CHEER1=1470,
    LAST=1470,                    # hero MP shrug, to the last word
    STANK=1509,                   # "stank." (50.22 s)
    BUTTON=1512,                  # final comic button
    REGAG=1548,                   # ending beat: the wink, then the smell gets him again (callback gag)
)

FPS = 30
T = lambda f: f / FPS
DUR = FR["END"] / FPS
N = FR["END"] * SR // FPS          # 2,473,600 samples exactly

TARGET_LUFS, CEIL_DBTP = -16.0, -1.3
MUSIC_REL, SFX_REL = -17.0, -6.0   # music integrated LU vs voice; SFX naive - 6 dB
DUCK_MUSIC, DUCK_SFX, DUCK_SPOT = -3.0, -4.0, -1.5
POCKET_DB = -5.0
BED_MARGIN, BED_RIDE_MAX = 16.5, -12.0      # music + ambience beds: >= 16.5 LU under the speaking voice (target 15)
SPOT_MARGIN, SPOT_RIDE_MAX = 8.0, -10.0     # spot SFX: >= 8 LU under the speaking voice (they never sit on words)
MUSIC_HP = 80.0

cues = []
mcues = []


def cue(f, name, note=""):
    cues.append((float(f), name, note))


def mcue(f, txt):
    mcues.append((float(f), txt))


# =====================================================================================================================
# VOICE: restore the TTS top end (band-limited at ~11 kHz), light compression, de-ess
# =====================================================================================================================
def hf_share(x, fc=6000):
    f, P = signal.welch(x, SR, nperseg=8192)
    return float(P[f > fc].sum() / P.sum())


def _ctrl_env(x, att, rel, ctrl=1000, win=0.005):
    """level envelope (linear RMS) at ctrl Hz with attack/release smoothing"""
    hop = SR // ctrl
    nb = len(x) // hop + 1
    p = np.pad(x ** 2, (0, nb * hop - len(x)))
    rms = np.sqrt(ndimage.uniform_filter1d(p.reshape(nb, hop).mean(1), max(1, int(win * ctrl))) + 1e-12)
    ka, kr = 1 - np.exp(-1 / (att * ctrl)), 1 - np.exp(-1 / (rel * ctrl))
    e = np.empty(nb)
    s = rms[0]
    for i in range(nb):
        s += (rms[i] - s) * (ka if rms[i] > s else kr)
        e[i] = s
    return e, hop


def _to_samples(g, hop, n):
    return np.interp(np.arange(n), np.arange(len(g)) * hop + hop / 2, g)


def process_voice(v):
    """v: mono 48 kHz. Returns processed voice + a dict of stats"""
    stats = {"hf6_in": hf_share(v), "hf10_in": hf_share(v, 10000)}
    v = hp(v, 70, 2)
    # light compression: 2.2:1 above a threshold near the speech level, 8 ms / 140 ms
    e, hop = _ctrl_env(v, 0.008, 0.14)
    edb = 20 * np.log10(e + 1e-9)
    thr = np.percentile(edb[edb > edb.max() - 40], 70) - 2.0
    grdb = np.minimum(0.0, (thr - edb) * (1 - 1 / 2.2))
    grdb = ndimage.uniform_filter1d(grdb, 5)
    v = v * dbg(_to_samples(grdb, hop, len(v)))
    stats["comp_gr_med"] = float(-np.median(grdb[edb > thr]) if (edb > thr).any() else 0.0)
    stats["comp_gr_max"] = float(-grdb.min())
    # top-end restoration (SBR-style): the 5.5-10.5 kHz band, single-sideband shifted up 5.5 kHz, fills the missing
    # 11-16 kHz octave; it follows the voice's own sibilance envelope (smooth, noise-like, no harmonic crackle)
    n = len(v)
    band = signal.sosfiltfilt(signal.butter(6, [5500, 10500], "bandpass", fs=SR, output="sos"), v)
    nfft = 1 << int(np.ceil(np.log2(n)))
    an = signal.hilbert(np.pad(band, (0, nfft - n)))[:n]
    gen = np.real(an * np.exp(2j * np.pi * 5500 * np.arange(n) / SR))
    gen = signal.sosfiltfilt(signal.butter(6, [10800, 16500], "bandpass", fs=SR, output="sos"), gen)
    # level: the new octave sits ~9 dB under the 7-10 kHz octave (natural voice tilt)
    b710 = signal.sosfiltfilt(signal.butter(4, [7000, 10000], "bandpass", fs=SR, output="sos"), v)
    k = np.sqrt(np.mean(b710 ** 2) / (np.mean(gen ** 2) + 1e-20)) * dbg(-9.0)
    v = v + k * gen
    # gentle air shelf + a touch of presence
    v = shelf(v, 5000, 6.0, "high", 0.6)
    v = peq(v, 3000, 1.0, 0.8)
    # de-esser: the 5-11 kHz band is pulled down when it jumps above its usual share of the full band (sibilants)
    sos_s = signal.butter(4, 5000, "highpass", fs=SR, output="sos")
    sb = signal.sosfiltfilt(sos_s, v)
    rest = v - sb
    es, hop = _ctrl_env(sb, 0.002, 0.06)
    ef, _ = _ctrl_env(v, 0.002, 0.06)
    ratio_db = 20 * np.log10((es + 1e-9) / (ef + 1e-9))
    act = ef > ef.max() * 0.01
    thr_s = np.percentile(ratio_db[act], 90)
    gs = np.minimum(0.0, -(ratio_db - thr_s) * 0.5)
    gs = np.maximum(gs, -6.0)
    gs = ndimage.uniform_filter1d(gs, 3)
    v = rest + sb * dbg(_to_samples(gs, hop, len(v)))
    stats["deess_max"] = float(-gs.min())
    stats["hf6_out"], stats["hf10_out"] = hf_share(v), hf_share(v, 10000)
    return v, stats


def declick(v, fc=2500, passes=2):
    """repair isolated waveform discontinuities in the raw TTS (found with the QA click scan): blend a 2 ms window
    with a 2.5 kHz low-passed copy through a Hann crossfade"""
    v = v.copy()
    fixed = []
    for _ in range(passes):
        hits = clicks(v, "raw")
        sm = signal.sosfiltfilt(signal.butter(4, fc, "lowpass", fs=SR, output="sos"), v)
        for t_, _f in hits:
            k = int(round(t_ * SR))
            w = ns(0.002)
            a, b = max(0, k - w), min(len(v), k + w)
            win = np.hanning(b - a)
            v[a:b] = v[a:b] * (1 - win) + sm[a:b] * win
            fixed.append(float(t_))
    return v, fixed


def load_voice():
    x, sr = read_wav(VOICE_WAV)
    v = x[0] if x.shape[0] == 1 else x.mean(0)
    if sr != SR:
        from math import gcd
        gg = gcd(SR, sr)
        v = signal.resample_poly(v, SR // gg, sr // gg)
    v, nfix = declick(v)
    if os.environ.get("RAW_VOICE"):  # user asked for the plain voice: no EQ, exciter, compression or de-essing
        vs = {"hf6_in": hf_share(v), "hf6_out": hf_share(v), "hf10_in": 0.0, "hf10_out": 0.0, "comp_gr_med": 0.0, "comp_gr_max": 0.0, "deess_max": 0.0}
    else:
        v, vs = process_voice(v)
    v, nfix2 = declick(v, 6000, 2)
    vs["declicked"] = nfix + nfix2
    o = np.zeros(N)
    o[: min(N, len(v))] = v[:N]
    o = fades(o, 0.0, 0.01)
    return st(o), vs


def speech_words():
    return [(w["t0"], max(w["t1"], w["t0"] + 0.05)) for w in json.load(open(WORDS_JSON))]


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


def pocket(x, sp):
    def gain(Tt, Ff):
        s = np.interp(Tt, np.arange(N) / SR, sp)
        band = np.exp(-0.5 * (np.log2(np.maximum(Ff, 20) / 2000) / 0.9) ** 2)
        return dbg(POCKET_DB * band[:, None] * s[None, :])
    return np.stack([shape(x[c], gain, 2048, 512) for c in range(2)])


def auto_ride(v, bed, words, margin, rmax):
    """voice-keyed rider: pull `bed` down wherever its 400 ms loudness comes within `margin` LU of the speaking voice"""
    Mv, Mb = momentary(v), momentary(bed)
    tc = np.arange(len(Mv)) * 0.01 + 0.2
    spk = np.zeros(len(tc), bool)
    for s_, e_ in words:
        spk |= (tc >= s_ - 0.1) & (tc <= e_ + 0.1)
    need = np.where(spk & (Mv > integrated(v) - 14) & np.isfinite(Mb), np.minimum(0.0, (Mv - margin) - Mb), 0.0)
    need = np.maximum(need, rmax)
    need = ndimage.minimum_filter1d(need, 25, mode="nearest")
    need = ndimage.uniform_filter1d(need, 12, mode="nearest")
    return dbg(np.interp(np.arange(N) / SR, tc, need))


# =====================================================================================================================
# SFX SYNTHESIS (own; plus the molasses/lastmatch kit)
# =====================================================================================================================
def whip_whoosh(r, dur=0.36, big=1.0):
    """camera whip: fast band-sweeping air swish, peak in the middle (centred on the whip frame)"""
    y = G.whoosh(dur, r, peak=dur * 0.5, f_lo=350, f_hi=3000 + 600 * big, width=0.75, tail=dur * 0.28, air=0.25)
    return widen(fades(y, 0.01, 0.05), r, 9, 0.9), dur * 0.5


def wring(r, dur=0.9):
    """wet curtain twisted: fabric squelch smacks + a trickle into the tub + drips"""
    y = np.zeros(ns(dur + 0.3))
    for j in range(4):
        G._place_mono(y, smack(r, r.uniform(0.07, 0.12), r.uniform(250, 450)) * r.uniform(0.5, 0.9), 0.05 + j * r.uniform(0.09, 0.13))
    n = ns(dur)
    t = np.arange(n) / SR
    tr = bp(r.standard_normal(n), 900, 4500, 1) * np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 1.5 * (0.6 + 0.4 * np.abs(smooth_noise(n, r, 20)))
    G._place_mono(y, tr * 0.25, 0.1)
    G._place_mono(y, G.bubbles(dur, r, 35, 700, 2600, (0.004, 0.015), rise=(10, 30)) * 0.6, 0.15)
    return fades(y, 0.005, 0.1)


def toilet_flush(r, dur=2.4):
    """Victorian high-tank pull-chain flush: chain + lever clank, a rushing gush with a swirl, gurgles, a sucking glug"""
    n = ns(dur)
    t = np.arange(n) / SR
    y = np.zeros(n)
    G._place_mono(y, G.rattle(0.25, r, 50, np.exp(-np.linspace(0, 3, ns(0.25)))) * 0.5, 0.0)
    G._place_mono(y, metal_clank(r, 620, 0.2, 0.4) * 0.35, 0.12)
    tg = np.clip(t - 0.2, 0, None)
    e = (1 - np.exp(-tg / 0.08)) * np.exp(-tg / 1.1) * (t > 0.2)
    swirl = 0.65 + 0.35 * np.sin(phase(6.0 - 3.5 * np.clip(tg / dur, 0, 1)))
    gush = bp(colored(n, r, 0.7), 220, 4200, 2) * e * swirl
    gush += lp(colored(n, r, 1.5), 300, 2) * e * 0.8
    y += gush
    y += G.bubbles(dur, r, 60, 250, 1600, (0.01, 0.04), env=e) * 0.5
    for j, tm in enumerate([1.2, 1.55, 1.85, 2.05]):
        G._place_mono(y, glop(r, r.uniform(90, 150), r.uniform(0.12, 0.2), pop=0.7) * (0.8 - 0.12 * j), tm)
    return fades(y, 0.002, 0.15)


def pipe_dive(r, dur):
    """dive down the drain: long gurgling, tube-resonant whoosh + sludge glops"""
    n = ns(dur)
    t = np.arange(n) / SR
    wh = G.whoosh(dur, r, peak=dur * 0.55, f_lo=150, f_hi=1300, width=1.0, tail=dur * 0.3, air=0.08)
    tube = resbank(colored(n, r, 0.8), [(170, 9, 1.0), (340, 10, 0.7), (520, 11, 0.5), (700, 12, 0.3)])
    tube *= np.interp(t, [0, dur * 0.2, dur * 0.6, dur], [0.2, 1, 1, 0.1]) * 0.15
    env = np.interp(t, [0, dur * 0.3, dur], [0.4, 1, 0.6])
    goo = gloop_bed(dur, r, 26, env, 0.6) * 0.5
    bub = G.bubbles(dur, r, 80, 250, 1500, (0.01, 0.03), env=env) * 0.4
    return widen(fades(lp(wh + tube + goo + bub, 4500), 0.02, 0.15), r, 13, 0.9)


def blorp(r, big=1.0):
    """big wet sludge bubble: slow low swell gliding up, fat sticky pop + spatter"""
    d = 0.3 + 0.1 * big
    y = np.zeros(ns(d + 0.5))
    G._place_mono(y, glop(r, r.uniform(55, 75), d, pop=0.0) * 1.2, 0.0)
    tp = tt(0.06)
    pop = bp(r.standard_normal(len(tp)), 300, 2200, 1) * np.exp(-tp / 0.008) * np.clip(tp / 0.0015, 0, 1)
    G._place_mono(y, pop * 0.6, d * 0.92)
    G._place_mono(y, smack(r, 0.1, 160) * 0.8 * big, d * 0.9)
    G._place_mono(y, G.bubbles(0.35, r, 60, 400, 1800, (0.006, 0.02), env=np.exp(-tt(0.35) / 0.1)) * 0.5 * big, d * 0.95)
    th = np.exp(-tt(0.15) / 0.04) * np.sin(phase(70 * (1 + 0.5 * np.exp(-tt(0.15) / 0.01)))) * 0.7 * big
    G._place_mono(y, th, d * 0.9)
    return fades(y, 0.004, 0.08), d * 0.92


def hurk(r, base=None, scale=None, gulp=True):
    """comic gag 'hurk' (synthesized formant voice, no words): choked rise, glottal clench, falling croak, then a gulp"""
    base = base or r.uniform(95, 150)
    scale = scale or r.uniform(0.95, 1.12)
    d = r.uniform(0.3, 0.4)
    n = ns(d)
    t = np.arange(n) / SR
    f0 = base * np.interp(t, [0, d * 0.25, d * 0.45, d], [1.15, 1.55, 1.3, 0.75])
    forms = G.vowel_track(n, [(0, "U"), (d * 0.3, "er"), (d * 0.6, "A"), (d, "er")])
    amp = np.interp(t, [0, 0.03, d * 0.22, d * 0.3, d * 0.36, d * 0.7, d], [0, 0.35, 0.3, 0.05, 1.0, 0.7, 0])
    y = G.vox(f0, forms, amp, r, scale, tilt=1.0, breath=0.55, fmax=4000, jitter=0.05)
    y *= 1 + 0.5 * np.sin(TAU * 32 * t)            # creaky clench
    out = np.zeros(n + ns(0.5))
    out[:n] += lp(y, 3500)
    if gulp:
        G._place_mono(out, glop(r, r.uniform(160, 230), 0.1, pop=0.8) * 0.5, d + r.uniform(0.08, 0.15))
    return fades(out, 0.003, 0.05)


def fly_buzz(dur, r, f0=None, fly_in=None):
    """house fly: buzzy saw at ~190-240 Hz with wing flutter and drifting Doppler; stereo, wandering pan"""
    n = ns(dur)
    t = np.arange(n) / SR
    f0 = f0 or r.uniform(185, 240)
    f = f0 * (1 + 0.07 * smooth_noise(n, r, 2.5) + 0.02 * smooth_noise(n, r, 9))
    ph = phase(f)
    y = sum(np.sin(k * ph + r.uniform(0, TAU)) / k ** 1.1 for k in range(1, 22))
    y = bp(y, 300, 5000, 2) * (1 + 0.25 * np.sin(phase(f * 0.5)))
    a = np.clip(0.45 + 0.55 * smooth_noise(n, r, 0.6), 0.05, 1.0) ** 1.5 if fly_in is None else fly_in
    pp = np.clip(smooth_noise(n, r, 0.35) * 1.1, -1, 1)
    th = (pp + 1) * np.pi / 4
    return np.stack([y * a * np.cos(th), y * a * np.sin(th)])


def squeak(r, f0=950, d=0.18):
    """rubbery cheek-puff squeak: fast up-glide with vibrato"""
    n = ns(d)
    t = np.arange(n) / SR
    f = f0 * (1 + 0.8 * (t / d) ** 0.7) * (1 + 0.03 * np.sin(TAU * 26 * t))
    ph = phase(f)
    y = np.sin(ph) + 0.35 * np.sin(2 * ph) + 0.12 * np.sin(3 * ph)
    y *= np.sin(np.pi * t / d) ** 0.8 * (1 + 0.3 * np.sin(TAU * 45 * t))
    return fades(y, 0.004, 0.02)


def sproing(r, f0=200.0, d=0.9):
    """cartoon spring 'boiinnng' (shock): metallic twang with a fast wobble that settles"""
    t = tt(d)
    f = f0 * (1 + 0.35 * (1 - np.exp(-t / 0.04))) * (1 + 0.14 * np.exp(-t / 0.35) * np.sin(TAU * 13 * t))
    ph = phase(f)
    y = sum(a * np.sin(k * ph + r.uniform(0, TAU)) for k, a in [(1, 1.0), (2, 0.55), (3, 0.35), (4, 0.18), (6, 0.08)])
    y = 0.6 * y + 0.5 * resbank(y, [(1100, 5, 0.5), (2300, 6, 0.3)])
    y *= np.exp(-t / 0.32) * np.clip(t / 0.004, 0, 1)
    tw = bp(r.standard_normal(len(t)), 1500, 7000, 1) * np.exp(-t / 0.004) * 0.6
    return fades(y + tw, 0.0, 0.1)


def door_bang(r):
    """heavy chamber door swung into the wall/stop: wood boom + latch rattle"""
    d = 0.9
    t = tt(d)
    y = modal(d, [(110, 1.0, 0.12), (240, 0.8, 0.08), (470, 0.5, 0.05), (830, 0.3, 0.03), (1500, 0.15, 0.015)], r, glide=0.03)
    y += lp(r.standard_normal(len(t)), 350, 2) * np.exp(-t / 0.05) * 1.6
    y += bp(r.standard_normal(len(t)), 600, 5000, 1) * np.exp(-t / 0.005) * 0.6
    G._place_mono(y, G.rattle(0.2, r, 40, np.exp(-np.linspace(0, 3, ns(0.2))), heavy=True) * 0.3, 0.01)
    return fades(y, 0.0005, 0.15)


def page_flip(r):
    d = 0.11
    t = tt(d)
    x = bp(r.standard_normal(len(t)), 1500, 8000, 1) * np.exp(-t / 0.025) * (1 - np.exp(-t / 0.003))
    x += lp(r.standard_normal(len(t)), 300, 2) * np.exp(-t / 0.012) * 0.6
    return fades(x, 0.001, 0.02)


def shovel(r):
    """navvy's shovel into gravel: scrape + stones + a small blade clink"""
    d = 0.4
    n = ns(d)
    t = np.arange(n) / SR
    sc = bp(r.standard_normal(n), 700, 5000, 2) * np.abs(smooth_noise(n, r, 45)) ** 1.5 * np.sin(np.pi * np.clip(t / 0.28, 0, 1))
    y = sc * 0.8
    G._place_mono(y, G.rattle(0.3, r, 70, np.exp(-np.linspace(0, 2.5, ns(0.3))), heavy=True) * 0.35, 0.18)
    G._place_mono(y, G.clink(r, r.uniform(1800, 2600), 0.1) * 0.35, 0.0)
    G._place_mono(y, lp(r.standard_normal(ns(0.1)), 250) * np.exp(-tt(0.1) / 0.02) * 0.6, 0.2)
    return fades(lp(y, 6000), 0.002, 0.05)


def pick(r):
    d = 0.35
    y = modal(d, [(r.uniform(1900, 2400), 1.0, 0.04), (r.uniform(4200, 5200), 0.4, 0.02)], r)
    y += lp(r.standard_normal(ns(d)), 500) * np.exp(-tt(d) / 0.01) * 0.8
    return fades(y, 0.0005, 0.05)


def record_scratch(r, d=0.42):
    """DJ record-scratch stop: two strokes (fwd, back) of a buzzy source + resonant noise, pitch following the hand"""
    n = ns(d)
    t = np.arange(n) / SR
    rate = np.interp(t, [0, 0.03, 0.09, 0.13, 0.16, 0.22, 0.3, 0.36, d], [0, 1.7, 1.2, 0.0, 0.0, 1.3, 0.9, 0.15, 0.0])
    f = 60 + 520 * rate
    ph = phase(f)
    tone = sum(np.sin(k * ph) / k for k in range(1, 14))
    nz = r.standard_normal(n)
    y = np.zeros(n)
    sl = n // 16
    for i in range(16):
        fc = 300 + 2400 * float(rate[min(n - 1, i * sl + sl // 2)])
        seg = reson(nz[i * sl:(i + 1) * sl + 64], fc, 3)[: sl]
        y[i * sl:i * sl + len(seg)] += seg
    y = (0.6 * tone + 0.8 * lp(y, 5000)) * rate ** 0.8
    return fades(y, 0.002, 0.02)


def germ_hi(r):
    """tiny squeaky germ 'hi': a breathy tick then a high tonal up-down chirp with a wobble (no speech)"""
    d = 0.24
    n = ns(d)
    t = np.arange(n) / SR
    f = 1500 * np.interp(t, [0, 0.07, 0.17, d], [1.0, 1.45, 1.35, 1.15]) * (1 + 0.025 * np.sin(TAU * 11 * t))
    ph = phase(f)
    y = (np.sin(ph) + 0.25 * np.sin(2 * ph)) * np.sin(np.pi * t / d) ** 0.7
    out = np.zeros(ns(0.4))
    G._place_mono(out, hp(r.standard_normal(ns(0.04)), 3000) * np.hanning(ns(0.04)) * 0.15, 0.0)
    G._place_mono(out, y, 0.03)
    G._place_mono(out, squeak(r, 1900, 0.09) * 0.3, 0.26)
    return fades(out, 0.002, 0.05)


def cheer(dur, r, people=22):
    """synthesized crowd cheer (abstract 'hurrah/hey' formant voices + applause), like audio_tpl/sfx.py _cheer"""
    n = ns(dur)
    t = np.arange(n) / SR
    out = np.zeros((2, n))
    for v in range(people):
        base = r.uniform(100, 150) if v % 3 else r.uniform(150, 210)
        scale = 1.0 if v % 3 else 1.1
        h = G.hurrah(r, base * r.uniform(0.97, 1.05), scale)
        place(out, pan(lp(h, 3800, 1) * r.uniform(0.35, 1.0), r.uniform(-0.9, 0.9)), r.uniform(0.0, dur * 0.45))
    env = np.interp(t, [0, 0.25, 0.6, dur * 0.7, dur], [0.0, 0.7, 1.0, 0.8, 0.0])
    out += G.applause(dur, r, 30, env) * 0.8
    return fades(out, 0.03, 0.3)


def bicker(dur, r):
    """two old MPs arguing across the floor: abstract formant babble (no words), call-and-response, low-passed"""
    n = ns(dur)
    out = np.zeros((2, n))
    for who, (base, sc, p) in enumerate([(105, 1.0, -0.55), (140, 1.05, 0.55)]):
        y = G.babble(dur, r, base, sc, rate=r.uniform(5.0, 6.0), active=0.75, fmax=3200)
        k = np.arange(n) / SR
        gate = (np.sin(TAU * 0.55 * k + (np.pi if who else 0.0)) > -0.25).astype(float)
        gate = lp(gate, 8, 1)
        out += pan(lp(y, 2600, 2) * gate, p)
    return fades(out, 0.2, 0.3)


def blat(r):
    """final button: a tiny rubbery 'pfft' (lip-buzz squelch, comic, not crude)"""
    d = 0.32
    n = ns(d)
    t = np.arange(n) / SR
    f = 95 * (1 + 0.25 * np.sin(TAU * 7 * t)) * np.interp(t, [0, d], [1.2, 0.85])
    ph = phase(f)
    y = sum(np.sin(k * ph + r.uniform(0, TAU)) / k ** 0.8 for k in range(1, 30))
    y = bp(y, 150, 3000, 1) * (1 + 0.5 * np.sign(np.sin(TAU * 38 * t)))
    y *= np.interp(t, [0, 0.015, 0.2, d], [0, 1, 0.7, 0])
    return fades(lp(y, 3000), 0.003, 0.03)


# =====================================================================================================================
def build_sfx(vref):
    """returns (beds, spots): continuous ambiences vs one-off events, both stereo at pre-duck level"""
    beds = np.zeros((2, N))
    spots = np.zeros((2, N))
    L = lambda naive: vref + naive + SFX_REL
    ir_room = make_ir(0.7, 61, pre=0.006, hf=1.4)
    ir_hall = make_ir(1.6, 62, pre=0.015, hf=1.3, early=[(0.013, 0.5, -0.3), (0.021, 0.4, 0.4)])
    ir_tunnel = make_ir(2.4, 63, pre=0.01, hf=1.1, early=[(0.009, 0.7, -0.5), (0.017, 0.6, 0.5), (0.031, 0.45, -0.2), (0.046, 0.35, 0.3)])
    sends = {"room": np.zeros((2, N)), "hall": np.zeros((2, N)), "tunnel": np.zeros((2, N))}

    def ev(x, f, naive, p=0.0, note="", name=None, send=None, wet=0.0, mode="momentary", centre=0.0, buf=None):
        buf = spots if buf is None else buf
        x = fades(x, 0.0006, 0.0)                    # no step at the onset (modal synths start at a random phase)
        x = pan(x, p) if np.ndim(x) == 1 else x
        y = norm_to(x, L(naive), mode)
        t0 = (T(f) if not isinstance(f, tuple) else f[1]) - centre
        place(buf, y, t0)
        if send:
            place(sends[send], y * wet, t0)
        if name:
            cue(f if not isinstance(f, tuple) else f[1] * FPS, name, note)
        return y

    def env(pts):
        return curve(N, [(T(f), g) for f, g in pts])

    def bed(x, a, b, naive, name, note, fin=6, fout=6, send=None, wet=0.0, shape_pts=None):
        """a full-length bed gated to frames a..b (fades in frames), normalised over its span"""
        x = st(x) if np.ndim(x) == 1 else x
        g = env([(0, 0), (a, 0), (a + fin, 1), (b - fout, 1), (b, 0), (FR["END"], 0)])
        if shape_pts:
            g = g * env(shape_pts)
        seg = slice(ns(T(a)), ns(T(b)))
        y = x * dbg(L(naive) - lufs((x * g)[:, seg]))
        beds[:] += y * g
        if send:
            sends[send][:] += y * g * wet
        cue(a, name, note)

    # ---------------- corridor f0-120: bleach tub sloshing, wringing drips, steam hiss
    r = rng(1)
    bed(G.water_bed(DUR, r, close=0.6, slosh_rate=1.1), 0, FR["CORRIDOR1"] + 4, -12, "bleach tub sloshing (corridor)",
        "sloshes, bubbles, drips; cut by the whip f122", fin=1, fout=4, send="room", wet=0.4)
    stm = hiss(DUR, r, [(0, 1.0), (DUR, 1.0)])
    bed(stm, 0, FR["CORRIDOR1"] + 4, -17, "steam hiss", "soft constant hiss off the hot tub", fin=1, fout=4)
    for k, f in enumerate(FR["WRING"]):
        ev(wring(r), f, -9, -0.35, "fabric squelch + trickle into the tub + drips", "curtain wringing #%d" % (k + 1), send="room", wet=0.4)

    # ---------------- whips (whoosh centred on the frame)
    for k, f in enumerate(FR["WHIPS"]):
        x, c = whip_whoosh(rng(200 + k), 0.36 if f not in (848, 1012) else 0.32, 1.0)
        ev(x, f, -2, 0.0, "0.32-0.36 s swish, peak on the frame", "WHIP whoosh f%d" % f, centre=c)

    # ---------------- aerial + street f122-238: light breeze, privy, flush
    r = rng(2)
    brz = G.breeze(DUR, r, 1.0, 0.25, 800)
    bed(brz, FR["WHIPS"][0], FR["DIVE0"] + 6, -18, "breeze over London (aerial + street)", "light; under the fly-in and the street", fin=3, fout=8)
    dc = G.creak(0.3, r, 70, 140, G.WOOD, [(0, 0), (0.15, 1), (0.8, 0.7), (1, 0)], rough=0.15, scale=1.2)
    G._place_mono(dc, fades(G.clink(r, 1600, 0.1), 0.0008, 0.01) * 0.3, 0.004)
    ev(dc, FR["PRIVY"], -10, 0.25, "door snaps open (snap 198-206)", "privy door creak + latch")
    ev(widen(toilet_flush(r), r, 9, 0.7), FR["FLUSH"] - 6, -5, 0.15, "chain clank, rushing gush 205-215, gurgles into the dive", "toilet FLUSH")
    ev(pipe_dive(r, T(FR["DIVE1"] - FR["DIVE0"]) + 0.3), FR["DIVE0"], -4, 0.0,
       "long gurgling tube whoosh + sludge glops along the drain", "pipe dive gurgle-whoosh f%d-%d" % (FR["DIVE0"], FR["DIVE1"]))
    ev(splash(r, 0.6, 1.0), FR["OUTFALL"], -7, 0.0, "out of the outfall", "outfall splash")

    # ---------------- river f288-640: lapping, boat creaks, cooking bubbles, blorps, flies
    r = rng(3)
    bed(lapping(DUR, r, 1.0, 1.0), FR["RIVER"] - 4, FR["CHAMBER"] + 6, -16, "river lapping", "under the boatman and the stinking river",
        fin=8, fout=12, shape_pts=[(0, 1), (FR["FLIES0"], 1), (FR["RUSH0"], 0.6), (FR["END"], 0.6)])
    tm = T(FR["RIVER"]) + 0.3
    while tm < T(FR["FLIES0"]) - 0.3:
        ev(G.creak(r.uniform(0.25, 0.4), r, 60, 110, G.WOOD, rough=0.15, scale=r.uniform(1.0, 1.3)), (None, tm), -15, -0.3)
        tm += r.uniform(1.6, 2.2)
    cue(FR["RIVER"] + 9, "boat timber creaks", "every ~2 s while the boatman cooks")
    b_env = env([(0, 0), (FR["BUBBLE0"], 0.0), (FR["BUBBLE0"] + 4, 0.15), (394, 0.7), (FR["POOP"], 1.0), (FR["FLIES0"], 0.8),
                 (FR["WHIPS"][1], 0.7), (FR["WHIPS"][2], 0.45), (FR["RUSH0"], 0.3), (FR["CHAMBER"] + 6, 0), (FR["END"], 0)])
    gb = gloop_bed(DUR, r, 14, b_env, 0.8)
    gb += G.bubbles(DUR, r, 45, 200, 1400, (0.01, 0.04), env=b_env) * 0.6
    gb = widen(gb * b_env, r, 13, 1.0)
    bed(gb, FR["BUBBLE0"], FR["CHAMBER"] + 6, -12, "river cooking: bubbling sludge, growing from f360",
        "thick glops + bubbles, peak on 'Poop soup' f409, then simmering under the wide shots", fin=2, fout=6)
    for k, f in enumerate(FR["BLORPS"]):
        big = 1.0 if f == FR["POOP"] else 0.7
        x, pre = blorp(rng(300 + k), big)
        ev(x, f, -1 if f == FR["POOP"] else -6, [-0.3, 0.1, 0.35, -0.1][k],
           "pop lands on the frame" + ("; kick on 'Poop'" if f == FR["POOP"] else ""), "big wet BLORP pop", centre=pre)
    ev(hurk(rng(310), 110, 1.0), FR["RETCH"], -6, 0.2, "synthesized 'hurk' + gulp (no words)", "boatman retch + gulp")
    fl = np.zeros((2, N))
    for k in range(3):
        rr = rng(320 + k)
        a, b = ns(T(FR["FLIES0"])), ns(T(FR["FLIES1"]))
        fl[:, a:b] += fly_buzz((b - a) / SR, rr, [205, 228, 186][k]) * [1.0, 0.7, 0.5][k]
    bed(fl, FR["FLIES0"], FR["FLIES1"], -19, "flies buzzing over the stinking river", "3 flies, wandering pan, faint", fin=12, fout=10)
    # fish leap
    r = rng(4)
    ev(splash(r, 0.55, 1.0), FR["FISH_UP"], -5, 0.1, "fish leaps out", "fish splash (out)")
    ev(boing(r), FR["FISH_UP"] + 5, -8, 0.1, "suction thwock + spring wobble at the top of the leap", "cartoon boing")
    ev(squeak(r, 900, 0.2), FR["FISH_PUFF"], -9, 0.15, "rubbery up-squeak as the cheeks puff", "cheek-puff squeak")
    ev(splash(r, 0.5, 0.8), FR["FISH_DOWN"], -8, 0.05, "plop back in", "fish splash (back in)")
    # rush at the window
    x = G.whoosh(T(FR["RUSH1"] - FR["RUSH0"]) + 0.2, r, peak=T(FR["RUSH1"] - FR["RUSH0"]) * 0.8, f_lo=250, f_hi=2600, width=0.8, tail=0.15, air=0.2)
    ev(widen(x, r, 11, 0.9), FR["RUSH0"], -5, 0.0, "builds to the window, peaks just before the dissolve", "rush whoosh f%d-%d" % (FR["RUSH0"], FR["RUSH1"]))

    # ---------------- chamber f640-1072
    r = rng(5)
    rt = room_tone(N, r, 380)
    bed(rt, FR["CHAMBER"], FR["TUNNEL0"], -24, "chamber room tone", "quiet stone-hall air", fin=10, fout=3)
    for k in range(7):
        rr = rng(500 + k)
        ev(lp(hurk(rr, rr.uniform(95, 160), None, gulp=k % 2 == 0), 3000), (None, T(FR["GAG0"]) + k * 0.1 + rr.uniform(0, 0.08)), -10 - 2 * (k % 3),
           rr.uniform(-0.85, 0.85), send="hall", wet=0.5)
    cue(FR["GAG0"], "gagging MPs: 7 comic 'hurk' gulps (synthesized)", "f%d-%d, spread across the benches" % (FR["GAG0"], FR["GAG1"]))
    # hurried footsteps + door
    st_ = np.zeros((2, N))
    for man, (ph0, p0, p1) in enumerate([(0.0, -0.5, 0.6), (0.07, -0.7, 0.4)]):
        tm = T(FR["RUN0"]) + ph0
        while tm < T(FR["RUN1"]) - 0.05:
            u = (tm - T(FR["RUN0"])) / T(FR["RUN1"] - FR["RUN0"])
            place(st_, pan(fades(G.stroll_step(r, 0.3), 0.0006, 0.01) * r.uniform(0.6, 1.0), p0 + (p1 - p0) * u), tm)
            tm += 0.15 * r.uniform(0.95, 1.05)
    ev(st_, (None, 0.0), -9, send="hall", wet=0.35)
    cue(FR["RUN0"], "hurried footsteps (2 MPs, ~6.5 steps/s)", "panning across with the run to the doors")
    dcr = G.creak(0.32, r, 60, 130, G.TIMBER, [(0, 0), (0.1, 1), (0.8, 0.9), (1, 0)], rough=0.2, scale=1.3)
    ev(dcr, FR["DOOR"], -8, 0.5, "door snaps open 738-748", "big door creak", send="hall", wet=0.4)
    ev(door_bang(r), FR["DOOR_BANG"], -3, 0.55, "door slams into the wall", "door BANG", send="hall", wet=0.6)
    # panic kick (with the music sting)
    th = np.exp(-tt(0.5) / 0.09) * np.sin(phase(65 * (1 + 0.5 * np.exp(-tt(0.5) / 0.015)))) * 1.0
    th = th + G.whoosh(0.5, r, peak=0.04, f_lo=600, f_hi=3000, width=0.8, tail=0.1, air=0.3) * 0.5
    ev(th, FR["MURDER"], -7, 0.0, "low thump + air on the panic kick ('murder')", "panic hit")
    ev(bicker(T(FR["ARGUE1"] - FR["ARGUE0"]) + 0.3, r), FR["ARGUE0"], -10, 0.0,
       "two formant 'voices', call-and-response, low-passed 2.6 kHz (no words)", "bickering murmur f%d-%d" % (FR["ARGUE0"], FR["ARGUE1"]),
       send="hall", wet=0.4, mode="integrated")
    n_fl = 0
    tm = T(FR["CAL0"])
    while tm < T(FR["CAL1"]):
        u = (tm - T(FR["CAL0"])) / T(FR["CAL1"] - FR["CAL0"])
        ev(page_flip(r), (None, tm), -12, r.uniform(-0.3, 0.3))
        tm += 0.075 - 0.03 * u
        n_fl += 1
    cue(FR["CAL0"], "calendar pages flipping fast", "%d flips f%d-%d, accelerating" % (n_fl, FR["CAL0"], FR["CAL1"]))
    ev(gavel(r) * 1.0 + np.pad(door_bang(r)[: ns(0.6)] * 0.5, (0, 0)), FR["GAVEL"], 0, 0.0, "kick 0.09: gavel crack + desk boom",
       "GAVEL BANG", send="hall", wet=0.8)

    # ---------------- works / tunnel f1072-1190
    r = rng(6)
    n = N
    tun = lp(colored(n, r, 1.6), 220, 2) * (0.8 + 0.2 * smooth_noise(n, r, 0.5))
    tun = widen(tun, r, 17, 1.0) + widen(G.bubbles(DUR, r, 1.5, 1500, 3500, (0.004, 0.012), rise=(10, 30)) * 1.5, r, 7, 1.0)
    bed(tun, FR["TUNNEL0"], FR["TUNNEL1"] + 4, -15, "tunnel ambience", "low brick-tunnel rumble + water drips", fin=2, fout=8,
        send="tunnel", wet=0.6)
    tm, k = T(FR["TUNNEL0"]) + 0.25, 0
    while tm < T(FR["TUNNEL1"]) - 0.3:
        ev(shovel(r) if k % 3 else pick(r), (None, tm), -12 - 3 * (k % 2), r.uniform(-0.8, 0.8), send="tunnel", wet=0.7)
        tm += r.uniform(0.3, 0.5)
        k += 1
    cue(FR["TUNNEL0"] + 8, "navvies digging: shovels into gravel + pick strikes", "%d hits, wet tunnel reverb" % k)
    x = G.whoosh(T(FR["FLY1"] - FR["FLY0"]), r, peak=T(FR["FLY1"] - FR["FLY0"]) * 0.5, f_lo=200, f_hi=1500, width=0.9,
                 tail=0.5, air=0.12)
    ev(widen(x, r, 15, 1.0), FR["FLY0"], -6, 0.0, "slow wide whoosh down the tunnel", "tunnel fly-through whoosh", send="tunnel", wet=0.5)

    # ---------------- clean embankment f1190-1318: birds + happy breeze, twist stop
    r = rng(7)
    birds = pan(G.bird_chirps(DUR, r, 0.9, "sparrow") * 0.5, -0.5) + pan(G.bird_chirps(DUR, r, 0.5, "blackbird") * 0.6, 0.55)
    bed(birds, FR["CLEAN"], FR["SHOCK"], -13, "birds (sparrows + blackbird)", "clean river and embankment; dips on the twist f%d" % FR["TWIST"],
        fin=10, fout=6, shape_pts=[(0, 1), (FR["TWIST"], 1), (FR["TWIST"] + 3, 0.3), (FR["END"], 0.3)])
    bed(G.breeze(DUR, r, 1.0, 0.3, 1100) + 0.5 * lapping(DUR, r, 0.6, 0.6), FR["CLEAN"], FR["SHOCK"], -17, "happy breeze + gentle lapping",
        "", fin=10, fout=6, shape_pts=[(0, 1), (FR["TWIST"], 1), (FR["TWIST"] + 3, 0.4), (FR["END"], 0.4)])
    ev(record_scratch(r), FR["TWIST"], -4, 0.0, "the music stops on it", "RECORD SCRATCH stop (twist)")
    ev(sproing(r, 210, 0.9), FR["SHOCK"], -4, 0.0, "kick 0.05: his face drops", "shocked BOING")

    # ---------------- glass, House, last shot
    r = rng(8)
    ev(G.clink(r, 3300, 0.4, 0.6) * 0.4 + np.pad(G.clink(r, 4400, 0.3), (0, ns(0.1))), FR["GLASS"] + 2, -14, 0.1,
       "tiny glass ting as we land on the glass", "glass ting")
    ev(germ_hi(r), FR["GERM"], -10, 0.15, "tonal up-down chirp + wobble (no speech) as the germ waves", "germ 'hi' squeak")
    rt2 = room_tone(N, r, 380)
    bed(rt2, FR["HOUSE"], FR["END"], -24, "chamber room tone (House)", "", fin=3, fout=12)
    ev(cheer(T(FR["CHEER1"] - FR["CHEER0"]) + 0.8, r), FR["CHEER0"], -7, 0.0, "abstract formant hurrahs + applause, hall",
       "crowd CHEER f%d-%d" % (FR["CHEER0"], FR["CHEER1"]), send="hall", wet=0.5, mode="integrated")
    fz = fly_buzz(1.2, rng(330), 220, np.interp(tt(1.2), [0, 0.3, 0.8, 1.2], [0, 1, 0.6, 0]))
    ev(fz, FR["BUTTON"] - 18, -13, note="one fly buzzes past the hanky", name="fly zips past (button)")
    ev(blat(r), FR["BUTTON"], -7, 0.0, "tiny rubbery 'pfft' squelch on 'stank'", "final comic button")
    ev(fly_buzz(1.0, rng(331), 240, np.interp(tt(1.0), [0, 0.25, 0.7, 1.0], [0, 1, 0.7, 0])), FR["REGAG"] - 22, -14, note="a fly drifts back in", name="fly returns (ending beat)")
    ev(hurk(rng(332), 120, 1.0), FR["REGAG"] + 2, -6, 0.0, "synthesized 'hurk' + gulp (no words): the smell gets him again", "callback gag (ending beat)")

    wet = (convolve_st(sends["room"], ir_room) * 0.45 + convolve_st(sends["hall"], ir_hall) * 0.5
           + convolve_st(sends["tunnel"], ir_tunnel) * 0.6)
    # reverb returns ride with the spots (most sends are events)
    return beds, spots + wet


# =====================================================================================================================
# MUSIC (original): bouncy mischievous Victorian comic bed, 120 bpm - pizzicato strings, tuba oom-pah, staccato bassoon,
# woodblock; stings on the gags; drops out on the twist; tiny button on "stank".
# =====================================================================================================================
E8 = 0.25                          # eighth note at 120 bpm
BAR = 8 * E8
THEME = [  # (eighth, note) - own tune, F major, staccato with mischievous rests
    [(0, "C5"), (1, "A4"), (2, "F4"), (4, "G4"), (5, "A4"), (6, "Bb4")],
    [(0, "C5"), (2, "C5"), (3, "D5"), (4, "C5"), (6, "A4")],
    [(0, "Bb4"), (1, "G4"), (2, "E4"), (4, "F4"), (5, "G4"), (6, "A4")],
    [(0, "G4"), (2, "C4"), (4, "E4"), (5, "F4"), (6, "G4")],
    [(0, "C5"), (1, "A4"), (2, "F4"), (4, "G4"), (5, "A4"), (6, "Bb4")],
    [(0, "C5"), (2, "F5"), (3, "E5"), (4, "D5"), (5, "C5"), (6, "Bb4")],
    [(0, "A4"), (1, "C5"), (2, "G4"), (3, "Bb4"), (4, "E4"), (6, "G4")],
    [(0, "F4"), (2, "C4"), (4, "F4")],
]
THEME_CH = ["F", "F", "C7", "C7", "F", "Bb", "C7", "F"]
MINOR = [  # D minor tiptoe
    [(0, "D4"), (2, "F4"), (3, "E4"), (4, "D4"), (6, "A3")],
    [(0, "Bb3"), (2, "D4"), (3, "C#4"), (4, "D4"), (6, "E4")],
    [(0, "F4"), (1, "E4"), (2, "D4"), (3, "C#4"), (4, "D4"), (6, "A3")],
    [(0, "E4"), (2, "C#4"), (4, "A3")],
]
MINOR_CH = ["Dm", "Gm", "Dm", "A7"]
CH = {"F": ("F2", "C3", ["A3", "C4", "F4"]), "C7": ("C3", "G2", ["Bb3", "C4", "E4"]), "Bb": ("Bb2", "F2", ["Bb3", "D4", "F4"]),
      "Dm": ("D3", "A2", ["A3", "D4", "F4"]), "Gm": ("G2", "D3", ["G3", "Bb3", "D4"]), "A7": ("A2", "E3", ["G3", "C#4", "E4"])}


def woodblock(r, hi=True, vel=0.5):
    f0 = 1150 if hi else 820
    y = modal(0.12, [(f0, 1.0, 0.018), (f0 * 2.7, 0.3, 0.008)], r)
    y += bp(r.standard_normal(ns(0.12)), 800, 4000, 1) * np.exp(-tt(0.12) / 0.002) * 0.3
    return fades(y * vel, 0.0, 0.02)


def build_music():
    out = np.zeros((2, N + ns(3)))
    r = rng(11)

    def put(x, t, p=0.0, g=1.0):
        if t < 0 or t >= DUR:
            return
        place(out, pan(x, p) if np.ndim(x) == 1 else x, t, g)

    def pz(n_, t, vel=0.45, p=0.15, d=0.45, bright=0.55):
        put(I.pluck(Fq(n_), vel, r, d, bright), t, p)

    def bsn(n_, t, d=0.16, vel=0.4, p=-0.25, scoop=-15, vib=0):
        put(reed(Fq(n_), d, vel, r, "bsn", vib=vib, scoop=scoop), t, p)

    def tuba(n_, t, d=0.2, vel=0.5, p=-0.1, fall=0.0):
        put(I.brass(Fq(n_), d, vel, r, kind="tuba", scoop=-15, fall=fall), t, p)

    def theme(t0, t1, bars, chords, start=0, mel=True, oom=True, wood=True, bsn_dbl=False, tuba_bass=True, glock=False, skip=(),
              vel=0.45, snare=False, thin=1e9):
        b = 0
        while t0 + b * BAR < t1 - 0.05:
            bi = (start + b) % len(bars)
            tb = t0 + b * BAR
            bass1, bass2, chord = CH[chords[bi]]
            for q in range(4):                         # oom-pah: bass on 1 & 3, pizz chord on 2 & 4
                tq = tb + q * 2 * E8
                if tq >= t1 or any(a <= tq < c for a, c in skip):
                    continue
                if q % 2 == 0 and oom:
                    bn = bass1 if q == 0 else bass2
                    if tuba_bass and tq < thin:
                        tuba(bn, tq, 0.16, 0.45 if q == 0 else 0.38)
                    pz(bn, tq, 0.5, -0.2, 0.5, 0.4)
                elif oom:
                    for n_ in chord:
                        pz(n_, tq, 0.18, -0.05, 0.25, 0.5)
                if wood and q % 2 == 1 and tq < thin:
                    put(woodblock(r, q == 1, 0.22), tq + 0.002, 0.45)
                if snare and q % 2 == 1 and tq < thin:
                    put(I.snare(0.18, r, 0.2, 1.1, 0.7), tq, 0.2)
            if mel:
                for pos, n_ in bars[bi]:
                    tn = tb + pos * E8
                    if tn >= t1 or any(a <= tn < c for a, c in skip):
                        continue
                    pz(n_, tn, vel * (0.8 if tn >= thin else 1.0), 0.2, 0.4, 0.65)
                    if bsn_dbl:
                        bsn(n_[:-1] + str(int(n_[-1]) - 1), tn, 0.14, 0.32, -0.25)
                    if glock:
                        put(I.glock(Fq(n_) * 2, 0.16, r, 0.8), tn, 0.35)
            b += 1

    def cut(t, fade=0.02):
        k = ns(t)
        out[:, k - ns(fade):k] *= np.linspace(1, 0, ns(fade))[None, :]
        out[:, k:] = 0.0

    # ---- corridor intro f0-122 (pizz only, tiptoeing)
    theme(0.0, 4.0, THEME, THEME_CH, 0, mel=True, oom=True, wood=False, tuba_bass=False, vel=0.38)
    mcue(0, "intro: tiptoeing pizzicato theme (F major, 120 bpm), strings only")
    # ---- London / toilet / river f122-409 (full: tuba oom-pah + woodblock)
    theme(4.0, 13.55, THEME, THEME_CH, 2)
    mcue(FR["WHIPS"][0], "full bed: tuba oom-pah + pizz melody + woodblock tick-tock")
    # Poop soup sting (kick 409): tuba + bassoon 'bwaaah' falling, wobbly
    tP = T(FR["POOP"])
    tuba("F2", tP, 0.55, 0.7, 0.0, fall=-2.0)
    put(reed(Fq("C3"), 0.55, 0.5, r, "bsn", vib=40, scoop=-60), tP, 0.1)
    put(reed(Fq("Gb3"), 0.55, 0.35, r, "bsn", vib=40, scoop=-60), tP + 0.02, -0.1)
    put(I.cymbal(0.12, r, 1.0, 0.6), tP, 0.3)
    mcue(FR["POOP"], "'Poop soup!' sting: wobbly tuba + bassoon 'bwaah' falling (tritone), soft cymbal")
    # ---- stinking river f434-640: theme with the bassoon doubling (smellier), rests on the fish leap
    theme(14.0, 20.0, THEME, THEME_CH, 0, bsn_dbl=True, skip=[(T(FR["FISH_UP"]) - 0.05, T(FR["FISH_DOWN"]))])
    for j, n_ in enumerate(["C5", "E5", "G5", "C6"]):              # pizz run up with the fish
        pz(n_, T(FR["FISH_UP"]) + j * 0.06, 0.3, 0.3, 0.3, 0.7)
    pz("C4", T(FR["FISH_DOWN"]), 0.4, 0.3, 0.3)
    mcue(434, "bassoon doubles the tune an octave down (the stink)")
    mcue(FR["FISH_UP"], "rest + quick pizz run up for the fish leap; plunk on the splash")
    # ---- Parliament + chamber f640-918: pompous tuba melody variant; rests around the doctor's 'ahem'
    theme(20.0, 30.55, THEME, THEME_CH, 3, skip=[(T(FR["AHEM"]) - 0.35, T(FR["AHEM"]) + 0.65)], snare=False)
    for (pos, n_) in [(0, "C3"), (2, "C3"), (4, "F3")]:
        tuba(n_, T(FR["GAG0"]) + pos * E8, 0.2, 0.45, 0.0)
    tA = T(FR["AHEM"])
    put(reed(Fq("G3"), 0.08, 0.45, r, "bsn", vib=0, scoop=-30), tA, 0.0)
    put(reed(Fq("D4"), 0.32, 0.5, r, "bsn", vib=20, scoop=-80), tA + 0.13, 0.0)
    put(I.pluck(Fq("G3"), 0.3, r, 0.4), tA + 0.5, -0.1)
    mcue(FR["CHAMBER"], "theme continues through the chamber; tuba 'oom-oom-pah' on the gagging")
    mcue(FR["AHEM"], "doctor's smug 'a-HEM': bassoon grace G3 -> scooped D4, pizz tick (no words)")
    cut(T(FR["MURDER"]) - 0.02, 0.06)
    # ---- panic sting (murder f918, kick)
    tM = T(FR["MURDER"])
    k = 0
    while k * 0.06 < 0.75:
        for n_ in ["D4", "Eb4", "A4"]:
            put(spic(Fq(n_), 0.32 * (1 - k * 0.06 / 0.9), r, 0.08), tM + k * 0.06, 0.25 if k % 2 else -0.25)
        k += 1
    for n_ in ["D3", "Ab3", "D4"]:
        put(I.brass(Fq(n_), 0.35, 0.55, r, kind="stab"), tM, 0.0)
    put(I.timpani(Fq("A2"), 0.6, r, 1.2), tM)
    mcue(FR["MURDER"], "PANIC sting on 'murder': tremolo string cluster + brass stab (tritone) + timpani")
    # ---- bickering f936-1012: D minor call-and-response, bassoon vs high pizz
    t0 = T(FR["ARGUE0"]) - 0.05
    for b_ in range(4):
        tb = t0 + b_ * BAR * 0.5
        bars = MINOR[b_ % 4]
        for pos, n_ in bars:
            tn = tb + pos * E8 * 0.5
            if tn >= T(FR["WHIPS"][4]) - 0.05:
                continue
            if b_ % 2 == 0:
                bsn(n_[:-1] + str(int(n_[-1]) - 1), tn, 0.1, 0.4, -0.35)
            else:
                pz(n_[:-1] + str(int(n_[-1]) + 1), tn, 0.35, 0.4, 0.3, 0.7)
        bass1, bass2, chord = CH[MINOR_CH[b_ % 4]]
        pz(bass1, tb, 0.45, -0.15, 0.4, 0.4)
        pz(bass2, tb + 2 * E8, 0.4, -0.15, 0.4, 0.4)
    mcue(FR["ARGUE0"], "bickering: D minor call-and-response in double time, staccato bassoon vs high pizz")
    # ---- "Now? Eighteen days." calendar run to the gavel: accelerating pizz scale + snare roll
    tR0, tG = T(FR["CAL0"]) - 0.3, T(FR["GAVEL"])
    scale = ["C4", "D4", "E4", "F4", "G4", "A4", "Bb4", "C5", "D5", "E5", "F5", "G5", "A5"]
    tm, j = tR0, 0
    while tm < tG - 0.08:
        u = (tm - tR0) / (tG - tR0)
        pz(scale[min(j, len(scale) - 1)], tm, 0.3 + 0.15 * u, 0.25, 0.25, 0.7)
        tm += 0.13 - 0.05 * u
        j += 1
    for s_ in I.snare_roll(tR0 + 0.2, tG - 0.03, 0.05, 0.22, r, rate=22):
        put(I.snare(s_[1], r, 0.2, 1.1, 0.8, buzz=True), s_[0], 0.2)
    # gavel stop-time hit
    tuba("F2", tG, 0.3, 0.7)
    for n_ in ["F3", "A3", "C4", "F4"]:
        pz(n_, tG, 0.45, 0.0, 0.5, 0.6)
    put(I.timpani(Fq("C3"), 0.6, r, 1.0), tG)
    mcue(FR["CAL0"] - 9, "calendar: accelerating pizz scale + snare buzz roll up to the gavel")
    mcue(FR["GAVEL"], "stop-time hit with the gavel: tuba + pizz F chord + timpani, then a beat of rest")
    # ---- works / tunnel / clean river f1072-1291: bright 'progress' march (snare ticks), fanfare for Bazalgette
    tW = T(FR["WHIPS"][5]) - 0.07
    tB = T(FR["BAZ"])
    theme(tW, 42.98, THEME, THEME_CH, 0, snare=True, skip=[(tB - 0.05, tB + 1.0)])
    fan = [(0.0, 0.11, "C4"), (0.14, 0.11, "C4"), (0.28, 0.11, "F4"), (0.42, 0.5, "A4")]
    for dt, d, n_ in fan:
        put(I.brass(Fq(n_), d, 0.5, r, kind="horn", scoop=-10), tB + dt, 0.1)
        put(I.brass(Fq(n_) * 0.75 if n_ == "A4" else Fq(n_) / 2 * 1.5, d, 0.3, r, kind="horn", scoop=-10), tB + dt, -0.1)
    tuba("F2", tB + 0.42, 0.45, 0.55)
    put(I.cymbal(0.1, r, 1.2, 0.6), tB + 0.42, 0.3)
    theme(tW + 2 * BAR, 42.98, THEME, THEME_CH, 2, mel=True, oom=False, wood=False, glock=True, vel=0.0)
    cut(42.98, 0.03)
    mcue(FR["WHIPS"][5], "works: the theme as a bright little march (snare ticks)")
    mcue(FR["BAZ"], "brass fanfare for 'Bazalgette' (horns C-C-F-A + tuba, cymbal tap)")
    mcue(FR["CLEAN"], "clean river: glockenspiel sparkle doubles the tune")
    mcue(FR["TWIST"] - 1, "music DROPS OUT on the record scratch (twist)")
    # ---- twist sting + return
    tT = T(FR["TWIST"])
    for dt, ns_ in [(0.42, ["A2", "A3"]), (0.62, ["D2", "D3"])]:
        for n_ in ns_:
            pz(n_, tT + dt, 0.5, 0.0, 0.6, 0.45)
        bsn(ns_[1], tT + dt, 0.12, 0.4, 0.0)
    mcue(FR["TWIST"] + 13, "tiny twist sting: pizz + bassoon 'dun... DUN' (A -> D)")
    tS = T(FR["SHOCK"]) + 0.3
    theme(tS, T(FR["HOUSE"]) - 0.05, MINOR, MINOR_CH, 0, wood=False, tuba_bass=False, bsn_dbl=True, vel=0.38)
    mcue(FR["SHOCK"] + 9, "music back: sneaky D minor tiptoe (pizz + bassoon) for 'smells never caused cholera'")
    # ---- House cheers f1392-1470: theme returns, full
    tH = T(FR["HOUSE"]) - 0.05
    theme(tH, T(FR["STANK"]) - 0.1, THEME, THEME_CH, 4, snare=True, thin=T(FR["LAST"]))
    put(I.cymbal(0.12, r, 1.5, 0.7), T(FR["CHEER0"]), 0.3)
    mcue(FR["HOUSE"], "F major theme returns, full, for 'saved London anyway' + the cheer")
    # ---- last shot: thin pizz, then the button on "stank"
    tK = T(FR["STANK"]) + 0.02
    cut(tK - 0.01, 0.03)
    tuba("C3", tK - 0.0, 0.1, 0.5)
    pz("C4", tK, 0.4, 0.0, 0.3)
    tuba("F2", tK + 0.25, 0.22, 0.65)
    for n_ in ["F3", "A3", "C4", "F4"]:
        pz(n_, tK + 0.25, 0.42, 0.0, 0.6, 0.55)
    bsn("F3", tK + 0.25, 0.14, 0.4, 0.0)
    put(woodblock(r, True, 0.35), tK + 0.25, 0.3)
    mcue(FR["LAST"] + 6, "thins to pizz for 'By accident. Because it...'")
    mcue(FR["STANK"], "tiny button on 'stank': 'dun-DUN' (C -> F, tuba + pizz chord + bassoon + woodblock), no outro")

    out = out[:, :N]
    out = hp(out, MUSIC_HP, 4)
    out = peq(out, 300, -2.0, 0.8)
    out = out + 0.22 * convolve_st(out, make_ir(1.4, 3, pre=0.015, hf=1.4))
    return out


# =====================================================================================================================
# MIX
# =====================================================================================================================
SECTIONS = [("corridor f0-122", 0, 122), ("London/privy/dive f122-288", 122, 288), ("river/poop soup f288-434", 288, 434),
            ("stink/fish f434-545", 434, 545), ("Parliament f545-640", 545, 640), ("chamber gag/run f640-764", 640, 764),
            ("doctor/panic f764-936", 764, 936), ("argue/calendar/gavel f936-1072", 936, 1072), ("tunnel f1072-1190", 1072, 1190),
            ("clean river f1190-1291", 1190, 1291), ("twist f1291-1392", 1291, 1392), ("House cheers f1392-1470", 1392, 1470),
            ("last shot f1470-1576", 1470, 1576)]
ACTS = [("f0-640", 0, 640), ("f640-1072", 640, 1072), ("f1072-1576", 1072, 1576)]


def trim_curve(trims):
    c = np.zeros(N)
    for a, b, db in trims:
        c[ns(T(a)):ns(T(b))] = db
    return ndimage.uniform_filter1d(c, ns(0.3), mode="nearest")


def main():
    t_start = time.time()
    os.makedirs(OUT, exist_ok=True)
    words = speech_words()
    v, vstats = load_voice()
    vref = integrated(v)
    log(f"voice {vref:.2f} LUFS, TP {true_peak(v):.2f} dBTP; >6 kHz share {vstats['hf6_in'] * 100:.2f} % -> {vstats['hf6_out'] * 100:.2f} %, "
        f">10 kHz {vstats['hf10_in'] * 100:.3f} % -> {vstats['hf10_out'] * 100:.3f} %; comp GR median {vstats['comp_gr_med']:.1f} dB "
        f"(max {vstats['comp_gr_max']:.1f}); de-ess max {vstats['deess_max']:.1f} dB")
    sp = speech_env(words)
    log("music ...")
    m = build_music()
    log("sfx ...")
    b, s = build_sfx(vref)
    m = m * dbg(DUCK_MUSIC * sp)[None, :]
    m *= dbg(vref + MUSIC_REL - lufs(m))
    b = b * dbg(DUCK_SFX * sp)[None, :]
    s = s * dbg(DUCK_SPOT * sp)[None, :]
    log("voice pocket ...")
    m, b, s = pocket(m, sp), pocket(b, sp), pocket(s, sp)
    for it in range(3):
        gr = auto_ride(v, m + b, words, BED_MARGIN, BED_RIDE_MAX)
        m, b = m * gr[None, :], b * gr[None, :]
        log(f"bed ride pass {it + 1}: max {20 * np.log10(gr.min()):.1f} dB, active {(gr < dbg(-0.5)).mean() * 100:.1f} %")
    for it in range(2):
        gr = auto_ride(v, s, words, SPOT_MARGIN, SPOT_RIDE_MAX)
        s = s * gr[None, :]
        log(f"spot ride pass {it + 1}: max {20 * np.log10(gr.min()):.1f} dB, active {(gr < dbg(-0.5)).mean() * 100:.1f} %")
    endf = curve(N, [(0, 1), (DUR - 0.6, 1), (DUR - 0.03, 0), (DUR, 0)])
    endf = 0.5 - 0.5 * np.cos(np.pi * endf)
    m, b, s = m * endf[None, :], b * endf[None, :], s * endf[None, :]
    sx = b + s
    mix0 = v + m + sx
    Gm = TARGET_LUFS - lufs(mix0)
    for it in range(6):
        y, g3 = limiter(mix0 * dbg(Gm), CEIL_DBTP)
        Lm = lufs(y)
        if abs(Lm - TARGET_LUFS) < 0.02:
            break
        Gm += TARGET_LUFS - Lm
    y = fades(y, 0.002, 0.02)
    assert y.shape == (2, N)
    gv, gm, gb, gs = v * dbg(Gm), m * dbg(Gm), b * dbg(Gm), s * dbg(Gm)
    gsx = gb + gs
    write_wav(os.path.join(OUT, "mix.wav"), y)
    for k, x in [("voice", gv), ("music", gm), ("sfx", gsx)]:
        write_wav(os.path.join(OUT, f"stem_{k}.wav"), x)
    os.makedirs(os.path.dirname(PUBLIC), exist_ok=True)
    shutil.copyfile(os.path.join(OUT, "mix.wav"), PUBLIC)
    log("wrote mix + stems, copied to public/stink/mix.wav")

    Iy, TP, LR = lufs(y), true_peak(y), lra(y)
    grdb = -20 * np.log10(g3)
    rows = []
    for name, a, b_ in SECTIONS:
        seg = slice(ns(T(a)), ns(T(b_)))
        rows.append(dict(name=name, v=lufs(gv[:, seg]), m=lufs(gm[:, seg]), beds=lufs(gb[:, seg]), spots=lufs(gs[:, seg]),
                         mg_music=margins(gv, gm, words, a, b_), mg_bed=margins(gv, gm + gb, words, a, b_),
                         mg_all=margins(gv, gm + gsx, words, a, b_)))
    allm = dict(music=margins(gv, gm, words, 0, FR["END"]), bed=margins(gv, gm + gb, words, 0, FR["END"]),
                all=margins(gv, gm + gsx, words, 0, FR["END"]))
    snr = [(name, voice_band_snr(gv, gm + gsx, words, a, b_)) for name, a, b_ in ACTS]
    ck = {k: clicks(x, k) for k, x in [("mix", y), ("voice", gv), ("music", gm), ("sfx", gsx)]}
    stats = dict(I=Iy, TP=TP, LRA=LR, Mmax=float(momentary(y).max()), Smax=float(short_term(y).max()), G=Gm, grmax=float(grdb.max()),
                 gr01=float((grdb > 0.1).mean() * 100), voice=lufs(gv), music=lufs(gm), sfx=lufs(gsx), dur=y.shape[1] / SR,
                 samples=int(y.shape[1]), edge=(float(np.abs(y[:, :10]).max()), float(np.abs(y[:, -10:]).max())),
                 music_rel=lufs(gm) - lufs(gv), music_hp_below80=band_db(gm, 20, 60) - band_db(gm, 200, 500))
    stats.update(vstats)
    log(f"I {Iy:.2f} LUFS  TP {TP:.2f} dBTP  LRA {LR:.1f}  GR max {stats['grmax']:.2f} dB ({stats['gr01']:.2f} % > 0.1 dB)  dur {stats['dur']:.4f} s")
    log(f"stems: voice {stats['voice']:.1f}  music {stats['music']:.1f} ({stats['music_rel']:+.1f} LU vs voice)  sfx {stats['sfx']:.1f}")
    fm = lambda mg: (f"med {mg[0]:5.1f} p10 {mg[1]:5.1f} min {mg[2]:5.1f}@{mg[3]:.2f}s" if mg else "(no speech)")
    for k_, mg in allm.items():
        log(f"WHOLE margin voice-{k_:<5}: {fm(mg)}")
    for r_ in rows:
        log(f"{r_['name']:<32} v {r_['v']:6.1f} m {r_['m']:6.1f} beds {r_['beds']:6.1f} spots {r_['spots']:6.1f} | music {fm(r_['mg_music'])} | "
            f"bed {fm(r_['mg_bed'])} | all {fm(r_['mg_all'])}")
    for name, x in snr:
        log(f"voice-band (1-4 kHz) SNR vs all non-voice, {name}: {x:.1f} dB")
    for k, c in ck.items():
        log(f"clicks {k}: {len(c)} {c[:12]}")
    write_cues(stats, rows, allm, snr, ck)
    log(f"done in {time.time() - t_start:.0f} s")


def write_cues(st_, rows, allm, snr, ck):
    L = []
    w = L.append
    fm = lambda mg: (f"median {mg[0]:.1f} / p10 {mg[1]:.1f} / min {mg[2]:.1f} @ {mg[3]:.2f}s" if mg else "-")
    w("THE SMELL THAT SAVED LONDON - sound cue list (built by audio/stink_sound.py; all sound synthesized, voice = piper TTS)")
    w("=" * 110)
    w(f"mix.wav: 48 kHz stereo 24-bit, {st_['samples']} samples = {st_['dur']:.4f} s (= 1546 f / 30 fps)")
    w(f"Integrated {st_['I']:.2f} LUFS | true peak {st_['TP']:.2f} dBTP | LRA {st_['LRA']:.1f} LU | max momentary {st_['Mmax']:.1f} | "
      f"max short-term {st_['Smax']:.1f} | limiter max GR {st_['grmax']:.2f} dB")
    w(f"Stems (at mix gain, pre-limiter): voice {st_['voice']:.1f}, music {st_['music']:.1f} ({st_['music_rel']:+.1f} LU vs voice), sfx {st_['sfx']:.1f} LUFS")
    w(f"Voice: >6 kHz energy share {st_['hf6_in'] * 100:.2f} % -> {st_['hf6_out'] * 100:.2f} %, >10 kHz {st_['hf10_in'] * 100:.3f} % -> "
      f"{st_['hf10_out'] * 100:.3f} %; compression GR median {st_['comp_gr_med']:.1f} dB (max {st_['comp_gr_max']:.1f}); de-ess max {st_['deess_max']:.1f} dB")
    w(f"Music high-pass {MUSIC_HP:.0f} Hz (4th order): music 20-60 Hz band is {st_['music_hp_below80']:.1f} dB vs its 200-500 Hz band")
    w("")
    w("Voice-over-bed margins over spoken words (400 ms momentary voice minus bed):")
    for k, mg in allm.items():
        w(f"  whole film, voice vs {k:<6}: {fm(mg)}")
    w("")
    w(f"{'section':<32} {'voice':>6} {'music':>6} {'beds':>6} {'spots':>6} | margin vs music | margin vs music+ambience beds | vs everything")
    for r_ in rows:
        f_ = lambda x: "  -" if x <= -98 else f"{x:6.1f}"
        w(f"{r_['name']:<32} {f_(r_['v'])} {f_(r_['m'])} {f_(r_['beds'])} {f_(r_['spots'])} | {fm(r_['mg_music'])} | {fm(r_['mg_bed'])} | {fm(r_['mg_all'])}")
    for name, x in snr:
        w(f"voice 1-4 kHz over all non-voice 1-4 kHz while speaking, {name}: {x:.1f} dB")
    w("")
    w("Click scan (2nd-difference spikes > 10x local RMS and > 0.02 FS; intended hard attacks are listed too):")
    for k, c in ck.items():
        w(f"  {k}: {len(c)} " + (", ".join(f"{t}s/f{f}" for t, f in c[:30]) if c else "none"))
    w(f"  first/last 10 samples peak: {st_['edge'][0]:.5f} / {st_['edge'][1]:.5f}")
    w("")
    w("SFX CUES")
    w(f"{'#':>3} {'t (s)':>7} {'frame':>6}  event  --  note")
    for i, (f, n_, note) in enumerate(sorted(cues, key=lambda c: c[0])):
        w(f"{i + 1:>3} {T(f):7.2f} {round(f):>6}  {n_}" + (f"  --  {note}" if note else ""))
    w("")
    w("MUSIC CUES (original: pizzicato strings, tuba, bassoon, woodblock, snare, brass, glock; 120 bpm, F major / D minor)")
    for i, (f, txt) in enumerate(sorted(mcues)):
        w(f"{i + 1:>3} {T(f):7.2f} {round(f):>6}  {txt}")
    w("")
    w(f"Total: {len(cues)} SFX cues + {len(mcues)} music cues.")
    open(os.path.join(OUT, "cues.txt"), "w", encoding="utf-8").write("\n".join(L) + "\n")
    json.dump(dict(stats={k: (list(v) if isinstance(v, tuple) else v) for k, v in st_.items()},
                   sfx=[dict(frame=round(f), t=round(T(f), 3), event=n_, note=note) for f, n_, note in sorted(cues, key=lambda c: c[0])],
                   music=[dict(frame=round(f), t=round(T(f), 3), cue=txt) for f, txt in sorted(mcues)]),
              open(os.path.join(OUT, "cues.json"), "w"), indent=1)


if __name__ == "__main__":
    main()
