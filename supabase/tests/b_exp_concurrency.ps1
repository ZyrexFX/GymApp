# Run after db:reset against the disposable local Supabase stack.
$ErrorActionPreference = 'Stop'
$userId = '00000000-0000-4000-8000-00000000000b'
$call = "set role authenticated; select set_config('request.jwt.claim.sub', '$userId', false) as subject; select public.get_my_exp();"
$jobs = @()
function Start-ExpCall($sql) {
  Start-Job -ArgumentList $sql -ScriptBlock {
    param($sql)
    docker exec supabase_db_gymapp psql -U postgres -d postgres -v ON_ERROR_STOP=1 -qAt -c $sql
    if ($LASTEXITCODE) { throw 'Concurrent EXP RPC failed' }
  }
}
function Wait-ExpActivity($predicate) {
  $deadline = (Get-Date).AddSeconds(12)
  do {
    $seen = docker exec supabase_db_gymapp psql -U postgres -d postgres -v ON_ERROR_STOP=1 -qAt -c "select exists (select 1 from pg_stat_activity where $predicate)"
    if ($LASTEXITCODE) { throw 'Could not inspect local PostgreSQL activity' }
    if ($seen -eq 't') { return }
    Start-Sleep -Milliseconds 150
  } while ((Get-Date) -lt $deadline)
  throw "Expected overlapping transactions: $predicate"
}
try {
  # Exclude the seeded workout from the new timed buckets while testing ordinary EXP.
  $skew = "update public.activity_events set recorded_at=recorded_at+interval '10 days' where user_id='$userId';"
  $skew | docker exec -i supabase_db_gymapp psql -U postgres -d postgres -v ON_ERROR_STOP=1 -qAt
  if ($LASTEXITCODE) { throw 'Could not isolate ordinary EXP fixture' }
  $jobs += Start-ExpCall "set application_name='exp-smoke-first'; begin; $call select pg_sleep(8); commit;"
  Wait-ExpActivity "application_name='exp-smoke-first' and wait_event='PgSleep'"
  $jobs += Start-ExpCall "set application_name='exp-smoke-second'; $call"
  Wait-ExpActivity "application_name='exp-smoke-second' and wait_event='advisory'"
  $results = @(Receive-Job -Job $jobs -Wait | Where-Object { $_ -match '^\{' })
  if ($results.Count -ne 2) { throw 'Expected two EXP snapshots' }
  foreach ($json in $results) {
    $snapshot = $json | ConvertFrom-Json
    if ($snapshot.total_exp -ne 125 -or $snapshot.highest_level -ne 2 -or $snapshot.protein_balance -ne 65) {
      throw "Unexpected snapshot: $json"
    }
  }
  $count = docker exec supabase_db_gymapp psql -U postgres -d postgres -v ON_ERROR_STOP=1 -qAt -c "select count(*) from public.protein_ledger where user_id = '$userId'"
  if ($LASTEXITCODE -or $count -ne '2') { throw 'Expected one daily credit and one level credit' }
  'Concurrent EXP rebuilds: 125 EXP, two unique credits, 65 Protein'
} finally {
  if ($jobs.Count) { Remove-Job -Job $jobs -Force }
}
