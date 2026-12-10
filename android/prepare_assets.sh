#!/bin/sh
# Run once before "gradle assembleRelease": builds app/build/generated-assets (start page + saved copy of the app).
set -e
cd "$(dirname "$0")"
OUT=app/build/generated-assets; rm -rf "$OUT"; mkdir -p "$OUT/app"
sed 's/__APK__/2.0/' ../tools/loader.html > "$OUT/index.html"
for f in ../www/*; do [ "$(basename "$f")" = sw.js ] || cp "$f" "$OUT/app/"; done
echo "Assets ready in $OUT"
