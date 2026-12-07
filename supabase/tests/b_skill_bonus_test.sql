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
select * from finish();
rollback;
