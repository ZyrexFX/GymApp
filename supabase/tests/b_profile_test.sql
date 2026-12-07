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
select * from finish();
rollback;
