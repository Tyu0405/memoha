#!/bin/sh
set -eu
for name in BETTER_AUTH_SECRET AUTH_DATABASE_URL CRM_DATABASE_URL WORKER_DATABASE_URL CATALOG_DATABASE_URL MIGRATION_DATABASE_URL GOOGLE_CLIENT_ID GOOGLE_CLIENT_SECRET SMTP_USER SMTP_PASSWORD; do
  file="$(printenv "${name}_FILE" || true)"
  if [ -n "$file" ]; then
    [ -r "$file" ] || { echo "Required secret file is unreadable" >&2; exit 1; }
    value="$(cat "$file")"
    [ -n "$value" ] || { echo "Required secret file is empty" >&2; exit 1; }
    export "$name=$value"
    unset "${name}_FILE"
  fi
done
exec "$@"
