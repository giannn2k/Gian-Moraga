# The Last Match - sound cue sheet

Built by `audio/lastmatch_sound.py` (all sound original: synthesized with numpy/scipy using `audio_tpl/` dsp, instruments, sfx_gen + own reed/bassoon/spiccato/pulse/trombone/gull/thunder/rain synths). Voice = `full/voice/voice.wav`, gain only (resampled 22.05 -> 48 kHz).

**Re-timing:** all picture times are in the `FR` dict at the top of `audio/lastmatch_sound.py` (frames @ 30 fps). Edit and re-run.

## Files
- `mix.wav`: 48 kHz, stereo, 24-bit, 2811200 samples = 58.5667 s (= 1757 / 30)
- `stem_voice.wav`, `stem_music.wav`, `stem_sfx.wav`: at mix gain, pre-limiter (they sum to the mix before the limiter)

## Loudness (own BS.1770-4 meter)
- Integrated **-15.0 LUFS**, true peak **-1.73 dBTP**, LRA 2.4 LU, max momentary -10.5, max short-term -13.4 LUFS
- Stems: voice -15.2, music -27.8, sfx -33.6 LUFS; master gain -2.14 dB on all stems
- Limiter (4x oversampled look-ahead, ceiling -1.2 dBTP): max GR -0.00 dB, active > 0.1 dB on 0.00 % of samples
- Mix rules: music -8 LU vs voice ('+3 dB'), ducked -4 dB under speech; SFX = naive -6 dB, ducked -5 dB; 1-4 kHz voice pocket -5 dB on both beds while speaking; voice-keyed rider keeps the beds >= 7.0 LU under the speaking voice (max -9 dB)

## Voice on top (per section, at mix gain)
bed = music + sfx. Margins = 400 ms momentary voice - bed over windows centred on spoken words: median / 10th percentile / minimum.

| section | voice LUFS | music | sfx | bed | margin median | p10 | min (at s) |
|---|---|---|---|---|---|---|---|
| hook f0-143 | -15.2 | -27.6 | -35.1 | -26.9 | 11.4 | 9.0 | 6.8 (3.38) |
| flashback f143-317 | -14.3 | -30.5 | -36.8 | -29.8 | 15.6 | 11.7 | 7.3 (8.50) |
| race f317-495 | -14.4 | -25.4 | -38.8 | -25.3 | 10.0 | 8.0 | 6.2 (12.16) |
| march f495-571 | -14.9 | -27.4 | -32.7 | -26.2 | 11.2 | 8.4 | 7.0 (17.83) |
| Ada f571-763 | -16.3 | -29.4 | -36.7 | -28.6 | 11.3 | 8.2 | 6.8 (22.10) |
| laugh f763-853 | -15.6 | -30.6 | -34.1 | -29.1 | 15.6 | 9.4 | 6.6 (26.99) |
| storm f853-997 | -14.7 | -30.4 | -30.8 | -27.7 | 12.8 | 9.1 | 6.8 (30.66) |
| snap/run f997-1103 | -15.1 | -31.8 | -32.0 | -29.0 | 13.9 | 10.7 | 7.2 (34.39) |
| lucky f1103-1243 | -14.5 | -31.1 | -31.7 | -28.4 | 13.4 | 8.5 | 7.0 (39.39) |
| row f1243-1379 | -15.1 | -26.5 | -30.8 | -25.2 | 10.0 | 8.3 | 6.6 (44.89) |
| climb f1379-1512 | -16.3 | -32.9 | -33.0 | -30.4 | 13.9 | 8.9 | 6.9 (46.97) |
| light f1512-1609 | -15.1 | -24.6 | -35.3 | -24.4 | 9.0 | 7.5 | 6.2 (51.09) |
| money f1609-1663 | -16.1 | -26.0 | -40.0 | -25.8 | 10.0 | 7.4 | 7.0 (54.44) |
| end f1663-1757 | -15.6 | -24.0 | -38.7 | -23.9 | 10.9 | 8.4 | 7.0 (55.85) |

