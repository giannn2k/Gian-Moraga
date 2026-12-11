#!/usr/bin/env bash
# Robust glitch-safe render: P single-concurrency processes over frame ranges, then re-render any missing frames
# (crashed/OOM processes) until the sequence is complete. usage: scripts/render_film.sh COMP NAME LAST [P] [SCALE] [PROPS]
COMP=$1; NAME=$2; LAST=$3; P=${4:-3}; SCALE=${5:-1}; PROPS=${6:-"{}"}
OUT=out/$NAME/seq; mkdir -p $OUT out/$NAME/logs
npx remotion bundle src/index.ts --out-dir out/$NAME/bundle >/dev/null 2>&1
missing() { python3 - "$OUT" "$LAST" <<'P'
import os, sys, re
have = {int(re.sub(r"\D", "", f.split(".")[0])) for f in os.listdir(sys.argv[1]) if re.match(r"f\d+\.", f)}
m = [i for i in range(int(sys.argv[2]) + 1) if i not in have]
runs, s = [], None
for i in m:
    if s is None: s = e = i
    elif i == e + 1: e = i
    else: runs.append((s, e)); s = e = i
if s is not None: runs.append((s, e))
print(" ".join(f"{a}-{b}" for a, b in runs))
P
}
for pass in 1 2 3 4; do
  RUNS=$(missing); [ -z "$RUNS" ] && break
  # split the missing runs into ~P chunks
  CHUNKS=$(python3 -c "
import sys
runs=[tuple(map(int,r.split('-'))) for r in '$RUNS'.split()]
tot=sum(b-a+1 for a,b in runs); per=max(1,-(-tot//$P)); out=[]
for a,b in runs:
  while a<=b: e=min(b,a+per-1); out.append(f'{a}-{e}'); a=e+1
print(' '.join(out))")
  echo "pass $pass: $CHUNKS"
  for c in $CHUNKS; do
    npx remotion render out/$NAME/bundle $COMP $OUT --sequence --image-format=jpeg --jpeg-quality=95 --frames=$c --scale=$SCALE \
      --browser-executable /opt/pw-browsers/chromium --gl swangle --concurrency 1 --timeout 300000 --image-sequence-pattern 'f[frame].[ext]' \
      --props "$PROPS" > out/$NAME/logs/p${pass}_$c.log 2>&1 &
    sleep 20
  done
  wait
done
echo "missing after passes: $(missing)"
