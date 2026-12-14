# Quest and Streak Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans and test-driven-development. Checkboxes track execution.

**Goal:** Three stable daily quests and a replay-safe streak in the existing account projection.

**Architecture:** `rebuild_exp(uuid)` remains the single server writer and keeps its existing per-account lock. A shared effective-event CTE feeds ordinary EXP and quests/streak; completed `user_quests` are the durable source for quest EXP and Protein uses the existing ledger.

**Tech stack:** PostgreSQL, Supabase, pgTAP, PowerShell.

**Spec:** PRD Daily Quest, Streak, Aturan Server, and the approved backend-only design in `docs/quest-streak.md`.

## Global Constraints

- No UI, changes to Dev A contracts, `processed_at`, protein/reaction quests, store, reroll, shield, or skill bonuses.
- 40 EXP and 10 Protein per quest; 30 EXP per eligible active date; 50/200/500 Protein for 7/30/100 days once per account.

## Review Focus

- Arrival replay must not extend the sync window; ties and conflicting source heads must not fund permanent awards.
- Check no activity today with three completed rest days, account timezone rollover, and duplicate dates.
- Grants must survive ledger rebuild and simultaneous requests; clients can only see their own assignments.

## Files

- Create `supabase/migrations/20261207090200_b_quest_streak.sql` for server projection and durable completion.
- Create `supabase/tests/b_quest_streak_test.sql` for date, quest, streak, replay and grants.
- Keep the EXP migration byte-for-byte identical to `64b7cdb`; replace its function only in the new migration.
- Keep the 26 ordinary EXP assertions in `supabase/tests/b_exp_level_test.sql`, isolating fixtures from timed quest and streak eligibility.
- Create `supabase/tests/b_quest_streak_concurrency.ps1` for serialized award processing.
- Document contracts/limitations in `docs/quest-streak.md`; no app files.

---

## Task 1: Quest projection and permanent completion

- [x] Reproduce failing quest assertion and isolate quest categories in pgTAP. Cover stable assignment, activity fallback, meal slots, permanent completion, grants and RLS.
- [x] Persist three assignments per current local date and complete from effective eligible events: 12 sets or 20 cardio minutes, three meals, and weigh-in or 10 cardio minutes.

## Task 2: Calendar streak and milestone ledger

- [x] Test timezone projection, one-day backdate, inclusive 72-hour sync, replay, Monday-Friday=2 active days and Monday-Saturday=1. Check detected revision conflicts.
- [x] Compute runs allowing three missing dates. Project 30 EXP per qualifying date and one Protein grant per 7/30/100 milestone under the account lock.
- [x] Verify replay, edit/delete and overlapping transactions do not erase quest rewards or duplicate milestones.

## Task 3: Review and commit

- [x] Refresh worktree graph and check against SQL. Fix independent review findings for Friday expiry and arrivals before recording, with failing regressions first.
- [x] Local reset, 268 pgTAP, both concurrent rebuild checks, type generation, lint, typecheck, 73 Vitest, build, and diff check.