## Spectral balance per act (Welch power per band, dB, relative within a stem)
Listen-proxy: the score must not pile up in the low-mids (200-500 Hz) and the 1-4 kHz voice band must stay clear. Score treatment: HP 55 Hz, -2.5 dB at 300 Hz, plus the speech-keyed 1-4 kHz pocket.

| act | stem | sub<60 | low 60-200 | lowmid 200-500 | mid 0.5-1k | voice 1-4k | high 4-12k |
|---|---|---|---|---|---|---|---|
| act 1 day harbour | music | -10.3 | +0.0 | -1.3 | -2.8 | -9.5 | -19.8 |
| act 1 day harbour | sfx | -0.1 | +0.0 | -4.1 | -6.0 | -6.7 | -11.4 |
| act 1 day harbour | voice | -45.7 | -3.7 | -0.3 | +0.0 | -4.1 | -14.0 |
| act 2 storm | music | -15.4 | +0.0 | -5.4 | -7.7 | -19.9 | -29.3 |
| act 2 storm | sfx | +0.0 | -1.6 | -3.6 | -6.2 | -7.9 | -6.0 |
| act 2 storm | voice | -43.5 | -4.1 | -0.1 | +0.0 | -3.8 | -13.8 |
| act 3 light + dawn | music | -32.2 | -1.3 | +0.0 | -0.3 | -9.9 | -21.9 |
| act 3 light + dawn | sfx | -1.9 | +0.0 | -4.3 | -9.1 | -9.1 | -13.9 |
| act 3 light + dawn | voice | -46.3 | -5.9 | -2.3 | +0.0 | -4.8 | -19.6 |

- act 1 day harbour: voice 1-4 kHz energy over the beds' 1-4 kHz while speaking (median STFT frame): **17.3 dB**
- act 2 storm: voice 1-4 kHz energy over the beds' 1-4 kHz while speaking (median STFT frame): **17.3 dB**
- act 3 light + dawn: voice 1-4 kHz energy over the beds' 1-4 kHz while speaking (median STFT frame): **13.7 dB**

## Click / discontinuity check
2nd-difference spikes > 10x their local 20 ms RMS and > 0.02 FS. Hits on synthesized transients (thunder cracks, snap, clanks, match scratch) are intended attacks, not edits.
- mix: 2 49.211s/f1476, 50.251s/f1508
- music: 0 none
- sfx: 5 49.211s/f1476, 49.43s/f1483, 49.483s/f1484, 50.251s/f1508, 50.432s/f1513
- first/last 10 samples peak: 0.00014 / 0.00000

