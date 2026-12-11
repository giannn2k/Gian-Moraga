#!/bin/bash
# batch.sh id8 : full measurement pass on one reference video
set -e
W=/home/user/lighthouse-short/compare/rea/reverse-video; U=/root/.claude/uploads/a13c428c-995a-5294-8d1f-44768cca706b
id=$1; f=$(ls $U/$id-*.mp4 | head -1); D=$W/$id; mkdir -p $D/f $D/data $D/sheets $D/crops; cd $D
[ -f f/f0001.jpg ] || ffmpeg -v error -i $f -vf scale=576:1024 -q:v 2 f/f%04d.jpg
ffmpeg -v error -y -i $f -ac 1 -ar 16000 data/a16k.wav; ffmpeg -v error -y -i $f -ar 44100 data/a44.wav
ffmpeg -nostats -i data/a44.wav -af ebur128=peak=true -f null - 2>&1 | grep -A14 Summary > data/ebur128.txt
python3 $W/scripts/motion.py f data/motion.json
n=$(ls f | wc -l); python3 $W/scripts/csheet.py f 1 $n 30 12 sheets/overview_1s.jpg 96
echo done $id
