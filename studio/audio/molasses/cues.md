# The Syrup Wave - sound cue sheet

Built by `audio/molasses_sound.py` (all sound original, synthesized with numpy/scipy: `audio_tpl/` kit + the synths of `audio/lastmatch_sound.py` + own syrup/gloop, rivet, ricochet, steel-rip, piano, adding-machine synths). Voice = `/home/user/molasses-short/voice/voice.wav`, gain only (resampled 22.05 -> 48 kHz).

**Re-timing:** all picture times are in the `FR` dict at the top of `audio/molasses_sound.py` (frames @ 30 fps). Edit and re-run.

## Files
- `mix.wav`: 48 kHz stereo 24-bit, 3376000 samples = 70.3333 s (= 2110 / 30)
- `stem_voice.wav`, `stem_music.wav`, `stem_sfx.wav`: at mix gain, pre-limiter

## Loudness (own BS.1770-4 meter)
- Integrated **-15.0 LUFS**, true peak **-1.35 dBTP**, LRA 2.3 LU, max momentary -10.5, max short-term -13.3
- Stems: voice -15.2, music -27.9, sfx -32.5 LUFS; master gain -2.09 dB; limiter max GR 0.67 dB
- Rules: music -8.5 LU vs voice, ducked -4 dB; SFX naive -6 dB, ducked -5 dB; 1-4 kHz pocket -5 dB while speaking; voice-keyed rider keeps beds >= 7.5 LU under the speaking voice

## Voice on top (400 ms momentary voice - bed over spoken words)
| section | voice | music | sfx | bed | margin median | p10 | min (at s) |
|---|---|---|---|---|---|---|---|
| cold open f0-232 | -14.6 | -25.1 | -32.4 | -24.4 | 10.1 | 8.4 | 7.2 (4.96) |
| harbour f232-407 | -15.4 | -30.7 | -29.4 | -27.0 | 12.6 | 10.0 | 7.4 (11.23) |
| drips/kids f407-563 | -16.7 | -29.1 | -32.7 | -27.7 | 10.4 | 7.9 | 7.3 (16.29) |
| paint f563-654 | -15.0 | -26.4 | -30.5 | -25.2 | 10.5 | 8.2 | 7.4 (20.89) |
| warm day f654-803 | -14.4 | -32.6 | -29.9 | -28.1 | 14.0 | 10.2 | 8.8 (25.83) |
| rivets f803-965 | -15.4 | -32.0 | -31.7 | -29.0 | 14.1 | 10.6 | 8.1 (30.91) |
| burst/deadpan f965-1057 | -15.1 | -26.0 | -38.7 | -25.8 | 21.7 | 8.7 | 7.3 (32.42) |
| wave f1057-1287 | -15.3 | -28.4 | -32.5 | -27.0 | 11.0 | 8.7 | 7.3 (42.06) |
| kitchen f1287-1447 | -15.1 | -30.9 | -38.2 | -30.3 | 16.2 | 10.1 | 9.1 (45.50) |
| flood f1447-1609 | -14.6 | -29.0 | -38.9 | -28.8 | 13.5 | 11.3 | 10.1 (50.63) |
| court f1609-1741 | -15.1 | -28.2 | -37.4 | -27.9 | 14.4 | 9.0 | 7.3 (56.27) |
| twist f1741-1898 | -15.4 | -29.2 | -40.9 | -28.9 | 15.8 | 9.7 | 7.9 (58.25) |
| tank f1898-2110 | -15.3 | -23.0 | -36.1 | -23.3 | 17.6 | 15.2 | 13.6 (66.66) |

## Spectral balance per part (dB per band relative to the stem's loudest band)
| part | stem | sub<60 | low 60-200 | lowmid 200-500 | mid 0.5-1k | voice 1-4k | high 4-12k |
|---|---|---|---|---|---|---|---|
| cold open | music | -28.5 | +0.0 | -4.5 | -4.6 | -14.9 | -22.2 |
| cold open | sfx | +0.0 | -0.3 | -1.8 | -11.2 | -12.8 | -26.9 |
| calm past f232-712 | music | -25.0 | -1.4 | +0.0 | -1.7 | -5.1 | -26.7 |
| calm past f232-712 | sfx | -3.3 | -4.4 | -6.0 | -2.4 | +0.0 | -18.2 |
| pressure+flood f712-1287 | music | -14.1 | +0.0 | -6.6 | -9.0 | -16.7 | -22.6 |
| pressure+flood f712-1287 | sfx | +0.0 | -2.5 | -5.1 | -11.5 | -10.7 | -13.7 |
| kitchen+aftermath f1287-1609 | music | -42.3 | -4.5 | +0.0 | -3.1 | -12.2 | -30.8 |
| kitchen+aftermath f1287-1609 | sfx | -9.2 | -2.2 | +0.0 | -8.6 | -12.8 | -16.9 |
| court+ending f1609-2110 | music | -34.5 | +0.0 | -3.9 | -10.3 | -18.9 | -33.3 |
| court+ending f1609-2110 | sfx | -2.5 | -0.7 | +0.0 | -2.5 | -2.5 | -5.3 |
- cold open: voice 1-4 kHz over the beds' 1-4 kHz while speaking: **21.3 dB**
- calm past f232-712: voice 1-4 kHz over the beds' 1-4 kHz while speaking: **9.6 dB**
- pressure+flood f712-1287: voice 1-4 kHz over the beds' 1-4 kHz while speaking: **23.3 dB**
- kitchen+aftermath f1287-1609: voice 1-4 kHz over the beds' 1-4 kHz while speaking: **24.6 dB**
- court+ending f1609-2110: voice 1-4 kHz over the beds' 1-4 kHz while speaking: **22.3 dB**

