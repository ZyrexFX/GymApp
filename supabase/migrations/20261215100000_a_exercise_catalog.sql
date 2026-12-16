-- Katalog exercise diperluas dengan GIF demo dari ExerciseDB (AscendAPI versi gratis).
-- Data diambil dari https://oss.exercisedb.dev/api/v1/exercises (tanpa API key);
-- setiap GIF di-host di https://static.exercisedb.dev/media/<exerciseId>.gif.
-- Nama Indonesia mengikuti istilah gym yang umum, sama seperti katalog awal.

alter table public.exercises
  add column if not exists gif_url text
    check (gif_url is null or gif_url ~ '^https://');

update public.exercises as e
set gif_url = v.gif_url
from (values
  ('back_squat', 'https://static.exercisedb.dev/media/qXTaZnJ.gif'),
  ('bench_press', 'https://static.exercisedb.dev/media/EIeI8Vf.gif'),
  ('deadlift', 'https://static.exercisedb.dev/media/ila4NZS.gif'),
  ('overhead_press', 'https://static.exercisedb.dev/media/kTbSH9h.gif'),
  ('barbell_row', 'https://static.exercisedb.dev/media/eZyBC3j.gif'),
  ('pull_up', 'https://static.exercisedb.dev/media/lBDjFxJ.gif'),
  ('leg_press', 'https://static.exercisedb.dev/media/WWD6FzI.gif'),
  ('walking_lunge', 'https://static.exercisedb.dev/media/IZVHb27.gif'),
  ('lateral_raise', 'https://static.exercisedb.dev/media/DsgkuIt.gif'),
  ('dumbbell_curl', 'https://static.exercisedb.dev/media/NbVPDMW.gif'),
  ('triceps_pushdown', 'https://static.exercisedb.dev/media/gAwDzB3.gif'),
  ('plank', 'https://static.exercisedb.dev/media/VBAWRPG.gif')
) as v(slug, gif_url)
where e.slug = v.slug;

