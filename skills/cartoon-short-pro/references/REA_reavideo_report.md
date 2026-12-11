# rea-video report: "Why Perfect Railroads Don't Work" (alexi.yt1) vs "The Syrup Wave"
(Written by the rea-video agent; saved by the main session.)

Reference: `1a7fa0df…mp4`, 576x1024, 30 fps, 42.4 s (38.37 s content + 4.0 s TikTok end card).
Ours: `The_Syrup_Wave_HD.mp4`, 1080x1920, 30 fps, 70.3 s.
All px values are for a 1080-wide frame unless stated. Times are reference seconds.

## 1. Tool run log
| Step | Command | Result |
|---|---|---|
| Install | `pip install -e ".[ocr]"` + `pip install sherpa-onnx` | OK. Models auto-downloaded: OCR en, UVR-MDX vocals/music, bandit-v2 SFX, SenseVoice ASR. Nothing skipped. |
| Decompose ref | `rea-video decompose <ref> -o compare/rea/rea-video --lang en --ocr-lang en` | OK, 758 s, 9 "shots" |
| Decompose ours | same → `ours/` | OK, 23 min, 37 shots, no review |
| Review ref | `rea-video review` → `review_answers.json` filled by eye → `rea-video apply-review --by claude-agent --lang en` | "merged 9/9 shots, 6 changed: live_action→cg_3d" |
| Zoom checks | `rea-video tiles` on 3.4–4.0, 9.1–10.7, 16.9–18.9, 26.2–30.9, 36.0–38.4 | transitions and animation |
| 5 extra refs | decompose + light review + apply-review each | all OK |
| Own measurements | ffmpeg ebur128, scene filter, OpenCV (k-means, Lab split, Laplacian, vignette, frame diff) | numbers below |

- VLM line before review: "No VLM; pixel statistics only".
- VLM line after review: **"claude-agent reviewed 9/9 shots by eye; merged into the verdict"**.
- Verdict: 3D render 91% + code/template 9% (end card), confidence 0.746.

Tool caveats:
- The pixel-only pass said "live action 87%". That was wrong; the review fixed it.
- The cut detector merged 11.6–28.4 s into one "shot" because there are almost no hard cuts.
- The tool's lighting line ("soft frontal flat light, cool") is a pixel average. The frames show a warm sun key with violet sky fill.

## 2. Shot list (beats)
About 24 beats in 38.4 s, one every ~1.6 s. The only hard cut is into the end card.

Transitions are whips (3.6, 8.5, 21.3), fly-throughs (4.0–5.5, 9.2–10.3) and dissolves (11.3, 26.2, 28.4, 31.0, 36.0). Content runs:
- 0–3.6: engineer saws the rail; train passes.
- 4–10.3: aerial canyon, cranes, worker over the void, desert fly-through.
- 10.3–13.3: banner and tycoon; workers on a beam.
- 13.3–21.3: boss inspects the gap; purple head fill and steam; 2-shot.
- 21.3–28.4: rival bridge; low dolly on smooth rails; push through a window to the tycoon's tea.
- 28.4–34: the clickety-clack car and the sweating boss; the newspaper.
- 34–38.37: the station switch; MAY 1880 calendar and thermometer; engineer cliffhanger.

## 3. Rendering / look
- **Type:** 3D game-engine render of a painted, stylised world, with 2D character cards as camera-facing billboards.
- **Palette:**

  | Hex | Share | Where |
  |---|---|---|
  | #dd6531 | 9.2% | sunlit rock |
  | #6f2726 | 11.7% | shade strata |
  | #936058, #b68c85 | 13 + 9% | ballast and planks |
  | #4f80d1 | 9.5% | sky zenith |
  | #98addc | 10.2% | horizon and haze |
  | #1f3490 | 6.4% | abyss |
  | #302133 | 15.6% | darkest shadows (violet) |
  | #f8f8f8 | — | heads and clouds |

