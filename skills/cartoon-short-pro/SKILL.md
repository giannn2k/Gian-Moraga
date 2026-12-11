---
name: cartoon-short-pro
description: Make a ~45-60 s vertical (1080x1920) funny history/science story short in the reverse-engineered "egg-head cartoon cards in a painted 3D world" style (white egg heads with thin plum outlines, ink-line limbs, bright painterly 3D sets with violet shadows and NO world outlines, a camera that never hard-cuts, whips with motion blur, 1-2-word white captions, fast single-voice narration, comic SFX + quiet bed). Rendered with three.js inside Remotion. Proven on "The Smell That Saved London" (2026-12-10). Use when the user asks for another short "like the stink/London video", "in the ricks clips style", "the egg-head cartoon style", a brainrot-funny history short with a plot twist, or says "use the pro cartoon short skill". Also covers reverse-engineering a new reference channel (REA) to update the style.
---

# Cartoon short PRO (egg-head cards + painted 3D world)

The proven example is **The Smell That Saved London**: the Great Stink of 1858, 51.5 s, 30 shots, no hard cuts.

**Where it lives:**
- Remotion project: `~/lighthouse-short` (composition `Stink`, code in `src/videos/stink/`).
- Voice: `~/stink-short/voice/`.
- Audio script: `audio/stink_sound.py`.
- Look spec: `references/STYLE_SPEC.md`, the merged result of two reverse-engineering passes over 6 reference videos.

If the project folder is gone (fresh container), unpack the kit; see "Setup".

## User rules (always)
- **Script first.** Send the script before making the video, then "just do it" once approved.
- **Script shape:** hook in the first second, funny/brainrot energy throughout, plot twist at the end. Facts must be true; list sources in `SCRIPT.md`.
- **Never copy the reference.** Use the reference channel's look and rhythm only. Never copy its characters, scripts, signs or shots, never name the channel in the video, and never publish its videos.
- **Captions ON** in this style (the user asked for them). English only. One steady narrator voice.
- **Verify everything** with numbers and contact sheets before sending. Report weaknesses honestly.
- **Agents:** be economical. 3 parallel builders (world, cast, audio) is the sweet spot. The 5-hour usage limit stops agents mid-task; resume them with SendMessage after the reset and don't restart them.

## The look (targets; measure, don't guess). Full table: references/STYLE_SPEC.md
| Area | Target |
|---|---|
| Brightness | Y' p5/p50/p95 ≈ .13-.17 / .40-.45 / .72-.80; < 25 % of pixels below L*25 |
| Colour | C* mean ~30, p90 ~50 |
| Shadows | violet-plum (a* +15..20, b* −6..−11), never brown |
| Light | warm sun key #ffd9a8 at 40-50° elevation; hemisphere fill sky #8fa6e0 over a warm ground |
| Sky / haze | sky gradient #3970cc → #98addc with clouds; haze in the horizon colour; painted textures on every big surface; AO |
| Outlines | **no ink pass on the world**; characters carry their own drawn outline |
| Post | vignette corner/centre ≈ .78; bloom (threshold .85, intensity .6); moderate lens blur; camera motion blur (common/motionblur.ts) |
| Characters (chars/egg.ts, `style: "egg"`) | white #fdf7f7 egg head H/W .92; outline #2e2030 at 3.7 % of head W; ink limbs 7.5 %; ball hands; printed bean bodies with an inner band; glossy hats; faces change every 3-6 f on their own (alive layer); real card shadows |
| Camera | no hard cuts. Each beat opens with an ease-out push or arrives on a whip (6 f out + 10 f settle, blur hides the switch), or uses a 10 f dissolve ONLY where no characters are on screen (a dissolve over people leaves see-through ghosts; user QA flagged it). Default between shots = whip. A new view every 1.2-1.8 s. Wide lens (fov 50-70), low camera |
| Captions (stink/Subtitles.tsx) | 1-2 words per card (short words join the next word), sentence case, Montserrat 800, 84 px, white, 9 px dark stroke + soft shadow, centred at 0.70 H, hard swap on the word onset; no card may stay up < 0.25 s (merge into the neighbour). Keep faces above ~0.62 H so captions never cover them |
| Voice | one take, ~3.3-3.5 words/s, gaps ≤ 0.3 s, full-band (restore the top end), −16 LUFS |
| Music / SFX | bed ≥ 15 dB under the voice; a whoosh on every whip; comic SFX on gags |
| Script | 150-180 words for 45-55 s. Odd-action hook → "You see," → escalation with gags → consequence → "But here's the twist." → punchline last line, no outro |

## Pipeline
1. **Topic and script.** Pick one true, visual, funny story with a twist (a wrong reason with a right result, an accidental cause, an ironic outcome).
   - Write `~/<name>-short/SCRIPT.md` with facts and sources.
   - Send the script to the user and wait for approval.
