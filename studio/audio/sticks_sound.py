# Sound for "The Sticks That Burned Parliament" (16 Oct 1834; 1572 f @ 30 fps = 52.4 s): ElevenLabs narration (used as
# delivered: no pitch / tempo / reverb processing, level only), an original synthesized comic score in 4 sections
# (playful pizzicato oom-pah -> sneaky cellar -> fire drama with timpani + low brass -> record-scratch stop -> bright
# march for the twist), and synthesized SFX on the same kit as stink_sound.py.
# Mix: voice first; music bed ducked under speech (>= ~16 LU under voice); SFX never on top of words where avoidable;
# master -16 LUFS integrated, true peak <= -1.3 dBTP.  Writes audio/sticks/{mix,stem_*}.wav + public/sticks/mix.wav.
import os
import sys
import json
import shutil
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(ROOT, "audio_tpl"))
from dsp import (SR, TAU, ns, tt, dbg, rng, lp, hp, bp, colored, smooth_noise, fades, pan, st, place, widen, modal, phase,
                 integrated, true_peak, read_wav, write_wav, make_ir, convolve_st)
import instruments as I
import sfx_gen as G
from lastmatch_sound import limiter, clicks
from stink_sound import whip_whoosh, shovel, record_scratch, cheer, sproing, squeak, page_flip

VOICE_WAV = "/home/user/sticks-short/voice/voice.wav"
WORDS = json.load(open(os.path.join(ROOT, "src/videos/sticks/words.json")))
OUT = os.path.join(HERE, "sticks")
PUBLIC = os.path.join(ROOT, "public/sticks/mix.wav")
FPS, END = 30, 1572
N = END * SR // FPS
T = lambda f: f / FPS

# picture times (frames) - from src/videos/sticks/shots.ts
WHIPS = [76, 118, 285, 350, 420, 500, 622, 690, 832, 965, 1044, 1212, 1262, 1412, 1490]
SHOVELS = [84, 96, 108, 694, 708, 722, 736, 750]
TAXSHOCK = 318
PAPER = 384
HOPS = [906, 918, 930, 942, 954]
FIRE = [(0, 76, 1.0), (965, 1000, 0.25), (1000, 1212, 1.0)]
FLAMES = 1000
WHISTLE = 1180
SCRATCH = 1212
RISE = (1264, 1366)
BEN = 1381
SAD = 1540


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


# ------------------------------------------------------------------ SFX
def fire_bed(dur, r, k=1.0):
    n = ns(dur)
    roar = lp(colored(n, r, -1.0), 420, 2) * (0.7 + 0.3 * smooth_noise(n, r, 1.5))
    hiss = bp(r.standard_normal(n), 1800, 7000, 1) * 0.08 * (0.6 + 0.4 * np.abs(smooth_noise(n, r, 3)))
    y = roar + hiss
    m = np.zeros(n)
    for t0 in np.cumsum(r.exponential(1 / (14 * k + 2), int(dur * (14 * k + 2) * 1.5))):
        if t0 >= dur - 0.05:
            break
        d = ns(0.02)
        c = bp(r.standard_normal(d), r.uniform(900, 4000), 9000, 1) * np.exp(-np.arange(d) / (SR * 0.003)) * r.uniform(0.3, 1.2)
        i = int(t0 * SR)
        m[i:i + d] += c[: n - i]
    y = y + m * 0.9
    return widen(fades(y / (np.abs(y).max() + 1e-9), 0.3, 0.4), r, 13, 0.9)


def whoosh_flames(r, dur=1.4):
    y = G.whoosh(dur, r, peak=0.18, f_lo=120, f_hi=1500, width=0.9, tail=dur * 0.7, air=0.4)
    y = y + lp(r.standard_normal(ns(dur)), 180) * np.exp(-tt(dur) / 0.35) * 1.5
    return widen(fades(y, 0.005, 0.3), r, 9, 0.8)


