#!/bin/bash
# run.sh <venv python> <ict.npz> [--fast]     --fast = fewer rays and no cache, for trying things out
D="$(cd "$(dirname "$0")" && pwd)"; cd /tmp && "$1" -I "$D/bake.py" "$2" "$D/identities.json" "$D/../../src/head-data.bin" "${@:3}"
