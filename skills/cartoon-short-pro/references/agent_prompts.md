# Builder agent prompts

Templates proven on the stink short. Replace the <…> parts. Run the agents in the background and in parallel.

## World builder
> Build the 3D world for a new vertical cartoon short "<title>" (<story, place, year>) in the Remotion + three.js project ~/lighthouse-short. Work autonomously.
>
> **Read first:**
> - `~/.claude/skills/cartoon-short-pro/references/STYLE_SPEC.md`. This is the look to hit, with measured targets: brightness percentiles, violet shadows, sky gradient, haze, painterly textures plus AO, NO ink on the world, vignette .78, bloom.
> - Pattern after `src/videos/stink/world/` (StinkWorld class: constructor(kit, gl, scene), update(f, state, cam), anchors, grade, bloom, exposure, charLight; preload…World; presets.ts; assets.ts with Poly Haven CC0 GLBs at native metre scale; tex.ts canvas textures).
>
> **Build** `src/videos/<name>/world/` exporting <Name>World / preload<Name>World. Sets, placed apart in one scene: <list each set, with the props and the anchors you need>. Light presets: <day/interior/…>. Every set must look rich from a low wide camera 0.3-1.5 m high and from a medium aerial.
>
> **Verify:**
> - Register a sandbox composition `<Name>World` {set, view, light, f, state}.
> - Render stills of every set at 1080x1920. Rendering uses SwiftShader `--gl swangle`, one process, concurrency 1.
> - Measure each still with `scripts/stinkqa.py` against the targets, and compare side by side with reference frames.
> - Iterate at least 3 rounds. `npx tsc --noEmit` must be clean. Stay at or under ~6 s/frame.
> - Don't touch `chars/` or the cast files.
>
> **Final message:** anchors, presets, numbers vs targets, s/frame, sheet paths, weaknesses.

## Cast builder
> Build the cast for "<title>" using the existing egg style (`src/videos/chars/egg.ts`, `style: "egg"`; pattern: `chars/london.ts` and `stink/drawstink.ts`, `stink/cast.ts`).
>
> **Make:**
> - `src/videos/chars/<place>.ts` cast map. Original designs; period costume: <list characters with looks and props>.
> - `src/videos/<name>/drawX.ts` adapter.
> - `src/videos/<name>/cast.ts`: copy `stink/cast.ts`, which has sun-facing shadow proxies and contact blobs.
> - Add any missing poses, props or gags to `egg.ts` without breaking existing ones.
>
> **Verify:**
> - Character sheets on grey and on a bright background, plus side-by-sides with reference crops.
> - A 2 s face strip showing changes every 3-6 f.
> - `npx tsc --noEmit` clean.
>
> **Final message:** API summary, sheet paths, weaknesses.

## Audio builder
> Make the final mix for "<title>" in `~/lighthouse-short/audio`.
>
> **Inputs:**
> - Narration: `~/<name>-short/voice/voice.wav`.
> - Word times: `src/videos/<name>/words.json`.
> - Picture: TOTAL frames at 30 fps. The mix must be exactly TOTAL/30 s.
>
> **Method:** copy `audio/stink_sound.py` to `audio/<name>_sound.py` (it reuses `molasses_sound.py`, `lastmatch_sound.py` and `audio_tpl/`) and rewrite the `FR` dict and cues.
> - Voice: restore the top end (band copy plus shelf, no exciter crackle), light compression.
> - Music: an original comic bed of <style, BPM>, ≥ 15 dB under the voice, high-passed at 80 Hz, with stings on gags, a dropout at the twist, and a button on the last word.
> - SFX: a whoosh on every whip frame (<list>); fast moves (<list>); gags (<list with frames>). SFX never mask words. Crowd and voice-like sounds must be synthesized with no real words.
>
> **Targets:** −16 LUFS ±0.5, TP ≤ −1 dBTP, margin ≥ 15 dB on words, no clicks. Copy the mix to `public/<name>/mix.wav`.
>
> No .md files. **Final message:** measured numbers and the cue list.