def police_whistle(r, dur=0.75):
    t = tt(dur)
    f = 2850 + 260 * np.sign(np.sin(TAU * 27 * t)) * 0.5 + 40 * np.sin(TAU * 5 * t)
    y = np.sin(phase(f)) + 0.25 * np.sin(2 * phase(f))
    y += bp(r.standard_normal(len(t)), 2000, 6000, 1) * 0.25
    env = np.clip(t / 0.02, 0, 1) * np.clip((dur - t) / 0.08, 0, 1)
    return fades(y * env * 0.5, 0.002, 0.05)


def big_bell(r, dur=5.5):
    f0 = 164.8  # E3, the Great Bell's note
    modes = [(f0 * 0.5, 0.5, 2.6), (f0, 1.0, 2.2), (f0 * 1.2, 0.6, 1.6), (f0 * 1.5, 0.45, 1.3), (f0 * 2.0, 0.55, 1.1),
             (f0 * 2.51, 0.3, 0.8), (f0 * 2.99, 0.25, 0.6), (f0 * 4.07, 0.12, 0.4)]
    y = modal(dur, modes, r)
    y += lp(r.standard_normal(ns(dur)), 900) * np.exp(-tt(dur) / 0.02) * 0.8
    return fades(y, 0.0005, 0.8)


def rumble(dur, r):
    n = ns(dur)
    y = lp(colored(n, r, -1.5), 140, 2) * np.interp(np.arange(n), [0, n * 0.2, n * 0.85, n - 1], [0, 1, 1, 0])
    y += G.rattle(dur, r, 25, np.interp(np.arange(ns(dur)), [0, ns(dur) - 1], [0.4, 1.0]), heavy=True) * 0.25
    return y


def boing_hop(r, f0):
    t = tt(0.22)
    f = f0 * (1 + 0.6 * t / 0.22)
    return fades(np.sin(phase(f)) * np.exp(-t / 0.09) * 0.7, 0.002, 0.04)


def build_sfx():
    r = rng(1834)
    out = np.zeros((2, N))
    def ev(x, f, g_db, p=0.0, center=0.0):
        x = st(x) if x.ndim == 1 else x
        if p:
            x = pan(x.mean(0), p)
        place(out, x * dbg(g_db), max(0.0, T(f) - center))
    for f in WHIPS:
        y, c = whip_whoosh(r, 0.36, 1.0)
        ev(y, f, -16, center=c)
    for f in SHOVELS:
        ev(shovel(r), f, -15, p=-0.3)
    ev(sproing(r, 210, 0.8), TAXSHOCK, -17)
    ev(page_flip(r), PAPER, -14)
    for i, f in enumerate(HOPS):
        ev(boing_hop(r, 420 + 60 * (i % 2)), f, -20, p=-0.3 if i % 2 else 0.3)
    for a, b, k in FIRE:
        ev(fire_bed(T(b - a), r, k), a, -19 + 6 * np.log10(k + 1e-3) * 2)
    ev(whoosh_flames(r), FLAMES - 3, -12)
    ev(G.babble(T(1212 - 1050), r, 130, 1.0) * 0.5, 1050, -26)
    ev(cheer(1.4, r, 3), 1134, -20, p=-0.2)
    ev(police_whistle(r), WHISTLE, -17, p=0.3)
    ev(record_scratch(r), SCRATCH - 2, -14)
    ev(rumble(T(RISE[1] - RISE[0]), r), RISE[0], -18)
    ev(big_bell(r), BEN - 1, -11)
    ev(squeak(r, 700, 0.25), SAD, -22)
    return out


