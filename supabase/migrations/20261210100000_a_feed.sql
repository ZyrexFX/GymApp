-- ---------------------------------------------------------------------------
-- Feed sosial (Dev A)
-- Post progres, reaksi, komentar, laporan, dan filter konten.
-- Klien hanya membaca tabel; semua penulisan lewat RPC security definer.
-- ---------------------------------------------------------------------------

-- ---------------------------------------------------------------------------
-- Tabel
-- ---------------------------------------------------------------------------

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles (id) on delete cascade,
  caption text not null default ''
    check (char_length(caption) <= 1000),
  photo_path text unique,
  visibility text not null default 'friends'
    check (visibility in ('friends', 'private')),
  workout_session_id uuid references public.workout_sessions (id) on delete set null,
  summary jsonb not null default '{}'::jsonb
    check (
      jsonb_typeof(summary) = 'object'
      and char_length(summary::text) <= 4000
    ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint posts_content_present check (
    char_length(btrim(caption)) > 0
    or photo_path is not null
    or summary <> '{}'::jsonb
  )
);

comment on table public.posts is
  'Post progres Dev A. Ringkasan sesi disusun server dari workout_sessions agar angka tidak bisa dipalsukan klien.';
comment on column public.posts.photo_path is
  'Path objek di bucket storage post-photos (bukan URL publik). Resolve dengan signed URL.';
comment on column public.posts.visibility is
  'friends = semua teman; private = hanya penulis.';

create index posts_feed_idx on public.posts (created_at desc, id desc);
create index posts_author_idx on public.posts (author_id, created_at desc);

create table public.reactions (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (post_id, user_id)
);

comment on table public.reactions is
  'Satu reaksi per pengguna per post. Menulis event reaction.given saat reaksi pertama kali dibuat.';

create index reactions_post_idx on public.reactions (post_id);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  body text not null
    check (char_length(btrim(body)) between 1 and 500),
  created_at timestamptz not null default now()
);

comment on table public.comments is
  'Komentar pada post. Hanya terlihat selama post terlihat oleh pembaca.';

create index comments_post_idx on public.comments (post_id, created_at);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  target_type text not null
    check (target_type in ('post', 'comment', 'profile')),
  target_id uuid not null,
  reason text not null
    check (reason in ('spam', 'harassment', 'nudity', 'misinformation', 'other')),
  details text not null default ''
    check (char_length(details) <= 1000),
  status text not null default 'open'
    check (status in ('open', 'reviewed', 'dismissed')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  unique (reporter_id, target_type, target_id)
);

comment on table public.reports is
  'Laporan konten. Klien hanya bisa membuat/melihat laporan sendiri; moderator memproses di luar aplikasi.';

create index reports_status_idx on public.reports (status, created_at);

create table public.content_filter_terms (
  term text primary key
    check (term = lower(term) and char_length(term) between 4 and 40),
  created_at timestamptz not null default now()
);

comment on table public.content_filter_terms is
  'Daftar kata terlarang untuk caption, komentar, dan detail laporan.';

insert into public.content_filter_terms (term)
values
  ('anjing'),
  ('bangsat'),
  ('kontol'),
  ('memek'),
  ('ngentot'),
  ('bajingan'),
  ('kampret'),
  ('goblok'),
  ('sialan'),
  ('pelacur'),
  ('fuck'),
  ('shit'),
  ('bitch'),
  ('asshole'),
  ('bastard'),
  ('cunt'),
  ('pussy'),
  ('slut'),
  ('whore'),
  ('retard'),
  ('faggot'),
  ('nigger'),
  ('rape')
on conflict (term) do nothing;

-- ---------------------------------------------------------------------------
-- RLS: klien hanya membaca. Penulisan lewat RPC.
-- ---------------------------------------------------------------------------

alter table public.posts enable row level security;
alter table public.reactions enable row level security;
alter table public.comments enable row level security;
alter table public.reports enable row level security;
alter table public.content_filter_terms enable row level security;

revoke all on public.posts from public, anon, authenticated;
revoke all on public.reactions from public, anon, authenticated;
revoke all on public.comments from public, anon, authenticated;
revoke all on public.reports from public, anon, authenticated;
revoke all on public.content_filter_terms from public, anon, authenticated;

