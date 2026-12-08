begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select no_plan();
select has_function('public','reroll_store_quest',array['uuid','date'],'Reroll takes inventory ID and expected local date');
select is((select count(*)::int from store_catalog where kind='decoration' and for_sale),15,'Fifteen decorations for sale');
select results_eq($$select rarity, price from store_catalog where sku like 'quest_reroll_%' and for_sale order by price$$,
  $$values ('common'::text,40),('rare',100),('epic',150)$$,'All PRD Reroll variants are sold');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-00000000000a',true);
delete from store_days where user_id=auth.uid();
delete from activity_events where user_id=auth.uid();
delete from user_quests where user_id=auth.uid();
delete from protein_ledger where user_id=auth.uid();
update profiles set timezone='UTC' where id=auth.uid();
insert into store_days values(auth.uid(),current_date,now()+interval '1 day');
insert into store_offers(id,user_id,local_date,slot,sku,price) values
  ('00000000-0000-4000-8000-000000000101',auth.uid(),current_date,1,'quest_reroll_rare',100),
  ('00000000-0000-4000-8000-000000000102',auth.uid(),current_date,2,'quest_reroll_epic',150);
insert into protein_ledger(user_id,reason,reward_key,amount) values(auth.uid(),'fixture','fund',250);
select buy_store_offer('00000000-0000-4000-8000-000000000101');
select buy_store_offer('00000000-0000-4000-8000-000000000102');
select is(store_reroll_charges('quest_reroll_common'),1,'Common supplies one charge');
select is(store_reroll_charges('quest_reroll_rare'),3,'Rare supplies three charges');
select is(store_reroll_charges('quest_reroll_epic'),5,'Epic supplies five charges');
select rebuild_exp(auth.uid());
update user_quests set quest_key='light_weigh_in' where user_id=auth.uid() and category='light';
insert into activity_events(user_id,type,source_id,local_date,recorded_at,created_at,payload)
values(auth.uid(),'weight.logged','reroll-weight',current_date,now(),now(),'{"weight_kg":70}');
select is(reroll_store_quest('00000000-0000-4000-8000-000000000101',current_date)->>'status',
  'no_alternative','Rebuild completes eligible original quest before reroll');
select is((select count(*)::int from store_quest_rerolls where user_id=auth.uid()),0,'No charge spent on completed quest');
delete from activity_events where user_id=auth.uid();
delete from user_quests where user_id=auth.uid();
delete from protein_ledger where user_id=auth.uid() and reason='quest';
select rebuild_exp(auth.uid());
update user_quests set quest_key='light_weigh_in' where user_id=auth.uid() and category='light';
select is(reroll_store_quest('00000000-0000-4000-8000-000000000101',current_date-1)->>'status','expired','Stale date rejected');
set local role authenticated;
select is(reroll_store_quest('00000000-0000-4000-8000-000000000101',current_date)->>'quest_key','light_cardio','Reroll switches to alternative');
select is(reroll_store_quest('00000000-0000-4000-8000-000000000101',current_date)->>'status','already_rerolled','Replay does not consume another charge');
select is(reroll_store_quest('00000000-0000-4000-8000-000000000102',current_date)->>'status','already_rerolled','Daily guard spans inventory items');
select is(get_my_store() #>> '{inventory,0,charges}','2','Rare has two charges remaining');
select is(get_my_store() #>> '{inventory,1,charges}','5','Epic charges untouched');
reset role;
insert into activity_events(user_id,type,source_id,local_date,recorded_at,created_at,payload)
values(auth.uid(),'cardio.saved','reroll-cardio',current_date,now(),now(),'{"minutes":10}');
select rebuild_exp(auth.uid());
select rebuild_exp(auth.uid());
select is((select count(*)::int from protein_ledger where user_id=auth.uid() and reason='quest'),1,'Replacement pays exactly one quest credit across rebuilds');
select is((select count(*)::int from store_quest_rerolls where user_id=auth.uid()),1,'Only one charge spent');
insert into skill_unlocks(user_id,path,node,unlocked_at) values(auth.uid(),'discipline',3,now()-interval '1 minute');
select is(reroll_skill_quest(current_date),'already_rerolled','Paid reroll blocks free reroll');
delete from store_quest_rerolls where user_id=auth.uid();
delete from activity_events where user_id=auth.uid();
update user_quests set completed_at=null where user_id=auth.uid() and category='light';
select is(reroll_skill_quest(current_date),'rerolled','Discipline can replace an unfinished quest');
select is(reroll_store_quest('00000000-0000-4000-8000-000000000101',current_date)->>'status',
  'already_rerolled','Free reroll blocks paid reroll');
select is(get_my_store() #>> '{inventory,0,charges}','3','A free reroll does not consume a paid charge');
-- Simulate the rebuild snapshot from before midnight without changing the DB clock.
create or replace function public.rebuild_exp(p_user_id uuid) returns jsonb language sql
as $$ select jsonb_build_object('local_date', (clock_timestamp() at time zone 'UTC')::date-1); $$;
select throws_ok('select public.get_my_store()', '40001', 'Store date changed during reward rebuild',
  'An old rebuild date cannot produce a mixed-day Store snapshot');
select * from finish();
rollback;
