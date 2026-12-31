#!/bin/sh
# whole runs of GATE, one after another
sh dev/gate-run.sh block block 3 105 > dev/out/r-block.txt 2>&1
sh dev/gate-run.sh spare spare:4 3 105 > dev/out/r-spare.txt 2>&1
sh dev/gate-run.sh clumsy clumsy 3 105 touch > dev/out/r-clumsy.txt 2>&1
sh dev/gate-look.sh idle 'bot=none&dpr=1' 3 8 20 40 > dev/out/r-idle.txt 2>&1
sh dev/gate-look.sh line 'bot=clumsy&dpr=1' 2 6 10 13 17 22 27 32 36 41 46 50 55 60 66 > dev/out/r-line.txt 2>&1
node dev/gate-net.mjs still 390x844 still 40 1.3 > dev/out/r-still.txt 2>&1
echo done > dev/out/r-alldone.txt
