# Run against the disposable gymapp stack after local reset.
$ErrorActionPreference = 'Stop'
$userId = '00000000-0000-4000-8000-00000000000b'
function Invoke-LocalSql($sql) {
  $sql | docker exec -i supabase_db_gymapp psql -U postgres -d postgres -v ON_ERROR_STOP=1 -qAt
  if ($LASTEXITCODE) { throw 'Local SQL failed' }
}
function Start-QuestCall($sql) {
  Start-Job -ArgumentList $sql -ScriptBlock {
    param($sql)
    $sql | docker exec -i supabase_db_gymapp psql -U postgres -d postgres -v ON_ERROR_STOP=1 -qAt
    if ($LASTEXITCODE) { throw 'Concurrent Quest/Streak RPC failed' }
  }
}
function Wait-QuestActivity($name, $event) {
  $deadline = (Get-Date).AddSeconds(12)
  do {
    $seen = Invoke-LocalSql "select exists (select 1 from pg_stat_activity where application_name='$name' and wait_event='$event');"
    if ($seen -eq 't') { return }
    Start-Sleep -Milliseconds 150
  } while ((Get-Date) -lt $deadline)
  throw "Expected $name to wait on $event"
}
$call = "set role authenticated; set request.jwt.claim.sub='$userId'; select public.get_my_quest_streak();"
$jobs = @()
try {
  Invoke-LocalSql @"
set timezone='UTC';
delete from public.activity_events where user_id='$userId';
delete from public.user_quests where user_id='$userId';
delete from public.protein_ledger where user_id='$userId' and reason in ('quest','streak');
insert into public.activity_events(user_id,type,source_id,local_date,recorded_at,created_at,payload)
select '$userId','cardio.saved','quest-concurrency-'||n,day,day+time '12:00',day+time '12:00','{"minutes":20}'
from generate_series(1,100) n cross join lateral (select (now() at time zone 'Asia/Jakarta')::date-n as day) d;
insert into public.activity_events(user_id,type,source_id,local_date,recorded_at,created_at,payload)
select '$userId','food_day.updated',day::text,day,now(),now(),'{"meal_slots":3,"entry_count":3}'
from (select (now() at time zone 'Asia/Jakarta')::date as day) d;
"@
  $jobs += Start-QuestCall "set application_name='quest-concurrency-first'; begin; $call select pg_sleep(8); commit;"
  Wait-QuestActivity 'quest-concurrency-first' 'PgSleep'
  $jobs += Start-QuestCall "set application_name='quest-concurrency-second'; $call"
  Wait-QuestActivity 'quest-concurrency-second' 'advisory'
  $results = @(Receive-Job -Job $jobs -Wait | Where-Object { $_ -match '^\{' })
  if ($results.Count -ne 2) { throw 'Expected two Quest/Streak snapshots' }
  foreach ($json in $results) {
    $snapshot = $json | ConvertFrom-Json
    if ($snapshot.current_streak -ne 101 -or $snapshot.quest_exp -ne 40) { throw "Unexpected snapshot: $json" }
  }
  $credits = Invoke-LocalSql "select count(*) || ':' || sum(amount) from public.protein_ledger where user_id='$userId' and reason in ('quest','streak');"
  if ($credits -ne '4:760') { throw "Expected four unique credits totaling 760, got $credits" }
  'Concurrent Quest/Streak rebuilds: advisory wait observed; 4 unique credits, 760 Protein'
} finally {
  if ($jobs.Count) { Remove-Job -Job $jobs -Force }
}
