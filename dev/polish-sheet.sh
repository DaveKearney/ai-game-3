#!/bin/zsh
# sheet of pictures: dev/polish-sheet.sh <prefix> <columns> a b c ...
cd ${0:h}/out; p=$1; n=$2; shift 2; i=(); for s in $@; do i+=(-i $p-$s.png); done; c=$#; f=""; l=""; for ((k=0;k<c;k++)); do l+="$((k%n))"; done
w=$(ffprobe -v error -show_entries stream=width -of csv=p=0 $p-$1.png); h=$(ffprobe -v error -show_entries stream=height -of csv=p=0 $p-$1.png); for ((k=0;k<c;k++)); do f+="[$k]"; done; L=""; for ((k=0;k<c;k++)); do L+="${L:+|}$((k%n*w))_$((k/n*h))"; done
ffmpeg -v error -y $i -filter_complex "${f}xstack=inputs=${c}:layout=${L}:fill=gray,scale='min(1920,iw)':-1" -frames:v 1 $p-sheet.png