- **Reference vs ours:**

  | | ref | ours |
  |---|---|---|
  | mean V | 0.61 | 0.40 |
  | L* p5/p95 | 17.2/76.0 | 4.4/71.9 |
  | Hasler colourfulness | 79.7 | 59.2 |
  | pixels below L*25 | 23% | 56% |

- **Shadows (L 0–25):** ref a* +18, b* −10.6, chroma 27. Ours a* +10.7, b* +3.6, chroma 17.5.
- **Lighting:** warm sun key at 40–50° elevation; strong cool sky fill; soft cast shadows; baked AO; sun haze; interiors lit by practical lamps with glow.
- **Outline on 3D:** none. Edges come from painted value changes.
- **Textures:** hand-painted strata, modelled ballast, wood grain. No flat large surfaces.
- **DOF:** moderate. Laplacian top/bottom ratio 0.20 for the ref, 0.14 for ours, so we already blur enough.
- **Vignette:** ref corner/centre 0.78; ours 1.29 (none).
- **Bloom:** on the headlight, the lamps and the sun.

## 4. Characters
- **Head:**
  - Squashed egg, w:h about 1.05–1.15, flatter on top.
  - Wobbly hand-drawn outline.
  - Pure white #f8f8f8, no gradient.
- **Hats:** flat shapes; the bowler has one specular streak.
- **Body:**
  - Head height ≈ torso height. Torso is a rounded sack, 0.9–1.0x head width.
  - Limbs are about 5 px black strokes. Legs are about 1.2x head height. Total height about 3.2 heads.
- **Clothing:** flat colours plus a darker inner edge band (~15% darker, 10–14 px), with buttons and a watch chain.
- **Faces:** dot or oval eyes, thick angled brows, line mouth or grid teeth.
- **Gags:** sweat drop, steam puffs, round shock eyes, an 8-frame purple fill wipe.
- **Animation:**
  - Pose and expression swaps held 0.5–2 s, plus a bob.
  - The camera moves on ones.
  - No lip-sync; the voice is off-screen narration.

## 5. Editing & motion
| | ref | ours |
|---|---|---|
| hard cuts | 0 | 26 in 70 s |
| beat length | ~1.6 s | — |
| narration | 199 wpm | — |

- Beat changes fall on clause starts.
- Camera moves:
  - push-ins on characters;
  - aerial fly-throughs with motion blur;
  - whips;
  - an arc around a character;
  - a push through a window;
  - a lateral slide;
  - a tilt-down sting at the end.
- Lens is wide (18–24 mm equivalent); the camera sits 0.3–1.5 m above the ground.
- No zoom punches or shakes.

## 6. Subtitles
- **Font and colour:** heavy rounded sans (Montserrat ExtraBold/Black class), **sentence case**, punctuation kept. White #f8f8f8 with a black stroke (~3.5% of line height) and a soft shadow.
- **Size and position:** line height 5.1% of H; top of text at 67.8% of H; single row.
- **Cards:** median 1 word (mean 1.27). Hard-in, no highlight.
- **Ours:** caps, 2 words, 2 rows, yellow highlight, 5.9% at 73%.

## 7. Audio
- **Loudness:** ref −16.4 LUFS integrated, LRA 5.6, peak +0.1. Ours −15.0, LRA 2.3, peak −1.3.
- **Voice:** one narrator at 199 wpm with tiny pauses; the tool leans TTS. Ours runs at 183 wpm.
- **Music:** none, or at least 18 dB under the voice (music stem −35.4 against vocals −17.0). Our march sits only 12 dB under.
- **SFX:** quiet. About 12 low-confidence clicks and dings on subtitle pops and events.

