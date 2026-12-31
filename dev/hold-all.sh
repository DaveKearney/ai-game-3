#!/bin/sh
until [ -f dev/out/r-alldone.txt ]; do sleep 2; done
node dev/hold-look.mjs clumsy 390x844 keep 108 6 > dev/out/r-hk.txt 2>&1
node dev/hold-look.mjs good 1280x720 marks 80 5 > dev/out/r-hm.txt 2>&1
node dev/hold-look.mjs good 390x844 marks 80 6 > dev/out/r-hmp.txt 2>&1
node dev/hold-look.mjs idle 1280x720 keep 100 9 > dev/out/r-hi.txt 2>&1
echo done > dev/out/r-holddone.txt
