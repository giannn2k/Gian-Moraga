# Sound for the rooftop fight short (2070 f @ 30 fps = 69 s): two ElevenLabs voices placed by fight_voice.py (used as
# delivered: level only), an ORIGINAL synthesized score (night drone + taiko -> battle groove -> riser -> heavy drop on the
# clash -> near-silence for the calm stance -> build -> huge hit on the punch -> choir -> warm pad + music box for the
# apology -> brass stab on WINNER -> a comic pluck sting on "It's complicated") and synthesized SFX (whips, slashes, a
# landing thud, danger-sense sting, smoke slam, sniffs, blocks, lightning crackle, the clash + glass, teleport, the wall
# crash, the box creak). Mix: voice first; music ducked under speech; master -16 LUFS integrated, true peak <= -1.3 dBTP.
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
from stink_sound import whip_whoosh
import nugget_sound as NS
from nugget_sound import sat, b808, kick, clap, hat, taiko, vine_boom, punch, tink, glass_shatter, crack, charge, roar, zip_, pop, bass_boost

VOICE_WAV = "/home/user/fight-short/voice/voice.wav"
WORDS = json.load(open(os.path.join(ROOT, "src/videos/fight/words.json")))
OUT = os.path.join(HERE, "fight")
PUBLIC = os.path.join(ROOT, "public/fight/mix.wav")
FPS, END = 30, 2070
N = END * SR // FPS
NS.N = N
NS.WORDS = WORDS
T = lambda f: f / FPS
m2f = I.m2f

CUTS = [50, 92, 150, 215, 268, 392, 452, 500, 562, 640, 662, 722, 800, 900, 990, 1048, 1140, 1198, 1290, 1362, 1382, 1520, 1562, 1650, 1758, 1860, 1932, 1986]


def tendril(r, dur):
    """black whips: a rubbery slither (band noise with fast wobble) + low creak"""
    t = tt(dur)
    wob = 0.5 + 0.5 * np.sin(TAU * (7 + 5 * smooth_noise(len(t), r, 4)) * t)
    y = bp(r.standard_normal(len(t)), 250, 2200, 2) * wob * 0.7
    y += np.sin(phase(70 + 25 * smooth_noise(len(t), r, 3))) * 0.3
    return widen(fades(y, 0.03, 0.1), r, 9, 0.7)


def shing(r, f0=3200):
    """sword ring: inharmonic metal partials"""
    t = tt(1.2)
    y = sum(a * np.sin(TAU * f0 * k * t + k) * np.exp(-t / d) for k, a, d in [(1.0, 1.0, 0.5), (1.53, 0.6, 0.35), (2.31, 0.4, 0.2), (3.1, 0.25, 0.12)])
    y += hp(r.standard_normal(len(t)), 5000) * np.exp(-t / 0.02) * 0.6
    return fades(y * 0.5, 0.0005, 0.1)


def slash(r, water=True):
    y = G.whoosh(0.45, r, peak=0.18, f_lo=700, f_hi=6000, width=0.7, tail=0.2, air=0.3)
    s = shing(r, 2900 if water else 2200)
    n = max(len(y), len(s))
    out = np.zeros(n)
    out[:len(y)] += y
    out[:len(s)] += s * 0.6
    if water:
        sp = G.splash_big(r)
        sp = sp if sp.ndim == 1 else sp.mean(0)
        m = min(n, len(sp))
        out[:m] += hp(sp[:m], 400) * 0.35
    else:
        t = np.arange(n) / SR
        out += bp(r.standard_normal(n), 200, 3000, 2) * np.exp(-t / 0.35) * 0.5  # flame roar
    return fades(out, 0.001, 0.05)


def crackle(r, dur, k=1.0):
    """electric crackle: random sharp clicks + a 100 Hz buzz with flutter"""
    n = ns(dur)
    t = np.arange(n) / SR
    y = np.zeros(n)
    for _ in range(int(dur * 60 * k)):
        i = int(r.uniform(0, dur - 0.02) * SR)
        b = hp(r.standard_normal(ns(0.012)), 2000) * np.exp(-np.arange(ns(0.012)) / (SR * 0.002))
        y[i:i + len(b)] += b * r.uniform(0.3, 1.0)
    buzz = np.sign(np.sin(TAU * 100 * t)) * 0.12 * (0.5 + 0.5 * smooth_noise(n, r, 12))
    y += lp(buzz, 2500)
    return widen(fades(y * 0.8, 0.02, 0.1), r, 11, 0.9)