## 8. Prioritised fixes
1. **Exposure** +0.6 EV or more. Under 25% of pixels below L*25; mean V about 0.6; L* p5 15–18.
2. **Lighting split.** Warm sun key #ffd9a8 plus a hemisphere fill (sky #8fa6ff, ground #b0603a). Shadow a* +15…+20, b* −8…−12.
3. **Palette.** At least 20% cool hues per frame; any one brown at most 35%; colourfulness 75 or higher.
4. **Sky and haze.** Gradient #4f80d1 → #98addc plus clouds; fog in #98addc.
5. **Textures and AO.** Painted albedo on all big surfaces; N8AO/SSAO; no wall filling more than 60% of the frame.
6. **3D outline.** Drop it, or 2–3 px tinted (surface × 0.3) and faded beyond 15 m.
7. **Characters.** White egg heads (w:h 1.1); wobbly outline; darker inner clothing band; expression swaps on stressed words; gag overlays.
8. **Camera.** Whips and fly-throughs with motion blur instead of cuts; 0.3–0.6 s dissolves; never fully static; vertical FOV 70–85°; low camera; a beat every ~1.5 s.
9. **Post.** Vignette 0.78; bloom (threshold .85, intensity .6); keep DOF moderate.
10. **Subtitles.** 1 word, sentence case, white, 5.1% at 67.8%, hard-in.
11. **Audio.** Drop the march or put it ≥ 18 dB under; −16 LUFS; ~200 wpm; small clicks and dings plus diegetic SFX.
12. **Structure.** 35–45 s, ending on an open question.

## 9. The tool's remake recipe (`video/remake.md`)
- **Plan:** 5 MiniMax H3 calls over 4 generation units, with key frames per shot, character anchors, TTS, the SRT and 12 SFX.
- **Correction:** its draft prompts wrongly say "hard cuts, soft frontal light, cool".
- **Useful for us:** the per-beat key frames, `packaging/overlays.ass` and the acting table.

## 10. Across all 6 reference videos
| | railroad | coaster | dummies | Swiss | Japan | fire ships |
|---|---|---|---|---|---|---|
| channel | alexi.yt1 | dida_sida | mrsahuurx | sticktaleyt | alexi.yt1 | alexi.yt1 |
| content s | 38.4 | 31.9 | 60.0 | 65.6 | 45.0 | 34.3 |
| hard cuts/min | 0 | 1.9 | 16.0 | 0 | 0 | 0 |
| wpm | 199 | 220 | 200 | 153 | 215 | 201 |
| LUFS | −16.4 | −18.7 | −14.3 | −17.3 | −14.1 | −16.6 |
| voice − music dB | 18.4 | 13.9 | 17.4 | 15.3 | 17.3 | 18.5 |
| mean V / colourfulness | .61/80 | .52/80 | .35/46 | .58/56 | .48/59 | .59/75 |
| shadow a*/b* | +18/−11 | +10/−20 | +8/−2 | +3/+6 | +13/−13 | +13/−5 |
| % px L*<25 | 23 | 37 | 52 | 11 | 45 | 17 |
| vignette | .78 | .64 | .59 | .86 | .45 | .70 |
| 3D ink | none | none | none | none | thin 2–3 px | thin brown 3 px |
| head | white egg | white egg | peach egg | white egg | cream egg | pale-pink egg |
| subs (words/card, height, top) | 1, 5.1%, 67.8% | 1, 4.8%, 67.9% | 2, 4.1%, 69% | 2, 4.2%, 65.3% | 1, 4.5%, 67.8% | 1, 5.2%, 67.7% |

**Constant:**
- Painted 3D world plus flat egg-head billboard cards with bold hand-drawn outlines; no lip-sync.
- Continuous camera with whips, fly-throughs and dissolves.
- White stroked subtitles, sentence case, 1–2 words.
- ~200 wpm, voice-led mix.
- A vignette is always present.
- One story with a twist or cliffhanger.

**Varies:** shadow colour (cool in 4 of 6), time of day, head fill, thin world ink in 2 of 6 (never thick black), DOF strength, a music bed (Swiss only).

Output folders: `compare/rea/rea-video/` (report.html, VIDEO.md, video/, shots/, stems/, packaging/), `ours/`, and `<id8>/`.