## Click check (2nd-difference spikes > 10x local RMS and > 0.02 FS; intended attacks such as rivet cracks are listed too)
- mix: 2 43.347s/f1300, 59.948s/f1798
- music: 0 none
- sfx: 3 3.404s/f102, 38.859s/f1166, 43.347s/f1300
- first/last 10 samples peak: 0.00001 / 0.00000

## SFX cues
| # | t (s) | frame | event | note |
|---|---|---|---|---|
| 1 | 0.00 | 0 | the syrup wave: rumble + roar + gloop | sub rumble + churning syrup roar (no watery hiss); cut on the tonal shift f232 |
| 2 | 3.40 | 102 | syrup splat into the tin cup | smack + syrup-damped tin ring on the kick |
| 3 | 4.17 | 125 | fast whoosh | fly-through with the wave front, broad + low (viscous) |
| 4 | 5.00 | 150 | whoosh past (fence / lamp post) |  |
| 5 | 7.73 | 232 | calm winter harbour: lapping | under the whole calm + warm day |
| 6 | 7.73 | 232 | cold breeze | light; very low in the warm day |
| 7 | 8.00 | 240 | distant El train clatter | wheel-joint clack pairs + rumble, crossing far left |
| 8 | 8.13 | 244 | gulls (distant) | to f712 |
| 9 | 8.40 | 252 | harbour bell | distant buoy bell |
| 10 | 8.73 | 262 | horse hooves | horse + cart walking past on cobbles |
| 11 | 11.60 | 348 | harbour bell | distant buoy bell |
| 12 | 13.57 | 407 | slow sticky drips (stretch + soft plip) | 5 drips to f521; into tin cups once the kids arrive |
| 13 | 15.07 | 452 | kids' footsteps on cobbles | 3 kids running, to f495 |
| 14 | 15.07 | 452 | kid chatter murmur | wordless, playful |
| 15 | 18.93 | 568 | paint roller squelch loop | 4 up/down strokes, sticky squelch; stops when the roller freezes f620 |
| 16 | 21.73 | 652 | deadpan: ONE drip | in the hush right after 'show.' |
| 17 | 21.80 | 654 | warm day: meltwater dripping (bright, clean water) | eaves + gutters, to the burst |
| 18 | 21.97 | 659 | El train again (warm day) |  |
| 19 | 22.47 | 674 | harbour bell | distant buoy bell |
| 20 | 23.73 | 712 | tank groans + creaks build | slow steel creaks + a low moan, building to the heads snapping |
| 21 | 26.37 | 791 | heavy rivet strain | push-in hard stop |
| 22 | 28.73 | 862 | rivet machine-gun run | 12 pops at ~16/s (distant, like a machine gun) |
| 23 | 30.23 | 907 | ricochets ('pyeew') after most rivets |  |
| 24 | 30.30 | 909 | rivet fires |  |
| 25 | 30.50 | 915 | rivet fires |  |
| 26 | 30.70 | 921 | rivet fires (kick) | on the camera kick |
| 27 | 30.87 | 926 | rivet fires (kick) | on the camera kick |
| 28 | 31.03 | 931 | rivet fires (kick) | on the camera kick |
| 29 | 31.20 | 936 | rivet fires (kick) | on the camera kick |
| 30 | 31.33 | 940 | rivet fires |  |
| 31 | 32.17 | 965 | TANK BURSTS: steel rip | tearing steel + rivet crackle + low boom on the kick |
| 32 | 32.17 | 965 | gloop flood roar | roaring gloop flood; hard cut to near silence at f1001 |
| 33 | 34.97 | 1049 | deadpan near-silence: ONE slow drip | a long sticky stretch, the plip lands on 'slow' |
| 34 | 35.23 | 1057 | the wave approaching: roar swells | swells to the impact, rides under the destruction, gone in the dissolve to the kitchen |
| 35 | 37.33 | 1120 | WAVE IMPACT | deep thump + rolling sub, on the kick ('not') |
| 36 | 37.33 | 1120 | gloop slap |  |
| 37 | 38.27 | 1148 | house cracks off its foundation | splinter burst + timber boom on the kick |
| 38 | 39.57 | 1187 | El girder twists: metal screech | squeal + groan, peaks on the kick |
| 39 | 39.67 | 1190 | girder clank |  |
| 40 | 41.00 | 1230 | wagon creaks over the wharf edge |  |
| 41 | 41.83 | 1255 | wagon splashes into the harbour | the harbour is water: a real splash |
| 42 | 42.90 | 1287 | kitchen room tone | warm, small room |
| 43 | 42.93 | 1288 | clock tick (1/s) | kitchen |
| 44 | 43.07 | 1292 | icebox door clunk | hinge + heavy wooden door thunk + latch |
| 45 | 44.77 | 1343 | warm honey pour | soft continuous ribbon + slow gloops |
| 46 | 47.33 | 1420 | stuck spoon comic tug 'boing' | suction thwock + spring wobble: the spoon lifts the whole jar |
| 47 | 48.23 | 1447 | flood: sticky gloop bed | slow glops; dies away as the syrup cools from f1500 |
| 48 | 48.23 | 1447 | cold wind returns | dusk, through the respectful near-silence |
| 49 | 48.50 | 1455 | sticky struggles: boot suction smacks | 2 pulls, freeze at f1500 |
| 50 | 52.40 | 1572 | one bell | single distant toll, no comedy |
| 51 | 53.63 | 1609 | courtroom / office room tone | large quiet room |
| 52 | 55.43 | 1663 | gavel | one sharp knock |
| 53 | 58.03 | 1741 | office door creaks open | swings open on the reveal |
| 54 | 61.00 | 1830 | adding machine: crank clatter + DING | on 'accountant' |
| 55 | 62.30 | 1869 | paper rustle | the blueprint turned 90 deg |
| 56 | 63.27 | 1898 | harbour lapping, winter | quiet, under the ominous ending |
| 57 | 63.27 | 1898 | winter wind |  |
| 58 | 64.33 | 1930 | bucket slosh | a tiny bucket of water, in step with the worker's head shake |
| 59 | 67.20 | 2016 | final button: ONE drip 'plip' into the tin cup | on 'molasses' |
| 60 | 68.33 | 2050 | single low tank creak | deep, slow; then the tail decays to the end |

