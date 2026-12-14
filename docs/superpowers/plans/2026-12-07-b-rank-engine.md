# feat/b-rank-engine Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the rank placeholder with a Postgres-authoritative strength rank engine that turns `activity_events` into per-lift active, all-time, and pending-confirmation records, then renders it on the existing `/rank` route in Indonesian and English.

**Architecture:** Dev B owns new tables (`rank_thresholds`, `lift_records`, `rank_sources`, `rank_event_log`, `rank_summary`) and SECURITY DEFINER functions. A per-user processor consumes only `workout.saved` / `workout.deleted`, applies the newest event per `source_id` by `(recorded_at, delete-wins, created_at, id)`, keeps tombstones, and recomputes a deterministic summary. `get_my_rank()` processes and returns one safe JSON payload; the app only reads it and may confirm a pending >20% jump as the owner. Rank never changes EXP, quest, store, or skill data.

**Tech Stack:** Expo SDK 58 / React Native / TypeScript, Supabase Postgres 17, pgTAP, Vitest.

**Spec:** `D:/Project/GymApp/PROMPT-BUILDER-DEV-B.md` (Tahap 1) with `D:/Project/GymApp/PRD-aplikasi-gym.md` lines 68-116, 381-444, 499-526.

## Global Constraints

- Work only on `feat/b-rank-engine` in `D:/Project/GymApp/worktrees/feat-b-rank-engine`; base `origin/develop` = `8cf0fba`.
- New migration only: `supabase/migrations/20261207090000_b_rank_engine.sql`, newer than every migration on `develop`. Never edit merged migrations.
- Do not modify Dev A RPCs, `src/shared/`, `src/contracts/`, app layout/config, or foundation tables. Reuse the existing `rank` i18n namespace and `/rank` route.
- Epley: reps 1 = load, reps 2-10 = `w * (1 + r / 30)`, reps >= 11 ignored. Ratio rounded to 3 decimals. Highest threshold wins; below Bronze is Iron; no data is Unranked.
- Thresholds come from PRD lines 93-100 only. `gender` `other`/`null` returns Unranked with an explicit policy explanation; never silently use male/female.
- Active rank uses records achieved in the last 180 days; all-time records are separate. A recognized e1RM jump above 20% stays pending until the owner confirms it.
- Event order is `recorded_at`, then delete wins ties, then `created_at`, then event `id`. An older replay must never resurrect an effectively deleted source.
- Processor failure must not fail `save_workout_session`; rank processing is separate and retryable. Never use global `processed_at` as the rank consumer marker and never consume non-workout events.
- RLS on every new table, private by default; RPCs check `auth.uid()`, restrict `EXECUTE`, and lock `search_path` on SECURITY DEFINER functions.
- No new dependencies. No push, PR, merge, deploy, or secret changes.
- UI direction: existing dark-first GymApp design system, tokens only, dials ENERGY 2 / RHYTHM 2 / MOTION 1. No new assets. Both languages, desktop and mobile, keyboard/focus, loading/empty/error states.

## Review Focus

- A save with `bodyweight_kg = null` must produce no ratio and must not crash or count the set.
- A replay of an old `workout.saved` after `workout.deleted` must leave the lift and its all-time record removed.
- A >20% jump must stay out of active/all-time results until the owner confirms it; another account must not be able to confirm it.
- `gender = 'other'` or `NULL` must never fall back to male thresholds; tiers stay Unranked with a policy explanation.
- Direct client writes to rank tables or another account's rank data must be denied, while `get_my_rank()` still works for the owner.

---

## Task 1: Rank schema, thresholds, RLS

**Files:**
- Create: `supabase/migrations/20261207090000_b_rank_engine.sql`
- Create: `supabase/tests/b_rank_engine_test.sql`

