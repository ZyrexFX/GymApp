begin;
create extension if not exists pgtap with schema extensions;
set search_path=public,extensions;
select no_plan();
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-00000000000a',true);
select has_function('public','activate_store_power_up',array['uuid'],'Owned power-ups have an activation RPC');
select results_eq($$select sku,price from store_catalog where sku like 'exp_boost_%' or sku like 'streak_shield_%' order by sku$$,
  $$values ('exp_boost_common',100),('exp_boost_epic',450),('exp_boost_rare',220),
           ('streak_shield_common',120),('streak_shield_epic',300),('streak_shield_rare',220)$$,
  'Power-up prices follow the PRD');
select results_eq($$select sku from store_catalog where for_sale and sku like 'exp_boost_%' order by sku$$,
  $$values ('exp_boost_common'::text),('exp_boost_epic'),('exp_boost_rare')$$,'All verified EXP Boost tiers are offered');
select is((select count(*) from store_catalog where for_sale and sku like 'streak_shield_%'),0::bigint,
  'Shield is not sold without an authoritative receipt boundary shared with ingestion');
update profiles set timezone='UTC' where id=auth.uid();
delete from activity_events where user_id=auth.uid();
delete from store_days where user_id=auth.uid();
insert into store_days values(auth.uid(),current_date,clock_timestamp()+interval '1 day');
insert into store_offers(id,user_id,local_date,slot,sku,price) values
 ('00000000-0000-4000-8000-000000000201',auth.uid(),current_date,1,'exp_boost_common',100),
 ('00000000-0000-4000-8000-000000000202',auth.uid(),current_date,2,'streak_shield_common',120);
insert into protein_ledger(user_id,reason,reward_key,amount) values(auth.uid(),'level','fixture-power-up',1000);
select is(activate_store_power_up('00000000-0000-4000-8000-000000000201')->>'status','not_found','An offer is not ownership');
select is(buy_store_offer('00000000-0000-4000-8000-000000000201')->>'status','purchased','Buy with Protein');
select is(activate_store_power_up('00000000-0000-4000-8000-000000000201')->>'status','activated','Activate owned boost');
select is(activate_store_power_up('00000000-0000-4000-8000-000000000201')->>'status','already_activated','Replay is idempotent');
select is((select expires_at-activated_at from store_power_ups where multiplier is not null and user_id=auth.uid()),interval '24 hours','Boost lasts 24 hours');
update store_power_ups set activated_at=current_date-2+time '10:00',expires_at=current_date-1+time '10:00' where user_id=auth.uid();
select is(power_up_exp(auth.uid(),current_date-2+time '09:59',55,5),2,'Before activation only skill applies');
select is(power_up_exp(auth.uid(),current_date-2+time '10:00',55,5),17,'At activation multiply before rounding');
select is(power_up_exp(auth.uid(),current_date-1+time '10:00',55,5),2,'Expiry is exclusive');
insert into activity_events(user_id,type,source_id,local_date,recorded_at,created_at,payload) values
 (auth.uid(),'workout.saved','boosted',current_date-2,current_date-2+time '10:00',current_date-1+time '11:00','{"sets_completed":5}');
select rebuild_exp(auth.uid());
select is((select skill_exp from exp_ledger where user_id=auth.uid() and local_date=current_date-2),6,'Offline session gets boost from first recording, not sync');
insert into activity_events(user_id,type,source_id,local_date,recorded_at,created_at,payload) values
 (auth.uid(),'workout.saved','boosted',current_date-2,current_date-1+time '13:00',current_date-1+time '13:00','{"sets_completed":4}');
select rebuild_exp(auth.uid());
select is((select skill_exp from exp_ledger where user_id=auth.uid() and local_date=current_date-2),5,'Edit retains first attribution');
insert into activity_events(user_id,type,source_id,local_date,recorded_at,created_at,payload) values
 (auth.uid(),'workout.saved','boosted',current_date-1,current_date-1+time '13:30',current_date-1+time '13:30','{"sets_completed":4}');
select rebuild_exp(auth.uid());
select is((select skill_exp from exp_ledger where user_id=auth.uid() and local_date=current_date-1),0,'Moving an activity date does not transfer historical boost');
insert into activity_events(user_id,type,source_id,local_date,recorded_at,created_at,payload) values
 (auth.uid(),'cardio.saved','late-boost',current_date-2,current_date-2+time '10:00',current_date-2+time '10:05','{"minutes":1}'),
 (auth.uid(),'cardio.saved','late-boost',current_date-2,current_date-2+time '10:05',current_date+time '13:00','{"minutes":10}');
