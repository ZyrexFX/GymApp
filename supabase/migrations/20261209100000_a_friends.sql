-- ---------------------------------------------------------------------------
-- Pertemanan dan blokir (Dev A)
-- Satu baris per pasangan: user_a < user_b supaya pasangan tidak dobel.
-- requested_by menyimpan siapa yang mengirim permintaan.
-- ---------------------------------------------------------------------------

create table public.friendships (
  id uuid primary key default gen_random_uuid(),
  user_a uuid not null references public.profiles(id) on delete cascade,
  user_b uuid not null references public.profiles(id) on delete cascade,
  requested_by uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  constraint friendships_pair_order check (user_a < user_b),
  constraint friendships_requester_in_pair check (requested_by in (user_a, user_b)),
  constraint friendships_pair_unique unique (user_a, user_b),
  constraint friendships_responded_at check (
    (status = 'pending' and responded_at is null)
    or (status = 'accepted' and responded_at is not null)
  )
);

comment on table public.friendships is
  'Pertemanan Dev A. Pasangan dinormalisasi user_a < user_b; status pending atau accepted.';

create index friendships_user_a_idx on public.friendships (user_a);
create index friendships_user_b_idx on public.friendships (user_b);

alter table public.friendships enable row level security;
revoke all on public.friendships from public, anon, authenticated;
grant select on public.friendships to authenticated;

create policy friendships_select_participants on public.friendships
  for select to authenticated
  using ((select auth.uid()) in (user_a, user_b));

-- ---------------------------------------------------------------------------
-- Blokir bersifat satu arah di penyimpanan, tetapi dicek dua arah.
-- ---------------------------------------------------------------------------

create table public.user_blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  constraint user_blocks_not_self check (blocker_id <> blocked_id)
);

comment on table public.user_blocks is
  'Blokir Dev A. Satu arah; is_blocked() dan UI memperlakukan blokir dua arah.';

create index user_blocks_blocked_idx on public.user_blocks (blocked_id);

alter table public.user_blocks enable row level security;
revoke all on public.user_blocks from public, anon, authenticated;
grant select on public.user_blocks to authenticated;

