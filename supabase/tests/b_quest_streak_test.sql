begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
set local timezone = 'UTC';
select no_plan();
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-00000000000a"}',true);
delete from public.activity_events where user_id = auth.uid();
delete from public.user_quests where user_id = auth.uid();
delete from public.protein_ledger where user_id = auth.uid();
delete from public.exp_level_state where user_id = auth.uid();
update public.profiles set timezone = 'UTC' where id = auth.uid();

create function pg_temp.event(kind text, source text, day date, data jsonb,
  recorded timestamptz default null, arrived timestamptz default null) returns void language sql as $$
  insert into public.activity_events(user_id,type,source_id,local_date,recorded_at,created_at,payload)
  values (auth.uid(),kind,source,day,coalesce(recorded,day+time '12:00'),
    coalesce(arrived,recorded,day+time '12:00'),data);
$$;

create temp table first_open as select public.get_my_quest_streak() as snapshot;
select is(jsonb_array_length(snapshot->'quests'),3,'tiga quest pada tanggal lokal') from first_open;
select is(public.get_my_quest_streak()->'quests',snapshot->'quests','pilihan stabil saat buka ulang') from first_open;
select is((select quest_key from public.user_quests where user_id=auth.uid() and category='nutrition'),
  'nutrition_meals','nutrisi hanya waktu makan');
select is((select count(*)::int from public.user_quests where user_id=auth.uid()
  and quest_key in ('activity_sets','nutrition_meals','light_weigh_in','light_cardio')),3,'protein dan reaksi nonaktif');

select pg_temp.event('workout.saved','quest-workout',current_date,'{"sets_completed":12}');
select is((public.get_my_quest_streak()->>'completed_quests')::int,1,'12 set menyelesaikan quest aktivitas saja');
select is((public.get_my_exp()->>'quest_exp')::int,40,'completion memberi 40 EXP permanen');
select is((public.get_my_exp()->>'protein_balance')::int,75,'10 Protein quest di luar 15 aktivitas dan 50 level');
select is((public.get_my_exp()->>'streak_exp')::int,30,'hari aktif memberi 30 EXP');
select pg_temp.event('workout.saved','quest-workout',current_date,'{"sets_completed":2}',current_date+time '13:00');
select is((public.get_my_exp()->>'streak_exp')::int,0,'edit di bawah ambang menghapus EXP streak');
select pg_temp.event('workout.deleted','quest-workout',current_date,'{}',current_date+time '14:00');
select pg_temp.event('workout.saved','quest-workout',current_date,'{"sets_completed":12}',current_date+time '12:00',current_date+time '15:00');
select is((public.get_my_exp()->>'streak_exp')::int,0,'replay pra-hapus tidak menghidupkan tanggal aktif');
select is((public.get_my_exp()->>'total_exp')::int,40,'rebuild sesudah hapus mempertahankan EXP quest saja');
select is((public.get_my_quest_streak()->>'completed_quests')::int,1,'replay tidak mengubah completion');
select is((public.get_my_exp()->>'protein_balance')::int,75,'replay tidak menggandakan atau menarik Protein');

select pg_temp.event('food_day.updated',current_date::text,current_date,'{"entry_count":3,"meal_slots":3}');
select is((public.get_my_quest_streak()->>'completed_quests')::int,2,'tiga waktu makan menyelesaikan quest nutrisi');

-- Use historical Mondays so the fixture is independent of runtime weekday.
create temp view mondays as select (date_trunc('week',now())::date - 7) as monday;
delete from public.activity_events where user_id=auth.uid();
select pg_temp.event('cardio.saved','friday',monday+4,'{"minutes":20}') from mondays;
select pg_temp.event('cardio.saved','monday',monday,'{"minutes":20}') from mondays;
-- Shift the same gaps to the latest eligible day to assert the current run via the RPC.
update public.activity_events set local_date=local_date+(current_date-(select monday+4 from mondays)),
  recorded_at=recorded_at+(current_date-(select monday+4 from mondays))*interval '1 day',
  created_at=created_at+(current_date-(select monday+4 from mondays))*interval '1 day' where user_id=auth.uid();
