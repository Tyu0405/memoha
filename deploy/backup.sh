#!/usr/bin/env bash
set -euo pipefail
umask 077

env_file="${RELEASE_ENV_FILE:-.env.production}"
read_env() { sed -n "s/^$1=//p" "$env_file" | head -n 1; }
bucket="${BACKUP_BUCKET:-$(read_env BACKUP_BUCKET)}"
region="${AWS_REGION:-$(read_env AWS_REGION)}"
kms_key="${BACKUP_KMS_KEY_ID:-$(read_env BACKUP_KMS_KEY_ID)}"
alert_topic="${BACKUP_ALERT_TOPIC_ARN:-$(read_env BACKUP_ALERT_TOPIC_ARN)}"
[[ -r "$env_file" && -n "$bucket" && -n "$region" && -n "$kms_key" && -n "$alert_topic" ]] || {
  echo "Set RELEASE_ENV_FILE, BACKUP_BUCKET, AWS_REGION, BACKUP_KMS_KEY_ID and BACKUP_ALERT_TOPIC_ARN" >&2
  exit 2
}
[[ "$bucket" =~ ^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$ ]] || { echo "Invalid backup bucket name" >&2; exit 2; }

timestamp="$(date -u +%Y%m%dT%H%M%SZ)"
container_file="/var/opt/mssql/backup/memoha_${timestamp}.bak"
stage="${BACKUP_DIR:-$(read_env BACKUP_DIR)}"
stage="${stage:-${TMPDIR:-/tmp}/memoha-backups}"
mkdir -p "$stage"
work="$(mktemp -d "$stage/backup.XXXXXX")"
cleanup() {
  status="$?"
  rm -rf "$work" || status=1
  docker compose -f compose.prod.yml --env-file "$env_file" exec -T db rm -f "$container_file" >/dev/null 2>&1 || status=1
  if (( status != 0 )); then echo "Backup failed or temporary SQL backup cleanup failed" >&2; fi
  if (( status != 0 )); then aws sns publish --topic-arn "$alert_topic" --subject "Memoha backup failed" --message "job=backup,status=FAIL,utc=$timestamp" >/dev/null 2>&1 || true; fi
  return "$status"
}
trap cleanup EXIT
local_file="$work/memoha_${timestamp}.bak"
compose() { docker compose -f compose.prod.yml --env-file "$env_file" "$@"; }

backup_query="BACKUP DATABASE [memoha] TO DISK = N'$container_file' WITH COPY_ONLY, CHECKSUM, INIT"
compose exec -T db sh -ec 'mkdir -p /var/opt/mssql/backup && chown mssql:mssql /var/opt/mssql/backup && SQLCMDPASSWORD="$(cat /run/secrets/mssql_sa_password)" /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -C -b -Q "$1"' sh "$backup_query"
compose cp "db:$container_file" "$local_file"
checksum="$(sha256sum "$local_file" | cut -d ' ' -f 1)"
object_key="memoha/full/${timestamp}.bak"
aws s3 cp "$local_file" "s3://${bucket}/${object_key}" --region "$region" --sse aws:kms --sse-kms-key-id "$kms_key" --metadata "sha256=${checksum}"
bytes="$(wc -c < "$local_file" | tr -d ' ')"
printf '{"status":"uploaded","key":"%s","sha256":"%s","bytes":%s}\n' "$object_key" "$checksum" "$bytes"
