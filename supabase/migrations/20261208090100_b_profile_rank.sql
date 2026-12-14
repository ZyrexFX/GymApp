create function public.get_profile_card(p_user_id uuid)
returns table(user_id uuid,username text,display_name text,avatar_url text,level integer,title text,frame_key text,
  squat_tier text,bench_tier text,deadlift_tier text,streak integer,cosmetics jsonb)
language sql stable security definer set search_path='' as $$
select p.id as user_id,p.username,p.display_name,p.avatar_url,
  public.level_for_exp(progress.total) as level,
  case loadout.items->>'title'
    when 'skill_strength' then 'Ironclad' when 'skill_endurance' then 'Marathoner'
    when 'skill_nutrition' then 'Macro Master' when 'skill_discipline' then 'Unbroken'
    else loadout.items->>'title' end as title,
  loadout.items->>'frame' as frame_key,
  case when viewer.allowed then public.rank_tier_for_ratio(p.gender,'squat',rank.squat) end as squat_tier,
  case when viewer.allowed then public.rank_tier_for_ratio(p.gender,'bench',rank.bench) end as bench_tier,
  case when viewer.allowed then public.rank_tier_for_ratio(p.gender,'deadlift',rank.deadlift) end as deadlift_tier,
  case when viewer.allowed then progress.streak end as streak,
  coalesce(loadout.items,'{}'::jsonb) as cosmetics
from public.profiles p
cross join lateral (select p.id=(select auth.uid()) or public.is_friend((select auth.uid()),p.id) as allowed) viewer
cross join lateral (
  select coalesce(sum(workout_exp+cardio_exp+food_exp+quest_exp+streak_exp+skill_exp),0) as total,
    count(*) filter(where streak_exp>0 and local_date>coalesce((select max(d.local_date) from (
      select local_date,lead(local_date,1,(now() at time zone public.store_timezone(p.id))::date) over(order by local_date) as next_day
      from public.exp_ledger where user_id=p.id and streak_exp>0
    ) d where d.next_day-d.local_date>4 and not exists (
      select 1 from public.store_power_ups s where s.user_id=p.id
        and s.shield_gap @> daterange(d.local_date+1,d.next_day,'[)')
    )),'-infinity'::date))::integer as streak
  from public.exp_ledger where user_id=p.id
) progress
cross join lateral (
  -- Match rank acceptance without processing or writing another account's records.
  with recursive ordered as (
    select r.lift, r.ratio, r.achieved_at, r.confirmed_at,
      public.rank_e1rm(r.weight_kg,r.reps) as e1rm,
      row_number() over(partition by r.lift order by r.achieved_at,r.event_created_at,r.source_id,
        public.rank_e1rm(r.weight_kg,r.reps) desc,r.weight_kg desc,r.reps desc) as n
    from public.lift_records r where r.user_id=p.id and viewer.allowed
  ), accepted as (
    select o.*,o.e1rm as best,true as qualifies from ordered o where n=1
    union all
    select o.*,case when q.yes then greatest(a.best,o.e1rm) else a.best end,q.yes
    from accepted a join ordered o on o.lift=a.lift and o.n=a.n+1
    cross join lateral (select o.confirmed_at is not null or o.e1rm<=a.best*1.2 as yes) q
  )
  select max(r.ratio) filter(where r.lift='squat') as squat,max(r.ratio) filter(where r.lift='bench') as bench,
    max(r.ratio) filter(where r.lift='deadlift') as deadlift
  from accepted r where r.qualifies and (r.achieved_at at time zone 'UTC')::date
    between (now() at time zone public.store_timezone(p.id))::date-180
      and (now() at time zone public.store_timezone(p.id))::date
) rank
cross join lateral (
  select jsonb_object_agg(l.slot,l.item) as items from public.profile_loadout l
  where l.user_id=p.id and (l.item not like 'skill_%' or exists(
    select 1 from public.skill_unlocks s where s.user_id=p.id and s.node=5 and s.reset_at is null and l.item='skill_'||s.path))
) loadout
where (p_user_id is null or p.id=p_user_id)
  and (select auth.uid()) is not null and (p.id=(select auth.uid()) or not (
  coalesce(public.is_blocked((select auth.uid()),p.id),false) or coalesce(public.is_blocked(p.id,(select auth.uid())),false)));
$$;

revoke execute on function public.get_profile_card(uuid) from public,anon;
grant execute on function public.get_profile_card(uuid) to authenticated;

create or replace function public.visible_profile_cards()
returns table(user_id uuid,username text,display_name text,avatar_url text,level integer,title text,frame_key text,
  squat_tier text,bench_tier text,deadlift_tier text,streak integer,cosmetics jsonb)
language sql stable security definer set search_path='' as $$
  select * from public.get_profile_card(null);
$$;