insert into public.exercises (slug, name_en, name_id, lift_key, category, is_compound, gif_url)
values
  ('front_squat', 'Front squat', 'Front squat', null, 'legs', true, 'https://static.exercisedb.dev/media/zG0zs85.gif'),
  ('romanian_deadlift', 'Romanian deadlift', 'Romanian deadlift', null, 'legs', true, 'https://static.exercisedb.dev/media/wQ2c4XD.gif'),
  ('leg_extension', 'Leg extension', 'Leg extension', null, 'legs', false, 'https://static.exercisedb.dev/media/my33uHU.gif'),
  ('leg_curl', 'Leg curl', 'Leg curl', null, 'legs', false, 'https://static.exercisedb.dev/media/17lJ1kr.gif'),
  ('bulgarian_split_squat', 'Bulgarian split squat', 'Bulgarian split squat', null, 'legs', true, 'https://static.exercisedb.dev/media/qx4fgX7.gif'),
  ('seated_calf_raise', 'Seated calf raise', 'Seated calf raise', null, 'legs', false, 'https://static.exercisedb.dev/media/r29jP7S.gif'),
  ('standing_calf_raise', 'Standing calf raise', 'Standing calf raise', null, 'legs', false, 'https://static.exercisedb.dev/media/bJYHBIN.gif'),
  ('goblet_squat', 'Goblet squat', 'Goblet squat', null, 'legs', true, 'https://static.exercisedb.dev/media/yn8yg1r.gif'),
  ('hack_squat', 'Hack squat', 'Hack squat', null, 'legs', true, 'https://static.exercisedb.dev/media/Qa55kX1.gif'),
  ('step_up', 'Step-up', 'Step-up', null, 'legs', true, 'https://static.exercisedb.dev/media/Kxquu2E.gif'),
  ('hip_abduction', 'Hip abduction', 'Hip abduction', null, 'legs', false, 'https://static.exercisedb.dev/media/CHpahtl.gif'),
  ('glute_bridge', 'Glute bridge', 'Glute bridge', null, 'legs', true, 'https://static.exercisedb.dev/media/qKBpF7I.gif'),
  ('incline_bench_press', 'Incline bench press', 'Incline bench press', null, 'chest', true, 'https://static.exercisedb.dev/media/3TZduzM.gif'),
  ('dumbbell_bench_press', 'Dumbbell bench press', 'Dumbbell bench press', null, 'chest', true, 'https://static.exercisedb.dev/media/SpYC0Kp.gif'),
  ('push_up', 'Push-up', 'Push-up', null, 'chest', true, 'https://static.exercisedb.dev/media/I4hDWkc.gif'),
  ('dumbbell_fly', 'Dumbbell fly', 'Dumbbell fly', null, 'chest', false, 'https://static.exercisedb.dev/media/yz9nUhF.gif'),
  ('cable_crossover', 'Cable crossover', 'Cable crossover', null, 'chest', false, 'https://static.exercisedb.dev/media/0CXGHya.gif'),
  ('decline_bench_press', 'Decline bench press', 'Decline bench press', null, 'chest', true, 'https://static.exercisedb.dev/media/GrO65fd.gif'),
  ('chest_dip', 'Chest dip', 'Chest dip', null, 'chest', true, 'https://static.exercisedb.dev/media/9WTm7dq.gif'),
  ('cable_fly', 'Cable fly', 'Cable fly', null, 'chest', false, 'https://static.exercisedb.dev/media/lJJ7Yq8.gif'),
  ('incline_dumbbell_press', 'Incline dumbbell press', 'Incline dumbbell press', null, 'chest', true, 'https://static.exercisedb.dev/media/B3Rxp6L.gif'),
  ('machine_chest_press', 'Machine chest press', 'Machine chest press', null, 'chest', true, 'https://static.exercisedb.dev/media/DOoWcnA.gif'),
  ('lat_pulldown', 'Lat pulldown', 'Lat pulldown', null, 'back', true, 'https://static.exercisedb.dev/media/LEprlgG.gif'),
  ('seated_cable_row', 'Seated cable row', 'Seated cable row', null, 'back', true, 'https://static.exercisedb.dev/media/fUBheHs.gif'),
  ('t_bar_row', 'T-bar row', 'T-bar row', null, 'back', true, 'https://static.exercisedb.dev/media/aaXr7ld.gif'),
  ('machine_seated_row', 'Machine seated row', 'Machine seated row', null, 'back', true, 'https://static.exercisedb.dev/media/7I6LNUG.gif'),
  ('chin_up', 'Chin-up', 'Chin-up', null, 'back', true, 'https://static.exercisedb.dev/media/T2mxWqc.gif'),
  ('one_arm_dumbbell_row', 'One-arm dumbbell row', 'One-arm dumbbell row', null, 'back', true, 'https://static.exercisedb.dev/media/v2DfH14.gif'),
  ('straight_arm_pulldown', 'Straight-arm pulldown', 'Straight-arm pulldown', null, 'back', false, 'https://static.exercisedb.dev/media/x69MAlq.gif'),
  ('inverted_row', 'Inverted row', 'Inverted row', null, 'back', true, 'https://static.exercisedb.dev/media/bZGHsAZ.gif'),
  ('barbell_shrug', 'Barbell shrug', 'Barbell shrug', null, 'back', false, 'https://static.exercisedb.dev/media/dG7tG5y.gif'),
  ('dumbbell_shrug', 'Dumbbell shrug', 'Dumbbell shrug', null, 'back', false, 'https://static.exercisedb.dev/media/NJzBsGJ.gif'),
  ('pendlay_row', 'Pendlay row', 'Pendlay row', null, 'back', true, 'https://static.exercisedb.dev/media/r0z6xzQ.gif'),
  ('rack_pull', 'Rack pull', 'Rack pull', null, 'back', true, 'https://static.exercisedb.dev/media/za9Ni4z.gif'),
  ('good_morning', 'Good morning', 'Good morning', null, 'back', true, 'https://static.exercisedb.dev/media/XlZ4lAC.gif'),
  ('dumbbell_shoulder_press', 'Dumbbell shoulder press', 'Dumbbell shoulder press', null, 'shoulders', true, 'https://static.exercisedb.dev/media/A6wtbuL.gif'),
  ('arnold_press', 'Arnold press', 'Arnold press', null, 'shoulders', true, 'https://static.exercisedb.dev/media/Xy4jlWA.gif'),
  ('front_raise', 'Front raise', 'Front raise', null, 'shoulders', false, 'https://static.exercisedb.dev/media/3eGE2JC.gif'),
  ('reverse_fly', 'Reverse fly', 'Reverse fly', null, 'shoulders', false, 'https://static.exercisedb.dev/media/EAs3xL9.gif'),
  ('upright_row', 'Upright row', 'Upright row', null, 'shoulders', true, 'https://static.exercisedb.dev/media/UDlhcO8.gif'),
  ('cable_lateral_raise', 'Cable lateral raise', 'Cable lateral raise', null, 'shoulders', false, 'https://static.exercisedb.dev/media/goJ6ezq.gif'),
  ('hammer_curl', 'Hammer curl', 'Hammer curl', null, 'arms', false, 'https://static.exercisedb.dev/media/2NpxjC1.gif'),
  ('barbell_curl', 'Barbell curl', 'Barbell curl', null, 'arms', false, 'https://static.exercisedb.dev/media/25GPyDY.gif'),
  ('preacher_curl', 'Preacher curl', 'Preacher curl', null, 'arms', false, 'https://static.exercisedb.dev/media/jivWf8n.gif'),
  ('skull_crusher', 'Skull crusher', 'Skull crusher', null, 'arms', false, 'https://static.exercisedb.dev/media/h8LFzo9.gif'),
  ('overhead_triceps_extension', 'Overhead triceps extension', 'Overhead triceps extension', null, 'arms', false, 'https://static.exercisedb.dev/media/2IxROQ1.gif'),
  ('close_grip_bench_press', 'Close-grip bench press', 'Close-grip bench press', null, 'arms', true, 'https://static.exercisedb.dev/media/J6Dx1Mu.gif'),
  ('reverse_curl', 'Reverse curl', 'Reverse curl', null, 'arms', false, 'https://static.exercisedb.dev/media/xNrS20v.gif'),
  ('concentration_curl', 'Concentration curl', 'Concentration curl', null, 'arms', false, 'https://static.exercisedb.dev/media/gvsWLQw.gif'),
  ('bench_dip', 'Bench dip', 'Bench dip', null, 'arms', true, 'https://static.exercisedb.dev/media/DQ0cqkT.gif'),
  ('hanging_leg_raise', 'Hanging leg raise', 'Hanging leg raise', null, 'core', false, 'https://static.exercisedb.dev/media/I3tsCnC.gif'),
  ('russian_twist', 'Russian twist', 'Russian twist', null, 'core', false, 'https://static.exercisedb.dev/media/XVDdcoj.gif'),
  ('cable_crunch', 'Cable crunch', 'Cable crunch', null, 'core', false, 'https://static.exercisedb.dev/media/WW95auq.gif'),
  ('ab_wheel_rollout', 'Ab wheel rollout', 'Ab wheel rollout', null, 'core', false, 'https://static.exercisedb.dev/media/NAgVB3t.gif'),
  ('bicycle_crunch', 'Bicycle crunch', 'Bicycle crunch', null, 'core', false, 'https://static.exercisedb.dev/media/1ZFqTDN.gif'),
  ('dead_bug', 'Dead bug', 'Dead bug', null, 'core', false, 'https://static.exercisedb.dev/media/iny3m5y.gif'),
  ('mountain_climber', 'Mountain climber', 'Mountain climber', null, 'core', false, 'https://static.exercisedb.dev/media/RJgzwny.gif'),
  ('kettlebell_swing', 'Kettlebell swing', 'Kettlebell swing', null, 'other', true, 'https://static.exercisedb.dev/media/UHJlbu3.gif'),
  ('farmers_carry', 'Farmer''s carry', 'Farmer''s carry', null, 'other', true, 'https://static.exercisedb.dev/media/qPEzJjA.gif'),
  ('burpee', 'Burpee', 'Burpee', null, 'other', true, 'https://static.exercisedb.dev/media/dK9394r.gif')
on conflict (slug) do update
  set name_en = excluded.name_en,
      name_id = excluded.name_id,
      lift_key = excluded.lift_key,
      category = excluded.category,
      is_compound = excluded.is_compound,
      gif_url = excluded.gif_url;
