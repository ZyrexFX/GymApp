create table public.user_achievements (
  user_id uuid not null references public.profiles(id) on delete cascade,
  achievement text not null check(achievement in ('first_session','sessions_100','streak_7','streak_30','streak_100','triple_gold','food_30')),
  earned_at timestamptz not null default now(),
  primary key(user_id,achievement)
);
-- Keep new avatar reads consistent with the profile card's block rules.
alter policy avatars_read_authenticated on storage.objects using (
  bucket_id='avatars' and exists(select 1 from public.public_profile_cards card
    where card.user_id::text=(storage.foldername(name))[1])
);
alter table public.user_achievements enable row level security;
revoke all on public.user_achievements from public,anon,authenticated;

create function public.achievement_title(p_key text) returns text language sql immutable set search_path='' as $$
  select case p_key when 'first_session' then 'Rookie' when 'sessions_100' then 'Veteran'
    when 'streak_30' then 'Disciplined' when 'streak_100' then 'Unstoppable'
    when 'triple_gold' then 'Triple Gold' when 'food_30' then 'Meal Prepper' end;
$$;

create function public.get_my_achievements()
returns table(achievement text,earned_at timestamptz) language plpgsql security definer set search_path='' as $$
declare
  v_user uuid:=auth.uid();
  v_sessions integer;
  v_rank jsonb;
  v_timezone text;
begin
  if v_user is null then raise insufficient_privilege; end if;
  v_rank:=public.get_my_rank();
  perform public.rebuild_exp(v_user);
  v_timezone:=public.store_timezone(v_user);
  select count(*)::integer into v_sessions from public.workout_sessions w
  where w.user_id=v_user and exists(select 1 from public.workout_sets s where s.session_id=w.id and s.completed)
    and w.local_date <= (now() at time zone v_timezone)::date
    and exists(select 1 from public.activity_events e where e.user_id=v_user and e.source_id=w.id::text
      and e.type='workout.saved' and e.recorded_at=w.recorded_at and e.local_date=w.local_date
      and e.created_at between e.recorded_at and e.recorded_at+interval '72 hours'
      and e.local_date between (e.recorded_at at time zone v_timezone)::date-1 and (e.recorded_at at time zone v_timezone)::date);
  insert into public.user_achievements(user_id,achievement)
  select v_user,a.key from (values
    ('first_session',v_sessions>=1), ('sessions_100',v_sessions>=100),
    ('food_30',(select count(*)>=30 from public.protein_ledger where user_id=v_user and reason='food_day')),
    ('triple_gold',(select count(*)=3 from jsonb_array_elements(v_rank->'lifts') l
      where l#>>'{active,tier}' in ('Gold','Platinum','Diamond','Elite')))
  ) a(key,earned) where a.earned
  union all
  select v_user,'streak_'||reward_key from public.protein_ledger
  where user_id=v_user and reason='streak' and reward_key in ('7','30','100')
  on conflict on constraint user_achievements_pkey do nothing;
  return query select a.achievement,a.earned_at from public.user_achievements a where a.user_id=v_user order by a.achievement;
end;
$$;
revoke execute on function public.get_my_achievements() from public,anon;
grant execute on function public.get_my_achievements() to authenticated;

alter table public.profile_loadout drop constraint profile_loadout_slot_check,
  add check(slot in ('title','frame','banner','name_color','background','sticker_1','sticker_2','sticker_3') or slot ~ '^achievement_[1-6]$');

create or replace function public.profile_items(p_user uuid)
returns table(kind text,item text) language sql stable set search_path='' as $$
  select regexp_replace(i.sku,'_(common|rare|epic)$',''),i.sku from public.store_inventory i join public.store_catalog c using(sku)
  where i.user_id=p_user and c.kind='decoration'
  union all
  select k.kind,'skill_'||s.path from public.skill_unlocks s cross join (values('title'),('frame')) k(kind)
  where s.user_id=p_user and s.node=5 and s.reset_at is null
  union all
  select 'achievement',a.achievement from public.user_achievements a where a.user_id=p_user
  union all
  select 'title',public.achievement_title(a.achievement) from public.user_achievements a
  where a.user_id=p_user and public.achievement_title(a.achievement) is not null;
$$;

create or replace function public.set_my_profile_slot(p_slot text,p_item text)
returns boolean language plpgsql security definer set search_path='' as $$
declare
  v_user uuid:=auth.uid();
  v_kind text:=regexp_replace(p_slot,'_[1-6]$','');
begin
  if v_user is null then raise insufficient_privilege; end if;
  if p_slot is null or not (p_slot in ('title','frame','banner','name_color','background')
    or p_slot ~ '^(sticker_[1-3]|achievement_[1-6])$') then return false; end if;
  perform pg_advisory_xact_lock(hashtextextended('gymapp.exp:'||v_user::text,0));
  if nullif(p_item,'') is null then
    delete from public.profile_loadout where user_id=v_user and slot=p_slot;
  else
    if not exists(select 1 from public.profile_items(v_user) where item=p_item and kind=v_kind) then return false; end if;
    if v_kind in ('sticker','achievement') and exists(select 1 from public.profile_loadout
      where user_id=v_user and item=p_item and slot<>p_slot) then return false; end if;
    insert into public.profile_loadout values(v_user,p_slot,p_item)
    on conflict(user_id,slot) do update set item=excluded.item;
  end if;
  return true;
end;
$$;
