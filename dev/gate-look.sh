#!/bin/sh
# dev/gate-look.sh name query times... [SIZE=390x844] : plays GATE and makes a contact sheet at the given seconds
n=$1; q=$2; shift 2; mkdir -p dev/out/gate-$n; find dev/out/gate-$n -name '*.png' -delete
node dev/shot.mjs dev/gate-page.js dev/out/gate-$n/a --query "$q" --steps "$(node dev/gate-shots.mjs $*)" --timeout 118000 --size ${SIZE:-1280x720} $EXTRA | grep -v saved
cd dev/out/gate-$n && sh ../../gate-sheet.sh sheet.png ${COLS:-3} $(ls a-t*.png | sort -V)
