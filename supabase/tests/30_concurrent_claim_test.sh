#!/usr/bin/env bash
# Two scheduler runs at the same moment must never both claim (and send) the same campaign.
# Usage: DB=workmint_test bash supabase/tests/30_concurrent_claim_test.sh   (called by scripts/test-db.sh)
set -euo pipefail
DB=${DB:-workmint_test}
PSQL="psql -X -v ON_ERROR_STOP=1 -qAt -d $DB"
ID=c0000000-0000-4000-8000-00000000c0c0
$PSQL -c "delete from public.newsletter_campaigns where id='$ID';
          insert into public.newsletter_campaigns (id, subject, status, scheduled_at) values ('$ID','Race test','scheduled', now() - interval '1 minute');"
SECRET_SQL="(select value from internal.config where key='server_secret')"
# Run A claims inside a transaction and holds it open for 2 seconds; run B starts while A is still running.
( $PSQL -c "begin; select count(*) from public.server_due_campaigns($SECRET_SQL) where id='$ID'; select pg_sleep(2); commit;" | head -1 > /tmp/claim_a ) &
sleep 0.5
B=$($PSQL -c "select count(*) from public.server_due_campaigns($SECRET_SQL) where id='$ID';")
wait
A=$(cat /tmp/claim_a)
# Run C after A committed: still nothing to claim.
C=$($PSQL -c "select count(*) from public.server_due_campaigns($SECRET_SQL) where id='$ID';")
$PSQL -c "delete from public.newsletter_campaigns where id='$ID';"
echo "concurrent claims: A=$A B=$B C=$C"
[ "$A" = "1" ] && [ "$B" = "0" ] && [ "$C" = "0" ] || { echo "✗ campaign was claimed more than once"; exit 1; }
echo "✓ concurrent claim test passed"
