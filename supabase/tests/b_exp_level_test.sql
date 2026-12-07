begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(26);
-- Isolate ordinary EXP from the new timed quest/streak buckets. Uniform skew
-- preserves all revision-order comparisons exercised by these fixtures.
create function pg_temp.exp_fixture_clock() returns trigger language plpgsql as $$
begin
  new.recorded_at := new.recorded_at + interval '10 days';
  return new;
end;
$$;
create trigger exp_fixture_clock before insert on public.activity_events
for each row execute function pg_temp.exp_fixture_clock();
delete from public.protein_ledger where user_id in ('00000000-0000-4000-8000-00000000000a','00000000-0000-4000-8000-00000000000b');
delete from public.exp_level_state where user_id in ('00000000-0000-4000-8000-00000000000a','00000000-0000-4000-8000-00000000000b');
select has_function('public', 'level_for_exp', array['bigint'], 'level EXP dihitung server');
select results_eq(
  'select public.level_for_exp(exp) from unnest(array[0,99,100,299,300,999,1000,4500]::bigint[]) as exp',
  'values (1),(1),(2),(2),(3),(4),(5),(10)',
  'batas level memakai biaya 100 kali level saat ini'
);

delete from public.activity_events where user_id = '00000000-0000-4000-8000-00000000000a';
update public.profiles set timezone='UTC' where id='00000000-0000-4000-8000-00000000000a';
set local timezone = 'UTC';
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a"}', true);
select has_function('public', 'get_my_exp', array[]::text[], 'RPC EXP pemilik tersedia');

insert into public.activity_events(user_id,type,source_id,local_date,recorded_at,created_at,payload,processed_at)
select '00000000-0000-4000-8000-00000000000a', kind, source, current_date + day,
  current_date + time '12:00' + day * interval '1 day' + seq * interval '1 second',
  current_date + time '12:00' + seq * interval '1 second', data::jsonb, now()
from (values
  ('workout.saved','same',0,1,'{"sets_completed":25}'),
  ('workout.saved','same',0,2,'{"sets_completed":25}'),
  ('workout.saved','workout-2',0,3,'{"sets_completed":6}'),
  ('cardio.saved','same',0,4,'{"minutes":25}'),
  ('cardio.saved','cardio-2',0,5,'{"minutes":20}'),
  ('food_day.updated',current_date::text,0,6,'{"entry_count":3,"meal_slots":2}'),
  ('food_day.updated',current_date::text,0,7,'{"entry_count":3,"meal_slots":2}'),
  ('workout.saved','old',-1,9,'{"sets_completed":6}'),
  ('cardio.saved','malformed',0,10,'{"minutes":"many"}'),
  ('weight.logged','ignored',0,11,'{}')
) as e(kind,source,day,seq,data);

select is((public.get_my_exp()->>'total_exp')::int,350,'batas harian, event duplikat, dan histori terlambat');
select is((public.get_my_exp()->>'protein_balance')::int,140,'Protein aktivitas satu kali per hari dan 2 hadiah level');
select is((public.get_my_exp()->>'highest_level')::int,3,'level tertinggi 3');
select is((public.get_my_exp()->>'skill_points_earned')::int,1,'satu poin permanen pada level 3');
select is((select count(*)::int from public.activity_events where processed_at is not null
  and user_id='00000000-0000-4000-8000-00000000000a'),10,'processed_at global tidak diubah');

insert into public.activity_events(user_id,type,source_id,local_date,recorded_at,created_at,payload)
values
  ('00000000-0000-4000-8000-00000000000a','workout.deleted','same',current_date,current_date+time '11:00',current_date+time '12:00:12','{}'),
  ('00000000-0000-4000-8000-00000000000a','cardio.deleted','same',current_date,current_date+time '12:00:13',current_date+time '12:00:13','{}'),
  ('00000000-0000-4000-8000-00000000000a','cardio.deleted','cardio-2',current_date,current_date+time '12:00:14',current_date+time '12:00:14','{}'),
  ('00000000-0000-4000-8000-00000000000a','food_day.updated',current_date::text,current_date,current_date+time '12:00:15',current_date+time '12:00:15','{"entry_count":0,"meal_slots":0}'),
  ('00000000-0000-4000-8000-00000000000a','workout.saved','workout-2',current_date,current_date+time '12:00:16',current_date+time '12:00:16','{"sets_completed":2}');

select is((public.get_my_exp()->>'total_exp')::int,90,'hapus dengan jam lambat dan edit menurunkan EXP');
select is((public.get_my_exp()->>'current_level')::int,1,'level saat ini turun');
select is((public.get_my_exp()->>'protein_balance')::int,140,'Protein tidak ditarik');
select is((public.get_my_exp()->>'skill_points_earned')::int,1,'poin tidak ditarik');

