#!/usr/bin/env bash
set -euo pipefail

env_file="${1:?Usage: deploy/migrate.sh <env-file>}"
[[ -r "$env_file" ]] || { echo "Release environment file is unreadable" >&2; exit 2; }
docker compose -f compose.prod.yml --env-file "$env_file" run --rm migrate
