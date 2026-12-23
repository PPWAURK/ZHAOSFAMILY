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

## Database (drilled 2026-12-08 and again 2026-12-23)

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

## Uploads (drilled 2026-12-23)

`rclone copy "$RCLONE_DEST/<dir>/uploads" .` then verify against the manifest and
`tar -xzf uploads_<ts>.tar.gz -C /opt/zhao-family/apps/backend/` (about 2 GB).

Drill result: the newest R2 backup (2.2 GB) passed its manifest checksum and
`gzip -t`, and extracted in 13 s into a scratch directory: 4570 files, 2.40 GB,
against 4571 files on prod (one file uploaded after 02:30). The whole drill ran
on the prod host in throwaway containers and a scratch directory, all removed
afterwards; prod data was only read.

## n8n and secrets

Each backup also holds `n8n/n8n_postgres_<ts>.sql.gz` (the n8n database) and,
when `BACKUP_AGE_RECIPIENT` is set, `secrets/secrets_<ts>.tar.age`: the n8n
encryption key (`n8n-config`), the n8n `.env` and compose file, and the backend
`.env`, encrypted to an age public key. Only the private key can open it; keep
that off the server. Without the `n8n-config` key the credentials inside the n8n
database cannot be decrypted, so restore both together.

```
age -d -i key.txt secrets_<ts>.tar.age | tar -xf -     # needs the private key
gunzip -c n8n_postgres_<ts>.sql.gz | docker exec -i n8n-postgres sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
```

Put `n8n-config` back at `/home/node/.n8n/config` in the n8n container (volume
`n8n_n8n_data`) before starting n8n.

Drilled 2026-12-23 (database only, into a throwaway `postgres:16`): the dump
imported in 19 s and the counts matched prod (18 workflows, 7 credentials, 1
user; executions 3175 vs 3270 because the backup is older). The import prints
about 130 `role "n8n" does not exist` errors: the dump sets the owner of each
object to the database user `n8n`. Data is unaffected; to avoid the noise,
create that role first (`CREATE ROLE n8n LOGIN;`) or import with the original
`POSTGRES_USER`. The secrets bundle was not opened in the drill because the age
private key lives only on the owner's Mac (the owner decrypted and listed it on
2026-12-18); restoring n8n credentials needs both that bundle and the database.

## Not backed up on purpose

Redis (presence only, disposable).