insert into public.activity_events(user_id,type,source_id,local_date,recorded_at,created_at,payload)
values
  ('00000000-0000-4000-8000-00000000000a','workout.saved','same',current_date,current_date+time '12:00:02',current_date+time '12:00:17','{"sets_completed":25}'),
  ('00000000-0000-4000-8000-00000000000a','workout.saved','new-id',current_date,current_date+time '12:00:18',current_date+time '12:00:18','{"sets_completed":20}'),
  ('00000000-0000-4000-8000-00000000000a','cardio.saved','new-id',current_date,current_date+time '12:00:19',current_date+time '12:00:19','{"minutes":30}'),
  ('00000000-0000-4000-8000-00000000000a','food_day.updated',current_date::text,current_date,current_date+time '12:00:20',current_date+time '12:00:20','{"entry_count":4,"meal_slots":2}');

select is((public.get_my_exp()->>'total_exp')::int,350,'buat ulang memulihkan EXP tanpa bonus dari replay');
select is((public.get_my_exp()->>'protein_balance')::int,140,'buat ulang dan naik ke level sama tidak menggandakan hadiah');

insert into public.activity_events(user_id,type,source_id,local_date,recorded_at,created_at,payload)
values
  ('00000000-0000-4000-8000-00000000000a','workout.saved','ambiguous',current_date-2,now()-interval '2 days',now()+interval '21 seconds','{"sets_completed":20}'),
  ('00000000-0000-4000-8000-00000000000a','workout.saved','ambiguous',current_date-2,now()-interval '49 hours',now()+interval '22 seconds','{"sets_completed":1}'),
  ('00000000-0000-4000-8000-00000000000a','workout.saved','future',current_date+5,now(),now(),' {"sets_completed":20}');

select is((public.get_my_exp()->>'total_exp')::int,355,'EXP sementara mengikuti edit server walau jam perangkat mundur dan mengabaikan tanggal depan');
select is((public.get_my_exp()->>'protein_balance')::int,140,'versi ambigu tidak mendanai Protein permanen');
select is((public.get_my_exp()->>'highest_level')::int,3,'EXP ambigu tidak menaikkan level permanen ke 4');

insert into public.activity_events(user_id,type,source_id,local_date,recorded_at,created_at,payload)
values
  ('00000000-0000-4000-8000-00000000000a','cardio.saved','exact-replay',current_date-4,now()-interval '4 days',now()-interval '2 days','{"minutes":5}'),
  ('00000000-0000-4000-8000-00000000000a','cardio.saved','exact-replay',current_date-4,now()-interval '4 days',now(),' {"minutes":5}');
select is((public.get_my_exp()->>'total_exp')::int,370,'replay identik di bawah batas harian tetap hanya dihitung sekali');

insert into public.activity_events(user_id,type,source_id,local_date,recorded_at,created_at,payload)
select '00000000-0000-4000-8000-00000000000a','workout.saved','revert',current_date-5,current_date-5,
  now()+seq*interval '1 second',jsonb_build_object('sets_completed',sets)
from (values (1,6),(2,2),(3,6)) as f(seq,sets);
select is((public.get_my_exp()->>'total_exp')::int,450,'kembali ke payload awal tetap memakai save terakhir');

delete from public.activity_events where user_id = '00000000-0000-4000-8000-00000000000b';
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000b"}', true);
insert into public.activity_events(user_id,type,source_id,local_date,recorded_at,created_at,payload)
values
  ('00000000-0000-4000-8000-00000000000b','workout.saved','slow-clock',current_date-7,current_date-7,now()-interval '1 minute','{"sets_completed":20}'),
  ('00000000-0000-4000-8000-00000000000b','workout.saved','slow-clock',current_date-7,current_date-8,now(),'{"sets_completed":1}');
select is((public.get_my_exp()->>'total_exp')::int,5,'edit jam lambat mengganti EXP sebelumnya');
select is((public.get_my_exp()->>'protein_balance')::int,0,'hari tanpa sumber layak tidak membuat kredit permanen');
select is((public.get_my_exp()->>'highest_level')::int,1,'hari tanpa sumber layak tidak membuat level semu');
insert into public.activity_events(user_id,type,source_id,local_date,recorded_at,created_at,payload)
select '00000000-0000-4000-8000-00000000000b', kind, 'recreated', current_date-6,
  (current_date-6) + time '12:00' + device * interval '1 second', now()+server*interval '1 second', data::jsonb
from (values (1,1,'workout.saved','{"sets_completed":6}'),(2,2,'workout.deleted','{}'),
  (3,3,'workout.saved','{"sets_completed":2}'),(4,1,'workout.saved','{"sets_completed":6}')) f(server,device,kind,data);
select is((public.get_my_exp()->>'total_exp')::int,15,'replay pra-hapus tidak menghapus hasil buat ulang sumber yang sah');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a"}', true);
set local role authenticated;
select is((select count(*)::int from public.exp_ledger where user_id <> auth.uid()),0,'EXP akun lain tidak terlihat');
select throws_ok('delete from public.protein_ledger','42501',null,'klien tidak dapat menghapus Protein');
select throws_ok('select public.rebuild_exp(auth.uid())','42501',null,'fungsi internal tidak terbuka ke klien');
reset role;
select * from finish();
rollback;