def sniff(r):
    t = tt(0.25)
    y = bp(r.standard_normal(len(t)), 1500, 6000, 2) * np.sin(np.pi * t / 0.25) ** 2
    return fades(y * 0.6, 0.005, 0.02)


def hiss(r, dur):
    t = tt(dur)
    y = bp(colored(len(t), r, -0.5), 300, 5000, 2) * np.exp(-t / (dur * 0.5))
    return widen(fades(y, 0.01, 0.2), r, 13, 0.9)


def creak(r):
    y = G.creak(1.1, r, rate0=60, rate1=140)
    return y if y.ndim == 1 else y.mean(0)


def build_sfx():
    r = rng(707)
    out = np.zeros((2, N))

    def ev(x, f, g_db, p=0.0, center=0.0):
        x = st(x) if x.ndim == 1 else x
        if p:
            x = pan(x.mean(0), p)
        place(out, x * dbg(g_db), max(0.0, T(f) - center))
    ev(G.breeze(T(END), r, 0.9, 0.3, 900), 0, -22)               # night wind on the roof
    ev(tendril(r, T(272)), 0, -20, p=-0.2)                       # whips holding the slab
    for f in CUTS:
        y, c = whip_whoosh(r, 0.3, 0.8)
        ev(y, f, -22, center=c)
    # landing on the hut
    ev(punch(r, 1.3), 62, -9)
    ev(crack(r), 62, -12)
    # the slab set down
    ev(punch(r, 0.7), 249, -15, p=-0.3)
    ev(crack(r), 250, -18, p=-0.3)
    # water slash + danger sense + float
    ev(slash(r, True), 298, -9)
    ev(tink(r), 330, -12)
    ev(charge(r, 0.6, 400, 1800), 330, -18)
    ev(zip_(r, True), 394, -12)
    ev(slash(r, True), 398, -11)
    # smokescreen
    ev(punch(r, 1.4), 462, -8)
    ev(hiss(r, 2.2), 462, -14)
    for f in (526, 534):
        ev(sniff(r), f, -20)
    # slash through the smoke, block
    ev(slash(r, True), 570, -10)
    ev(punch(r, 1.2), 590, -8)
    ev(G.clink(r, f0=2400, dur=0.4), 590, -14)
    # power up: flame + lightning
    ev(roar(r, T(738 - 668)), 668, -15)
    ev(charge(r, T(738 - 668), 70, 520), 668, -14)
    ev(crackle(r, T(800 - 668)), 668, -16, p=-0.3)
    # CLASH
    ev(vine_boom(r), 738, -5)
    ev(bass_boost(r), 738, -8)
    ev(slash(r, False), 736, -10)
    ev(glass_shatter(r, 2.0), 742, -8)
    ev(glass_shatter(r, 1.6), 752, -12, p=0.4)
    # the calm: a single bell
    ev(I.glock(m2f(88), vel=0.35, r=r, dur=2.5), 930, -16)
    # lightning sputters
    ev(crackle(r, 1.6, 0.4), 990, -22, p=-0.2)
    # teleport + the cut
    ev(zip_(r, False), 1150, -12)
    ev(pop(r), 1156, -14)
    ev(slash(r, True), 1208, -10)
    ev(punch(r, 0.8), 1215, -12)
    # whips bind
    for f in (1294, 1298):
        y, c = whip_whoosh(r, 0.4, 1.2)
        ev(y, f, -12, center=c)
    ev(G.chain_whip(r), 1304, -16)
    ev(tendril(r, 2.0), 1300, -18)
    # ONE HUNDRED PERCENT
    ev(crackle(r, T(1462 - 1362), 1.4), 1362, -12)
    ev(charge(r, T(1440 - 1362), 90, 900), 1362, -11)
    ev(roar(r, T(1440 - 1376)), 1376, -14)
    # the punch stops... then the air pressure
    y, c = whip_whoosh(r, 0.35, 1.4)
    ev(y, 1438, -8, center=c)
    ev(tink(r), 1442, -14)
    ev(vine_boom(r), 1462, -4)
    ev(bass_boost(r), 1462, -7)
    ev(G.breeze(2.0, r, 1.6, 0.6, 2200), 1462, -10)
    ev(punch(r, 1.5), 1500, -7)
    ev(G.timber_tear(r, 0.9), 1500, -10)
    ev(crack(r), 1502, -10)
    ev(G.whoosh(1.4, r, peak=0.6, f_lo=200, f_hi=4000, width=0.9, tail=0.6, air=0.4), 1526, -12)
    # footsteps over to him
    t, k = T(1566), 0
    while t < T(1630):
        place(out, pan(G.stroll_step(r, 0.4), 0.1 if k % 2 else -0.1) * dbg(-22), t)
        t += 0.36
        k += 1
    ev(pop(r), 1880, -20)
    # the box creaks open, danger tingle
    ev(creak(r), 1900, -12, p=0.2)
    ev(tink(r), 1940, -14)
    ev(zip_(r, True), 1940, -18)
    return out


