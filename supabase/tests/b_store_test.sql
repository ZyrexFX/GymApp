begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select no_plan();
select has_function('public','get_my_store',array[]::text[],'Store has an authenticated read RPC');
select has_function('public','buy_store_offer',array['uuid'],'Purchase trusts only a slot ID');
delete from store_days where user_id in ('00000000-0000-4000-8000-00000000000a','00000000-0000-4000-8000-00000000000b');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-00000000000a',true);
delete from activity_events where user_id=auth.uid();
delete from protein_ledger where user_id=auth.uid();
delete from exp_level_state where user_id=auth.uid();
delete from user_quests where user_id=auth.uid();
update profiles set timezone='Etc/GMT+12' where id=auth.uid();
update store_catalog set for_sale=false;
insert into store_catalog(sku,kind,rarity,price,for_sale)
select 'test-'||n,case when n<=2 then 'power_up' else 'decoration' end,'common',150,true
from generate_series(1,6) n;
insert into protein_ledger(user_id,reason,reward_key,amount) values(auth.uid(),'fixture','start',150);
create temp table opened as select get_my_store() as data;
select is(jsonb_array_length(data->'offers'),6,'Six slots with stock') from opened;
select is(jsonb_array_length(jsonb_path_query_array(data,'$.offers[*] ? (@.kind == "power_up")')),2,'Two power-up slots') from opened;
select is(get_my_store()->'offers',data->'offers','Reopen keeps the same offers') from opened;
select is(data->>'local_date',(clock_timestamp() at time zone 'Etc/GMT+12')::date::text,'Offers follow the account timezone') from opened;
select is((data->>'refresh_at')::timestamptz, (((data->>'local_date')::date+1)::timestamp at time zone 'Etc/GMT+12'),
  'Client refresh deadline is the next profile midnight') from opened;
select set_config('test.store_offer',data #>> '{offers,2,id}',true) from opened;
select set_config('test.store_other_offer',data #>> '{offers,3,id}',true) from opened;
update store_catalog set price=999 where sku in ('test-3','test-4','test-5','test-6');
set local role authenticated;
select is(buy_store_offer(current_setting('test.store_offer')::uuid)->>'status','purchased','Exact balance purchases at the stored offer price');
select is(buy_store_offer(current_setting('test.store_offer')::uuid)->>'status','already_purchased','Replay does not buy again');
select is(buy_store_offer(current_setting('test.store_other_offer')::uuid)->>'status','insufficient_balance','A second slot cannot spend depleted balance');
select is(get_my_quest_streak()->>'protein_balance','0','Reward rebuild includes the debit');
select is(jsonb_array_length(get_my_store()->'inventory'),1,'Exactly one item granted');
select throws_ok('select * from public.store_offers','42501',null,'Direct offer access is denied');
reset role;
select is((select count(*)::int from protein_ledger where user_id=auth.uid() and reason='store_purchase'),1,'Exactly one debit');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-00000000000b',true);
set local role authenticated;
select is(buy_store_offer(current_setting('test.store_other_offer')::uuid)->>'status','not_found','Another account cannot buy the slot');
reset role;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-00000000000a',true);
update profiles set timezone='Pacific/Kiritimati' where id=auth.uid();
select isnt(get_my_store()->>'local_date',data->>'local_date','Opposing timezones roll to a new batch') from opened;
select is(jsonb_array_length(get_my_store()->'offers'),5,'New batch excludes the owned decoration');
select is(buy_store_offer(current_setting('test.store_other_offer')::uuid)->>'status','expired','Previous local date cannot be bought');
update store_days set expires_at=clock_timestamp()-interval '1 second'
where user_id=auth.uid() and local_date=(clock_timestamp() at time zone 'Pacific/Kiritimati')::date;
select is(buy_store_offer((select id from store_offers where user_id=auth.uid()
  and local_date=(clock_timestamp() at time zone 'Pacific/Kiritimati')::date limit 1))->>'status','expired','Expiry rejects a slot even on its local date');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-00000000000b',true);
update store_catalog set for_sale=false;
select is(get_my_store()->'offers','[]'::jsonb,'Empty catalog yields an empty batch');
update store_catalog set for_sale=true where sku like 'test-%';
select is(get_my_store()->'offers','[]'::jsonb,'Restock does not alter an issued empty batch');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-00000000000a',true);
update profiles set timezone='Etc/GMT+12' where id=auth.uid();
insert into protein_ledger(user_id,reason,reward_key,amount) values(auth.uid(),'fixture','rollback',150);
create function pg_temp.fail_grant() returns trigger language plpgsql as $$ begin
  raise exception 'fixture forces inventory failure';
end; $$;
create trigger fail_grant before insert on store_inventory for each row execute function pg_temp.fail_grant();
select throws_ok(format('select public.buy_store_offer(%L)',current_setting('test.store_other_offer')),
  'P0001','fixture forces inventory failure','Purchase propagates a failed inventory grant');
select is((select sum(amount) from protein_ledger where user_id=auth.uid()),150::bigint,'Failed grant rolls back the debit');
select * from finish();
rollback;
