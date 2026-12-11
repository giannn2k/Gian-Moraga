# Reverse-video report: "Why Perfect Railroads Don't Work" (ref) vs "The Syrup Wave" (ours) + 5 more refs
Root: compare/rea/reverse-video/. All numbers are at 576x1024 unless marked @1080 (x1.875).
- "Ref" = railroad 1a7fa0df (content 0-38.37 s, then a TikTok end card).
- "Ours" = The_Syrup_Wave_HD.mp4 (70.3 s) scaled to 576 wide.

Most telling files:
- Side-by-side crops: crops/sbs1_head.jpg, crops/sbs2_body_world.jpg, crops/sbs3_env.jpg, crops/sbs4_subs.jpg
- crops/world_ink_others.jpg
- Contact sheets: sheets/ref_5f_*.jpg, sheets/ours_overview.jpg
- Animation strips: sheets/anim_window_880.jpg, sheets/ours_anim_1030.jpg
- Transitions: sheets/tr_whip_628.jpg, sheets/tr_1078.jpg, sheets/tr_100.jpg
- Spectrograms: sheets/ref_spectrum.png, sheets/ours_spectrum.png
- Cross-video: sheets/char_pick.jpg, sheets/watermarks.jpg
- Scripts: scripts/ (motion.py, look.py, allstats.py, batch.sh, head.py, crop.py, csheet.py, sbs.py, asr.py)

