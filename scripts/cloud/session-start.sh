#!/usr/bin/env bash
# Claude Code SessionStart hook for cloud sessions (.claude/settings.json;
# docs/cloud.md). Does nothing on a local machine.
#
# A cloud session is a fresh clone on a throwaway Ubuntu VM: no node_modules,
# no .env, nothing running. This installs dependencies, starts Postgres with
# pgvector on this repo's usual port, and writes a .env that holds no real
# credential. Every step checks first, so a resumed session only restarts
# Postgres.
#
# Always exits 0. What it prints reaches Claude as session context; the full
# output goes to the log.
[ "${CLAUDE_CODE_REMOTE:-}" = "true" ] || exit 0
set -uo pipefail
cd "$(dirname "$0")/../.." || exit 0

LOG=/tmp/sas-site-cloud-setup.log
PG_VERSION=16
PG_CLUSTER=sas_site
PG_PORT=54320 # the port docker-compose.yml publishes locally
DB_URL="postgresql://postgres@127.0.0.1:$PG_PORT/payload"

as_root() { if [ "$(id -u)" -eq 0 ]; then "$@"; else sudo "$@"; fi; }
sql() { psql "postgresql://postgres@127.0.0.1:$PG_PORT/$1" -v ON_ERROR_STOP=1 -tAc "$2"; }

install_packages() {
  [ -f "/usr/share/postgresql/$PG_VERSION/extension/vector.control" ] && return 0
  as_root apt-get update &&
    as_root apt-get install -y "postgresql-$PG_VERSION" "postgresql-$PG_VERSION-pgvector"
}

# A cluster of its own, so the image's default one is left alone. Trust auth on
# loopback only, like the local container.
start_postgres() {
  if ! pg_lsclusters -h | awk '{print $2}' | grep -qx "$PG_CLUSTER"; then
    as_root pg_createcluster "$PG_VERSION" "$PG_CLUSTER" --port "$PG_PORT" -- \
      --auth=trust --encoding=UTF8 || return 1
  fi
  pg_isready -q -h 127.0.0.1 -p "$PG_PORT" ||
    as_root pg_ctlcluster "$PG_VERSION" "$PG_CLUSTER" start || return 1
  [ "$(sql postgres "SELECT 1 FROM pg_database WHERE datname='payload'")" = "1" ] ||
    sql postgres "CREATE DATABASE payload" || return 1
  sql payload "CREATE EXTENSION IF NOT EXISTS vector"
}

# Local-only values. Production keys never belong here: cloud environment
# variables are readable by everyone who can use the environment.
write_env() {
  [ -f .env ] && return 0
  (
    umask 077
    cat >.env <<EOF
POSTGRES_URL=$DB_URL
PAYLOAD_SECRET=$(openssl rand -hex 32)
PREVIEW_SECRET=$(openssl rand -hex 32)
CRON_SECRET=$(openssl rand -hex 32)
NEXT_PUBLIC_SERVER_URL=http://localhost:3001
EOF
  )
}

failed=()
step() {
  echo "== $1" >>"$LOG"
  "$1" >>"$LOG" 2>&1 || failed+=("$1")
}
# Downloads survive a failed run in pnpm's store, so a second try is cheap.
install_dependencies() { pnpm install --frozen-lockfile || pnpm install --frozen-lockfile; }

step write_env
step install_packages
step start_postgres
step install_dependencies

if [ "${#failed[@]}" -gt 0 ]; then
  echo "cloud: setup failed at: ${failed[*]}. Read $LOG, fix the cause, then run: bash scripts/cloud/session-start.sh"
  tail -n 5 "$LOG" | sed 's/^/  /'
  exit 0
fi
echo "cloud: ready. Postgres $PG_VERSION with pgvector on port $PG_PORT, dependencies installed, .env written with throwaway secrets."
echo "cloud: start the site with 'pnpm dev' (port 3001; the first start builds the schema). The database starts without content, and media storage, email and AI keys are unset. See docs/cloud.md."
exit 0
