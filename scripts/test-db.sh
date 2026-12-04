#!/usr/bin/env bash
# Applies every migration + seed to a throwaway local PostgreSQL database and
# runs the RLS / RPC test-suite.  Usage: PGUSER=postgres ./scripts/test-db.sh
set -euo pipefail
DB=${TEST_DB:-workmint_test}
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
dropdb --if-exists "$DB"
createdb "$DB"
PSQL="psql -v ON_ERROR_STOP=1 -q -d $DB"
$PSQL -f "$ROOT/supabase/tests/00_supabase_stub.sql"
for f in "$ROOT"/supabase/migrations/*.sql; do
  echo "→ applying $(basename "$f")"
  $PSQL -f "$f"
done
echo "→ applying seed.sql"
$PSQL -f "$ROOT/supabase/seed.sql"
echo "→ running RLS & RPC tests"
$PSQL -f "$ROOT/supabase/tests/10_rls_tests.sql"
echo "→ running scheduled-job tests"
$PSQL -f "$ROOT/supabase/tests/20_cron_reliability_tests.sql"
echo "→ running concurrent-claim test"
DB="$DB" bash "$ROOT/supabase/tests/30_concurrent_claim_test.sh"
echo "✓ database tests passed"
