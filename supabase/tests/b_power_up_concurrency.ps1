# Run only against the separate disposable completion stack.
$ErrorActionPreference = 'Stop'
$db = 'supabase_db_gymapp_v1_disposable'
$userId = '00000000-0000-4000-8000-00000000000a'
function Invoke-PowerSql($sql) {
  $sql | docker exec -i $db psql -U postgres -d postgres -v ON_ERROR_STOP=1 -qAt
  if ($LASTEXITCODE) { throw 'Power-up SQL failed' }
}
function Start-PowerCall($sql) {
  Start-Job -ArgumentList $db,$sql -ScriptBlock {
    param($db,$sql)
    $sql | docker exec -i $db psql -U postgres -d postgres -v ON_ERROR_STOP=1 -qAt
    if ($LASTEXITCODE) { throw 'Power-up SQL failed' }
  }
}
function Wait-PowerCall($name,$event) {
  $deadline = (Get-Date).AddSeconds(12)
  do {
    if ((Invoke-PowerSql "select exists(select 1 from pg_stat_activity where application_name='$name' and wait_event='$event');") -eq 't') { return }
    Start-Sleep -Milliseconds 150
  } while ((Get-Date) -lt $deadline)
  throw "Expected $name to wait on $event"
}
$auth = "set role authenticated; set request.jwt.claim.sub='$userId';"
foreach ($kind in @('exp_boost','streak_shield')) {
  $ids = @(Invoke-PowerSql @"
delete from public.activity_events where user_id='$userId';
delete from public.store_days where user_id='$userId';
update public.profiles set timezone='UTC' where id='$userId';
insert into public.store_days values('$userId',current_date,clock_timestamp()+interval '1 day');
insert into public.store_offers(user_id,local_date,slot,sku,price)
select '$userId',current_date,s.slot,c.sku,c.price from (values(1,'${kind}_common'),(2,'${kind}_rare')) s(slot,sku)
join public.store_catalog c using(sku);
insert into public.store_inventory(offer_id,user_id,sku,kind)
select id,user_id,sku,'power_up' from public.store_offers where user_id='$userId';
select id from public.store_offers where user_id='$userId' order by slot;
"@)
  $jobs = @()
  try {
    $jobs += Start-PowerCall "set application_name='power-first'; begin; $auth select public.activate_store_power_up('$($ids[0])')->>'status'; select pg_sleep(6); commit;"
    Wait-PowerCall 'power-first' 'PgSleep'
    $jobs += Start-PowerCall "set application_name='power-second'; $auth select public.activate_store_power_up('$($ids[1])')->>'status';"
    Wait-PowerCall 'power-second' 'advisory'
    $states = @(Receive-Job -Job $jobs -Wait | Where-Object { $_ -match '^(activated|already_active)$' })
    if ($states.Count -ne 2 -or $states -notcontains 'activated' -or $states -notcontains 'already_active') { throw "Unexpected states: $states" }
    if ((Invoke-PowerSql "select count(*) from public.store_power_ups where user_id='$userId';") -ne '1') { throw 'More than one item activated' }
    "${kind}: concurrent activation serialized; one item activated"
  } finally {
    if ($jobs.Count) { Remove-Job -Job $jobs -Force }
  }
}
$day = 'current_date-4'
Invoke-PowerSql @"
update public.store_power_ups set activated_at=current_date-10 where user_id='$userId';
insert into public.activity_events(user_id,type,source_id,local_date,recorded_at,created_at,payload)
select '$userId','cardio.saved','shield-race-'||d,d,d::timestamp,d::timestamp,'{"minutes":20}'
from unnest(array[$day-5,$day]) d;
"@
$jobs = @()
try {
  $jobs += Start-PowerCall "set application_name='shield-first'; begin; $auth select public.get_my_quest_streak(); select pg_sleep(6); commit;"
  Wait-PowerCall 'shield-first' 'PgSleep'
  $jobs += Start-PowerCall "set application_name='shield-second'; $auth select public.get_my_quest_streak();"
  Wait-PowerCall 'shield-second' 'advisory'
  Receive-Job -Job $jobs -Wait | Out-Null
  if ((Invoke-PowerSql "select count(*) from public.store_power_ups where user_id='$userId' and shield_gap is not null;") -ne '1') { throw 'Expected exactly one final shield consumption' }
  'Shield finalization serialized; one gap consumed'
} finally {
  if ($jobs.Count) { Remove-Job -Job $jobs -Force }
}
