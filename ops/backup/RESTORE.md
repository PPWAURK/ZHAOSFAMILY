# Restoring from backup

Backups run daily at 02:30 UTC (cron on the prod host, `zhao-backup.sh`).
Each run writes `scheduled-<UTC timestamp>/{db,uploads,manifests}` locally
(7 days kept, `/home/ubuntu/zhao-backups`) and to the R2 remote `RCLONE_DEST`.
A success or failure email goes to `BACKUP_ALERT_EMAIL`; no daily "backup OK"
mail means the job did not run.

## Retention

Remote backups: every backup of the last 30 days, the first backup of each
month, and the newest one are kept (`retention.sh`). `REMOTE_PRUNE_MODE` is
`dry-run` unless set to `apply` in `backup.env`; the nightly OK mail says what
it would delete or did delete. `retention.sh` must be copied to the server next
to `zhao-backup.sh`. Tests: `tests/retention.test.sh` (see its header).

## Database (drilled 2026-12-08)

1. Pick a backup dir: `rclone lsf "$RCLONE_DEST" --dirs-only | sort | tail`.
2. `rclone copy "$RCLONE_DEST/<dir>/db" ./db && rclone copy "$RCLONE_DEST/<dir>/manifests" ./manifests`
3. Verify: compare `sha256sum db/*.sql.gz` with the `db/...` line in the manifest, then `gzip -t`.
4. Restore into an EMPTY database (never over live prod without a fresh dump first):
   `gunzip -c db/zhao_family_<ts>.sql.gz | mysql -h... -u... zhao_family`

Drill result: latest R2 dump (17 MB) verified, restored into a throwaway
mysql:8.4 container in about 3 s with no errors; all 89 tables present and
per-table row counts matched prod (backup only lagged by the ~12 h of activity
since 02:30). Wait for the *real* server before importing: the official image
answers `mysqladmin ping` during its temporary init server.

## Uploads (NOT yet drilled)

`rclone copy "$RCLONE_DEST/<dir>/uploads" .` then verify against the manifest and
`tar -xzf uploads_<ts>.tar.gz -C /opt/zhao-family/apps/backend/` (about 2 GB).

## Not covered by backups yet

n8n data (Postgres + volume), Redis (presence only, disposable), the backend `.env`.