## 1. Method log
| step | tool | output |
|---|---|---|
| All frames at 30 fps (ref 1271, ours 2110) | ffmpeg | ref/, ours/, <id8>/f/ |
| Cuts: ffmpeg scdet (only 1 hit at thr 8) plus per-frame diff, HSV-hist correlation and ORB inliers | scripts/motion.py | data/*_motion.json |
| Camera: ORB + RANSAC partial affine per frame, caption band masked → dx, dy px/f, zoom %/f, roll; classified static/push/pull/pan | motion.py, allstats.py | <id>/data/summary.json |
| Contact sheets at 0.5 s and 1/6 s, plus 1-frame strips at every transition | csheet.py | sheets/ |
| Read 20+ frames at full size; 2-5x crops; luma profiles across outlines, limbs, subtitle strokes | crop.py, runs.py, head.py | crops/ |
| Colour every 15th frame (captions and watermark masked): Y' pctl, Lab C*, Canny %, Laplacian var, grain, vignette, shadow a*b*, k-means palettes | look.py, allstats.py | data/*_look.json |
| Animation strips at 1 f; frozen metric (mean abs diff < 1.5) | PIL | sheets/anim_* |
| Subtitles: glyph mask, bbox per frame, card changes vs Whisper onsets | inline | data/ref_cards.json |
| Audio: ebur128, faster-whisper word timestamps, spectrogram, spectral-flux onsets | ffmpeg, asr.py | data/*_words.json |
| 5 more refs | batch.sh + allstats.py | <id8>/ |

Caveats:
- The refs are TikTok re-encodes, so blacks are slightly lifted.
- ORB "speed" also counts big character motion.
- The automatic outline and subtitle detectors are noisy. The quoted figures were checked by hand.

## 2. Shot list (ref)
There are 31 views in 38.4 s, one every 1.24 s. Visible hard cuts: 0. There is 1 cut hidden behind a train/smoke wipe, 5 dissolves of 7-9 f under motion, and everything else is a continuous move or a whip.

| # | s | size | move (measured) | in | content |
|---|---|---|---|---|---|
| 1 | 0.00-2.10 | MCU | push 1.6→0.4 %/f, drift 1-4 px/f | open | hero saws a rail, train light behind |
| 2 | 2.10-2.60 | MS | orbit ~90° (roll 2.7°/f) | cont. | canyon wall swings |
| 3 | 2.60-3.60 | MS | truck 6 px/f | cont. | train enters left |
| 4 | 3.60-3.73 | - | hidden cut (smoke, f111→112) | wipe | |
| 5 | 3.73-7.30 | aerial WS | push 2.7→0.3 %/f, ease-out | - | canyon, scaffolds |
| 6 | 7.30-9.00 | WS | tilt down 10-18 px/f | cont. | lamp, crane, wall |
| 7 | 9.00-10.50 | WS | fly-over push 6-14 %/f, motion blur | cont. | desert |
| 8 | 10.50-11.60 | MS | push 5→0.1 %/f | cont. | station banner, boss |
| 9 | 11.85-13.40 | WS | near-static 0.05 %/f | dissolve 7f | workers on a beam |
| 10 | 13.70-14.20 | MS | tilt/pan 5-7 px/f | dissolve 9f | boss on the track |
| 11 | 14.20-15.50 | CU (head 51 % W) | drift 1 %/f | cont. | boss leans in, rail gap |
| 12 | 15.50-16.80 | FS low angle | whip 20 px/f | cont. | boss, sun bloom |
| 13 | 16.80-19.00 | MCU | pan/orbit 15-18 px/f | cont. | face goes purple, steam |
| 14 | 19.00-21.00 | 2-shot | pan → static | cont. | hero + boss |
| 15 | 21.00-21.70 | - | whip right 43 px/f | whip | to the rival |
| 16 | 21.70-23.00 | WS | truck 9-21 px/f | cont. | rival deck, crane |
| 17 | 23.00-24.10 | CU low | push 5-6 %/f | cont. | conductor pops up |
| 18 | 24.10-25.40 | ECU→MS | whip -58 px/f + pull -6 %/f | whip | rail joints |
| 19 | 25.40-26.30 | WS | static | cont. | rails, crane |
| 20 | 26.30-27.00 | - | push through window 7.7 %/f | cont. | into the car |
| 21 | 27.00-28.40 | MS | push → static | cont. | boss sips tea |
| 22 | 28.40-29.20 | WS | push 12 %/f | dissolve 7f | train on the trestle |
| 23 | 29.20-31.10 | MCU | static cam; char shake ±4 px / 3-4 f | cont. | passenger |
| 24 | 31.30-33.40 | MS | push 0.4-0.6 %/f | dissolve 8f | newspaper seller |
| 25 | 33.40-33.80 | - | snap pull-back + pan 54 px/f | cont. | to the station |
| 26 | 33.80-36.10 | WS | pan 9-13 px/f | cont. | everyone switches |
| 27 | 36.10-36.50 | insert | whip 39 px/f, pull -7 %/f | dissolve + whip | thermometer |
| 28 | 36.60-38.37 | MS | pull, then push 0.6→5.9 %/f | whip | hero waves, red sky, cliffhanger |

## 3. Look / rendering
**Palette:**
- Plum darks: #482131 (24 %), #2b152b, #361b25.
- Mauve: #825258.
- Sky: cobalt #5684d1, #3970cc; lavender #a1b1da.
- Accents: #ce331d, #e77536, #ce5131. Teal jacket.

| metric | ref | ours |
|---|---|---|
| Y' p5/p50/p95 | .15/.43/.72 | .06/.18/.70 |
| Y' std | .18 | .22 |
| C* mean/p90 | 30.7/50.7 | 20.8/34.5 |
| shadow a*,b* (L* < 30) | +21,-6 | +10,+2.5 |
| Canny % | 6.7 | 3.7 |
| Laplacian var | 327 | 147 |
| grain | 0.78 | 0.87 |
| corner/centre | 0.78 | 1.15 |
| sky | L48 C55 #3970cc → horizon L72 C29 #85b4e7 | L49-50 C72-84 #006dfe, flat |
| face | #fdf7f7 L98 | #dcc2ab L80 C16 |

**Ink:**
- On characters only. The world has no edge pass. The only lines are texture creases (plank seams, stone rims, strata).
- Ink colour is #382a3d-#422733 (luma 40-48).
- Across the 6 refs, world ink varies (§10).

**Lighting:**
- Warm sun key with soft cast shadows.
- Saturated, hue-shifted shadows: sandstone lit #f39342 → shadow #6b1111; floor lit #a87d61 → shadow #51475d. Shadow/lit L* ≈ 0.45-0.55.
- AO, volumetric haze, sun shafts.
- Aerial perspective lifts the far background by +10-20 L*.

**Textures:** painterly. Low-poly striped sandstone, modelled ballast in 3-4 colours, wood grain, bricks.

**DOF:** mid background 1.5-3 px @576; close-ups 4-6 px; slight foreground softness; subject sharp.

**Post:**
- Bloom on headlight (~20 px @576), sun halo, sparks.
- Directional motion blur on whips (30-60 px).
- Mild vignette. Codec grain.

## 4. Characters
**Head:**
- Squashed circle. Face under the hat H/W 0.80-0.88; whole head ~0.92-0.95.
- Widest at 0.41-0.53 of the height. Rows at 30/50/70/90 % = .92/.95/.91/.65.
- Fill #fdf7f7 with an inner rim shade (outer 8 % of the radius -20..25 luma, strongest at the bottom and back).

**Outline:** 3.5-4 % of head W (10-11 px on a 293 px head), scaling with size. Colour #3a2a38, 1-2 px AA.

**Body:** bean card, height 0.8-1.0 head-heights. Width 0.6-1.0x head. Printed detail: suspenders, buttons, pocket, chain, bandana, fabric dots.

**Limbs:**
- Ink lines 7-8 % of head W.
- Ball hands 1.6x the limb width.
- Legs ≈ 1.4 head-heights. Figure ≈ 3.3-3.5 heads tall with the hat.

**Hats:** glossy (specular streak) or patterned; they overlap the head outline. Hair is a dark crescent that flips side on 3/4 turns.

**Features:**
- Brows are thick tapered strokes (~1.3x the outline).
- Eyes: dots, half-lid lines, ring+pupil shocked eyes (~18 % of head W), closed arcs.
- Mouths: D, line, oval, teeth.
- Extras: moustache, sweat drop, purple anger fill, outlined 2D steam puffs.

**Animation:**
- Expression changes every 2-6 f while talking.
- Blink is 4-5 f.
- Continuous bob (±4 px per 3-4 f).
- Props animate: splash, sparks, steam.
- Near-frozen frames 2 %, longest run 5 f.

**In the world:**
- Real shaped card shadows plus contact darkening.
- Cards take haze and DOF.
- The card is the only ink in the scene.

## 5. Editing / motion
| metric | ref | ours |
|---|---|---|
| visible hard cuts | 0 (+1 hidden) | 17 + flash cuts |
| dissolves | 5 (7-9 f) | 6 |
| views/s | 0.81 | ~0.35 |
| static/push/pull/pan % | 11/55/27/8 | 65/19/12/4 |
| speed p50/p90/p99 px/f | 4.0/22.5/60 | 0.06/4.5/31 |
| push median | 1.26 %/f (peaks 6-14) | 0.41 |
| roll p90 | 1.2°/f | 0.12 |
| near-frozen frames | 2 % (max run 5 f) | 33 % (32 f) |
| mean frame diff | 13.4 | 4.7 |

Grammar: "one long camera ride".
- Each beat opens with an arrival move: an ease-out push (2-14 → <0.3 %/f over 15-40 f) or a blurred whip.
- Static frames happen only while the character is busy.

## 6. Subtitles (same in all 6 refs)
| | ref | ours |
|---|---|---|
| case/font | lowercase, heavy grotesque | CAPS, black geometric |
| size | x-height 3.6 % W; ascender 4.7 % W | cap 4.9 % W, 2 lines |
| position | 1 line, baseline 0.716 H, centre 0.705 | centre 0.765 |
| stroke | 2-3 px black + soft 3-4 px shadow down-right | 5-6 px |
| colour | white only | white + yellow karaoke |
| words/card | 1.4, median card 0.40 s | 2-4 |
| timing | on word onset (median -0.01 s) | ok |
| animation | none, hard swap | highlight swap |

## 7. Audio
| | ref | ours |
|---|---|---|
| LUFS / LRA / TP | -17.0 / 3.4 / 0.0 | -15.0 / 2.3 / -1.3 |
| pace | 3.31 w/s (199 wpm) | 3.21 w/s overall |
| phrase pace p25/50/75 | 3.13/3.44/3.63 | 3.66/4.28/4.70 |
| pauses > 0.25 s | 6, max 0.32, 1.7 s total | 32, max 0.98, 14 s total |
| spectrum | full band to 16 kHz; >6 kHz 4.8 %; <120 Hz 1.9 % | band-limited ~10-11 kHz; >6 kHz 0.5 %; <120 Hz 3.7 % |
| music | quiet tonal bed, ~12-15 dB under the voice | heavier low end |
| SFX | whoosh on each whip, train chuff, clacks, sparks; 23 onsets | 26 onsets, boom at the end |
| end | voice to the last frame, cliffhanger | outro with pauses |

## 8. Ours vs ref and fixes
Gaps:
- Exposure too dark and crushed.
- Chroma dull in the mids while the sky is oversaturated.
- Darks are brown-black, not plum.
- World ink everywhere (the biggest gap).
- Character outline ~6.5 % of head W at luma 8-15, against the ref's 3.7 % at #3a2a38.
- Skin faces where the ref uses white.
- Camera 65 % static.
- 33 % frozen frames.
- 17 hard cuts.
- Subtitle style, size and position differ.
- VO full of pauses.

**Prioritized fixes** (three.js + postprocessing, canvas cards):

1. **Grade.**
   - Targets: Y' p5 .13-.16, p50 .40-.45, p95 .72-.80.
   - Exposure +1.0-1.3 EV; black lift out = .12 + .88*in.
   - Shadow tint for L* < 30: a* +15..22, b* -4..-8. Highlights ~neutral.
   - Mid saturation +25 %, so C* mean 28-32 and p90 48-55.
2. **World ink off by default.**
   - Keep ink on the cards only.
   - If world ink is used: 1.0-1.5 px @1080, #3a2a38 at 60-70 % opacity, depth edges only, faded to 0 beyond 40 % of the far range.
3. **Sky.** Gradient #3970cc → #85b4e7/#9ea9dd plus soft clouds. Kill #006dfe.
4. **Cards.**
   - Outline 0.037 x head W, colour #2e2030.
   - Limbs 0.075 x head W, ball hands 1.6x.
   - Face #fdf7f7 with an inner radial shade (outer 8 % -9 % luma, bottom/back bias).
   - Head H/W 0.92, widest at 0.45.
   - Glossy hat sprites.
5. **Card shadows.** Alpha-tested customDepthMaterial in the shadow map, plus a contact blob (r = 0.6 x body W, opacity .35).
6. **Faces.**
   - Mouth chart from Whisper timings, changing every 3-4 f.
   - Blink every 2-4 s (4 f).
   - Bob ±1.5 % of head H at 1-2 Hz.
   - Target < 5 % frozen frames, no hold > 10 f.
7. **Camera.**
   - Every beat opens with a 1-3 %/f push, cubic ease-out to < 0.3 %/f over 20-40 f, or a whip.
   - Whip: 75-110 px/f @1080 for 8-12 f, 30-60 px directional blur, plus a whoosh.
   - Scene changes as 7-9 f crossfades under motion, or a foreground-wipe hidden cut.
   - Static 10-25 %, one view per 1.2-1.6 s.
8. **Subtitles.**
   - Lowercase, 1-2 words (mean 1.4).
   - x-height 3.6 % W (font ≈ 72 px @1080), baseline 0.716 H.
   - White, 4-5 px @1080 black stroke, soft shadow offset (3,4).
   - No highlight, no pop; swap on the word onset.
9. **DOF, bloom, haze.**
   - Bokeh 3-6 px @1080 on the mid background, 8-12 px in close-ups.
   - Bloom: threshold .85, radius ~40 px @1080, intensity .6.
   - Fog = horizon colour, about +15 L* at the far plane.
10. **Lighting.**
    - Hemisphere light: ground #6b3040, sky #8fa6e0.
    - Hue-shifted saturated shadows, shadow/lit L* ≈ .5.
    - SSAO radius ~0.5 m, intensity .6.
11. **Audio.**
    - Continuous VO at 3.3-3.6 w/s with gaps ≤ 0.3 s.
    - Restore highs (+4 dB shelf at 8 kHz or a full-band voice).
    - High-pass music < 80 Hz, sitting 12-15 dB under the VO.
    - Whoosh per whip.
    - Master -16 ±1 LUFS.
12. **Detail.** Raise Canny density to 6-7 % and Laplacian variance to ~300 with painted mid-frequency textures, not lines.

## 9. Remake recipe
1. **Script.** Paradox-act hook → "You see," backstory → rival/boss conflict → public verdict → twist or cliffhanger last line. 125-200 words at 3.4 w/s in one take.
2. **World.** Painterly lit 3D, no outlines. Warm sun plus violet fill, soft shadows, AO, haze. Plum darks, cobalt sky, orange/crimson accents.
3. **Cast.** White heads with a 3.7 % #2e2030 outline, 7.5 % ink limbs, bean bodies with printed detail, glossy hats, real shadows.
4. **Camera.** Continuous ride: pushes at about 1.3 %/f median (up to 14), orbits, blurred whips, 7-9 f dissolves, 0 hard cuts, a view change every 1.2-1.5 s.
5. **Animation.** Faces change every 2-6 f, 4 f blinks, continuous bob, ink-drawn 2D FX.
6. **Post.** Y' p50 ~.43, C* ~30, bloom, vignette .8, light grain.
7. **Text.** 1-2 lowercase white words, thin stroke, 0.716 H, hard swap on the word onset.
8. **Sound.** Voice -16 LUFS, bed -13 dB under it, whoosh per whip, end on the last word.

## 10. Across all 6 reference videos
Folders: 2d6ddb83/, c80a8ed4/, e6543b32/, 22d21e47/, 8e4e5383/ (railroad = 1a7fa0df → ref/).

Watermarks:
- @alexi.yt1: railroad, Japan, cannon.
- @dida_sida: coaster.
- @mrsahuurx: dummies.
- @sticktaleyt: Swiss.

| video | content s | hard/diss | static % | push % | push p50 %/f | speed p50 | frozen % | Y' p5/p50/p95 | C* mean/p90 | shadow a*,b* | edge % | palette top | LUFS/LRA | w/s (gaps>.25) | sub y |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| railroad | 38.4 | 0(+1)/5 | 11 | 55 | 1.26 | 4.0 | 2 | .15/.43/.72 | 30/51 | +21,-6 | 6.7 | #482131 #825258 #a1b1da #5684d1 #ce5131 | -17.0/3.4 | 3.31 (6) | .705 |
| coaster | 32.5 | 2/2 | 26 | 45 | 1.02 | 1.7 | 8 | .10/.25/.70 | 35/57 | +12,-16 | 6.1 | #1f3277 #2d2d40 #265ec4 #100f1c #9c6456 | -18.7/7.6 | 3.67 (5) | .706 |
| dummies | 60.6 | 15/1 | 38 | 31 | 0.37 | 0.7 | 5 | .02/.22/.64 | 18/31 | +7,-1 | 5.9 | #12090f #5d433b #402721 #1c1f38 #886250 | -14.3/3.0 | 3.41 (19) | .711 |
| Swiss ice | 69.2 | 4/2 | 78 | 10 | 1.16 | 0.1 | 42 | .19/.53/.87 | 16/32 | +3,+7 | 5.8 | #584b3e #999a96 #dcd9d0 #a0bfd5 | -17.3/2.5 | 2.46 (28) | .708 |
| Japan | 45.6 | 1/4 | 26 | 54 | 0.40 | 0.4 | 11 | .08/.22/.81 | 25/42 | +16,-16 | 5.4 | #2f305d #171733 #4c1f1b #cbad9b | -14.1/2.7 | 3.58 (10) | ~.71 |
| cannon | 34.9 | 3/2 | 31 | 35 | 0.56 | 1.4 | 15 | .18/.37/.74 | 29/47 | +13,-4 | 4.9 | #63415f #2b1b27 #d3947b #7cbde2 #994025 | -16.6/5.6 | 3.49 (4) | .705 |
| ours | 70.3 | 17/6 | 65 | 19 | 0.41 | 0.06 | 33 | .06/.18/.70 | 21/35 | +10,+3 | 3.7 | #16121a #4a2314 #83614a #bb996a #096af0 | -15.0/2.3 | 3.21 (32) | .765 |

(The cannon upload starts mid-sentence. LUFS figures include the end card.)

**Constant (copy every time):**
1. White round heads (L ≈ 97-98) with a plum-black outline #2c1f28-#3a2a38 at 2.6-6 % of head W (typically ~4 %). Ink stick limbs ~2x the outline, ball hands, printed bean bodies, overlapping hats.
2. Characters sit in a lit, textured 3D set with DOF and bloom, cast shadows, and take scene light.
3. The same subtitle spec in all 6: lowercase, white, thin stroke plus shadow, one line at 0.705-0.711 H, 1.0-1.4 words/card, hard swap on the onset.
4. Coloured shadows (a* +3..+21, mostly violet b* < 0). Edge density 4.9-6.7 %.
5. One narrator at 3.3-3.7 w/s with few long pauses (Swiss excepted). Paradox-act hook, then "You see,", then a twist/punchline last line, no outro.
6. Constant face animation; frozen share 2-15 % (Swiss 42 %).
7. Loudness -14 to -19 LUFS, peaks near 0 dBTP.

**Varies:**
- World ink: none (railroad, Swiss), faint (Japan, coaster), 3-4 px prop outlines (cannon).
- Exposure and palette: saturated day (p50 .37-.43), night/moon/neon (p50 .22-.25), pastel (Swiss p50 .53, C* 16).
- Camera energy: continuous with 0-1 cuts (railroad, Japan), 15 cuts (dummies), nearly static plus title pills (Swiss).
- Push median 0.37-1.26 %/f.
- Cliffhanger "part 1" ending vs a closed punchline.

**Ours vs the family:**
- Ours falls outside the family range on: Y' p50 (.18 vs .22-.53), edge density (3.7 vs 4.9-6.7), subtitle y (.765 vs .705-.711), caps/yellow karaoke, skin faces, and frozen share (33 % vs 2-15 %).
- Its cut and static profile resembles dummies and Swiss, not the alexi.yt1 railroad/Japan style.
- Fix order: grade → subtitles → white faces with a thinner plum outline → world ink off → card shadows → face animation → continuous camera → VO pauses.
