#!/usr/bin/env bash
# Optionally ask Steam to put a build on the public/default branch.
# For a released app this returns HTTP 201 and the owner confirms in the Steam mobile app.
set -euo pipefail

if [ "${STEAM_PROMOTE_PUBLIC:-}" != "true" ] && [ "${STEAM_PROMOTE_PUBLIC:-}" != "1" ]; then
  echo "Public promotion is optional and currently off; leaving the build on beta."
  exit 0
fi

if [ -z "${STEAM_PUBLISHER_WEB_API_KEY:-}" ] || [ -z "${STEAM_CONFIRM_STEAMID:-}" ] || [ -z "${STEAM_APP_ID:-}" ]; then
  echo "Publisher key or SteamID is missing; skipping public SetAppBuildLive."
  exit 0
fi

BUILD_ID="${STEAM_BUILD_ID:-}"
if [ -z "$BUILD_ID" ] && [ -f "${STEAM_WORKDIR:-.steam-upload}/buildid.txt" ]; then
  BUILD_ID="$(cat "${STEAM_WORKDIR:-.steam-upload}/buildid.txt")"
fi
if [ -z "$BUILD_ID" ]; then
  echo "No Steam BuildID available for public promotion."
  exit 1
fi

response_file="$(mktemp)"
http_code="$(
  curl -sS -o "$response_file" -w '%{http_code}' \
    -X POST "https://partner.steam-api.com/ISteamApps/SetAppBuildLive/v2/" \
    --data-urlencode "key=${STEAM_PUBLISHER_WEB_API_KEY}" \
    --data-urlencode "appid=${STEAM_APP_ID}" \
    --data-urlencode "buildid=${BUILD_ID}" \
    --data-urlencode "betakey=public" \
    --data-urlencode "steamid=${STEAM_CONFIRM_STEAMID}" \
    --data-urlencode "description=META GAMES ${GITHUB_SHA:-build} ${BUILD_ID}"
)"

echo "SetAppBuildLive HTTP $http_code"
cat "$response_file"
echo

if [ "$http_code" = "201" ]; then
  echo "Steam Mobile confirmation requested; owner must tap Confirm."
  exit 0
fi
if [ "$http_code" = "200" ]; then
  echo "Public/default branch updated."
  exit 0
fi

echo "SetAppBuildLive failed."
exit 1