select is((public.get_my_quest_streak()->>'current_streak')::int,2,'Senin ke Jumat melanjutkan dua hari aktif, walau Jumat dikirim dulu');
update public.activity_events set local_date=local_date-1,recorded_at=recorded_at-interval '1 day',
  created_at=created_at-interval '1 day' where user_id=auth.uid() and source_id='monday';
select is((public.get_my_quest_streak()->>'current_streak')::int,1,'Senin ke Sabtu memulai ulang');
delete from public.activity_events where user_id=auth.uid() and source_id='friday';
select is((public.get_my_quest_streak()->>'current_streak')::int,0,'Sabtu tanpa aktivitas sudah melewati toleransi');
update public.activity_events set local_date=local_date+1,recorded_at=recorded_at+interval '1 day',
  created_at=created_at+interval '1 day' where user_id=auth.uid() and source_id='monday';
select is((public.get_my_quest_streak()->>'current_streak')::int,1,'Jumat sebelum log masih dalam toleransi');

delete from public.activity_events where user_id=auth.uid();
select pg_temp.event('cardio.saved','timely',current_date-5,'{"minutes":20}',current_date-4+time '12:00',current_date-1+time '12:00');
select pg_temp.event('cardio.saved','backdated',current_date-6,'{"minutes":20}',current_date-4+time '12:00');
select pg_temp.event('cardio.saved','late',current_date-7,'{"minutes":20}',current_date-7+time '12:00',current_date-4+time '12:00:01');
select pg_temp.event('cardio.saved','timely',current_date-5,'{"minutes":20}',current_date-4+time '12:00',now());
select is((public.get_my_exp()->>'streak_exp')::int,30,'catat mundur satu hari dan tepat 72 jam diterima; dua hari atau lebih dari 72 jam ditolak');
select pg_temp.event('cardio.saved','late',current_date-7,'{"minutes":20}',current_date-7+time '12:00',now());
select is((public.get_my_exp()->>'streak_exp')::int,30,'replay tidak melegalkan sinkronisasi yang terlambat');

-- Pick opposing timezones to exercise local midnight at any UTC hour.
update public.profiles set timezone='Pacific/Kiritimati' where id=auth.uid();
select is(public.get_my_quest_streak()->>'local_date',((now() at time zone 'Pacific/Kiritimati')::date)::text,'tanggal lokal UTC+14');
update public.profiles set timezone='Etc/GMT+12' where id=auth.uid();
select is(public.get_my_quest_streak()->>'local_date',((now() at time zone 'Etc/GMT+12')::date)::text,'tanggal lokal UTC-12');
update public.profiles set timezone='UTC' where id=auth.uid();

