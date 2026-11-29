#!/bin/sh
# L6 · Universal links / App Links on the APP domain (nginx container of Dockerfile.universal). Without these two files the
# domain answers 200 text/html (SPA fallback) and iOS/Android never verify the association. Same environment and same JSON
# as seo-web (packages/auth/src/deep-links/verification.ts); packages/auth/test/well-known-script.test.ts fails on drift.
# Runtime, not build: RSVP_APPLE_APP_ID (<TEAM_ID>.<bundle id>), RSVP_ANDROID_PACKAGE, RSVP_ANDROID_SHA256_FINGERPRINTS
# (comma separated). Each file depends only on its own variables (Apple: RSVP_APPLE_APP_ID; Android: package + fingerprints). Missing or malformed: that file is not written and nginx answers 404 (never a guessed ID).
#   sh deploy/render-well-known.sh <html-root>
set -eu
ROOT=${1:?html root}
DIR="$ROOT/.well-known"
rm -f "$DIR/apple-app-site-association" "$DIR/assetlinks.json"
APPLE=${RSVP_APPLE_APP_ID:-}
PKG=${RSVP_ANDROID_PACKAGE:-}
FPS=$(printf '%s' "${RSVP_ANDROID_SHA256_FINGERPRINTS:-}" | tr -d ' ')
mkdir -p "$DIR"
if printf '%s' "$APPLE" | grep -Eq '^[A-Za-z0-9]{10}\.[A-Za-z0-9.-]+$'; then
  printf '{"applinks":{"apps":[],"details":[{"appID":"%s","paths":["/c/*/rsvp/*","/rsvp/*","/c/*/proveedores","/p/*","/proveedores","/proveedores/*"]}]}}' "$APPLE" > "$DIR/apple-app-site-association"
else
  echo "well-known: RSVP_APPLE_APP_ID missing or invalid; /.well-known/apple-app-site-association answers 404" >&2
fi
if printf '%s' "$PKG" | grep -Eq '^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z][A-Za-z0-9_]*)+$' \
  && printf '%s' "$FPS" | grep -Eq '^([0-9A-Fa-f]{2}(:[0-9A-Fa-f]{2}){31})(,[0-9A-Fa-f]{2}(:[0-9A-Fa-f]{2}){31})*$'; then
  JSON_FPS=$(printf '%s' "$FPS" | sed 's/,/","/g')
  printf '[{"relation":["delegate_permission/common.handle_all_urls"],"target":{"namespace":"android_app","package_name":"%s","sha256_cert_fingerprints":["%s"]}}]' "$PKG" "$JSON_FPS" > "$DIR/assetlinks.json"
else
  echo "well-known: RSVP_ANDROID_PACKAGE/RSVP_ANDROID_SHA256_FINGERPRINTS missing or invalid; /.well-known/assetlinks.json answers 404" >&2
fi
