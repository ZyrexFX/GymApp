create table public.store_catalog (
  sku text primary key,
  kind text not null check (kind in ('power_up', 'decoration')),
  rarity text not null check (rarity in ('common', 'rare', 'epic')),
  price integer not null check (price > 0),
  for_sale boolean not null default false
);

create table public.store_days (
  user_id uuid not null references public.profiles(id) on delete cascade,
  local_date date not null,
  expires_at timestamptz not null,
  primary key (user_id, local_date)
);

create table public.store_offers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  local_date date not null,
  slot integer not null check (slot between 1 and 6),
  sku text not null references public.store_catalog(sku),
  price integer not null check (price > 0),
  foreign key (user_id, local_date) references public.store_days on delete cascade,
  unique (user_id, local_date, slot),
  unique (user_id, local_date, sku)
);

create table public.store_inventory (
  offer_id uuid primary key references public.store_offers(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  sku text not null references public.store_catalog(sku),
  kind text not null check (kind in ('power_up', 'decoration')),
  purchased_at timestamptz not null default clock_timestamp()
);
create unique index store_inventory_owned_decoration on public.store_inventory(user_id, sku)
where kind = 'decoration';

create table public.store_quest_rerolls (
  user_id uuid not null references public.profiles(id) on delete cascade,
  local_date date not null,
  offer_id uuid not null references public.store_inventory(offer_id) on delete cascade,
  primary key (user_id, local_date)
);
create index store_quest_rerolls_offer on public.store_quest_rerolls(offer_id);
alter table public.store_quest_rerolls enable row level security;
revoke all on public.store_quest_rerolls from public, anon, authenticated;

insert into public.store_catalog(sku, kind, rarity, price, for_sale)
select kind || '_' || rarity, 'decoration', rarity, price, true
from (values ('frame'), ('banner'), ('sticker'), ('name_color'), ('background')) k(kind)
cross join (values ('common',150), ('rare',400), ('epic',900)) r(rarity,price)
union all values
  ('quest_reroll_common','power_up','common',40,true),
  ('quest_reroll_rare','power_up','rare',100,true),
  ('quest_reroll_epic','power_up','epic',150,true);

create function public.store_reroll_charges(p_sku text)
returns integer language sql immutable set search_path = '' as $$
  select case p_sku when 'quest_reroll_common' then 1 when 'quest_reroll_rare' then 3
    when 'quest_reroll_epic' then 5 else 0 end;
$$;

alter table public.store_catalog enable row level security;
alter table public.store_days enable row level security;
alter table public.store_offers enable row level security;
alter table public.store_inventory enable row level security;
revoke all on public.store_catalog, public.store_days, public.store_offers, public.store_inventory
from public, anon, authenticated;

create function public.store_timezone(p_user_id uuid)
returns text language sql stable set search_path = '' as $$
  select coalesce(t.name, 'UTC')
  from public.profiles p left join pg_timezone_names t on t.name = p.timezone
  where p.id = p_user_id;
$$;

create function public.get_my_store()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_zone text;
  v_day date;
  v_expiry timestamptz;
  v_slot integer;
  v_reward jsonb;
begin
  if v_user is null then raise insufficient_privilege; end if;
  -- Rebuild refreshes earned Protein and holds the purchase lock until commit.
  v_reward := public.rebuild_exp(v_user);
  v_zone := public.store_timezone(v_user);
  v_day := (clock_timestamp() at time zone v_zone)::date;
  -- Rebuild uses transaction-start time. Retry in a fresh transaction if the lock wait crossed midnight.
  if v_day is distinct from (v_reward->>'local_date')::date then
    raise serialization_failure using message = 'Store date changed during reward rebuild';
  end if;
  insert into public.store_days (user_id, local_date, expires_at)
  values (v_user, v_day, ((v_day + 1)::timestamp at time zone v_zone))
  on conflict do nothing returning expires_at into v_expiry;

  if found then
    for v_slot in 1..6 loop
      insert into public.store_offers (user_id, local_date, slot, sku, price)
      with candidates as (
        select c.* from public.store_catalog c
        where c.for_sale and c.kind = case when v_slot <= 2 then 'power_up' else 'decoration' end
          and not exists (select 1 from public.store_offers o
            where o.user_id = v_user and o.local_date = v_day and o.sku = c.sku)
          and not exists (select 1 from public.store_inventory i
            where i.user_id = v_user and i.sku = c.sku and i.kind = 'decoration')
      ), tier as (
        select rarity from (select distinct rarity from candidates) r
        order by -ln(1.0 - random()) / case rarity when 'common' then 70 when 'rare' then 25 else 5 end
        limit 1
      )
      select v_user, v_day, v_slot, c.sku, c.price from candidates c join tier using (rarity)
      order by random() limit 1;
    end loop;
  else
    select expires_at into strict v_expiry from public.store_days where user_id = v_user and local_date = v_day;
  end if;

  return jsonb_build_object('local_date', v_day, 'expires_at', v_expiry,
    'refresh_at', ((v_day + 1)::timestamp at time zone v_zone),
    'protein_balance', v_reward->'protein_balance',
    'light_quest', (select q.quest_key from public.user_quests q
      where q.user_id = v_user and q.local_date = v_day and q.category = 'light'),
    'can_reroll', exists (select 1 from public.user_quests q
      where q.user_id = v_user and q.local_date = v_day and q.category = 'light' and q.completed_at is null
        and q.quest_key in ('light_weigh_in','light_cardio')) and not exists (
          select 1 from public.store_quest_rerolls r where r.user_id = v_user and r.local_date = v_day),
    'offers', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'slot', o.slot, 'sku', o.sku,
      'kind', c.kind, 'rarity', c.rarity, 'price', o.price, 'purchased', i.offer_id is not null,
      'charges', public.store_reroll_charges(o.sku)) order by o.slot)
      from public.store_offers o join public.store_catalog c using (sku)
      left join public.store_inventory i on i.offer_id = o.id
      where o.user_id = v_user and o.local_date = v_day and v_expiry > clock_timestamp()), '[]'::jsonb),
    'inventory', coalesce((select jsonb_agg(jsonb_build_object('id', i.offer_id, 'sku', i.sku, 'kind', i.kind,
      'rarity', c.rarity, 'charges', public.store_reroll_charges(i.sku) -
        (select count(*) from public.store_quest_rerolls r where r.offer_id = i.offer_id)) order by i.purchased_at, i.offer_id)
      from public.store_inventory i join public.store_catalog c using (sku) where i.user_id = v_user), '[]'::jsonb));