update activity_events set created_at=recorded_at+interval '73 hours'
where user_id=auth.uid() and source_id='late-boost' and payload->>'minutes'='10';
select rebuild_exp(auth.uid());
select is((select skill_exp from exp_ledger where user_id=auth.uid() and local_date=current_date-2),0,'A latest revision outside 72 hours cannot inherit the boost');
delete from activity_events where user_id=auth.uid() and source_id='late-boost';
insert into activity_events(user_id,type,source_id,local_date,recorded_at,created_at,payload) values
 (auth.uid(),'workout.deleted','boosted',current_date-2,current_date-1+time '14:00',current_date-1+time '14:00','{}');
select rebuild_exp(auth.uid());
select is((select skill_exp from exp_ledger where user_id=auth.uid() and local_date=current_date-2),null::integer,'Deleted sessions lose their boost');
insert into activity_events(user_id,type,source_id,local_date,recorded_at,created_at,payload) values
 (auth.uid(),'cardio.saved','before-threshold',current_date-2,current_date-2+time '09:50',current_date-2+time '09:51','{"minutes":1}'),
 (auth.uid(),'cardio.saved','threshold',current_date-2,current_date-2+time '10:20',current_date-2+time '10:21','{"minutes":19}');
select rebuild_exp(auth.uid());
select is((select skill_exp from exp_ledger where user_id=auth.uid() and local_date=current_date-2),21,'Streak boost follows the event that reaches the cumulative cardio threshold');
delete from activity_events where user_id=auth.uid() and source_id in ('before-threshold','threshold');
select is(buy_store_offer('00000000-0000-4000-8000-000000000202')->>'status','purchased','Buy shield');
select is(activate_store_power_up('00000000-0000-4000-8000-000000000202')->>'status','activated','Equip shield');
update store_power_ups set activated_at=current_date-9 where user_id=auth.uid() and extra_days is not null;
select is((select count(*) from streak_shield_bridges(auth.uid(),'UTC',array[current_date-5,current_date],now()) where not final),1::bigint,'Four missed days can bridge provisionally');
select is((select count(*) from streak_shield_bridges(auth.uid(),'UTC',array[current_date-5,current_date-2,current_date],now())),0::bigint,'A late valid day removes the provisional need');
select is((select count(*) from streak_shield_bridges(auth.uid(),'UTC',array[current_date-6,current_date],now())),0::bigint,'Common cannot bridge five missed days');
select is((select shield_gap from store_power_ups where user_id=auth.uid() and extra_days is not null),null::daterange,'Provisional use does not consume inventory');
insert into activity_events(user_id,type,source_id,local_date,recorded_at,created_at,payload)
select auth.uid(),'cardio.saved','shield-'||d,d,d::timestamp,d::timestamp,'{"minutes":20}'
from unnest(array[current_date-5,current_date]) d;
select is((rebuild_exp(auth.uid())->>'current_streak')::int,2,'Reward projection includes provisional bridge');
select is((select count(*) from streak_shield_bridges(auth.uid(),'UTC',array[current_date-5,current_date],current_date+interval '4 days') where final),1::bigint,'Finalizes at the first instant outside the sync window');
select is((select count(*) from streak_shield_bridges(auth.uid(),'UTC',array[current_date-5,current_date],current_date+interval '4 days') where final),1::bigint,'A final bridge survives replay');
select is((get_my_store_power_ups()->'00000000-0000-4000-8000-000000000202'->>'status'),'spent','Final use is visible in inventory');
select is((select count(*) from streak_shield_bridges(auth.uid(),'UTC',array[current_date-6,current_date-1],current_date+interval '4 days')),0::bigint,'An edit cannot extend a finalized gap to different dates');
select is((select count(*) from protein_ledger where user_id=auth.uid() and reason='store_purchase' and reward_key like '00000000-0000-4000-8000-00000000020%'),2::bigint,'Activation and replay do not add debits');
select ok(not has_table_privilege('authenticated','public.store_power_ups','UPDATE'),'Clients cannot change activation or gap history');
select * from finish();
rollback;
