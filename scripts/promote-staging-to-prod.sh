#!/usr/bin/env bash
# Promote a tested staging branch to production (NHA-99).
# Run from the production worktree as the single writer (Single-Writer Gate).
# Steps: staging health -> push staging -> merge into prod branch -> push -> build prod image -> migrate prod DB -> restart prod -> verify :3000.
set -euo pipefail

PROD_DIR="${PROD_DIR:-/srv/memoha}"
STAGING_DIR="${STAGING_DIR:-/srv/memoha-staging}"
PROD_BRANCH="${PROD_BRANCH:-feature/memoha-events-reminders}"
STAGING_BRANCH="${STAGING_BRANCH:-staging}"
STAGING_HEALTH="${STAGING_HEALTH:-http://127.0.0.1:3001/api/health}"
PROD_HEALTH="${PROD_HEALTH:-http://127.0.0.1:3000/api/health}"
PROD_IMAGE="${PROD_IMAGE:-memoha:release}"
COMPOSE=(docker compose -f compose.prod.yml -f compose.ec2.yml --env-file .env.production)

say() { printf '==> %s\n' "$*"; }
die() { printf 'ERROR: %s\n' "$*" >&2; exit 1; }

say "1/6 staging health"
curl -fsS "$STAGING_HEALTH" >/dev/null || die "staging is not healthy; fix and test on :3001 first"

say "2/6 push $STAGING_BRANCH (staging worktree must be clean and committed)"
[[ -z "$(git -C "$STAGING_DIR" status --porcelain)" ]] || die "uncommitted changes in $STAGING_DIR; commit them on $STAGING_BRANCH first"
git -C "$STAGING_DIR" push origin "$STAGING_BRANCH"

say "3/6 merge $STAGING_BRANCH into $PROD_BRANCH"
cd "$PROD_DIR"
[[ "$(git branch --show-current)" == "$PROD_BRANCH" ]] || die "$PROD_DIR is not on $PROD_BRANCH"
[[ -z "$(git status --porcelain --untracked-files=no)" ]] || die "tracked changes in $PROD_DIR; commit or stash first"
git merge --no-edit "$STAGING_BRANCH"

say "4/6 push $PROD_BRANCH"
git push origin "$PROD_BRANCH"

say "5/6 build $PROD_IMAGE, migrate production DB, and restart production containers"
docker build -t "$PROD_IMAGE" .
"${COMPOSE[@]}" run --rm migrate
"${COMPOSE[@]}" up -d --no-deps --force-recreate web worker

say "6/6 verify production health"
for _ in $(seq 1 30); do
  if curl -fsS "$PROD_HEALTH" >/dev/null 2>&1; then
    echo "OK: production healthy at $PROD_HEALTH"; git log --oneline -1; exit 0
  fi
  sleep 2
done
die "production health check failed at $PROD_HEALTH"