**Interfaces:**
- Produces tables: `public.rank_thresholds(gender, lift, tier, tier_order, min_ratio)`, `public.lift_records(...)`, `public.rank_sources(...)`, `public.rank_event_log(...)`, `public.rank_summary(user_id, lift, active_record_id, alltime_record_id, pending_record_id, updated_at)`.
- Produces helper `public.rank_e1rm(p_weight numeric, p_reps integer) returns numeric`.
- Threshold values are exactly PRD lines 93-100.

- [ ] **Step 1: Write failing pgTAP structure and threshold tests** covering table existence, RLS, PK/FK, 36 threshold rows, and the male/female spot values.
- [ ] **Step 2: Run `npx supabase db reset` then `npx supabase test db`. Expected: FAIL because the migration and tables do not exist.**
- [ ] **Step 3: Create the migration with the five tables, checks, indexes, RLS select-own policies, `rank_e1rm`, and threshold seed. Revoke all writes from `anon`/`authenticated`.**
- [ ] **Step 4: Run `npx supabase db reset` and `npx supabase test db`. Expected: structure tests PASS.**
- [ ] **Step 5: Commit** `feat(rank): add rank schema and thresholds`.

## Task 2: Deterministic event processor and tombstones

**Files:**
- Modify: `supabase/migrations/20261207090000_b_rank_engine.sql`
- Modify: `supabase/tests/b_rank_engine_test.sql`

**Interfaces:**
- Produces `public.rank_event_is_newer(p_recorded_at timestamptz, p_created_at timestamptz, p_event_id uuid, p_type text, p_last_recorded_at timestamptz, p_last_created_at timestamptz, p_last_event_id uuid, p_last_type text) returns boolean`.
- Produces `public.process_my_rank_events(p_limit integer default 200) returns integer`.
- Produces `public.process_rank_events(p_limit integer default 500) returns integer` granted only to `service_role`.
- Produces per-user internal `public.rank_process_user(p_user_id uuid, p_limit integer) returns integer`.

- [ ] **Step 1: Add failing pgTAP cases** for duplicate processing idempotence, newer save replacing an older one, delete removing a record, old replay after delete not resurrecting it, non-workout events untouched, malformed workout payload not aborting the batch, and order determinism.
- [ ] **Step 2: Run DB tests. Expected: FAIL because the processor functions are missing.**
- [ ] **Step 3: Implement `_rank_apply_*` helpers, `rank_sources` tombstones, `rank_event_log` per-consumer status (`processed`/`failed`, attempts), and the processor loop with per-event exception handling.**
- [ ] **Step 4: Run DB tests. Expected: processor tests PASS.**
- [ ] **Step 5: Commit** `feat(rank): process workout events deterministically`.

## Task 3: Read path, 180-day window, confirmation, gender policy

**Files:**
- Modify: `supabase/migrations/20261207090000_b_rank_engine.sql`
- Modify: `supabase/tests/b_rank_engine_test.sql`

**Interfaces:**
- Produces `public.recompute_rank_for_user(p_user_id uuid) returns void`.
- Produces `public.get_my_rank() returns jsonb` with `{ gender, policy, active_window_days, lifts: [...] }`, where each lift has `lift`, `active`, `all_time`, `next_tier`, `pending`.
- Produces `public.confirm_rank_record(p_record_id uuid) returns void`.

- [ ] **Step 1: Add failing pgTAP cases** for male 70 kg bench 60×5 = Gold, female thresholds, Iron/below-Bronze, exact tier edges and 3-decimal rounding, reps 1/10/11, null bodyweight, 180-day active vs all-time, >20% pending, owner confirm, other-account confirm denied, and `other`/`NULL` gender policy.
- [ ] **Step 2: Run DB tests. Expected: FAIL because read/confirm functions are missing.**
- [ ] **Step 3: Implement deterministic recompute, tier/next-tier lookup, summary writes, `get_my_rank`, and owner-only confirmation.**
- [ ] **Step 4: Run DB tests. Expected: all rank engine tests PASS.**
- [ ] **Step 5: Commit** `feat(rank): add rank read path and confirmation`.

## Task 4: Integration with Dev A workout RPC and isolation

