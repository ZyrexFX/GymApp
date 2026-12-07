begin;
create extension if not exists pgtap with schema extensions;
set search_path=public,extensions;
select no_plan();
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-00000000000a',true);
update profiles set timezone='UTC' where id=auth.uid();
select has_function('public','get_my_achievements',array[]::text[]);
insert into protein_ledger(user_id,reason,reward_key,amount) values(auth.uid(),'streak','30',200) on conflict do nothing;
set local role authenticated;
select lives_ok('select get_my_achievements()','First refresh evaluates progress');
select lives_ok('select get_my_achievements()','Repeated refresh is safe');
select ok(exists(select 1 from get_my_profile_items() where kind='title' and item='Disciplined'),'Earned title is equippable');
select is(set_my_profile_slot('achievement_1','streak_30'),true,'Earned achievement can be showcased');
select is(set_my_profile_slot('achievement_2','streak_30'),false,'Cannot showcase a duplicate');
select is(set_my_profile_slot('achievement_2','sessions_100'),false,'Cannot showcase an unearned achievement');
reset role;
select is((select count(*) from user_achievements where user_id=auth.uid() and achievement='streak_30'),1::bigint,'Awarded once');
insert into workout_sessions(id,user_id,local_date,performed_at,recorded_at) values
 ('00000000-0000-4000-8000-00000000b201',auth.uid(),current_date,now()+interval '1 day',now()+interval '1 day');
insert into workout_sets(session_id,exercise_id,position,weight_kg,reps)
select '00000000-0000-4000-8000-00000000b201',id,1,20,5 from exercises limit 1;
select ok(not exists(select 1 from get_my_achievements() where achievement='first_session'),'Unverified workout does not award a permanent title');
update workout_sessions set performed_at=now(),recorded_at=now() where id='00000000-0000-4000-8000-00000000b201';
insert into activity_events(user_id,type,source_id,local_date,recorded_at,created_at,payload)
values(auth.uid(),'workout.saved','00000000-0000-4000-8000-00000000b201',current_date,now(),now(),'{"sets_completed":1}');
select ok(exists(select 1 from get_my_achievements() where achievement='first_session'),'A verified session awards Rookie');
update profiles set gender='male' where id=auth.uid();
insert into activity_events(user_id,type,source_id,local_date,recorded_at,created_at,payload)
values(auth.uid(),'workout.saved','triple-gold',current_date,now(),now(),
  '{"sets_completed":3,"bodyweight_kg":70,"lifts":[{"lift":"squat","weight_kg":175,"reps":1},{"lift":"bench","weight_kg":140,"reps":1},{"lift":"deadlift","weight_kg":210,"reps":1}]}');
select ok(not exists(select 1 from get_my_achievements() where achievement='triple_gold'),'Pending jumps do not unlock Triple Gold');
select confirm_rank_record(pending_record_id) from rank_summary where user_id=auth.uid() and pending_record_id is not null;
select ok(exists(select 1 from get_my_achievements() where achievement='triple_gold'),'Accepted rank event unlocks Triple Gold');
create or replace function public.is_blocked(user_a uuid,user_b uuid) returns boolean language sql stable as $$ select true $$;
insert into storage.objects(bucket_id,name) values ('avatars','00000000-0000-4000-8000-00000000000b/fixture.jpg');
set local role authenticated;
select is((select count(*) from storage.objects where name='00000000-0000-4000-8000-00000000000b/fixture.jpg'),0::bigint,'Block also prevents signing avatar reads');
select * from finish();
rollback;
