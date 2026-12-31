#!/bin/bash
# Re-voice the four speakers after the script or direction.py has changed:  dev/voice-build/run.sh [line ids to redo even if unchanged]
# First run downloads Kokoro-82M (Apache 2.0) and Whisper small.en (MIT) into dev/cache/voice, about 2 GB with the Python packages. After that it is offline.
# takes.py performs only lines whose words or direction changed; build.py treats, encodes and times them; check.py listens to the result. It uses two processor threads and works in batches of 24 lines (VOICE_THREADS=4 is faster on an idle machine).
set -e; cd "$(dirname "$0")"; C=../cache/voice; PY=$C/venv/bin/python
if [ ! -x $PY ]; then
  mkdir -p $C/kokoro/voices $C/whisper/small.en; export UV_CACHE_DIR="$PWD/$C/uvcache"; uv venv --python 3.12 $C/venv
  uv pip install --python $PY "kokoro==0.9.4" "misaki[en]==0.9.4" espeakng-loader faster-whisper soundfile scipy pyloudnorm pillow "https://github.com/explosion/spacy-models/releases/download/en_core_web_sm-3.8.0/en_core_web_sm-3.8.0-py3-none-any.whl"
  uv pip uninstall --python $PY spacy-curated-transformers curated-transformers curated-tokenizers || true      # not needed, and broken with new torch
fi
K=https://huggingface.co/hexgrad/Kokoro-82M/resolve/f3ff3571791e39611d31c381e3a41a3af07b4987; W=https://huggingface.co/Systran/faster-whisper-small.en/resolve/main
get() { [ -s "$2" ] || curl -fsSL -o "$2" "$1"; }
get $K/config.json $C/kokoro/config.json; get $K/kokoro-v1_0.pth $C/kokoro/kokoro-v1_0.pth
echo "496dba118d1a58f5f3db2efc88dbdc216e0483fc89fe6e47ee1f2c53f18ad1e4  $C/kokoro/kokoro-v1_0.pth" | shasum -a 256 -c - >/dev/null
for v in $(grep -oE "[abe][fm]_[a-z]+" direction.py | sort -u); do get $K/voices/$v.pt $C/kokoro/voices/$v.pt; done
for f in config.json model.bin tokenizer.json vocabulary.txt; do get $W/$f $C/whisper/small.en/$f; done
if [ $# -gt 0 ]; then $PY -u takes.py "$@" --force; fi
until $PY -u takes.py --batch 24; do [ $? -eq 3 ] || exit 1; done; $PY build.py; $PY check.py
