#!/usr/bin/env bash
# Rebuild the video studio in a fresh cloud session. Idempotent. Run from the repo root: bash setup.sh
set -u
R=$(cd "$(dirname "$0")" && pwd)
S=/home/user/lighthouse-short
# 1. studio working copy (the render scripts use this path)
mkdir -p "$S"; cp -rn "$R/studio/." "$S/" 2>/dev/null || cp -r "$R/studio/." "$S/"
mkdir -p "$S/public/ph"; [ -d "$R/assets/ph" ] && cp -rn "$R/assets/ph/." "$S/public/ph/"
(cd "$S" && [ -d node_modules ] || npm ci --no-audit --no-fund)
# 2. skill
mkdir -p /root/.claude/skills; rm -rf /root/.claude/skills/cartoon-short-pro; cp -r "$R/skills/cartoon-short-pro" /root/.claude/skills/
# 3. python tools
pip install -q piper-tts faster-whisper scipy numpy librosa soundfile kokoro-onnx pillow opencv-python-headless 2>&1 | tail -1
# 4. voice models (Kokoro: natural male voice "am_eric"; piper as fallback)
V=/home/user/voices; mkdir -p "$V/kok"
HF=https://huggingface.co
[ -s "$V/kok/model.onnx" ] || curl -sfL -o "$V/kok/model.onnx" "$HF/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/main/onnx/model.onnx"
for v in am_eric am_puck am_liam af_heart; do [ -s "$V/kok/$v.bin" ] || curl -sfL -o "$V/kok/$v.bin" "$HF/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/main/voices/$v.bin"; done
[ -s "$V/kok/voices.bin" ] || python3 - "$V/kok" <<'P'
import numpy as np, glob, os, sys
d = sys.argv[1]; v = {os.path.basename(f)[:-4]: np.fromfile(f, dtype=np.float32).reshape(-1, 1, 256) for f in glob.glob(d + "/*.bin") if not f.endswith("voices.bin")}
np.savez(d + "/voices.npz", **v); os.rename(d + "/voices.npz", d + "/voices.bin")
P
echo "setup done: studio at $S, voices at $V"
