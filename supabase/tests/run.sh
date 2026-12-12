#!/usr/bin/env bash
# Applique les migrations sur une base PostgreSQL vierge (avec stubs Supabase) puis lance les tests RLS.
# Usage : PGHOST=/tmp PGPORT=5432 PGUSER=postgres ./supabase/tests/run.sh
set -euo pipefail
cd "$(dirname "$0")/.."
DB=remi_test
psql -q -c "drop database if exists $DB" -c "create database $DB" >/dev/null
run() { psql -q -v ON_ERROR_STOP=1 -d "$DB" "$@"; }
run -f tests/supabase_stubs.sql
for f in migrations/*.sql; do
  # pg_net n'existe pas hors Supabase : remplacé par le stub net.http_post
  sed 's/^create extension if not exists pg_net.*$//' "$f" | run
  echo "migration appliquée : $f"
done
run -f tests/rls_test.sql