end;
$$;

create function public.buy_store_offer(p_offer_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_offer record;
  v_balance bigint;
  v_now timestamptz;
  v_status text;
begin
  if v_user is null then raise insufficient_privilege; end if;
  perform pg_advisory_xact_lock(hashtextextended('gymapp.exp:' || v_user::text, 0));
  select o.*, c.kind, d.expires_at into v_offer
  from public.store_offers o join public.store_catalog c using (sku)
  join public.store_days d using (user_id, local_date)
  where o.id = p_offer_id and o.user_id = v_user;
  if not found then return jsonb_build_object('status', 'not_found'); end if;

  select coalesce(sum(amount), 0) into v_balance from public.protein_ledger where user_id = v_user;
  v_now := clock_timestamp();
  if exists (select 1 from public.store_inventory where offer_id = p_offer_id) then
    v_status := 'already_purchased';
  elsif v_now >= v_offer.expires_at or v_offer.local_date <> (v_now at time zone public.store_timezone(v_user))::date then
    v_status := 'expired';
  elsif v_offer.kind = 'decoration' and exists (select 1 from public.store_inventory
    where user_id = v_user and sku = v_offer.sku and kind = 'decoration') then
    v_status := 'already_owned';
  elsif v_balance < v_offer.price then
    v_status := 'insufficient_balance';
  else
    insert into public.protein_ledger(user_id, reason, reward_key, amount)
    values (v_user, 'store_purchase', p_offer_id::text, -v_offer.price);
    insert into public.store_inventory(offer_id, user_id, sku, kind)
    values (p_offer_id, v_user, v_offer.sku, v_offer.kind);
    v_balance := v_balance - v_offer.price;
    v_status := 'purchased';
  end if;
  return jsonb_build_object('status', v_status, 'protein_balance', v_balance);
end;
$$;

revoke execute on function public.store_timezone(uuid) from public, anon, authenticated;
revoke execute on function public.store_reroll_charges(text) from public, anon, authenticated;
revoke execute on function public.get_my_store(), public.buy_store_offer(uuid) from public, anon;
grant execute on function public.get_my_store(), public.buy_store_offer(uuid) to authenticated;

create function public.reroll_store_quest(p_inventory_id uuid, p_local_date date)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_reward jsonb;
  v_key text;
  v_remaining integer;
begin
  if v_user is null then raise insufficient_privilege; end if;
  perform pg_advisory_xact_lock(hashtextextended('gymapp.exp:' || v_user::text, 0));
  if p_local_date is distinct from (clock_timestamp() at time zone public.store_timezone(v_user))::date then
    return jsonb_build_object('status','expired');
  end if;
  select public.store_reroll_charges(i.sku) -
    (select count(*) from public.store_quest_rerolls r where r.offer_id = i.offer_id)
  into v_remaining from public.store_inventory i
  where i.offer_id = p_inventory_id and i.user_id = v_user and i.kind = 'power_up';
  if not found then return jsonb_build_object('status','not_found'); end if;
  if exists (select 1 from public.store_quest_rerolls where user_id = v_user and local_date = p_local_date) then
    return jsonb_build_object('status','already_rerolled');
  end if;
  if v_remaining <= 0 then return jsonb_build_object('status','no_charges'); end if;

  v_reward := public.rebuild_exp(v_user);
  if p_local_date is distinct from (clock_timestamp() at time zone public.store_timezone(v_user))::date then
    return jsonb_build_object('status','expired');
  end if;
  if p_local_date is distinct from (v_reward->>'local_date')::date then
    raise serialization_failure using message = 'Store date changed during reward rebuild';
  end if;
  update public.user_quests q
    set quest_key = case q.quest_key when 'light_weigh_in' then 'light_cardio' else 'light_weigh_in' end
    where q.user_id = v_user and q.local_date = p_local_date and q.category = 'light'
      and q.completed_at is null and q.quest_key in ('light_weigh_in','light_cardio')
    returning quest_key into v_key;
  if not found then return jsonb_build_object('status','no_alternative'); end if;

  insert into public.store_quest_rerolls(user_id,local_date,offer_id) values(v_user,p_local_date,p_inventory_id);
  perform public.rebuild_exp(v_user);
  return jsonb_build_object('status','rerolled','quest_key',v_key,'charges',v_remaining-1);
end;
$$;
revoke execute on function public.reroll_store_quest(uuid,date) from public, anon;
grant execute on function public.reroll_store_quest(uuid,date) to authenticated;
