#!/usr/bin/env bash
# End-to-end tests for the scheduled jobs against a throwaway local PostgreSQL database.
# Email delivery is mocked — nothing is ever sent. Needs: PostgreSQL 15+, the `pg` npm package.
# Usage (as a user that can run psql as postgres):  bash scripts/test-cron.sh
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
export TEST_DB=${TEST_DB:-workmint_test}
bash "$ROOT/scripts/test-db.sh"
PORT=54329
if ! (cd "$ROOT" && node --input-type=module -e "await import('pg')") 2>/dev/null; then echo "The local Supabase stand-in needs the pg package: run  npm install --no-save pg  first."; exit 1; fi
DB=$TEST_DB MOCK_PORT=$PORT node "$ROOT/tests/e2e/mock-supabase.mjs" > /tmp/workmint-mock.log 2>&1 &
MOCK=$!
trap 'kill $MOCK 2>/dev/null || true' EXIT
sleep 1.5
export NEXT_PUBLIC_SUPABASE_URL="http://127.0.0.1:$PORT"
export NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY="local-test-key"
export NEXT_PUBLIC_SITE_URL="http://localhost:3000"
export WORKMINT_SERVER_SECRET="$(psql -qAt -d "$TEST_DB" -c "select value from internal.config where key='server_secret'")"
export CRON_SECRET="test-cron-secret-$(date +%s)-local"
export RESEND_API_KEY="re_test_mocked_never_sent"
export EMAIL_FROM="Workmint Test <test@example.test>"
cd "$ROOT" && npx vitest run --config vitest.integration.config.mts
