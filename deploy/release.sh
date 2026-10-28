#!/usr/bin/env bash
set -euo pipefail

image="${1:-}"
env_file="${RELEASE_ENV_FILE:-.env.production}"
state_dir="${RELEASE_STATE_DIR:-.deploy-state}"
[[ "$image" =~ ^[^[:space:]@]+@sha256:[a-f0-9]{64}$ ]] || { echo "Pass an immutable image digest" >&2; exit 2; }
[[ -r "$env_file" ]] || { echo "Set RELEASE_ENV_FILE to a readable Compose environment file" >&2; exit 2; }
current="$(sed -n 's/^MEMOHA_IMAGE=//p' "$env_file" | head -n 1)"
smoke_url="$(sed -n 's/^SMOKE_URL=//p' "$env_file" | head -n 1)"
[[ "$current" =~ ^[^[:space:]@]+@sha256:[a-f0-9]{64}$ ]] || { echo "Current environment must contain a previous image digest" >&2; exit 2; }
[[ -n "$smoke_url" ]] || { echo "SMOKE_URL is required for release verification" >&2; exit 2; }

env_dir="$(cd "$(dirname "$env_file")" && pwd)"
env_file="$env_dir/$(basename "$env_file")"
candidate="$(mktemp "$env_dir/.memoha-release.XXXXXX")"
original="$(mktemp "$env_dir/.memoha-rollback.XXXXXX")"
cp "$env_file" "$original"
awk -v image="$image" 'BEGIN { found=0 } /^MEMOHA_IMAGE=/ { if (!found++) print "MEMOHA_IMAGE=" image; next } { print } END { if (!found) print "MEMOHA_IMAGE=" image }' "$env_file" > "$candidate"
cleanup() { rm -f "$candidate" "$original"; }
trap cleanup EXIT

compose() { docker compose -f compose.prod.yml --env-file "$1" "${@:2}"; }

if [[ "${SCHEMA_CHANGE:-false}" == "true" ]]; then
  [[ -f deploy/backup.sh ]] || { echo "Schema-changing release requires deploy/backup.sh" >&2; exit 2; }
  RELEASE_ENV_FILE="$env_file" bash deploy/backup.sh
fi

compose "$candidate" pull migrate web worker
if ! bash deploy/migrate.sh "$candidate"; then
  echo "Migration failed; current application image remains active" >&2
  exit 1
fi

mv -f "$candidate" "$env_file"
if compose "$env_file" up -d --no-deps web worker && curl -fsS --max-time 15 "$smoke_url" >/dev/null; then
  mkdir -p "$state_dir"
  printf '%s\n' "$current" > "$state_dir/previous-image"
  echo "Release is healthy"
  exit 0
fi

echo "New image failed health/smoke verification; restoring previous application image" >&2
mv -f "$original" "$env_file"
if ! compose "$env_file" up -d --no-deps web worker; then
  echo "Rollback start failed; previous image is recorded in $env_file" >&2
fi
exit 1
