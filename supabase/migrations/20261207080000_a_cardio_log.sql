-- Fase 1 - Dev A: catatan cardio.
-- Jenis, durasi menit, dan jarak opsional. Penulisan lewat RPC agar
-- activity_events selalu mengikuti kontrak Dev A -> Dev B.

create table public.cardio_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  type text not null
    check (type in ('walk', 'run', 'cycle', 'swim', 'row', 'other')),
  minutes integer not null
    check (minutes between 1 and 1440),
  distance_km numeric(6, 2)
    check (distance_km is null or distance_km between 0 and 1000),
  local_date date not null,
  performed_at timestamptz not null,
  recorded_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.cardio_logs is
  'Satu catatan cardio milik pengguna. Menyimpan ulang menulis event cardio.saved terbaru.';

create index cardio_logs_user_performed_idx
  on public.cardio_logs (user_id, performed_at desc);

create trigger cardio_logs_touch_updated_at
  before update on public.cardio_logs
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- RLS: klien hanya membaca; penulisan lewat RPC di bawah.
-- ---------------------------------------------------------------------------

alter table public.cardio_logs enable row level security;

create policy "cardio_logs_select_own"
  on public.cardio_logs for select
  to authenticated
  using (user_id = (select auth.uid()));

grant select on public.cardio_logs to authenticated;

revoke insert, update, delete on public.cardio_logs from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Simpan catatan cardio dan tulis event cardio.saved.
-- ---------------------------------------------------------------------------

create function public.save_cardio_log(
  p_log_id uuid,
  p_type text,
  p_minutes integer,
  p_distance_km numeric,
  p_local_date date,
  p_performed_at timestamptz,
  p_recorded_at timestamptz
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_log_id uuid := coalesce(p_log_id, gen_random_uuid());
  v_performed_at timestamptz;
begin
  if v_uid is null then
    raise exception using message = 'not_authenticated';
  end if;

  if p_type is null or p_type not in ('walk', 'run', 'cycle', 'swim', 'row', 'other') then
    raise exception using message = 'invalid_cardio_type';
  end if;

  if p_minutes is null or p_minutes < 1 or p_minutes > 1440 then
    raise exception using message = 'invalid_minutes';
  end if;

  if p_distance_km is not null and (p_distance_km < 0 or p_distance_km > 1000) then
    raise exception using message = 'invalid_distance';
  end if;

  if p_local_date is null then
    raise exception using message = 'local_date_required';
  end if;

  if p_recorded_at is null then
    raise exception using message = 'recorded_at_required';
  end if;

  v_performed_at := coalesce(p_performed_at, p_recorded_at);

  insert into public.cardio_logs (
    id, user_id, type, minutes, distance_km, local_date, performed_at, recorded_at
  )
  values (
    v_log_id, v_uid, p_type, p_minutes, p_distance_km, p_local_date, v_performed_at, p_recorded_at
  )
  on conflict (id) do update
    set
      type = excluded.type,
      minutes = excluded.minutes,
      distance_km = excluded.distance_km,
      local_date = excluded.local_date,
      performed_at = excluded.performed_at,
      recorded_at = excluded.recorded_at
    where public.cardio_logs.user_id = v_uid
  returning id into v_log_id;

  if v_log_id is null then
    raise exception using message = 'cardio_not_found';
  end if;

  insert into public.activity_events (
    user_id, type, source_id, local_date, recorded_at, payload
  )
  values (
    v_uid,
    'cardio.saved',
    v_log_id::text,
    p_local_date,
    p_recorded_at,
    jsonb_build_object('minutes', p_minutes)
  );

  return v_log_id;
end;
$$;

comment on function public.save_cardio_log(
  uuid, text, integer, numeric, date, timestamptz, timestamptz
) is
  'Menyimpan catatan cardio milik pengguna dan menulis cardio.saved dengan payload minutes.';

revoke all on function public.save_cardio_log(
  uuid, text, integer, numeric, date, timestamptz, timestamptz
) from public, anon;
grant execute on function public.save_cardio_log(
  uuid, text, integer, numeric, date, timestamptz, timestamptz
) to authenticated;

-- ---------------------------------------------------------------------------
-- Hapus catatan cardio dan tulis event cardio.deleted.
-- ---------------------------------------------------------------------------

create function public.delete_cardio_log(
  p_log_id uuid,
  p_local_date date,
  p_recorded_at timestamptz
)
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

  if p_log_id is null then
    raise exception using message = 'log_required';
  end if;

  if p_local_date is null then
    raise exception using message = 'local_date_required';
  end if;

  if p_recorded_at is null then
    raise exception using message = 'recorded_at_required';
  end if;

  delete from public.cardio_logs
  where id = p_log_id
    and user_id = v_uid;

  if not found then
    raise exception using message = 'cardio_not_found';
  end if;

  insert into public.activity_events (
    user_id, type, source_id, local_date, recorded_at, payload
  )
  values (
    v_uid,
    'cardio.deleted',
    p_log_id::text,
    p_local_date,
    p_recorded_at,
    '{}'::jsonb
  );
end;
$$;

comment on function public.delete_cardio_log(uuid, date, timestamptz) is
  'Menghapus catatan cardio milik pengguna dan menulis cardio.deleted untuk Dev B.';

revoke all on function public.delete_cardio_log(uuid, date, timestamptz) from public, anon;
grant execute on function public.delete_cardio_log(uuid, date, timestamptz) to authenticated;
