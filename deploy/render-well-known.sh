#!/bin/sh
# L6 · Universal links / App Links on the APP domain (nginx container of Dockerfile.universal). Without these two files the
# domain answers 200 text/html (SPA fallback) and iOS/Android never verify the association. Same environment and same JSON
# as seo-web (packages/auth/src/deep-links/verification.ts); packages/auth/test/well-known-script.test.ts fails on drift.
# Runtime, not build: RSVP_APPLE_APP_ID (<TEAM_ID>.<bundle id>), RSVP_ANDROID_PACKAGE, RSVP_ANDROID_SHA256_FINGERPRINTS
# (comma separated). Any of the three missing or malformed: no file is written and nginx answers 404 (never a guessed ID).
#   sh deploy/render-well-known.sh <html-root>
set -eu
ROOT=${1:?html root}
DIR="$ROOT/.well-known"
rm -f "$DIR/apple-app-site-association" "$DIR/assetlinks.json"
APPLE=${RSVP_APPLE_APP_ID:-}
PKG=${RSVP_ANDROID_PACKAGE:-}
FPS=$(printf '%s' "${RSVP_ANDROID_SHA256_FINGERPRINTS:-}" | tr -d ' ')
if [ -z "$APPLE" ] || [ -z "$PKG" ] || [ -z "$FPS" ]; then
  echo "well-known: RSVP_APPLE_APP_ID, RSVP_ANDROID_PACKAGE or RSVP_ANDROID_SHA256_FINGERPRINTS not set; /.well-known/* answers 404" >&2
  exit 0
fi
if ! printf '%s' "$APPLE" | grep -Eq '^[A-Za-z0-9]{10}\.[A-Za-z0-9.-]+$' \
  || ! printf '%s' "$PKG" | grep -Eq '^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z][A-Za-z0-9_]*)+$' \
  || ! printf '%s' "$FPS" | grep -Eq '^([0-9A-Fa-f]{2}(:[0-9A-Fa-f]{2}){31})(,[0-9A-Fa-f]{2}(:[0-9A-Fa-f]{2}){31})*$'; then
  echo "well-known: invalid value in RSVP_APPLE_APP_ID/RSVP_ANDROID_PACKAGE/RSVP_ANDROID_SHA256_FINGERPRINTS; /.well-known/* answers 404" >&2
  exit 0
fi
mkdir -p "$DIR"
printf '{"applinks":{"apps":[],"details":[{"appID":"%s","paths":["/c/*/rsvp/*","/rsvp/*","/c/*/proveedores","/p/*","/proveedores","/proveedores/*"]}]}}' "$APPLE" > "$DIR/apple-app-site-association"
JSON_FPS=$(printf '%s' "$FPS" | sed 's/,/","/g')
printf '[{"relation":["delegate_permission/common.handle_all_urls"],"target":{"namespace":"android_app","package_name":"%s","sha256_cert_fingerprints":["%s"]}}]' "$PKG" "$JSON_FPS" > "$DIR/assetlinks.json"