-- Use a second account to prove the activity alternative and conflict guard
-- without relying on a quest that has already been completed by a workout.
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-00000000000b"}',true);
delete from public.activity_events where user_id=auth.uid();
delete from public.user_quests where user_id=auth.uid();
delete from public.protein_ledger where user_id=auth.uid() and reason='quest';
update public.profiles set timezone='UTC' where id=auth.uid();
select pg_temp.event('cardio.saved','future-clock',current_date,'{"minutes":20}',current_date+1+time '00:00',current_date+time '23:00');
select is((public.get_my_exp()->>'completed_quests')::int,0,'data yang tiba sebelum dicatat tidak membayar quest');
select is((public.get_my_exp()->>'streak_exp')::int,0,'data yang tiba sebelum dicatat tidak membayar EXP streak');
select pg_temp.event('cardio.saved','conflict',current_date,'{"minutes":1}',current_date+time '13:00');
select pg_temp.event('cardio.saved','conflict',current_date,'{"minutes":20}',current_date+time '12:00',current_date+time '14:00');
select is((public.get_my_exp()->>'completed_quests')::int,0,'konflik urutan tidak menyelesaikan quest');
select is((select count(*)::int from public.protein_ledger where user_id=auth.uid() and reason='quest'),0,'konflik urutan tidak memberi Protein quest');
select pg_temp.event('cardio.saved','tied',current_date,'{"minutes":20}',current_date+time '12:00',current_date+time '14:00');
select pg_temp.event('cardio.saved','tied',current_date,'{"minutes":21}',current_date+time '12:00',current_date+time '14:00');
select is((public.get_my_exp()->>'completed_quests')::int,0,'UUID tie-break tidak mengotorisasi quest');
select pg_temp.event('workout.saved','tied-workout',current_date,'{"sets_completed":12}',current_date+time '12:00');
select pg_temp.event('workout.saved','tied-workout',current_date,'{"sets_completed":13}',current_date+time '12:00');
select is((public.get_my_exp()->>'completed_quests')::int,0,'workout dengan revisi seri tidak mengotorisasi quest');
select is((select count(*)::int from public.protein_ledger where user_id=auth.uid() and reason='workout_day'),0,
  'workout dengan revisi seri juga tidak memberi Protein aktivitas');
select pg_temp.event('cardio.saved','rest-day',current_date,'{"minutes":20}');
select is(public.get_my_quest_streak() #>> '{quests,0,completed}','true','cardio menyelesaikan aktivitas tanpa latihan beban');
select is((select count(*)::int from public.protein_ledger where user_id=auth.uid() and reason='quest' and amount=10
  and reward_key=current_date::text||':activity'),1,'alternatif cardio membayar kategori aktivitas satu kali');
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-00000000000a"}',true);

delete from public.activity_events where user_id=auth.uid();
select pg_temp.event('cardio.saved','run-'||n,current_date-n,'{"minutes":20}') from generate_series(1,99) n order by n desc;
select pg_temp.event('cardio.saved','conflict',current_date,'{"minutes":1}',current_date+time '13:00',current_date+time '13:00');
select pg_temp.event('cardio.saved','conflict',current_date,'{"minutes":20}',current_date+time '12:00',current_date+time '14:00');
select is((public.get_my_exp()->>'current_streak')::int,99,'sumber konflik tidak membuat tanggal layak ke-100');
select results_eq($$select amount from public.protein_ledger where user_id=auth.uid() and reason='streak' order by amount$$,
  'values (50),(200)','konflik tidak memberi milestone 100, milestone 7 dan 30 sah');
select pg_temp.event('cardio.saved','valid',current_date,'{"minutes":20}');
select is((public.get_my_exp()->>'current_streak')::int,100,'sumber independen tetap dapat melengkapi streak');
select pg_temp.event('cardio.saved','valid',current_date,'{"minutes":20}',current_date+time '12:00',current_date+time '15:00');
select is((public.get_my_exp()->>'current_streak')::int,100,'replay tidak menambah hari');
select results_eq($$select amount from public.protein_ledger where user_id=auth.uid() and reason='streak' order by amount$$,
  'values (50),(200),(500)','milestone 7/30/100 masing-masing sekali');
select pg_temp.event('cardio.deleted','valid',current_date,'{}',current_date+time '16:00');
select is((public.get_my_exp()->>'streak_exp')::int,2970,'hapus mengurangi EXP streak, bukan hadiah milestone');
select is((select sum(amount)::int from public.protein_ledger where user_id=auth.uid() and reason='streak'),750,'750 Protein milestone tetap tersimpan');

set local role authenticated;
select is((select count(*)::int from public.user_quests where user_id<>auth.uid()),0,'RLS menyembunyikan quest akun lain');
select throws_ok('delete from public.user_quests','42501',null,'klien tidak dapat mengubah completion');
reset role;
select * from finish();
rollback;
