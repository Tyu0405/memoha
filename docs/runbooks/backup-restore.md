# Memoha backup and restore drill

The production instance role supplies AWS credentials; do not put AWS keys in `.env.production`. The SQL backup is copied through a short-lived staging directory, uploaded with SSE-KMS, and deleted from the host and SQL container when the command exits. Set `BACKUP_DIR` to the encrypted EBS volume. The instance EBS volume must use encryption.

## Configure the bucket once

Create a private S3 bucket and a KMS key in the same region as the EC2 instance. Block all public access, enable versioning, configure default SSE-KMS encryption, and install the 14-day lifecycle policy:

```sh
aws s3api put-public-access-block --bucket "$BACKUP_BUCKET" --public-access-block-configuration BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
aws s3api put-bucket-versioning --bucket "$BACKUP_BUCKET" --versioning-configuration Status=Enabled
aws s3api put-bucket-encryption --bucket "$BACKUP_BUCKET" --server-side-encryption-configuration file://deploy/s3-encryption.json
aws s3api put-bucket-lifecycle-configuration --bucket "$BACKUP_BUCKET" --lifecycle-configuration file://deploy/s3-lifecycle.json
```

The instance role needs `s3:PutObject`, `s3:GetObject`, `s3:ListBucket` for `memoha/full/*`, `kms:GenerateDataKey`, `kms:Encrypt`, `kms:Decrypt` for the configured key, and `sns:Publish` for `BACKUP_ALERT_TOPIC_ARN`. Restrict the bucket policy to TLS and the instance role. The sample encryption policy uses `alias/memoha-backups`; update it to the intended KMS key if needed.

## Daily backup

Install the provided systemd units under `/etc/systemd/system/`, adjust `WorkingDirectory` and `RELEASE_ENV_FILE` to the checkout location, then enable the timer:

```sh
sudo systemctl daemon-reload
sudo systemctl enable --now memoha-backup.timer
sudo systemctl start memoha-backup.service
sudo systemctl status memoha-backup.service
```

`deploy/backup.sh` runs SQL Server `BACKUP DATABASE [memoha]` with `COPY_ONLY` and `CHECKSUM`, computes SHA-256, and uploads `memoha/full/<UTC timestamp>.bak` with SSE-KMS plus checksum metadata. A failed job publishes only the job name, UTC timestamp and status to SNS. Check the S3 object and systemd journal; do not put user data in alerts.

## Restore drill

Use an existing object key, never an `s3://` URL or arbitrary filesystem path:

```sh
sudo env RELEASE_ENV_FILE=/opt/memoha/.env.production deploy/restore-drill.sh memoha/full/2026-10-28T020000Z.bak
```

The script downloads the object, verifies its SHA-256 metadata, restores it as `memoha_restore_<UTC timestamp>`, checks the schema and migration-history row count, reports checksum/table/migration counts and elapsed seconds, then drops only that disposable database. It does not run against the live database name. A failed drill publishes metadata to SNS and attempts to remove the temporary database.

Record the drill date, object key, checksum, duration and PASS/FAIL in `docs/reports/beta-verification.md`. The target is RPO ≤24 hours and RTO ≤4 hours. Local fake-command tests are not evidence of a successful AWS restore; the AWS drill remains an explicit pre-beta gate.
