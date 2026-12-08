begin;
create extension if not exists pgtap with schema extensions;
set search_path=public,extensions;
select no_plan();
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-00000000000a',true);
delete from activity_events where user_id=auth.uid();
delete from user_quests where user_id=auth.uid();
delete from skill_unlocks where user_id=auth.uid();
update profiles set timezone='UTC' where id=auth.uid();
insert into skill_unlocks(user_id,path,node,unlocked_at,reset_at) values
 (auth.uid(),'strength',1,current_date-1+time '10:00',current_date-1+time '13:00'),
 (auth.uid(),'endurance',1,current_date-1+time '10:00',null),
 (auth.uid(),'endurance',3,current_date-1+time '10:00',null),
 (auth.uid(),'nutrition',1,current_date-1+time '10:00',null),
 (auth.uid(),'nutrition',3,current_date-1+time '10:00',null),
 (auth.uid(),'discipline',1,current_date-1+time '10:00',null);
insert into activity_events(user_id,type,source_id,local_date,recorded_at,created_at,payload) values
 (auth.uid(),'workout.saved','before',current_date-1,current_date-1+time '09:00',current_date-1+time '11:00','{"sets_completed":8}'),
 (auth.uid(),'workout.saved','during',current_date-1,current_date-1+time '12:00',current_date-1+time '14:00','{"sets_completed":12}'),
 (auth.uid(),'cardio.saved','cardio',current_date-1,current_date-1+time '12:00',current_date-1+time '14:00','{"minutes":50}'),
 (auth.uid(),'food_day.updated',(current_date-1)::text,current_date-1,current_date-1+time '12:00',current_date-1+time '14:00','{"entry_count":3,"meal_slots":2}');
select rebuild_exp(auth.uid());
select is((select skill_exp from exp_ledger where user_id=auth.uid() and local_date=current_date-1),10,
  'Bonus floors per source, caps cardio at 40, and leaves pre-unlock session unboosted');
select is((select cardio_exp from exp_ledger where user_id=auth.uid() and local_date=current_date-1),120,'Endurance raises the cap before multiplying');
select is((select amount from protein_ledger where user_id=auth.uid() and reason='skill_food_day' and reward_key=(current_date-1)::text),5,'Nutrition gives five Protein once');
insert into activity_events(user_id,type,source_id,local_date,recorded_at,created_at,payload) values
 (auth.uid(),'workout.saved','during',current_date-1,current_date-1+time '15:00',current_date-1+time '15:00','{"sets_completed":8}');
select rebuild_exp(auth.uid());
select is((select skill_exp from exp_ledger where user_id=auth.uid() and local_date=current_date-1),9,'Edit after reset retains source attribution');
insert into activity_events(user_id,type,source_id,local_date,recorded_at,created_at,payload) values
 (auth.uid(),'workout.deleted','during',current_date-1,current_date-1+time '16:00',current_date-1+time '16:00','{}');
select rebuild_exp(auth.uid());
select is((select skill_exp from exp_ledger where user_id=auth.uid() and local_date=current_date-1),7,'Delete removes recalculable skill EXP');
insert into user_quests(user_id,local_date,category,quest_key,completed_at)
values(auth.uid(),current_date-1,'light','light_cardio',current_date-1+time '12:00');
select rebuild_exp(auth.uid());
select is((select skill_exp from exp_ledger where user_id=auth.uid() and local_date=current_date-1),9,'Discipline adds 2 EXP to a 40 EXP quest');
insert into skill_unlocks(user_id,path,node,unlocked_at) values(auth.uid(),'strength',3,current_date-1+time '10:00');
insert into activity_events(id,user_id,type,source_id,local_date,recorded_at,created_at,payload) values
 ('00000000-0000-4000-8000-00000000b101',auth.uid(),'workout.saved','skill-baseline',current_date-2,current_date-2+time '11:00',current_date-2+time '11:00','{"bodyweight_kg":100,"lifts":[{"lift":"bench","weight_kg":100,"reps":1}]}'),
 ('00000000-0000-4000-8000-00000000b102',auth.uid(),'workout.saved','skill-jump',current_date-1,current_date-1+time '11:00',current_date-1+time '11:00','{}');
insert into rank_event_log(event_id,user_id,status,processed_at)
select id,user_id,'processed',created_at from activity_events where source_id in ('skill-baseline','skill-jump') and user_id=auth.uid();
insert into lift_records(user_id,source_id,lift,event_id,weight_kg,reps,bodyweight_kg,e1rm_kg,ratio,achieved_at,event_created_at)
select user_id,source_id,'bench',id,w,1,100,w,w/100,local_date::timestamp at time zone 'UTC',created_at
from activity_events cross join lateral (select case when source_id='skill-baseline' then 100 else 130 end as w) weights
where source_id in ('skill-baseline','skill-jump') and user_id=auth.uid();
select is((select count(*) from skill_record_days(auth.uid(),'UTC')),0::bigint,'A pending jump cannot give Strength EXP');
update lift_records set confirmed_at=current_date+time '01:00' where user_id=auth.uid() and source_id='skill-jump';
select is((select local_date from skill_record_days(auth.uid(),'UTC')),current_date,'Confirmed jump counts on acceptance date');
insert into activity_events(id,user_id,type,source_id,local_date,recorded_at,created_at,payload)
values('00000000-0000-4000-8000-00000000b103',auth.uid(),'workout.saved','skill-baseline',current_date-2,current_date-2+time '12:00',current_date-1+time '12:00','{"bodyweight_kg":100,"lifts":[{"lift":"bench","weight_kg":100,"reps":1}]}');
insert into rank_event_log(event_id,user_id,status,processed_at)
values('00000000-0000-4000-8000-00000000b103',auth.uid(),'processed',current_date-1+time '12:00');
update lift_records set event_id='00000000-0000-4000-8000-00000000b103' where user_id=auth.uid() and source_id='skill-baseline';
select results_eq($$select local_date from skill_record_days(auth.uid(),'UTC') order by 1$$,
  $$select current_date$$,'Unchanged old record keeps its acceptance date after a save');
insert into user_quests(user_id,local_date,category,quest_key) values(auth.uid(),current_date,'light','light_weigh_in')
on conflict(user_id,local_date,category) do update set quest_key='light_weigh_in',completed_at=null;
update skill_unlocks set reset_at=clock_timestamp() where user_id=auth.uid() and path='discipline';
insert into activity_events(user_id,type,source_id,local_date,recorded_at,created_at,payload)
values(auth.uid(),'weight.logged','after-reset',current_date,now(),now(),'{"weight_kg":70}');
select rebuild_exp(auth.uid());
select ok((select completed_at > (select reset_at from skill_unlocks where user_id=auth.uid() and path='discipline')
  from user_quests where user_id=auth.uid() and local_date=current_date and category='light'),
  'Quest completion is timestamped after the reset lock, not at transaction start');
select * from finish();
rollback;
