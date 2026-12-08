# Run after reset against disposable local Supabase only.
$ErrorActionPreference = 'Stop'
$userId = '00000000-0000-4000-8000-00000000000a'
function Invoke-StoreSql($sql) {
  $sql | docker --context default exec -i supabase_db_gymapp psql -U postgres -d postgres -v ON_ERROR_STOP=1 -qAt
  if ($LASTEXITCODE) { throw 'Local Store SQL failed' }
}

function Test-RerollRace {
$ids = @(Invoke-StoreSql @"
delete from public.store_days where user_id='$userId';
delete from public.user_quests where user_id='$userId';
delete from public.activity_events where user_id='$userId';
delete from public.protein_ledger where user_id='$userId';
update public.profiles set timezone='UTC' where id='$userId';
insert into public.protein_ledger(user_id,reason,reward_key,amount) values('$userId','store_concurrency_fixture','reroll',250);
insert into public.store_days values('$userId',(now() at time zone 'UTC')::date,now()+interval '1 day');
insert into public.store_offers(user_id,local_date,slot,sku,price)
select '$userId',(now() at time zone 'UTC')::date,n,sku,price from
  (values(1,'quest_reroll_rare',100),(2,'quest_reroll_epic',150)) s(n,sku,price);
set request.jwt.claim.sub='$userId';
select public.buy_store_offer(o.id) from public.store_offers o where o.user_id='$userId';
select public.rebuild_exp('$userId');
update public.user_quests set quest_key='light_weigh_in' where user_id='$userId' and category='light';
select id from public.store_offers where user_id='$userId' order by slot;
"@ | Where-Object { $_ -match '^[a-f0-9-]{36}$' })
if ($ids.Count -ne 2) { throw 'Expected two reroll fixture offers' }
$auth = "set role authenticated; set request.jwt.claim.sub='$userId';"
$day = "(now() at time zone 'UTC')::date"
$jobs = @()
try {
  $jobs += Start-StoreCall "set application_name='reroll-first'; begin; $auth select public.reroll_store_quest('$($ids[0])',$day)->>'status'; select pg_sleep(8); commit;"
  Wait-StoreActivity 'reroll-first' 'PgSleep'
  $jobs += Start-StoreCall "set application_name='reroll-second'; $auth select public.reroll_store_quest('$($ids[1])',$day)->>'status';"
  Wait-StoreActivity 'reroll-second' 'advisory'
  $results = @(Receive-Job -Job $jobs -Wait | Where-Object { $_ -match '^(rerolled|already_rerolled)$' })
  if ($results.Count -ne 2 -or $results -notcontains 'rerolled' -or $results -notcontains 'already_rerolled') { throw "Unexpected reroll results: $results" }
  $state = @(Invoke-StoreSql @"
insert into public.activity_events(user_id,type,source_id,local_date,recorded_at,created_at,payload)
values('$userId','cardio.saved','reroll-race',$day,now(),now(),'{"minutes":10}');
select public.rebuild_exp('$userId');
select public.rebuild_exp('$userId');
select count(*) || ':' || count(*) filter(where offer_id='$($ids[0])') || ':' ||
  (select count(*) from public.protein_ledger where user_id='$userId' and reason='quest')
from public.store_quest_rerolls where user_id='$userId';
"@ | Select-Object -Last 1)
  if ($state -ne '1:1:1') { throw "Expected one charge from first item and one quest reward; got $state" }
  'Store reroll: advisory wait observed; rerolled + already_rerolled; 1 charge spent, 1 quest reward'
} finally {
  if ($jobs.Count) { Remove-Job -Job $jobs -Force }
}
}
function Start-StoreCall($sql) {
  Start-Job -ArgumentList $sql -ScriptBlock {
    param($sql)
    $sql | docker --context default exec -i supabase_db_gymapp psql -U postgres -d postgres -v ON_ERROR_STOP=1 -qAt
    if ($LASTEXITCODE) { throw 'Concurrent Store SQL failed' }
  }
}
function Wait-StoreActivity($name, $event) {
  $deadline = (Get-Date).AddSeconds(12)
  do {
    $seen = Invoke-StoreSql "select exists(select 1 from pg_stat_activity where application_name='$name' and wait_event='$event');"
    if ($seen -eq 't') { return }
    Start-Sleep -Milliseconds 150
  } while ((Get-Date) -lt $deadline)
  throw "Expected $name to wait on $event"
}

foreach ($scenario in @('same','different')) {
  $ids = @(Invoke-StoreSql @"
delete from public.store_days where user_id='$userId';
delete from public.protein_ledger where user_id='$userId';
insert into public.protein_ledger(user_id,reason,reward_key,amount) values('$userId','store_concurrency_fixture','start',150);
insert into public.store_catalog(sku,kind,rarity,price) values
  ('concurrency-a','decoration','common',150),('concurrency-b','decoration','common',150) on conflict do nothing;
insert into public.store_days(user_id,local_date,expires_at)
select '$userId', d, ((d+1)::timestamp at time zone zone)
from (select public.store_timezone('$userId') as zone) z
cross join lateral (select (clock_timestamp() at time zone zone)::date as d) l;
insert into public.store_offers(user_id,local_date,slot,sku,price)
select user_id,local_date,n,sku,150 from public.store_days cross join
  (values(3,'concurrency-a'),(4,'concurrency-b')) s(n,sku) where user_id='$userId';
select id from public.store_offers where user_id='$userId' order by slot;
"@)
  if ($ids.Count -ne 2) { throw 'Expected two fixture offers' }
  $second = if ($scenario -eq 'same') { $ids[0] } else { $ids[1] }
  $expected = if ($scenario -eq 'same') { 'already_purchased' } else { 'insufficient_balance' }
  $auth = "set role authenticated; set request.jwt.claim.sub='$userId';"
  $jobs = @()
  try {
    $jobs += Start-StoreCall "set application_name='store-first'; begin; $auth select public.buy_store_offer('$($ids[0])')->>'status'; select pg_sleep(8); commit;"
    Wait-StoreActivity 'store-first' 'PgSleep'
    $jobs += Start-StoreCall "set application_name='store-second'; $auth select public.buy_store_offer('$second')->>'status';"
    Wait-StoreActivity 'store-second' 'advisory'
    $results = @(Receive-Job -Job $jobs -Wait | Where-Object { $_ -match '^(purchased|already_purchased|insufficient_balance)$' })
    if ($results.Count -ne 2 -or $results -notcontains 'purchased' -or $results -notcontains $expected) {
      throw "Unexpected $scenario results: $results"
    }
    $state = Invoke-StoreSql "select count(*) filter (where reason='store_purchase') || ':' || sum(amount) || ':' || (select count(*) from public.store_inventory where user_id='$userId') from public.protein_ledger where user_id='$userId';"
    if ($state -ne '1:0:1') { throw "Expected one debit, zero balance, one grant; got $state" }
    "Store ${scenario}: advisory wait observed; purchased + $expected; 1 debit, 0 balance, 1 grant"
  } finally {
    if ($jobs.Count) { Remove-Job -Job $jobs -Force }
  }
}
Test-RerollRace