## SFX cues
| # | t (s) | frame | event | note |
|---|---|---|---|---|
| 1 | 0.00 | 0 | wind | light breeze by day, gusting howl in the storm, whistling up the shaft on the climb |
| 2 | 0.93 | 28 | hook: match flare | scratch 4 f before, flare on the kick |
| 3 | 1.33 | 40 | harbour lapping water | calm day harbour; returns at dawn f1581 |
| 4 | 1.67 | 50 | gulls (distant, random calls) | act 1 day and from dawn |
| 5 | 1.73 | 52 | distant dock hammering | pairs/triplets of blows, far left, through act 1 day |
| 6 | 2.37 | 71 | steam crane chuff | 3 chuffs/s, louder on the tilt up f103 |
| 7 | 3.43 | 103 | crane steam hiss | under the tilt up the crane |
| 8 | 4.07 | 122 | crane jib lands | chain rattle + iron clank on the kick |
| 9 | 4.77 | 143 | grey wind + slow swell (flashback) | no gulls, no dock work until the cut at f317 |
| 10 | 4.77 | 143 | thunder (flash cut, 'Gull Harbor') | crack on the flash frame, rolling rumble |
| 11 | 16.50 | 495 | twenty men march in step on the dock planks | 6 footfalls at 2.2 steps/s (= the 132 bpm march grid) |
| 12 | 18.33 | 550 | crane steam burst | kick 0.02 on the fly-in stop |
| 13 | 19.30 | 579 | crate creak | she shifts on the crate |
| 14 | 19.67 | 590 | net knot pull | rope through the net |
| 15 | 20.33 | 610 | net knot pull | rope through the net |
| 16 | 20.83 | 625 | net knot pull | rope through the net |
| 17 | 25.43 | 763 | crowd murmur | dock crowd, distant babble; cut by the storm flash |
| 18 | 25.83 | 775 | pen signs | 3 scratches |
| 19 | 26.70 | 801 | master laughs | big belly laugh, 'ha' every 6 f = his mouth every 3 f |
| 20 | 26.83 | 805 | crowd laughs | the whole dock joins in (to ~f853) |
| 21 | 28.43 | 853 | rain bed in (hard, on the flash cut) | muffled through the tower walls f1420-1515; fades from the lamp, gone by dawn f1581 |
| 22 | 28.43 | 853 | thunder (flash cut into the storm) | crack on the flash frame, rolling rumble |
| 23 | 29.47 | 884 | thunder, biggest bolt ('storm') | crack on the flash frame, rolling rumble |
| 24 | 30.20 | 906 | sea swells peak (fly over the swells) | heavy again while she rows f1243-1379 |
| 25 | 32.73 | 982 | distant thunder roll | far rumble |
| 26 | 33.23 | 997 | cable strain groan | steel under rising load, up to the snap |
| 27 | 34.07 | 1022 | cable SNAP twang | crack + falling twang on the 2 f flash |
| 28 | 34.10 | 1023 | metal whip | swish + rattle along the cable + clank |
| 29 | 34.53 | 1036 | crash | hook + jib smash onto the dock |
| 30 | 34.73 | 1042 | running boots + splashes | 20 men, 4 steps/s, panning to screen-left, gone by f1073 |
| 31 | 36.07 | 1082 | master scurries off | 5 quick little steps |
| 32 | 36.20 | 1086 | master exits whoosh | comic zip out of frame |
| 33 | 38.60 | 1158 | distant thunder roll | far rumble |
| 34 | 41.43 | 1243 | thunder (flash, 'Ada rowed out alone') | crack on the flash frame, rolling rumble |
| 35 | 41.67 | 1250 | oar stroke: catch splash + pull + rowlock creaks + drips | stroke 1, period 1.496 s |
| 36 | 43.16 | 1295 | oar stroke: catch splash + pull + rowlock creaks + drips | stroke 2, period 1.496 s |
| 37 | 44.66 | 1340 | oar stroke: catch splash + pull + rowlock creaks + drips | stroke 3, period 1.496 s |
| 38 | 45.20 | 1356 | oars stop ('ten years') | oars rest, water drips |
| 39 | 46.03 | 1381 | distant thunder roll | far rumble outside the door |
| 40 | 46.53 | 1396 | shiver rustle | wet cloth shiver, flips every 2 f |
| 41 | 46.93 | 1408 | tower door groans open | iron latch + long hinge groan |
| 42 | 47.33 | 1420 | iron stair boots | 8 boots on the iron spiral stair, accelerating; last one on the hard stop |
| 43 | 49.03 | 1471 | match scratch -> flare | scratch on 'struck' (f1471-1475), spark sputter, flare peaks f1493 |
| 44 | 49.70 | 1491 | match head flares | 2 f before 'match' |
| 45 | 50.50 | 1515 | lamp catches (whoomp + burner) | low whoomp + air rush, burner hum fading as the camera leaves |
| 46 | 50.57 | 1517 | glass ring | the lantern glass rings |
| 47 | 52.70 | 1581 | dawn: calm lapping + gulls return | rain and storm sea gone |