## Music cues
| # | t (s) | frame | music |
|---|---|---|---|
| 1 | 0.00 | 0 | cold open: low D minor tremolo + timpani roll |
| 2 | 3.40 | 102 | brass stab + timpani on 'syrup!' splat |
| 3 | 4.17 | 125 | driving spiccato ostinato (150 bpm) + horns for the fly-through |
| 4 | 7.93 | 238 | 1919 rag (own tune, C major): piano oom-pah + syncopated right hand |
| 5 | 13.57 | 407 | rag thins for the drips; glock tinks |
| 6 | 15.07 | 452 | clarinet doubles the rag for the kids |
| 7 | 17.37 | 521 | bassoon joins (the company man) |
| 8 | 21.27 | 638 | music stops dead before the deadpan drip |
| 9 | 21.93 | 658 | warm day: the rag, slower and softer |
| 10 | 23.73 | 712 | tense low pulses, accelerating to the burst |
| 11 | 26.37 | 791 | low brass swell on the rivet strain |
| 12 | 28.63 | 859 | spiccato ostinato (D-Eb semitone), accelerating |
| 13 | 28.73 | 862 | tremolo cluster crescendo under the rivets; timpani on each kick |
| 14 | 32.17 | 965 | BURST: full brass hit (falling) + timpani + cymbal + sub; two follow-up hits |
| 15 | 33.37 | 1001 | music cut dead: deadpan near-silence |
| 16 | 35.23 | 1057 | timpani roll + tremolo crescendo as the wave comes |
| 17 | 37.33 | 1120 | IMPACT hit on 'not': brass + timpani + cymbal |
| 18 | 37.93 | 1138 | driving destruction ostinato; stabs on house f1148, girder f1190, wagon f1255 |
| 19 | 43.10 | 1293 | kitchen: light pizz walk (F major) |
| 20 | 44.77 | 1343 | clarinet pours down with scoops (honey) |
| 21 | 46.00 | 1380 | pizz ritardando: the music turns to glue |
| 22 | 46.43 | 1393 | held clarinet note 'sticks'; two pizz after the boing |
| 23 | 48.23 | 1447 | sombre: low strings D minor + soft horn line |
| 24 | 50.00 | 1500 | thins as it cools; clarinet sigh F-E; nothing after f1558 but wind and one bell |
| 25 | 53.63 | 1609 | curious investigative pizzicato (A minor, 112 bpm), rests on the gavel |
| 26 | 56.03 | 1681 | bassoon 'snooping' line |
| 27 | 58.03 | 1741 | twist sting: pizz chord + clarinet 'hm?' (rising E-A glide) |
| 28 | 59.37 | 1781 | comic tiptoe pizz for the accountant (C major) |
| 29 | 62.53 | 1876 | bassoon 'huh' two notes after the blueprint turn |
| 30 | 63.27 | 1898 | ominous low strings (D minor tremolo) + slow heartbeat |
| 31 | 67.50 | 2025 | after 'molasses': low strings slide to a D-A-Eb cluster |
| 32 | 67.73 | 2032 | ominous button: low muted brass cluster + soft timpani, dies away to the end |

Total: 60 SFX cues + 32 music cues = 92.
