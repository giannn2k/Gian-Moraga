#!/usr/bin/env bash
# usage: scripts/encode_seq.sh SEQDIR FPS AUDIO.wav OUT.mp4 [vf]
# Frames are ordered NUMERICALLY (Remotion pads differently per process: f031.jpeg vs f0704.jpeg), via hard links f%05d.
set -e
SEQ=$1; FPS=$2; AUD=$3; OUT=$4; VF=${5:-null}
T=$(mktemp -d); python3 - "$SEQ" "$T" <<'P'
import os, sys, re
s, t = sys.argv[1], sys.argv[2]
fs = sorted((int(re.sub(r"\D", "", f.split(".")[0])), f) for f in os.listdir(s) if re.match(r"f\d+\.", f))
for n, f in fs: os.link(os.path.join(s, f), os.path.join(t, f"f{n:05d}.jpg"))
miss = [i for i in range(fs[0][0], fs[-1][0] + 1) if i not in {n for n, _ in fs}]
print("frames", len(fs), "missing", len(miss), miss[:10])
P
ffmpeg -y -v error -framerate $FPS -i "$T/f%05d.jpg" -i "$AUD" -map 0:v -map 1:a -vf "$VF" -c:v libx264 -preset slow -crf 17 -pix_fmt yuv420p \
  -c:a aac -b:a 256k -shortest -movflags +faststart "$OUT"
rm -rf "$T"; echo encoded $OUT
