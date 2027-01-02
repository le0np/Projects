#!/usr/bin/env bash
# Builds the two zip files that are uploaded in wp-admin on the real hosting.
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p dist
rm -f dist/dog-trainer.zip dist/dog-trainer-core.zip
(cd theme && python3 -m zipfile -c ../dist/dog-trainer.zip dog-trainer)
(cd plugin && python3 -m zipfile -c ../dist/dog-trainer-core.zip dog-trainer-core)
ls -lh dist
