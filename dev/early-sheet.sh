#!/bin/bash
# bash dev/early-sheet.sh <tag> [cols] [width] [from] [to]   -> dev/out/early-sheet-<tag>.png
cd "$(dirname "$0")/.."; F=(); for f in dev/out/early/$1-*.jpg; do t=${f##*-}; t=${t%.jpg}; if awk "BEGIN{exit !($t>=${4:-0} && $t<=${5:-9999})}"; then F+=("$f"); fi; done; python3 dev/bit-sheet.py dev/out/early-sheet-$1.png ${2:-6} ${3:-400} "${F[@]}"; echo ${#F[@]}
