#!/usr/bin/env bash
set -euo pipefail
rm -rf public
mkdir -p public
cp -R site/. public/