**Files:**
- Modify: `supabase/tests/b_rank_engine_test.sql`

**Interfaces:**
- Consumes `public.save_workout_session(uuid, text, text, date, timestamptz, timestamptz, jsonb)` from `20261206090300_a_workout_log.sql`.

- [ ] **Step 1: Add failing pgTAP cases** that save through `save_workout_session`, call the rank processor, and assert Gold; assert another account cannot read the first account's `lift_records`/`rank_summary`; assert direct inserts/updates/deletes on rank tables are denied for `authenticated`.
- [ ] **Step 2: Run DB tests until these integration cases PASS.**
- [ ] **Step 3: Commit** `test(rank): cover workout RPC integration and isolation`.

## Task 5: Typed rank read model, formatting helpers, Vitest

**Files:**
- Create: `src/features/rank/types.ts`
- Create: `src/features/rank/lib/rankFormat.ts`
- Create: `src/features/rank/lib/rankFormat.test.ts`
- Create: `src/features/rank/hooks/useRank.ts`

**Interfaces:**
- Produces `RankSnapshot`, `RankLift`, `RankRecord`, `RankPolicy`, `RankNextTier`, `RankPending`.
- Produces `normalizeRankTier(value: unknown): RankTier`, `formatRatio(value: number | null): string`, `formatGapKg(value: number | null): string`, `formatAchievedAt(value: string | null, locale: 'id' | 'en'): string`.
- Produces `useRank()` returning `{ snapshot, loading, error, confirmingId, confirmError, refresh, confirm }`.

- [ ] **Step 1: Write failing Vitest cases** for tier normalization, ratio 3-decimal display, gap display/empty, and date formatting fallback.
- [ ] **Step 2: Run `npm test`. Expected: FAIL because the helpers do not exist.**
- [ ] **Step 3: Implement the helpers and the Supabase RPC hook (`get_my_rank`, `confirm_rank_record`).**
- [ ] **Step 4: Run `npm test`. Expected: PASS.**
- [ ] **Step 5: Commit** `feat(rank): add typed rank read model`.

## Task 6: Rank screen and bilingual copy

**Files:**
- Create: `src/features/rank/components/RankScreen.tsx`
- Create: `src/features/rank/components/LiftRankCard.tsx`
- Modify: `app/(app)/rank.tsx`
- Modify: `src/features/rank/i18n/en.json`
- Modify: `src/features/rank/i18n/id.json`

**Interfaces:**
- Consumes `useRank()` and all existing shared UI components.
- `/rank` keeps its route and renders `RankScreen`.

- [ ] **Step 1: Replace the placeholder route with `RankScreen` and add loading, error/retry, empty/no-data, policy notices, three lift cards, all-time record, next-tier gap, and pending confirmation.**
- [ ] **Step 2: Add matching `id`/`en` keys; no em dashes, no fake numbers, no new assets.**
- [ ] **Step 3: Run `npm run lint`, `npm run typecheck`, `npm test`, `npm run build:web`. Expected: PASS.**
- [ ] **Step 4: Smoke the web screen with local Supabase data and record desktop/mobile + both languages + keyboard focus.**
- [ ] **Step 5: Commit** `feat(rank): render strength rank screen`.

## Task 7: Regenerate types, full verification, handoff

**Files:**
- Modify: `src/shared/supabase/database.types.ts` (generated only)
- Create: `docs/rank-engine.md`

- [ ] **Step 1: Run `npm run db:types` against local Supabase; never hand-edit the generated file.**
- [ ] **Step 2: Run `npm run lint`, `npm run typecheck`, `npm test`, `npm run build:web`, `npm run db:reset`, `npm run db:test`, and `git diff --check`.**
- [ ] **Step 3: Write `docs/rank-engine.md` covering event ordering, replay/backfill without production DB, pending confirmation, gender policy, and known limits.**
- [ ] **Step 4: Commit** `docs(rank): document rank engine operations` and prepare the local PR body (no push).**