grant select on public.posts to authenticated;
grant select on public.reactions to authenticated;
grant select on public.comments to authenticated;
grant select on public.reports to authenticated;

-- ---------------------------------------------------------------------------
-- Visibilitas post: penulis, atau teman saat visibility = friends.
-- Blokir selalu menang karena block_user menghapus pertemanan.
-- security definer agar bisa dipakai policy dan RPC tanpa rekursi RLS.
-- ---------------------------------------------------------------------------

create function public.post_is_visible(p_post_id uuid, p_viewer uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_viewer is not null
    and exists (
      select 1
      from public.posts p
      where p.id = p_post_id
        and (
          p.author_id = p_viewer
          or (
            p.visibility = 'friends'
            and public.is_friend(p_viewer, p.author_id)
            and not public.is_blocked(p_viewer, p.author_id)
          )
        )
    );
$$;

comment on function public.post_is_visible(uuid, uuid) is
  'True bila pembaca boleh melihat post. Dipakai RLS tabel dan RPC feed.';

grant execute on function public.post_is_visible(uuid, uuid) to authenticated;

create policy posts_select_visible on public.posts
  for select to authenticated
  using (public.post_is_visible(id, (select auth.uid())));

create policy reactions_select_visible on public.reactions
  for select to authenticated
  using (public.post_is_visible(post_id, (select auth.uid())));

create policy comments_select_visible on public.comments
  for select to authenticated
  using (public.post_is_visible(post_id, (select auth.uid())));

create policy reports_select_own on public.reports
  for select to authenticated
  using (reporter_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Filter kata terlarang.
-- ---------------------------------------------------------------------------

create function public.text_has_blocked_terms(p_text text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(p_text, '') <> ''
    and exists (
      select 1
      from public.content_filter_terms t
      where position(t.term in lower(p_text)) > 0
    );
$$;

comment on function public.text_has_blocked_terms(text) is
  'True bila teks memuat kata pada content_filter_terms. Dipakai RPC tulis konten.';

revoke all on function public.text_has_blocked_terms(text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Ringkasan sesi: hanya angka dan nama latihan, tanpa berat badan pengguna.
-- ---------------------------------------------------------------------------

create function public.post_session_summary(p_session_id uuid, p_user_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_summary jsonb;
begin
  select jsonb_build_object(
    'session_name', s.name,
    'set_count', (
      select count(*)::integer
      from public.workout_sets ws
      where ws.session_id = s.id and ws.completed
    ),
    'exercise_count', (
      select count(distinct ws.exercise_id)::integer
      from public.workout_sets ws
      where ws.session_id = s.id and ws.completed
    ),
    'total_volume_kg', (
      select coalesce(sum(ws.weight_kg * ws.reps), 0)
      from public.workout_sets ws
      where ws.session_id = s.id and ws.completed
    ),
    'exercises', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'slug', e.slug,
          'name_en', e.name_en,
          'name_id', e.name_id,
          'sets', x.sets,
          'best_weight_kg', x.best_weight_kg,
          'best_reps', x.best_reps
        )
        order by x.first_position
      )
      from (
        select
          ws.exercise_id,
          count(*)::integer as sets,
          max(ws.weight_kg) as best_weight_kg,
          (array_agg(ws.reps order by ws.weight_kg desc, ws.reps desc))[1] as best_reps,
          min(ws.position) as first_position
        from public.workout_sets ws
        where ws.session_id = s.id and ws.completed
        group by ws.exercise_id
      ) x
      join public.exercises e on e.id = x.exercise_id
    ), '[]'::jsonb)
  )
  into v_summary
  from public.workout_sessions s
  where s.id = p_session_id
    and s.user_id = p_user_id;

  return v_summary;
end;
$$;

comment on function public.post_session_summary(uuid, uuid) is
  'Menyusun ringkasan post dari set selesai pada sesi milik pengguna.';

revoke all on function public.post_session_summary(uuid, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- RPC tulis
-- ---------------------------------------------------------------------------

create function public.create_post(
  p_caption text,
  p_visibility text default 'friends',
  p_photo_path text default null,
  p_workout_session_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_caption text := btrim(coalesce(p_caption, ''));
  v_visibility text := coalesce(p_visibility, 'friends');
  v_photo text := nullif(btrim(coalesce(p_photo_path, '')), '');
  v_summary jsonb := '{}'::jsonb;
  v_post_id uuid;
begin
  if v_uid is null then
    raise exception using message = 'not_authenticated';
  end if;
  if v_visibility not in ('friends', 'private') then
    raise exception using message = 'invalid_visibility';
  end if;
  if char_length(v_caption) > 1000 then
    raise exception using message = 'caption_too_long';
  end if;
  if public.text_has_blocked_terms(v_caption) then
    raise exception using message = 'content_blocked';
  end if;

  if p_workout_session_id is not null then
    v_summary := public.post_session_summary(p_workout_session_id, v_uid);
    if v_summary is null then
      raise exception using message = 'session_not_found';
    end if;
    if coalesce((v_summary ->> 'set_count')::integer, 0) = 0 then
      raise exception using message = 'session_empty';
    end if;
  end if;

  if v_photo is not null then
    if split_part(v_photo, '/', 1) <> v_uid::text then
      raise exception using message = 'photo_invalid';
    end if;
    if not exists (
      select 1
      from storage.objects o
      where o.bucket_id = 'post-photos'
        and o.name = v_photo
    ) then
      raise exception using message = 'photo_not_found';
    end if;
  end if;

  if v_caption = '' and v_photo is null and v_summary = '{}'::jsonb then
    raise exception using message = 'post_empty';
  end if;

  insert into public.posts (
    author_id, caption, photo_path, visibility, workout_session_id, summary
  )
  values (
    v_uid, v_caption, v_photo, v_visibility, p_workout_session_id, v_summary
  )
  returning id into v_post_id;

  return v_post_id;
end;
$$;

comment on function public.create_post(text, text, text, uuid) is
  'Membuat post progres. Ringkasan sesi dihitung server; klien tidak mengirim angka.';

grant execute on function public.create_post(text, text, text, uuid) to authenticated;

create function public.delete_post(p_post_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_photo text;
begin
  if v_uid is null then
    raise exception using message = 'not_authenticated';
  end if;

  delete from public.posts p
  where p.id = p_post_id
    and p.author_id = v_uid
  returning p.photo_path into v_photo;

  if not found then
    raise exception using message = 'post_not_found';
  end if;

  return v_photo;
end;
$$;

comment on function public.delete_post(uuid) is
  'Menghapus post milik sendiri dan mengembalikan path foto untuk dibersihkan klien.';

grant execute on function public.delete_post(uuid) to authenticated;

create function public.toggle_post_reaction(p_post_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_local_date date;
  v_removed boolean := false;
begin
  if v_uid is null then
    raise exception using message = 'not_authenticated';
  end if;
  if not public.post_is_visible(p_post_id, v_uid) then
    raise exception using message = 'post_not_found';
  end if;

  delete from public.reactions r
  where r.post_id = p_post_id
    and r.user_id = v_uid
  returning true into v_removed;

  if coalesce(v_removed, false) then
    return false;
  end if;

  insert into public.reactions (post_id, user_id)
  values (p_post_id, v_uid);

  select (now() at time zone p.timezone)::date
  into v_local_date
  from public.profiles p
  where p.id = v_uid;
  v_local_date := coalesce(v_local_date, current_date);

  -- Satu event per post: reaksi ulang setelah dilepas tidak menggandakan event.
  if not exists (
    select 1
    from public.activity_events e
    where e.user_id = v_uid
      and e.type = 'reaction.given'
      and e.source_id = p_post_id::text
  ) then
    insert into public.activity_events (
      user_id, type, source_id, local_date, recorded_at, payload
    )
    values (
      v_uid,
      'reaction.given',
      p_post_id::text,
      v_local_date,
      now(),
      jsonb_build_object('post_id', p_post_id)
    );
  end if;

  return true;
end;
$$;

comment on function public.toggle_post_reaction(uuid) is
  'Menambah atau melepas reaksi. Event reaction.given hanya ditulis sekali per post.';

grant execute on function public.toggle_post_reaction(uuid) to authenticated;

create function public.add_post_comment(p_post_id uuid, p_body text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_body text := btrim(coalesce(p_body, ''));
  v_comment_id uuid;
begin
  if v_uid is null then
    raise exception using message = 'not_authenticated';
  end if;
  if not public.post_is_visible(p_post_id, v_uid) then
    raise exception using message = 'post_not_found';
  end if;
  if char_length(v_body) < 1 or char_length(v_body) > 500 then
    raise exception using message = 'invalid_comment';
  end if;
  if public.text_has_blocked_terms(v_body) then
    raise exception using message = 'content_blocked';
  end if;

  insert into public.comments (post_id, author_id, body)
  values (p_post_id, v_uid, v_body)
  returning id into v_comment_id;

  return v_comment_id;
end;
$$;

comment on function public.add_post_comment(uuid, text) is
  'Menambah komentar pada post yang terlihat oleh pengguna.';

grant execute on function public.add_post_comment(uuid, text) to authenticated;

create function public.delete_post_comment(p_comment_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_post_author uuid;
begin
  if v_uid is null then
    raise exception using message = 'not_authenticated';
  end if;

  select p.author_id
  into v_post_author
  from public.comments c
  join public.posts p on p.id = c.post_id
  where c.id = p_comment_id;

  if v_post_author is null or not public.post_is_visible(
    (select c.post_id from public.comments c where c.id = p_comment_id),
    v_uid
  ) then
    raise exception using message = 'comment_not_found';
  end if;

  delete from public.comments c
  where c.id = p_comment_id
    and (c.author_id = v_uid or v_post_author = v_uid);

  if not found then
    raise exception using message = 'comment_not_found';
  end if;

  return true;
end;
$$;

comment on function public.delete_post_comment(uuid) is
  'Menghapus komentar sendiri atau komentar apa pun di post milik sendiri.';

grant execute on function public.delete_post_comment(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Laporan konten
-- ---------------------------------------------------------------------------

create function public.report_content(
  p_target_type text,
  p_target_id uuid,
  p_reason text,
  p_details text default ''
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_details text := btrim(coalesce(p_details, ''));
  v_visible boolean := false;
  v_report_id uuid;
begin
  if v_uid is null then
    raise exception using message = 'not_authenticated';
  end if;
  if p_target_type not in ('post', 'comment', 'profile') then
    raise exception using message = 'invalid_target';
  end if;
  if p_reason not in ('spam', 'harassment', 'nudity', 'misinformation', 'other') then
    raise exception using message = 'invalid_reason';
  end if;
  if char_length(v_details) > 1000 then
    raise exception using message = 'details_too_long';
  end if;
  if public.text_has_blocked_terms(v_details) then
    raise exception using message = 'content_blocked';
  end if;

  if p_target_type = 'post' then
    v_visible := public.post_is_visible(p_target_id, v_uid);
  elsif p_target_type = 'comment' then
    select public.post_is_visible(c.post_id, v_uid)
    into v_visible
    from public.comments c
    where c.id = p_target_id;
  else
    if p_target_id = v_uid then
      raise exception using message = 'invalid_target';
    end if;
    v_visible := exists (
      select 1 from public.public_profile_cards card
      where card.user_id = p_target_id
    );
  end if;

  if not coalesce(v_visible, false) then
    raise exception using message = 'target_not_found';
  end if;

  insert into public.reports (reporter_id, target_type, target_id, reason, details)
  values (v_uid, p_target_type, p_target_id, p_reason, v_details)
  on conflict (reporter_id, target_type, target_id) do update
  set
    reason = excluded.reason,
    details = excluded.details,
    status = 'open',
    created_at = now(),
    resolved_at = null
  returning id into v_report_id;

  return v_report_id;
end;
$$;

comment on function public.report_content(text, uuid, text, text) is
  'Membuat atau memperbarui laporan pengguna untuk post, komentar, atau profil yang terlihat.';

grant execute on function public.report_content(text, uuid, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- RPC baca
-- ---------------------------------------------------------------------------

create function public.list_feed(
  p_limit integer default 20,
  p_before timestamptz default null,
  p_before_id uuid default null,
  p_author_id uuid default null
)
returns table (
  post_id uuid,
  author_id uuid,
  username text,
  display_name text,
  avatar_url text,
  author_level integer,
  author_title text,
  author_frame_key text,
  author_squat_tier text,
  author_bench_tier text,
  author_deadlift_tier text,
  caption text,
  photo_path text,
  visibility text,
  summary jsonb,
  created_at timestamptz,
  reaction_count integer,
  comment_count integer,
  reacted boolean,
  mine boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    p.id,
    p.author_id,
    card.username,
    card.display_name,
    card.avatar_url,
    card.level,
    card.title,
    card.frame_key,
    card.squat_tier,
    card.bench_tier,
    card.deadlift_tier,
    p.caption,
    p.photo_path,
    p.visibility,
    p.summary,
    p.created_at,
    (select count(*)::integer from public.reactions r where r.post_id = p.id),
    (select count(*)::integer from public.comments c where c.post_id = p.id),
    exists (
      select 1 from public.reactions r
      where r.post_id = p.id and r.user_id = (select auth.uid())
    ),
    p.author_id = (select auth.uid())
  from public.posts p
  join public.public_profile_cards card on card.user_id = p.author_id
  where public.post_is_visible(p.id, (select auth.uid()))
    and (p_author_id is null or p.author_id = p_author_id)
    and (
      p_before is null
      or p_before_id is null
      or (p.created_at, p.id) < (p_before, p_before_id)
    )
  order by p.created_at desc, p.id desc
  limit least(greatest(coalesce(p_limit, 20), 1), 50);
$$;

comment on function public.list_feed(integer, timestamptz, uuid, uuid) is
  'Feed post yang terlihat oleh pengguna, dengan metadata kartu profil dan hitungan reaksi/komentar.';

grant execute on function public.list_feed(integer, timestamptz, uuid, uuid) to authenticated;

create function public.list_post_comments(p_post_id uuid, p_limit integer default 50)
returns table (
  comment_id uuid,
  author_id uuid,
  username text,
  display_name text,
  avatar_url text,
  author_level integer,
  body text,
  created_at timestamptz,
  mine boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    c.id,
    c.author_id,
    card.username,
    card.display_name,
    card.avatar_url,
    card.level,
    c.body,
    c.created_at,
    c.author_id = (select auth.uid())
  from public.comments c
  join public.public_profile_cards card on card.user_id = c.author_id
  where c.post_id = p_post_id
    and public.post_is_visible(p_post_id, (select auth.uid()))
  order by c.created_at asc, c.id asc
  limit least(greatest(coalesce(p_limit, 50), 1), 100);
$$;

comment on function public.list_post_comments(uuid, integer) is
  'Komentar pada post yang terlihat oleh pengguna.';

grant execute on function public.list_post_comments(uuid, integer) to authenticated;

-- ---------------------------------------------------------------------------
-- Storage foto post
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'post-photos',
  'post-photos',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "post_photos_read_visible"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'post-photos'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or exists (
        select 1
        from public.posts p
        where p.photo_path = storage.objects.name
          and public.post_is_visible(p.id, (select auth.uid()))
      )
    )
  );

create policy "post_photos_insert_own_folder"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'post-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "post_photos_update_own_folder"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'post-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'post-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "post_photos_delete_own_folder"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'post-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- ---------------------------------------------------------------------------
-- Hapus akun juga membersihkan foto post.
-- ---------------------------------------------------------------------------

create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception using message = 'not_authenticated';
  end if;

  -- File storage dihapus dari klien lebih dulu; baris metadata dibersihkan di sini.
  delete from storage.objects o
  where o.bucket_id in ('avatars', 'post-photos')
    and (storage.foldername(o.name))[1] = v_uid::text;

  delete from auth.users u where u.id = v_uid;
end;
$$;

comment on function public.delete_my_account() is
  'Menghapus auth user; profil, konten sosial, dan file storage milik pengguna ikut terhapus.';
