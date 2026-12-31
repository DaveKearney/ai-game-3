#!/bin/zsh
cd /Users/davekearney/Documents/GitHub/ai-game-3; python3 dev/sonar-run.py "$@" > dev/out/sonar-$1.log 2>&1; echo ENDRUN >> dev/out/sonar-$1.log