## Music cues
| # | t (s) | frame | music |
|---|---|---|---|
| 1 | 0.00 | 0 | hook: soft A minor 9 pad + low timpani; glock ping on the match flare f32 |
| 2 | 1.33 | 40 | comic pomp, C major 132 bpm: tuba oom + pizz chords; horn stab on 'rich' f51 |
| 3 | 2.37 | 71 | clarinet scurry for the workers |
| 4 | 3.43 | 103 | rising chromatic pizz run + snare roll up the crane |
| 5 | 4.07 | 122 | tuba BWOMP (falling) + timpani + soft cymbal on the jib landing |
| 6 | 5.03 | 151 | sombre D minor pad (flashback); low clarinet line; one distant bell toll on 'drowned' f230 |
| 7 | 8.73 | 262 | cold thin Dsus2 on the dark tower, gone before the cut |
| 8 | 10.57 | 317 | comic oom-pah (C major) + pompous bassoon line for the harbour master |
| 9 | 11.93 | 358 | horn stab + snare on 'race' |
| 10 | 12.60 | 378 | glock arpeggio up to the new tower |
| 11 | 15.03 | 451 | glock 'cha-ching' + triangle on 'wage' |
| 12 | 15.87 | 476 | smug bassoon 'hm-hm' on 'life' |
| 13 | 16.50 | 495 | the march: tuba + horn after-beats + field snare + fife tune, locked to the workers' steps |
| 14 | 18.33 | 550 | tutti stab + cymbal + timpani on the steam burst |
| 15 | 19.27 | 578 | Ada's theme (A minor), solo clarinet over a soft pad Am-F-E |
| 16 | 24.70 | 741 | vibes + tiny glock on the lantern |
| 17 | 25.43 | 763 | pizz tiptoe as she signs |
| 18 | 26.70 | 801 | bassoon 'ho-ho-ho' with his laugh |
| 19 | 27.53 | 826 | tremolo + snare-roll swell cut dead by the storm flash f853 |
| 20 | 28.43 | 853 | act 2 storm, D minor: low brass stab + timpani on the flash |
| 21 | 29.47 | 884 | low pulse on every beat (120 bpm = 15 f) |
| 22 | 30.83 | 925 | spiccato ostinato starts, growing into the crane shot |
| 23 | 33.23 | 997 | tremolo cluster + snare roll crescendo up to the snap |
| 24 | 34.07 | 1022 | SNAP stinger: falling brass cluster + timpani + cymbal |
| 25 | 34.73 | 1042 | pizz scurry tumbling down (16ths) as the men run |
| 26 | 35.77 | 1073 | music drops out (deadpan 'So did he.') |
| 27 | 36.40 | 1092 | two-note bassoon 'plop' on the empty frame |
| 28 | 36.77 | 1103 | brief hopeful Bb major colour, two vibes notes |
| 29 | 38.93 | 1168 | back to G minor -> A7 (dominant) with slow pulses; lift on the tilt f1212 |
| 30 | 41.43 | 1243 | rowing: 3/4 spiccato ostinato, one bar per oar stroke (downbeat = catch), pulse on each catch |
| 31 | 43.10 | 1293 | soft low horn line over the ostinato, building |
| 32 | 45.10 | 1353 | oars stop: ostinato stops, Ada's theme fragment on clarinet ('ten years') |
| 33 | 45.97 | 1379 | soaked and shaking: thin high tremolo + heartbeat pulses |
| 34 | 47.13 | 1414 | the climb: rising, accelerating ostinato + crescendo pad |
| 35 | 48.33 | 1450 | hard stop: A major stab + timpani on the camera's stop; a thin high A dies away |
| 36 | 48.60 | 1458 | near silence: no music through the strike f1471 and the flare f1493 |
| 37 | 50.50 | 1515 | the lamp: timpani + cymbal + rising vibes bloom; D major swell |
| 38 | 51.10 | 1533 | triumphant theme = Ada's theme in D major on horns (low brass doubling) |
| 39 | 52.70 | 1581 | dawn: calm G major pad + vibes |
| 40 | 53.73 | 1612 | small sad-trombone figure A-G#-G-F#(wobble, droop), ends on 'money' |
| 41 | 55.43 | 1663 | warm resolve: D major pad, vibes A-D-F# |
| 42 | 56.13 | 1684 | final D major (add9) chord: soft horns, timpani, glock; rings out and closes at 58.57 s |

Total: 47 SFX cues + 42 music cues = 89 (3 oar strokes).
