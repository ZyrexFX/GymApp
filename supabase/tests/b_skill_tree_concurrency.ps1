# Run on disposable local Supabase after reset. Uses seed account A.
$ErrorActionPreference = 'Stop'
$userId = '00000000-0000-4000-8000-00000000000a'
$requestId = '00000000-0000-4000-8000-000000000199'
function Invoke-LocalSql($sql) {
  $sql | docker --context default exec -i supabase_db_gymapp psql -U postgres -d postgres -v ON_ERROR_STOP=1 -qAt
  if ($LASTEXITCODE) { throw 'Local Skill Tree SQL failed' }
}
function Start-SkillCall($sql) {
  Start-Job -ArgumentList $sql -ScriptBlock {
    param($sql)
    $sql | docker --context default exec -i supabase_db_gymapp psql -U postgres -d postgres -v ON_ERROR_STOP=1 -qAt
    if ($LASTEXITCODE) { throw 'Concurrent Skill Tree SQL failed' }
  }
}
function Wait-SkillCall($name, $event) {
  $deadline = (Get-Date).AddSeconds(12)
  do {
    if ((Invoke-LocalSql "select exists(select 1 from pg_stat_activity where application_name='$name' and wait_event='$event');") -eq 't') { return }
    Start-Sleep -Milliseconds 150
  } while ((Get-Date) -lt $deadline)
  throw "Expected $name to wait on $event"
}

$auth = "set role authenticated; set request.jwt.claim.sub='$userId';"
$reset = "select public.reset_skill_tree('$requestId');"
$unlock = "select public.unlock_skill_node('endurance',1);"
$jobs = @()
try {
  Invoke-LocalSql @"
delete from public.skill_unlocks where user_id='$userId';
delete from public.activity_events where user_id='$userId';
delete from public.user_quests where user_id='$userId';
delete from public.protein_ledger where user_id='$userId';
insert into public.exp_level_state(user_id,highest_level) values('$userId',3)
on conflict(user_id) do update set highest_level=3;
-- The rebuild adds two earned level credits of 50 each.
insert into public.protein_ledger(user_id,reason,reward_key,amount) values('$userId','skill_fixture','start',400);
$auth
select public.unlock_skill_node('strength',1);
"@
  $jobs += Start-SkillCall "set application_name='skill-reset'; begin; $auth $reset select pg_sleep(8); commit;"
  Wait-SkillCall 'skill-reset' 'PgSleep'
  $jobs += Start-SkillCall "set application_name='skill-unlock'; $auth $unlock"
  Wait-SkillCall 'skill-unlock' 'advisory'
  $result = @(Receive-Job -Job $jobs -Wait | Where-Object { $_ -match '^(reset|unlocked)$' })
  if ($result.Count -ne 2 -or $result -notcontains 'reset' -or $result -notcontains 'unlocked') { throw "Unexpected results: $result" }
  if ((Invoke-LocalSql "$auth $reset") -ne 'already_reset') { throw 'Reset replay was not recognized' }
  $state = Invoke-LocalSql "select (select sum(amount) from public.protein_ledger where user_id='$userId') || ':' || (select count(*) from public.protein_ledger where user_id='$userId' and reason='skill_tree_reset') || ':' || (select string_agg(path,',') from public.skill_unlocks where user_id='$userId' and reset_at is null);"
  if ($state -ne '0:1:endurance') { throw "Expected zero balance, one debit, and active endurance node; got $state" }
  'Skill reset/unlock: advisory wait observed; one debit; replay preserved the new unlock'
} finally {
  if ($jobs.Count) { Remove-Job -Job $jobs -Force }
}
