#!/bin/sh
set -e
cd "$(dirname "$0")"
for t in engines store i18n places; do node tests/$t.cjs; done
echo "Optional browser smoke: serve dist on :4173, then python3 tests/browser_smoke.py"
