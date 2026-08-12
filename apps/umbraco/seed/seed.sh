#!/bin/sh
# Applies the seed scripts to the running Umbraco database, in order:
#
#   engage-personalisation.sql  Engage segments, rules and applied personalisations
#   access-groups.sql           member groups and the Public Access entry that gates content
#
# Neither Engage configuration nor member groups and Public Access entries are covered by uSync,
# so a fresh database needs this once. Safe to re-run: each script only replaces what it owns.
#
# Usage:  pnpm cms:seed          (or ./apps/umbraco/seed/seed.sh directly)
#
# Requires the compose stack to be up (pnpm cms:up). sqlcmd is run
# from a throwaway container so nothing needs installing locally; on Apple Silicon it runs
# under emulation, which is slow to start but fine for a one-off.
set -e

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
SQL_FILES="engage-personalisation.sql access-groups.sql"

DB_NETWORK="${DB_NETWORK:-umbraco_default}"
DB_HOST="${DB_HOST:-db}"
DB_NAME="${DB_NAME:-UmbracoEngage}"
DB_USER="${DB_USER:-sa}"
DB_PASSWORD="${DB_PASSWORD:-ChangeThis1234!}"

if ! docker network inspect "$DB_NETWORK" >/dev/null 2>&1; then
  echo "Network '$DB_NETWORK' not found. Start the stack first:" >&2
  echo "  cd apps/umbraco && docker compose up -d" >&2
  exit 1
fi

for SQL_FILE in $SQL_FILES; do
  echo "Seeding $SQL_FILE into $DB_NAME..."

  # The script is mounted and passed with -i rather than piped: sqlcmd misreads a redirected
  # stdin here and aborts with a spurious "user pressed CTRL+C".
  docker run --rm --platform linux/amd64 --network "$DB_NETWORK" \
    -v "$DIR":/seed:ro \
    mcr.microsoft.com/mssql-tools /opt/mssql-tools/bin/sqlcmd \
    -S "$DB_HOST" -U "$DB_USER" -P "$DB_PASSWORD" -d "$DB_NAME" -b -W -s '|' \
    -i "/seed/$SQL_FILE"
  echo
done

echo "Done. Restart Umbraco so it reloads segment definitions and access rules:"
echo "  pnpm cms:restart"
