#!/bin/zsh
# dev/fin-run.sh "<args of fin-play>" "<args>" ...: one after another, log beside the pictures, contact sheet after each
cd ${0:A:h}/..
for x in "$@"; do a=(${(z)x}); n=$a[2]; node dev/fin-play.mjs $a > dev/out/fin/$n.txt 2>&1; echo "== $n"; tail -3 dev/out/fin/$n.txt | cut -c1-700; grep -E "^!!|SLOW|OVERLAP|OFFSCREEN" dev/out/fin/$n.txt | cut -c1-260 | head -20; if [[ "$x" == *390x844* ]]; then python3 dev/fin-sheet.py $n 11 215; else python3 dev/fin-sheet.py $n 5 480; fi; done
