#!/bin/sh
# gate-sheet.sh out.png cols a.png b.png ...  (contact sheet)
o=$1; c=$2; shift 2; n=$#; a=""; f=""; i=0; for x in "$@"; do a="$a -i $x"; f="$f[$i:v]scale=800:-1[s$i];"; i=$((i+1)); done; l=""; j=0; p=""; while [ $j -lt $n ]; do p="$p[s$j]"; x=$((j%c)); y=$((j/c)); X=0; [ $x -gt 0 ] && X=$(python3 -c "print('+'.join(['w0']*$x))"); Y=0; [ $y -gt 0 ] && Y=$(python3 -c "print('+'.join(['h0']*$y))"); l="$l|${X}_${Y}"; j=$((j+1)); done
ffmpeg -loglevel error -y $a -filter_complex "$f${p}xstack=inputs=$n:layout=${l#|}" -frames:v 1 $o