BPM = 150.0
B = 60 / BPM
S16 = B / 4


def groove(out, r, t0, t1, gain=1.0, heavy=False):
    """battle groove (A minor): driving 808 + toms + 16th hats + a low string ostinato"""
    def put(x, t, p=0.0, g=1.0):
        if t < t1 and t * SR < N:
            place(out, pan(x * g * gain, p) if x.ndim == 1 else x * g * gain, t)
    bars = int(np.ceil((t1 - t0) / (16 * S16)))
    ost = [45, 45, 52, 45, 48, 45, 52, 50, 45, 45, 52, 45, 53, 52, 50, 48]
    for b in range(bars):
        tb = t0 + b * 16 * S16
        for s16 in (0, 3, 6, 10):
            put(kick(0.85), tb + s16 * S16, 0.0, 0.8)
        put(clap(r, 0.6), tb + 4 * S16, 0.05)
        put(clap(r, 0.6), tb + 12 * S16, -0.05)
        for s16 in range(16):
            put(hat(r, 0.2 if s16 % 2 else 0.3), tb + s16 * S16, 0.25)
            m = ost[s16] + (0 if b % 4 < 2 else (3 if b % 4 == 2 else -2))
            put(I.pluck(m2f(m), vel=0.45, r=r, dur=0.22, bright=0.3), tb + s16 * S16, -0.15, 0.8)
        put(b808(m2f(33 + (0 if b % 4 < 2 else 3)), 8 * S16 * 0.9, 0.9, None, 3.0 if heavy else 2.2), tb)
        put(b808(m2f(33 + (0 if b % 4 < 2 else 3)), 6 * S16 * 0.9, 0.8, None, 3.0 if heavy else 2.2), tb + 10 * S16)
        if b % 2 == 0:
            put(taiko(r, 0.7), tb, 0.0, 0.6)
        if heavy:
            put(I.pad([m2f(57), m2f(60), m2f(64)], 16 * S16, vel=0.2, r=r, att=0.1, rel=0.3, warm=1800.0), tb)