create policy user_blocks_select_own on public.user_blocks
  for select to authenticated
  using (blocker_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Ganti stub fondasi dengan isi nyata. Nama dan signature tidak berubah.
-- ---------------------------------------------------------------------------

create or replace function public.is_friend(user_a uuid, user_b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select $1 is not null
    and $2 is not null
    and $1 <> $2
    and exists (
      select 1
      from public.friendships f
      where f.user_a = least($1, $2)
        and f.user_b = greatest($1, $2)
        and f.status = 'accepted'
    );
$$;

comment on function public.is_friend(uuid, uuid) is
  'True bila kedua pengguna berteman. Dipakai public_profile_cards milik Dev B.';

create or replace function public.is_blocked(user_a uuid, user_b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select $1 is not null
    and $2 is not null
    and $1 <> $2
    and exists (
      select 1
      from public.user_blocks b
      where (b.blocker_id = $1 and b.blocked_id = $2)
         or (b.blocker_id = $2 and b.blocked_id = $1)
    );
$$;

comment on function public.is_blocked(uuid, uuid) is
  'True bila salah satu pihak memblokir yang lain. Dipakai filter profil dan permintaan.';

-- ---------------------------------------------------------------------------
-- Status hubungan untuk satu profil.
-- ---------------------------------------------------------------------------

create function public.friend_state(p_user_id uuid)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise insufficient_privilege;
  end if;

  if p_user_id is null then
    return 'none';
  end if;
  if p_user_id = v_user then
    return 'self';
  end if;

  -- Blokir yang dikirim pengguna ini terlihat; blokir dari pihak lain
  -- sengaja tidak dibocorkan, cukup ditolak saat mengirim permintaan.
  if exists (
    select 1 from public.user_blocks b
    where b.blocker_id = v_user and b.blocked_id = p_user_id
  ) then
    return 'blocked';
  end if;

  if public.is_friend(v_user, p_user_id) then
    return 'friend';
  end if;

  if exists (
    select 1 from public.friendships f
    where f.status = 'pending'
      and f.user_a = least(v_user, p_user_id)
      and f.user_b = greatest(v_user, p_user_id)
      and f.requested_by = v_user
  ) then
    return 'pending_out';
  end if;

  if exists (
    select 1 from public.friendships f
    where f.status = 'pending'
      and f.user_a = least(v_user, p_user_id)
      and f.user_b = greatest(v_user, p_user_id)
      and f.requested_by = p_user_id
  ) then
    return 'pending_in';
  end if;

  return 'none';
end;
$$;

comment on function public.friend_state(uuid) is
  'Status hubungan pemanggil dengan satu pengguna: none, pending_in, pending_out, friend, blocked, self.';

-- ---------------------------------------------------------------------------
-- Cari pengguna lewat username atau nama tampilan.
-- ---------------------------------------------------------------------------

create function public.search_profiles(p_query text)
returns table (
  user_id uuid,
  username text,
  display_name text,
  avatar_url text,
  level integer,
  state text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_query text := btrim(coalesce(p_query, ''));
begin
  if v_user is null then
    raise insufficient_privilege;
  end if;
  if length(v_query) < 2 then
    return;
  end if;

  return query
  select
    c.user_id,
    c.username,
    c.display_name,
    c.avatar_url,
    c.level,
    case
      when public.is_friend(v_user, c.user_id) then 'friend'
      when exists (
        select 1 from public.friendships f
        where f.status = 'pending'
          and f.user_a = least(v_user, c.user_id)
          and f.user_b = greatest(v_user, c.user_id)
          and f.requested_by = v_user
      ) then 'pending_out'
      when exists (
        select 1 from public.friendships f
        where f.status = 'pending'
          and f.user_a = least(v_user, c.user_id)
          and f.user_b = greatest(v_user, c.user_id)
          and f.requested_by = c.user_id
      ) then 'pending_in'
      else 'none'
    end
  from public.visible_profile_cards() c
  where c.user_id <> v_user
    and (
      c.username ilike '%' || v_query || '%'
      or coalesce(c.display_name, '') ilike '%' || v_query || '%'
    )
  order by (lower(c.username) = lower(v_query)) desc, c.username
  limit 20;
end;
$$;

comment on function public.search_profiles(text) is
  'Cari profil publik minimal 2 karakter. Blokir dua arah sudah difilter view kandidat.';

-- ---------------------------------------------------------------------------
-- Daftar teman, permintaan, dan blokir.
-- ---------------------------------------------------------------------------

create function public.list_friends()
returns table (
  user_id uuid,
  username text,
  display_name text,
  avatar_url text,
  level integer,
  friends_since timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    c.user_id,
    c.username,
    c.display_name,
    c.avatar_url,
    c.level,
    f.responded_at
  from public.friendships f
  join public.visible_profile_cards() c
    on c.user_id = case
      when f.user_a = (select auth.uid()) then f.user_b
      else f.user_a
    end
  where f.status = 'accepted'
    and (select auth.uid()) in (f.user_a, f.user_b)
  order by coalesce(c.display_name, c.username);
$$;

create function public.list_friend_requests()
returns table (
  friendship_id uuid,
  user_id uuid,
  username text,
  display_name text,
  avatar_url text,
  level integer,
  direction text,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    f.id,
    c.user_id,
    c.username,
    c.display_name,
    c.avatar_url,
    c.level,
    case when f.requested_by = (select auth.uid()) then 'out' else 'in' end,
    f.created_at
  from public.friendships f
  join public.visible_profile_cards() c
    on c.user_id = case
      when f.requested_by = (select auth.uid()) then
        case when f.user_a = (select auth.uid()) then f.user_b else f.user_a end
      else
        f.requested_by
    end
  where f.status = 'pending'
    and (select auth.uid()) in (f.user_a, f.user_b)
  order by f.created_at desc;
$$;

create function public.list_blocked_users()
returns table (
  user_id uuid,
  username text,
  display_name text,
  avatar_url text,
  blocked_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select b.blocked_id, p.username, p.display_name, p.avatar_url, b.created_at
  from public.user_blocks b
  join public.profiles p on p.id = b.blocked_id
  where b.blocker_id = (select auth.uid())
  order by p.username;
$$;

-- ---------------------------------------------------------------------------
-- Aksi pertemanan.
-- ---------------------------------------------------------------------------

create function public.send_friend_request(p_user_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_existing public.friendships%rowtype;
begin
  if v_user is null then
    raise insufficient_privilege;
  end if;
  if p_user_id is null or p_user_id = v_user then
    return 'self';
  end if;
  if not exists (select 1 from public.profiles p where p.id = p_user_id) then
    return 'not_found';
  end if;
  if public.is_blocked(v_user, p_user_id) then
    return 'blocked';
  end if;

  select * into v_existing
  from public.friendships f
  where f.user_a = least(v_user, p_user_id)
    and f.user_b = greatest(v_user, p_user_id)
  for update;

  if found then
    if v_existing.status = 'accepted' then
      return 'friend';
    end if;
    if v_existing.requested_by = v_user then
      return 'pending';
    end if;

    -- Permintaan balik dianggap menerima.
    update public.friendships
    set status = 'accepted', responded_at = now()
    where id = v_existing.id;
    return 'accepted';
  end if;

  insert into public.friendships (user_a, user_b, requested_by)
  values (least(v_user, p_user_id), greatest(v_user, p_user_id), v_user);

  return 'pending';
end;
$$;

comment on function public.send_friend_request(uuid) is
  'Kirim permintaan; permintaan balik otomatis diterima. Hasil: pending, accepted, friend, blocked, self, not_found.';

create function public.respond_friend_request(p_friendship_id uuid, p_accept boolean)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_row public.friendships%rowtype;
begin
  if v_user is null then
    raise insufficient_privilege;
  end if;

  select * into v_row
  from public.friendships f
  where f.id = p_friendship_id
  for update;

  if not found then
    return false;
  end if;
  if v_row.status <> 'pending' then
    return false;
  end if;
  if v_row.requested_by = v_user then
    return false; -- pengirim tidak bisa menerima permintaannya sendiri
  end if;
  if v_user not in (v_row.user_a, v_row.user_b) then
    return false;
  end if;

  if p_accept then
    update public.friendships
    set status = 'accepted', responded_at = now()
    where id = v_row.id;
  else
    delete from public.friendships where id = v_row.id;
  end if;

  return true;
end;
$$;

create function public.accept_friend_request(p_user_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise insufficient_privilege;
  end if;

  update public.friendships f
  set status = 'accepted', responded_at = now()
  where f.status = 'pending'
    and f.requested_by = p_user_id
    and f.user_a = least(v_user, p_user_id)
    and f.user_b = greatest(v_user, p_user_id);

  return found;
end;
$$;

comment on function public.accept_friend_request(uuid) is
  'Terima permintaan masuk dari satu pengguna tanpa perlu id baris.';

create function public.decline_friend_request(p_user_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise insufficient_privilege;
  end if;

  delete from public.friendships f
  where f.status = 'pending'
    and f.requested_by = p_user_id
    and f.user_a = least(v_user, p_user_id)
    and f.user_b = greatest(v_user, p_user_id);

  return found;
end;
$$;

create function public.cancel_friend_request(p_user_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise insufficient_privilege;
  end if;

  delete from public.friendships f
  where f.status = 'pending'
    and f.requested_by = v_user
    and f.user_a = least(v_user, p_user_id)
    and f.user_b = greatest(v_user, p_user_id);

  return found;
end;
$$;

create function public.remove_friend(p_user_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise insufficient_privilege;
  end if;

  delete from public.friendships f
  where f.status = 'accepted'
    and f.user_a = least(v_user, p_user_id)
    and f.user_b = greatest(v_user, p_user_id);

  return found;
end;
$$;

create function public.block_user(p_user_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise insufficient_privilege;
  end if;
  if p_user_id is null or p_user_id = v_user then
    return false;
  end if;
  if not exists (select 1 from public.profiles p where p.id = p_user_id) then
    return false;
  end if;

  insert into public.user_blocks (blocker_id, blocked_id)
  values (v_user, p_user_id)
  on conflict (blocker_id, blocked_id) do nothing;

  -- Blokir memutus pertemanan dan permintaan yang masih menunggu.
  delete from public.friendships f
  where f.user_a = least(v_user, p_user_id)
    and f.user_b = greatest(v_user, p_user_id);

  return true;
end;
$$;

create function public.unblock_user(p_user_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise insufficient_privilege;
  end if;

  delete from public.user_blocks b
  where b.blocker_id = v_user and b.blocked_id = p_user_id;

  return found;
end;
$$;

-- ---------------------------------------------------------------------------
-- Hak akses
-- ---------------------------------------------------------------------------

revoke execute on function
  public.friend_state(uuid),
  public.search_profiles(text),
  public.list_friends(),
  public.list_friend_requests(),
  public.list_blocked_users(),
  public.send_friend_request(uuid),
  public.respond_friend_request(uuid, boolean),
  public.accept_friend_request(uuid),
  public.decline_friend_request(uuid),
  public.cancel_friend_request(uuid),
  public.remove_friend(uuid),
  public.block_user(uuid),
  public.unblock_user(uuid)
from public, anon;

grant execute on function
  public.friend_state(uuid),
  public.search_profiles(text),
  public.list_friends(),
  public.list_friend_requests(),
  public.list_blocked_users(),
  public.send_friend_request(uuid),
  public.respond_friend_request(uuid, boolean),
  public.accept_friend_request(uuid),
  public.decline_friend_request(uuid),
  public.cancel_friend_request(uuid),
  public.remove_friend(uuid),
  public.block_user(uuid),
  public.unblock_user(uuid)
to authenticated;

grant execute on function public.is_friend(uuid, uuid) to authenticated;
grant execute on function public.is_blocked(uuid, uuid) to authenticated;
