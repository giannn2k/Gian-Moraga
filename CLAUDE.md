# Daily YouTube Short: instructions for Claude

Goal: post ONE new ~45-60 s vertical animated short to the owner's YouTube channel
"make the world better" (@maketheworldbetter22) every day.

## Each run
1. `bash setup.sh` (rebuilds the studio at /home/user/lighthouse-short, voices at /home/user/voices).
2. Topic: a true, funny, little-known history/science story with a twist ending. Not already in POSTED.md.
   Use vidIQ (keyword research / trending / outliers) to pick one people search for. Check facts (names, dates, laws).
3. Script: brainrot pacing. Hook in the first 2 s, a gag every few seconds, plot twist at the end, ~130-150 words, English.
   Follow skills/cartoon-short-pro/SKILL.md (pipeline, look, QA rules, continuity checklist).
   Style templates: src/videos/molasses ("The Syrup Wave", stick-figure look the owner asked for) and src/videos/stink.
   Reuse existing sets/props/characters where they fit; build only what the story needs.
4. Voice: natural, happy, young male, NO effects (no pitch shift, no time-stretch, no reverb).
   - Prefer the ElevenLabs connector (check account_get_usage first: script characters must fit the remaining credits).
     ElevenLabs reads ~2.3 words/s (a 150-word script came out 72 s). Voice FIRST, then time the animation to the voice;
     keep it ~110-120 words for <=55 s. Never speed it up more than 1.1x.
   - Else Kokoro `am_eric` spoken at the needed speed natively (projects/stink-short/voice/kok_final.py). Never clone a real person.
   - Whisper-check every line (asr.py); retake any misheard word.
5. Captions ON (min 0.25 s per card), synthesized music + SFX, -16 LUFS.
6. Render HD 1080x1920 (scripts/render_film.sh), encode, run frame QA. Watch a stills sheet. Fix before posting.
7. Upload: vidIQ `vidiq_video_upload` (localFile) to get a hosted URL, then Zapier YouTube `upload_video`
   with privacy_status "public", made_for_kids false, a hooky title with #shorts, a 1-2 line description, tags.
8. Append the date, title, topic and YouTube link to POSTED.md, commit, push to main.
9. If any step fails or QA finds a real defect: do NOT post. Report what broke.

## Never
- Copy another creator's characters, scripts, voice, or name a reference channel.
- Post anything unverified, hateful, sexual, or about a private person.