def build_music():
    r = rng(5151)
    out = np.zeros((2, N))

    def put(x, t, p=0.0, g=1.0):
        if t * SR < N:
            place(out, pan(x * g, p) if x.ndim == 1 else x * g, t)
    # 0..9 s: night drone (A minor) + taiko on the landing + heartbeat
    put(I.pad([m2f(33), m2f(40), m2f(45)], 9.2, vel=0.35, r=r, att=1.2, rel=0.4, warm=500.0), 0.0)
    put(taiko(r, 1.0), T(62))
    for t in np.arange(3.0, 8.8, 0.9):
        put(kick(0.45), t, 0.0, 0.6)
        put(kick(0.3), t + 0.2, 0.0, 0.45)
    # 9..22 s: battle groove (thins out in the smoke)
    groove(out, r, 9.0, 22.1, gain=1.0)
    # 22..24.6 s: riser + snare roll into the clash
    put(charge(r, T(738 - 662), 100, 1200), T(662), 0.0, 0.6)
    for tr, vr in I.snare_roll(0.0, T(738 - 690), 0.2, 0.9, r):
        put(I.snare(vr, r, 0.2), T(690) + tr, 0.0, 0.7)
    # 24.6..30 s: heavy groove after the drop
    groove(out, r, T(738), 30.0, gain=1.15, heavy=True)
    # 30..38 s: the calm - thin high pad only
    put(I.pad([m2f(69), m2f(76)], 8.0, vel=0.18, r=r, att=1.5, rel=1.0, warm=2500.0), 30.0)
    # 38..43 s: tension - timpani pulses
    for t in np.arange(38.0, 43.0, 0.8):
        put(I.timpani(m2f(33), vel=0.6, r=r, dur=1.0), t)
    put(I.pad([m2f(33), m2f(39)], 5.0, vel=0.25, r=r, att=0.4, rel=0.4, warm=700.0), 38.0)
    # 43..48 s: the build (groove + riser), dead silence 1442-1462, then the hit + choir
    groove(out, r, 43.0, T(1440), gain=0.9)
    for tr, vr in I.snare_roll(0.0, T(1440 - 1382), 0.3, 1.0, r):
        put(I.snare(vr, r, 0.2), T(1382) + tr, 0.0, 0.6)
    out[:, int(T(1440) * SR):int(T(1462) * SR)] *= 0.0
    put(I.pad([m2f(45), m2f(52), m2f(57), m2f(64), m2f(69)], T(1562 - 1462), vel=0.45, r=r, att=0.05, rel=0.8, warm=1600.0), T(1462))
    put(I.timpani(m2f(33), vel=1.0, r=r, dur=2.2), T(1462))
    put(I.cymbal(vel=0.6, r=r, dur=3.0), T(1462))
    # 52..62 s: warm resolution (A major) - pad + music box
    put(I.pad([m2f(45), m2f(52), m2f(57), m2f(61)], 10.4, vel=0.3, r=r, att=1.2, rel=1.0, warm=900.0), T(1562))
    mel = [(69, 0.0), (73, 0.6), (76, 1.2), (74, 2.0), (73, 2.6), (71, 3.2), (69, 4.0), (73, 5.2), (76, 5.8), (81, 6.4), (78, 7.4), (76, 8.2)]
    for m, dt in mel:
        put(I.musicbox(m2f(m), vel=0.4, r=r, dur=1.6), T(1570) + dt, 0.1)
    # 62..63.3 s: WINNER brass stab
    for m in (57, 61, 64, 69):
        put(I.brass(m2f(m), 1.0, vel=0.7, r=r, kind="horn" if m > 60 else "tuba"), T(1864))
    put(I.cymbal(vel=0.45, r=r, dur=2.0), T(1864))
    # music out for the creak; 66.2 s: comic pluck sting under "It's complicated."
    out[:, int(T(1900) * SR):] *= np.linspace(1, 0, N - int(T(1900) * SR))[None, :] ** 6
    for m, dt in [(45, 0.0), (44, 0.35), (43, 0.7), (40, 1.05)]:
        put(I.pluck(m2f(m), vel=0.8, r=r, dur=0.5, bright=0.45), T(1992) + dt, 0.0)
    put(I.pluck(m2f(28), vel=0.9, r=r, dur=1.2, bright=0.3), T(1992) + 1.5)
    out = hp(out, 30)
    return out


def main():
    os.makedirs(OUT, exist_ok=True)
    v, sr = read_wav(VOICE_WAV)
    v = v if v.ndim == 1 else v.mean(0)
    v = np.pad(v, (0, max(0, N - len(v))))[:N]
    vs = st(v)
    sp = NS.speech_env()
    mus = build_music()
    sfx = build_sfx()
    lv = integrated(vs)
    mus *= dbg((lv - 11) - integrated(mus))
    mus *= dbg(-7.0 * sp)
    sfx *= dbg((lv - 7) - integrated(sfx))
    sfx *= dbg(-4.0 * sp)
    mix = vs + mus + sfx
    mix *= dbg(-16.0 - integrated(mix))
    mix = limiter(mix, -1.3)[0]
    mix *= dbg(-16.0 - integrated(mix))
    mix = limiter(mix, -1.3)[0]
    write_wav(os.path.join(OUT, "mix.wav"), mix)
    write_wav(os.path.join(OUT, "stem_voice.wav"), vs)
    os.makedirs(os.path.dirname(PUBLIC), exist_ok=True)
    shutil.copy(os.path.join(OUT, "mix.wav"), PUBLIC)
    print("mix LUFS %.2f  TP %.2f  voice %.1f  music %.1f  sfx %.1f  dur %.2f" % (integrated(mix), true_peak(mix), integrated(vs),
          integrated(mus), integrated(sfx), mix.shape[1] / SR))
    clicks(mix, "mix")


if __name__ == "__main__":
    main()
