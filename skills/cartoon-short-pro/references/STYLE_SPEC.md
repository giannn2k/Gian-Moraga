# Two REA methods compared, and the merged style spec

- **A** = rea-video tool, with the agent reviewing frames by eye: `rea-video/REPORT.md`.
- **B** = manual reverse-video measurement: `reverse-video/REPORT.md`.

Both ran on the same 6 reference videos. The railroad video got the deep pass.

## Where both methods agree (high confidence)
| Topic | Finding |
|---|---|
| Brightness | Ours is far too dark. The ref's mid-brightness is 0.43 against our 0.18 (B). 23% of the ref's pixels are near-black against 56% of ours (A). |
| Shadows | The ref's shadows are violet-plum (a* ≈ +18..21, b* ≈ −6..−11). Ours are brown (b* positive). |
| Colour | The ref is much more colourful (A: 80 vs 59; B: C* 31 vs 21). Orange or warm key against cobalt/ultramarine. |
| Sky | A soft gradient from #3970cc/#4f80d1 to #85b4e7/#98addc, plus clouds. Ours is a flat #006dfe/#0d69ea, too saturated. |
| World ink | None in the railroad video. Thin and tinted in 2 of the 6 at most. Never thick black like ours. |
| Heads | White (#f8f8f8–#fdf7f7), not skin-coloured. Slightly wider than tall (B: H/W 0.92–0.95; A: w:h 1.05–1.15). Not a perfect circle. |
| Cuts | 0 hard cuts in the railroad video. Whips, fly-throughs and 7–18 f dissolves. A new view every 1.2–1.6 s. Ours has 17–26 hard cuts. |
| Camera | Always moving, wide lens, low camera, motion blur on whips. Ours is static for 65% of frames. |
| Vignette | Always present (corner/centre 0.78 in the railroad video). Ours has none. |
| Subtitles | White, black stroke plus soft shadow, 1–2 words, one line, centre at ~0.70 H, no yellow highlight, hard swap on the word onset. |
| Voice | One narrator at ~200 wpm (3.3 w/s) with tiny pauses. Ours has 14 s of pauses. |
| Loudness | −16 to −17 LUFS. Ours is −15. |

## Where they disagree, and the resolution
| Topic | A says | B says | Resolution |
|---|---|---|---|
| Subtitle case | sentence case | lowercase | **Sentence case.** I checked crops myself ("He sawed", then lowercase words mid-sentence). B saw mostly mid-sentence words. |
| Character outline width | 6–9 px @1080 (~1.5% of head W) | 3.5–4% of head W, from luma profiles | **Use B (~3.7% of head W, plum-black #2e2030–#3a2a38).** B measured it; A estimated by eye. |
| Head shading | flat, no gradient | soft inner rim shade (outer 8% ~10% darker) | Use B's subtle rim shade. It is barely visible, and so it is harmless if wrong. |
| Music bed | none, or ≥18 dB under the voice | quiet tonal bed 12–15 dB under | Bed at ≥15–18 dB under the voice, high-passed. No march. |
| DOF | we already blur enough; keep it moderate | 3–6 px mid background, 8–12 px close-ups | Keep the current lens blur and slightly reduce it on wide shots. |
| Animation holds | pose holds 0.5–2 s | faces change every 2–6 f; 2% frozen frames | Both are true: body poses hold while faces, the bob and the camera keep changing. Target: frozen frames < 5%. |
| Clothing | darker inner edge band ~15% | printed detail, glossy hats | Do both. |

## Method comparison
| | A (rea-video) | B (manual) |
|---|---|---|
| Setup | pip install, about 400 MB of models | none |
| Runtime | 13–23 min per video, plus review | about 25 min for all 6 |
| Strengths | stems (voice/music/SFX separation), OCR subtitle timeline (.srt/.ass), per-beat keyframes, a narrative and acting table, HTML reports | precise pixel measurements (outline widths, camera speed %/f, frozen frames, colour percentiles), side-by-side crops |
| Weaknesses | pixel-only verdict was wrong (live action 87%) until the eye review; merges whip-joined beats into one long "shot"; its remake plan targets AI video generators, not our pipeline | no stems or OCR; some detector noise, checked by hand |
| Verdict | best for audio, subtitle timing and story structure | best for look-dev numbers |

## Merged build spec (targets for our pipeline)
1. **Grade.**
   - Y' p5/p50/p95: .13–.17 / .40–.45 / .72–.80.
   - Under 25% of pixels below L*25.
   - Shadow tint: a* +15..20, b* −6..−11.
   - C* mean ~30, p90 ~50. Colourfulness 75 or higher.
2. **Light.** Warm sun key #ffd9a8 at 40–50° elevation. Hemisphere fill: sky #8fa6e0, ground #6b3040–#b0603a. AO, plus haze in the horizon colour.
3. **Sky.** Gradient #3970cc → #98addc, plus painted clouds.
4. **World ink.** Off by default. Optional mode: 2–3 px @1080, tinted, depth edges only, faded with distance.
5. **Cards.**
   - Head: white egg, H/W 0.92, widest at 0.45.
   - Outline 3.7% of head W, #2e2030.
   - Ink limbs 7.5% of head W, ball hands.
   - Bean bodies with printed details and an inner band. Glossy hats.
   - Real shadows in the shadow map.
6. **Faces.** A change every 3–6 f while talking. 4 f blinks. Bob. Frozen frames < 5%.
7. **Camera.**
   - No hard cuts.
   - Every beat opens with an ease-out push (1–3 %/f, peaking up to 14) or a whip (75–110 px/f, directional blur, whoosh).
   - Dissolves of 7–15 f.
   - A view every 1.2–1.6 s. Wide FOV, low camera.
8. **Post.** Vignette corner/centre ~0.78. Bloom (threshold .85, intensity .6). Moderate lens blur.
9. **Subtitles.**
   - Sentence case, heavy rounded sans, white, ~4–5 px @1080 black stroke plus a soft shadow.
   - 1–2 words per card.
   - Line height ~5% of H, centre at ~0.70 H.
   - No highlight, hard swap.
10. **Audio.** Continuous VO at ~3.3–3.5 w/s with gaps ≤ 0.3 s, full-band. Bed ≥15 dB under, high-passed. A whoosh per whip. −16 LUFS.
11. **Story.** 35–60 s. A paradox-act hook ("He sawed gaps into a railroad…"), then "You see,", then conflict, then a twist or cliffhanger last line. No outro.
