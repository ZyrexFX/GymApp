begin;
create extension if not exists pgtap with schema extensions;
set search_path=public,extensions;
select no_plan();
create or replace function public.is_friend(user_a uuid,user_b uuid) returns boolean language sql stable
as $$ select current_setting('test.friend',true)='yes' $$;
create or replace function public.is_blocked(user_a uuid,user_b uuid) returns boolean language sql stable
as $$ select current_setting('test.blocked',true)='yes' $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-00000000000a',true);
select set_config('test.friend','no',true);
select set_config('test.blocked','no',true);
delete from lift_records where user_id=auth.uid();
set local role authenticated;
select is((select squat_tier from public_profile_cards where user_id=auth.uid()),'Unranked','Owner sees rank tier');
select is((select streak from public_profile_cards where user_id='00000000-0000-4000-8000-00000000000b'),null::int,'Stranger cannot see streak');
select is((select squat_tier from public_profile_cards where user_id='00000000-0000-4000-8000-00000000000b'),null::text,'Stranger cannot see tier');
select set_config('test.friend','yes',true);
select ok((select streak is not null from public_profile_cards where user_id='00000000-0000-4000-8000-00000000000b'),'Friend sees streak');
select set_config('test.blocked','yes',true);
select is((select count(*) from public_profile_cards where user_id='00000000-0000-4000-8000-00000000000b'),0::bigint,'Block wins over friendship');
select ok(not exists(select 1 from information_schema.columns where table_schema='public' and table_name='public_profile_cards'
  and column_name in ('weight_kg','bodyweight_kg','calories','email','gender','height_cm')),'Safe projection omits private metrics');
select has_function('public','set_my_profile_slot',array['text','text']);
select is(set_my_profile_slot('frame','frame_epic'),false,'Cannot equip an unowned decoration');
select is(set_my_profile_slot('title','skill_strength'),false,'Node-five entitlement is required');
reset role;
insert into skill_unlocks(user_id,path,node,unlocked_at) values(auth.uid(),'strength',5,now());
set local role authenticated;
select is(set_my_profile_slot('title','skill_strength'),true,'Can equip the earned title');
select is((select title from public_profile_cards where user_id=auth.uid()),'Ironclad','Earned title is projected');
reset role;
update skill_unlocks set reset_at=clock_timestamp() where user_id=auth.uid() and path='strength';
set local role authenticated;
select is((select title from public_profile_cards where user_id=auth.uid()),null::text,'Reset hides the title');
select ok(get_my_quest_streak() ? 'refresh_at','Quest board provides the profile-local rollover instant');
reset role;
update profiles set timezone='UTC', gender='male' where id=auth.uid();
insert into activity_events(id,user_id,type,source_id,local_date,recorded_at,payload)
select event,auth.uid(),'workout.saved',event::text,current_date-days,(current_date-days)::timestamp,'{}'
from (values ('00000000-0000-4000-8000-000000000211'::uuid,181),('00000000-0000-4000-8000-000000000212',10),
  ('00000000-0000-4000-8000-000000000213',5)) as fixtures(event,days);
insert into lift_records(user_id,source_id,lift,event_id,weight_kg,reps,bodyweight_kg,e1rm_kg,ratio,achieved_at,event_created_at)
select user_id,source_id,'squat',id,weight,1,100,weight,weight::numeric/100,local_date::timestamp,created_at
from activity_events cross join lateral (select case right(source_id,3) when '211' then 180 when '212' then 140 else 260 end as weight) w
where id in ('00000000-0000-4000-8000-000000000211','00000000-0000-4000-8000-000000000212','00000000-0000-4000-8000-000000000213');
insert into rank_summary(user_id,lift,active_record_id)
select user_id,lift,id from lift_records where source_id='00000000-0000-4000-8000-000000000211'
on conflict (user_id,lift) do update set active_record_id=excluded.active_record_id;
set local role authenticated;
select is((select squat_tier from public_profile_cards where user_id=auth.uid()),
  'Silver','Expired cached badge falls back to the next accepted record, not a pending jump');
select has_function('public','get_profile_card',array['uuid'],'Single-card lookup is targeted');
select is((select squat_tier from get_profile_card(auth.uid())),'Silver','Targeted lookup returns accepted rank');
select set_config('test.blocked','yes',true);
select is((select count(*) from get_profile_card('00000000-0000-4000-8000-00000000000b')),0::bigint,'Targeted lookup honors blocks');
select * from finish();
rollback;