2. **Voice.** Write `voice/script.json` (one line per beat; isolate gag lines like "Poop soup!" as their own line).
   - Copy `~/lighthouse-short/voice_tools/` (tts.py, asr.py, align.py, tts_fit.py, retake.py) to `~/<name>-short/voice/`.
   - Default narrator (matched to the reference narrator's measured pitch/formants, stock speaker, NOT a clone): piper `en_US-libritts_r-medium` speaker **441**, length_scale 0.85, then +2 semitones (librosa pitch_shift) -> f0 median ~186 Hz (ref 195 Hz). `tts.py` with ryan-high 0.82 is the deeper fallback.
   - `retake.py <onnx> 441 0.85 <line> <must,words>` loops takes until whisper hears the key words (use on gag lines and names); `tts_fit.py` fits each line into existing sentence slots when re-voicing a finished cut.
   - Never clone a real creator's voice; match characteristics only and tell the user so.
   - Then `asr.py voice.wav words_raw.json` (faster-whisper small.en, numpy input).
   - Then `align.py <project>/src/videos/<name>/words.json` (script words get Whisper times).
   - **Check:** read the Whisper transcript. Fix mispronunciations with the SAY map, rewording, or a `take_line<N>.wav` override picked by a retry loop. Single-word sentences and names often fail.
   - Target ~3.3 w/s.
3. **Builders in parallel** (background agents, each with a sandbox composition and stills; prompts in `references/agent_prompts.md`):
   - **World:** `src/videos/<name>/world/` exposing `<Name>World` / `preload<Name>World` with anchors, light presets and state flags (pattern: `src/videos/stink/world`). Iterate stills against the targets with `scripts/stinkqa.py`.
   - **Cast:** a new `chars/<place>.ts` cast map plus `<name>/drawX.ts` adapter (copy `london.ts` / `drawstink.ts`). `chars/egg.ts` already has poses, expressions, props and gags (gag green wipe, anger, mask, sweat, stink lines, steam, tears).
   - **Audio:** once the shot plan exists, copy `audio/stink_sound.py` and edit the `FR` dict and cues. Output exactly TOTAL/30 s, −16 LUFS, TP ≤ −1, bed margin ≥ 15 dB, click scan clean.
4. **Shots** (`src/videos/<name>/shots.ts`; copy `stink/shots.ts`). One beat per clause, ~30 beats per 50 s.
   - Use the helpers `push`, `wIn`/`wOut` (whips), dissolves (`tin: "diss"`; start the incoming keys 5 f early) and `tin: "move"` continuous moves.
   - Place reactions 0-3 f before their word, and kicks on punch words.
   - Register `<Name>` and `<Name>Draft` (15 fps) in `src/Root.tsx`.
5. **Framing pass.** Run `COMP=<Name> node scripts/stills.mjs out/<name>/s1/f <one frame per shot> 0.4`, make a contact sheet, and look at it.
   - Fix: characters too small or missing, heads cut, captions over faces, cameras inside walls, wrong facing.
   - Repeat until clean (usually 3 rounds).
6. **Render.** `bash scripts/render_film.sh <Name> <name>hd <TOTAL-1> 3 1`.
   - Single-concurrency processes, which avoids SwiftShader tiling. Missing frames are re-rendered automatically.
   - About 3-6 s/frame per process; 1546 f took about 50 min with 3 processes.
7. **Encode.** `bash scripts/encode_seq.sh out/<name>hd/seq 30 public/<name>/mix.wav ~/<name>-short/<Title>_HD.mp4` (numeric frame order, x264 crf 17, aac 256k).
8. **QA, then send.**
   - Run `python3 scripts/frameqa.py <mp4>`: 0 tiled/black/frozen frames; pops only at whips and kicks.
   - Compare grade numbers against the targets, and check a 1-frame-per-shot sheet plus caption timing.
   - Check `ffprobe`: 1080x1920, 30 fps, duration = TOTAL/30.
   - Send with SendUserFile and an honest list of weaknesses.

## Setup (fresh container)
- **Unpack the kit:** `kit/project-kit.tar.gz` → `~/lighthouse-short`, then run `npm i` there (Remotion 4, three r170, @react-three/fiber 8, postprocessing 6). It contains src, scripts, audio, audio_tpl, fonts and all Poly Haven CC0 assets.
- **Python:** `pip install piper-tts faster-whisper scipy numpy pillow opencv-python-headless`.
  - Voice model: `en_US-ryan-high.onnx` (+ `.json`) from rhasspy/piper-voices on Hugging Face.
  - Set `HF_HOME` to a scratch dir for Whisper.
- **Chromium:** `/opt/pw-browsers/chromium` with `--gl swangle`.

## Reverse-engineering a new reference (REA)
When the user brings new reference videos, run two methods in parallel and merge them:
1. The rea-video tool (github.com/JuneYaooo/rea-video): `pip install -e ".[ocr]"`, `decompose --lang en --ocr-lang en`, then review by eye and `apply-review`.
   - Its pixel-only verdict is unreliable, so always review by eye.
   - Best for stems, caption timeline and story.
2. A manual measurement pass: `references/rea_scripts/` (motion.py camera speeds and cuts, look.py palette/Lab/edges, head.py outline widths, csheet.py, sbs.py side-by-sides, asr.py).
   - Best for look-dev numbers.
- Merge both into a new STYLE_SPEC with agree/disagree tables, resolve conflicts by checking frames yourself, then update the targets above.
- Subagents can't write .md report files. Have them return the report text, then save it yourself.

## Continuity checklist (from the user's QA of the London short)
- Counters/calendars must count the right span ("18 days" = 18 pages) and end on a visible page.
- Running toward a goal: track from the side (facing set), never runners coming at the camera while the line says "for the door".
- People in boats/vehicles sit INSIDE (check the hull hides the legs); oars shipped in oarlocks or in hands, never floating.
- No two characters at the same screen x at nearby depth (check every multi-character still).
- Camera paths must not pass through props (ladders, curtains) - check the in-between frames, not only key frames.
- Real names/laws spelled exactly (e.g. Metropolis Management Amendment Act 1858).
- End on a one-beat button after the last word (callback gag), not on the last word.

## Known weaknesses (to improve next time)
- Smell/smoke clouds read as blotchy purple-green blobs.
- The skyline is plain boxes.
- Chamber benches read as flat ramps.
- Characters have front/3-4 views only.
- Exterior blacks are a bit light on water-filled frames.