# ------------------------------------------------------------------ MUSIC
def build_music():
    r = rng(99)
    out = np.zeros((2, N))
    def put(x, t, p=0.0, g=1.0):
        if t * SR < N:
            place(out, pan(x * g, p), t)
    m2f = I.m2f
    bpm = 132.0
    beat = 60 / bpm
    # section A (0..20.7 s): playful pizzicato oom-pah in C major (sticks, notches, paper)
    prog = [(48, [60, 64, 67]), (53, [60, 65, 69]), (55, [59, 62, 67]), (48, [60, 64, 67])]
    mel = [72, 74, 76, 72, 77, 76, 74, 71, 72, 76, 79, 77, 76, 74, 72, 67]
    t, bi = 0.0, 0
    while t < 20.6:
        bass, ch = prog[(bi // 4) % 4]
        if bi % 2 == 0:
            put(I.brass(m2f(bass - 12 + (0 if bi % 4 == 0 else 7)), 0.16, vel=0.45, r=r, kind="tuba"), t, -0.1)
        else:
            for n_ in ch:
                put(I.pluck(m2f(n_), vel=0.3, r=r, dur=0.25, bright=0.6), t, 0.15)
        if bi % 2 == 0 and t > 0.4:
            put(I.pluck(m2f(mel[(bi // 2) % len(mel)] + 12), vel=0.32, r=r, dur=0.35, bright=0.7), t, 0.25)
        t += beat
        bi += 1
    # section B (20.7..32 s): sneaky low pizz walk in A minor + woodblock ticks (cellar, tourists)
    walk = [45, 48, 52, 50, 45, 48, 53, 52]
    t, k = 20.75, 0
    while t < 32.0:
        put(I.pluck(m2f(walk[k % 8]), vel=0.5, r=r, dur=0.3, bright=0.35), t, -0.15)
        if k % 2:
            put(I.pluck(m2f(walk[k % 8] + 24), vel=0.22, r=r, dur=0.2, bright=0.8), t, 0.3)
        t += beat
        k += 1
    # section C (32..40.3 s): fire drama - timpani + low brass hits, snare roll building
    for i, tt_ in enumerate(np.arange(33.2, 40.2, beat * 2)):
        put(I.timpani(m2f(40 if i % 2 == 0 else 45), vel=0.7, r=r), tt_, 0.0)
        if i % 4 == 0:
            put(I.brass(m2f(40), beat * 3, vel=0.55, r=r, kind="tuba"), tt_, -0.1)
    for tt_, vv in I.snare_roll(34.0, 40.2, 0.08, 0.4, r, rate=22.0):
        put(I.snare(vv, r, 0.2, buzz=True), tt_, 0.05, 0.5)
    # section D (41.9..52.4 s): bright march for the new Parliament, glock on top
    prog2 = [(48, [64, 67, 72]), (55, [62, 67, 71]), (53, [65, 69, 72]), (55, [62, 67, 71])]
    mel2 = [76, 79, 84, 79, 81, 79, 76, 74, 76, 79, 81, 84, 83, 81, 79, 79]
    t, bi = 41.95, 0
    while t < 52.0:
        bass, ch = prog2[(bi // 4) % 4]
        if bi % 2 == 0:
            put(I.brass(m2f(bass - 12), 0.18, vel=0.5, r=r, kind="tuba"), t, -0.1)
        else:
            for n_ in ch:
                put(I.pluck(m2f(n_), vel=0.28, r=r, dur=0.25, bright=0.65), t, 0.15)
        if bi % 2 == 0:
            put(I.glock(m2f(mel2[(bi // 2) % len(mel2)]), vel=0.35, r=r, dur=1.0), t, 0.3)
        t += beat
        bi += 1
    put(I.cymbal(0.5, r, 2.4), T(BEN), 0.0)
    # final button: tuba "wah-wah" sad trombone-ish fall on the last frames
    put(I.brass(m2f(43), 0.9, vel=0.55, r=r, kind="tuba", fall=-3.0), T(1540), 0.0)
    out = hp(out, 80)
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
    # music: -17 LU under the voice, ducked 6 dB under speech
    mus *= dbg((lv - 17) - integrated(mus))
    mus *= dbg(-6.0 * sp)
    # sfx: ducked 5 dB under speech
    sfx *= dbg((lv - 9) - integrated(sfx)) if integrated(sfx) > -70 else 1.0
    sfx *= dbg(-5.0 * sp)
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
