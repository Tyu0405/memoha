#!/usr/bin/env bash
set -euo pipefail
umask 077

object_key="${1:-}"
env_file="${RELEASE_ENV_FILE:-.env.production}"
read_env() { sed -n "s/^$1=//p" "$env_file" | head -n 1; }
bucket="${BACKUP_BUCKET:-$(read_env BACKUP_BUCKET)}"
region="${AWS_REGION:-$(read_env AWS_REGION)}"
alert_topic="${BACKUP_ALERT_TOPIC_ARN:-$(read_env BACKUP_ALERT_TOPIC_ARN)}"
[[ "$object_key" =~ ^memoha/full/[A-Za-z0-9TZ._-]+\.bak$ ]] || { echo "Expected a memoha/full backup object key" >&2; exit 2; }
[[ -r "$env_file" && -n "$bucket" && -n "$region" && -n "$alert_topic" ]] || { echo "Set RELEASE_ENV_FILE, BACKUP_BUCKET, AWS_REGION and BACKUP_ALERT_TOPIC_ARN" >&2; exit 2; }

started="$(date +%s)"
timestamp="$(date -u +%Y%m%dT%H%M%SZ)"
restore_db="memoha_restore_${timestamp}"
container_file="/var/opt/mssql/backup/${restore_db}.bak"
stage="${BACKUP_DIR:-$(read_env BACKUP_DIR)}"
stage="${stage:-${TMPDIR:-/tmp}/memoha-backups}"
mkdir -p "$stage"
work="$(mktemp -d "$stage/restore.XXXXXX")"
cleanup() {
  status="$?"
  rm -rf "$work" || status=1
  drop_query="IF DB_ID(N'$restore_db') IS NOT NULL BEGIN ALTER DATABASE [$restore_db] SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE [$restore_db]; END"
  docker compose -f compose.prod.yml --env-file "$env_file" exec -T db sh -ec 'SQLCMDPASSWORD="$(cat /run/secrets/mssql_sa_password)" /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -C -b -Q "$1"' sh "$drop_query" >/dev/null 2>&1 || status=1
  docker compose -f compose.prod.yml --env-file "$env_file" exec -T db rm -f "$container_file" >/dev/null 2>&1 || status=1
  if (( status != 0 )); then echo "Restore drill failed or temporary database cleanup failed" >&2; fi
  if (( status != 0 )); then aws sns publish --topic-arn "$alert_topic" --subject "Memoha restore drill failed" --message "job=restore,status=FAIL,key=$object_key,utc=$timestamp" >/dev/null 2>&1 || true; fi
  return "$status"
}
trap cleanup EXIT

local_file="$work/restore.bak"
aws s3 cp "s3://${bucket}/${object_key}" "$local_file" --region "$region"
expected="$(aws s3api head-object --bucket "$bucket" --key "$object_key" --region "$region" --query 'Metadata.sha256' --output text)"
actual="$(sha256sum "$local_file" | cut -d ' ' -f 1)"
[[ "$expected" =~ ^[a-f0-9]{64}$ && "$actual" == "$expected" ]] || { echo "Backup checksum verification failed" >&2; exit 1; }
compose=(docker compose -f compose.prod.yml --env-file "$env_file")
"${compose[@]}" cp "$local_file" "db:$container_file"
"${compose[@]}" exec -T db chown mssql:mssql "$container_file"
file_list_query="RESTORE FILELISTONLY FROM DISK = N'$container_file'"
list="$("${compose[@]}" exec -T db sh -ec 'SQLCMDPASSWORD="$(cat /run/secrets/mssql_sa_password)" /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -C -b -h -1 -W -s "|" -Q "$1"' sh "$file_list_query")"
moves=()
while IFS='|' read -r logical _ type _ _ _ file_id; do
  logical="$(printf '%s' "$logical" | xargs)"
  type="$(printf '%s' "$type" | xargs)"
  file_id="$(printf '%s' "$file_id" | xargs)"
  [[ -n "$logical" && "$file_id" =~ ^[0-9]+$ && ( "$type" == D || "$type" == L ) ]] || continue
  quoted="${logical//\'/\'\'}"
  if [[ "$type" == D ]]; then suffix="data_${file_id}.mdf"; else suffix="log_${file_id}.ldf"; fi
  moves+=("MOVE N'$quoted' TO N'/var/opt/mssql/data/${restore_db}_${suffix}'")
done <<< "$list"
(( ${#moves[@]} > 0 )) || { echo "Backup has no restorable database files" >&2; exit 1; }
move_sql="$(IFS=,; printf '%s' "${moves[*]}")"
query="RESTORE DATABASE [$restore_db] FROM DISK=N'$container_file' WITH CHECKSUM, RECOVERY, $move_sql"
"${compose[@]}" exec -T db sh -ec 'SQLCMDPASSWORD="$(cat /run/secrets/mssql_sa_password)" /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -C -b -Q "$1"' sh "$query"
table_count="$("${compose[@]}" exec -T db sh -ec 'SQLCMDPASSWORD="$(cat /run/secrets/mssql_sa_password)" /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -C -b -d "$1" -h -1 -Q "SELECT COUNT(*) FROM sys.tables"' sh "$restore_db" | tr -d '[:space:]')"
row_count="$("${compose[@]}" exec -T db sh -ec 'SQLCMDPASSWORD="$(cat /run/secrets/mssql_sa_password)" /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -C -b -d "$1" -h -1 -Q "SELECT COUNT(*) FROM dbo.schema_migrations"' sh "$restore_db" | tr -d '[:space:]')"
[[ "$table_count" =~ ^[0-9]+$ && "$table_count" -gt 0 && "$row_count" =~ ^[0-9]+$ && "$row_count" -gt 0 ]] || { echo "Restored database schema or migration metadata check failed" >&2; exit 1; }
duration="$(( $(date +%s) - started ))"
printf '{"status":"PASS","key":"%s","sha256":"%s","table_count":%s,"migration_count":%s,"duration_seconds":%s}\n' "$object_key" "$actual" "$table_count" "$row_count" "$duration"
