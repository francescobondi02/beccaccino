# Database: changes and backups

Production is Neon PostgreSQL. Never reset it once the site is public:
accounts, passwords and statistics must survive every release.

## Changing the schema

1. Edit `backend/prisma/schema.prisma`, then run
   `docker compose exec backend npx prisma migrate dev --name <name>`.
2. Follow these rules:
   - Add columns as optional or with a default, and fill old rows in the same
     migration.
   - Never drop or rename something the running code still reads. Release a
     compatible change first, remove the old column in a later release.
   - Test the migration on a restored copy of production data (see below).
3. Take a backup, then release (see [RELEASE.md](./RELEASE.md)). The backend
   applies migrations on start. A failed migration keeps the old version running.

## Back up

Do it before every release that has a migration, and once a month.
Neon Free only keeps 6 hours of history, so this file is the real safety net.

1. Neon, **Connect**, branch `production`, **Connection pooling off**, copy the string.
2. Run (the string is not shown on screen):

```sh
read -rs DIRECT_URL && export DIRECT_URL
mkdir -p ~/becca-backups
docker run --rm -e DIRECT_URL -v ~/becca-backups:/out postgres:17 \
  sh -c 'pg_dump "$DIRECT_URL" --format=custom --file=/out/becca-$(date +%F).dump'
ls -lh ~/becca-backups
```

The file holds password hashes. Keep it outside the repository and never share it.
If `pg_dump` reports a version mismatch, use a `postgres` image at least as new
as Neon's version.

## Check that a backup works

Restore it into a throwaway local database. Production is not touched.

```sh
docker run -d --name becca-restore -e POSTGRES_PASSWORD=x postgres:17
sleep 5
docker exec -i becca-restore pg_restore --no-owner -U postgres -d postgres \
  < ~/becca-backups/becca-YYYY-MM-DD.dump
docker exec becca-restore psql -U postgres -c 'SELECT count(*) FROM "User";'
docker rm -f becca-restore
```

The user count should match what you expect.

## Disaster: data is damaged

Last resort, because everything after the backup is lost.

- **Within 6 hours:** Neon console, **Restore**, pick a moment before the damage.
- **Older:** from the dump, with the direct (non-pooled) URL:

```sh
psql "$DIRECT_URL" -c 'DROP SCHEMA public CASCADE; CREATE SCHEMA public;'
pg_restore --no-owner --dbname "$DIRECT_URL" ~/becca-backups/becca-YYYY-MM-DD.dump
```

Then redeploy the commit that matches the dump (see [RELEASE.md](./RELEASE.md)).
