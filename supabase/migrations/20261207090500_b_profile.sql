create table public.profile_loadout (
  user_id uuid not null references public.profiles(id) on delete cascade,
  slot text not null check (slot in ('title','frame','banner','name_color','background','sticker_1','sticker_2','sticker_3')),
  item text not null,
  primary key(user_id,slot)
);
alter table public.profile_loadout enable row level security;
revoke all on public.profile_loadout from public,anon,authenticated;

create function public.profile_items(p_user uuid)
returns table(kind text,item text) language sql stable set search_path='' as $$
  select regexp_replace(i.sku,'_(common|rare|epic)$',''),i.sku from public.store_inventory i join public.store_catalog c using(sku)
  where i.user_id=p_user and c.kind='decoration'
  union all
  select k.kind,'skill_'||s.path from public.skill_unlocks s cross join (values('title'),('frame')) k(kind)
  where s.user_id=p_user and s.node=5 and s.reset_at is null;
$$;

create function public.set_my_profile_slot(p_slot text,p_item text)
returns boolean language plpgsql security definer set search_path='' as $$
declare v_user uuid:=auth.uid();
begin
  if v_user is null then raise insufficient_privilege; end if;
  if p_slot is null or p_slot not in ('title','frame','banner','name_color','background','sticker_1','sticker_2','sticker_3') then return false; end if;
  perform pg_advisory_xact_lock(hashtextextended('gymapp.exp:'||v_user::text,0));
  if nullif(p_item,'') is null then
    delete from public.profile_loadout where user_id=v_user and slot=p_slot;
  else
    if not exists(select 1 from public.profile_items(v_user) where item=p_item
      and kind=case when p_slot like 'sticker_%' then 'sticker' else p_slot end) then return false; end if;
    if p_slot like 'sticker_%' and exists(select 1 from public.profile_loadout
      where user_id=v_user and item=p_item and slot<>p_slot) then return false; end if;
    insert into public.profile_loadout values(v_user,p_slot,p_item)
    on conflict(user_id,slot) do update set item=excluded.item;
  end if;
  return true;
end;
$$;

create function public.get_my_profile_items()
returns table(kind text,item text) language sql stable security definer set search_path='' as $$
  select * from public.profile_items(auth.uid());
$$;

revoke execute on function public.profile_items(uuid),public.set_my_profile_slot(text,text),public.get_my_profile_items() from public,anon;
grant execute on function public.set_my_profile_slot(text,text),public.get_my_profile_items() to authenticated;

create function public.visible_profile_cards()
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
    ) d where d.next_day-d.local_date>4),'-infinity'::date))::integer as streak
  from public.exp_ledger where user_id=p.id
) progress
cross join lateral (
  select max(r.ratio) filter(where s.lift='squat') as squat,max(r.ratio) filter(where s.lift='bench') as bench,
    max(r.ratio) filter(where s.lift='deadlift') as deadlift
  from public.rank_summary s join public.lift_records r on r.id=s.active_record_id
  where s.user_id=p.id and r.achieved_at::date between (now() at time zone public.store_timezone(p.id))::date-180
    and (now() at time zone public.store_timezone(p.id))::date
) rank
cross join lateral (
  select jsonb_object_agg(l.slot,l.item) as items from public.profile_loadout l
  where l.user_id=p.id and (l.item not like 'skill_%' or exists(
    select 1 from public.skill_unlocks s where s.user_id=p.id and s.node=5 and s.reset_at is null and l.item='skill_'||s.path))
) loadout
where (select auth.uid()) is not null and (p.id=(select auth.uid()) or not (
  coalesce(public.is_blocked((select auth.uid()),p.id),false) or coalesce(public.is_blocked(p.id,(select auth.uid())),false)));
$$;
revoke execute on function public.visible_profile_cards() from public,anon;
grant execute on function public.visible_profile_cards() to authenticated;

create or replace view public.public_profile_cards with (security_barrier=true,security_invoker=false) as
select * from public.visible_profile_cards();
