#!/usr/bin/env bash
# Glitch-safe render: N parallel single-concurrency Remotion processes, each on its own frame range, writing a JPEG
# image sequence (out/<name>/seq/element-NNNN.jpg). Concurrency > 1 inside one process makes SwiftShader produce
# "tiled" frames; separate processes do not. Re-render any frame range later with the same command.
# usage: scripts/render_seq.sh COMP NAME FIRST LAST [PROCS] [SCALE]
set -e
COMP=$1; NAME=$2; A=$3; B=$4; P=${5:-3}; SCALE=${6:-1}
OUT=out/$NAME/seq; mkdir -p $OUT out/$NAME/logs
N=$((B - A + 1)); STEP=$(((N + P - 1) / P))
npx remotion bundle src/index.ts --out-dir out/$NAME/bundle >/dev/null 2>&1 || true
for ((i = 0; i < P; i++)); do
  s=$((A + i * STEP)); e=$((s + STEP - 1)); [ $e -gt $B ] && e=$B; [ $s -gt $B ] && break
  npx remotion render out/$NAME/bundle $COMP $OUT --sequence --image-format=jpeg --jpeg-quality=94 --frames=$s-$e --scale=$SCALE \
    --browser-executable /opt/pw-browsers/chromium --gl swangle --concurrency 1 --timeout 240000 --image-sequence-pattern 'f[frame].[ext]' --props "${PROPS:-{\}}" \
    > out/$NAME/logs/r_$s.log 2>&1 &
done
wait
echo "done $(ls $OUT | wc -l) frames"
