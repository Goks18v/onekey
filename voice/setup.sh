#!/bin/bash
# One-time setup of the speech recognition (needs internet; behind a proxy set https_proxy first).
cd "$(dirname "$(readlink -f "$0")")" || exit 1
python3 -m venv .venv && .venv/bin/pip install -q faster-whisper
[ -s models/base/model.bin ] || .venv/bin/python -c "from faster_whisper import download_model; download_model('base', output_dir='models/base')"
[ -s models/small/model.bin ] || .venv/bin/python -c "from faster_whisper import download_model; download_model('small', output_dir='models/small')"  # optional second listener
