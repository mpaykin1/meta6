#!/usr/bin/env bash
# Upload the unpacked Windows folder to SteamPipe and set the beta branch live.
# Missing secrets skip the upload so CI stays green before Steamworks is connected.
set -euo pipefail

need() {
  local name="$1"
  if [ -z "${!name:-}" ]; then
    return 1
  fi
  return 0
}

if ! need STEAM_USERNAME || ! need STEAM_APP_ID || ! need STEAM_DEPOT_ID || ! need STEAM_CONFIG_VDF; then
  echo "Steam secrets are not configured; skipping SteamPipe upload."
  exit 0
fi

CONTENT_ROOT="${STEAM_CONTENT_ROOT:-}"
if [ -z "$CONTENT_ROOT" ] || [ ! -d "$CONTENT_ROOT" ]; then
  echo "STEAM_CONTENT_ROOT must point at the unpacked Windows build."
  exit 1
fi

WORKDIR="${STEAM_WORKDIR:-$PWD/.steam-upload}"
STEAMCMD_DIR="${STEAMCMD_DIR:-$HOME/steamcmd}"
mkdir -p "$WORKDIR" "$STEAMCMD_DIR" "$HOME/.steam/steam/config" "$STEAMCMD_DIR/config"

decode_config() {
  local raw="$1"
  local out="$2"
  if printf '%s' "$raw" | grep -q '"InstallConfigStore"\|"SteamAppData"\|"cip"'; then
    printf '%s\n' "$raw" > "$out"
  else
    printf '%s' "$raw" | base64 --decode > "$out"
  fi
}

decode_config "$STEAM_CONFIG_VDF" "$HOME/.steam/steam/config/config.vdf"
cp "$HOME/.steam/steam/config/config.vdf" "$STEAMCMD_DIR/config/config.vdf"

if [ ! -x "$STEAMCMD_DIR/steamcmd.sh" ]; then
  curl -fsSL "https://steamcdn-a.akamaihd.net/client/installer/steamcmd_linux.tar.gz" | tar -xz -C "$STEAMCMD_DIR"
fi

BUILD_DESC="${STEAM_BUILD_DESC:-META GAMES ${GITHUB_SHA:-local}}"
APP_BUILD_VDF="$WORKDIR/app_build.vdf"
DEPOT_BUILD_VDF="$WORKDIR/depot_build.vdf"

cat > "$DEPOT_BUILD_VDF" <<EOF
"DepotBuildConfig"
{
  "DepotID" "$STEAM_DEPOT_ID"
  "ContentRoot" "$CONTENT_ROOT"
  "FileMapping"
  {
    "LocalPath" "*"
    "DepotPath" "."
    "recursive" "1"
  }
  "FileExclusion" "*.pdb"
}
EOF

cat > "$APP_BUILD_VDF" <<EOF
"AppBuild"
{
  "AppID" "$STEAM_APP_ID"
  "Desc" "$BUILD_DESC"
  "BuildOutput" "$WORKDIR/output"
  "ContentRoot" "$CONTENT_ROOT"
  "SetLive" "beta"
  "Depots"
  {
    "$STEAM_DEPOT_ID" "$DEPOT_BUILD_VDF"
  }
}
EOF

LOGIN_ARGS=(+login "$STEAM_USERNAME")
if [ -n "${STEAM_PASSWORD:-}" ]; then
  LOGIN_ARGS+=("$STEAM_PASSWORD")
fi

set +e
"$STEAMCMD_DIR/steamcmd.sh" +force_install_dir "$STEAMCMD_DIR" "${LOGIN_ARGS[@]}" +run_app_build "$APP_BUILD_VDF" +quit | tee "$WORKDIR/steamcmd.log"
status=${PIPESTATUS[0]}
set -e
if [ "$status" -ne 0 ]; then
  echo "steamcmd failed with status $status"
  exit "$status"
fi

BUILD_ID="$(grep -Eo 'BuildID[[:space:]]*[0-9]+' "$WORKDIR/steamcmd.log" | tail -n 1 | grep -Eo '[0-9]+' || true)"
if [ -z "$BUILD_ID" ]; then
  BUILD_ID="$(grep -Eo 'buildid[" ]*[:=][" ]*[0-9]+' "$WORKDIR/steamcmd.log" | tail -n 1 | grep -Eo '[0-9]+' || true)"
fi
if [ -z "$BUILD_ID" ]; then
  echo "Steam upload finished but BuildID was not found in steamcmd output."
  exit 1
fi

echo "$BUILD_ID" > "$WORKDIR/buildid.txt"
if [ -n "${GITHUB_OUTPUT:-}" ]; then
  echo "buildid=$BUILD_ID" >> "$GITHUB_OUTPUT"
fi
echo "Steam beta branch now uses BuildID $BUILD_ID"
