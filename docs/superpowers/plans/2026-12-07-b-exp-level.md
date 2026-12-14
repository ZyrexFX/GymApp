# EXP and Level Implementation Plan

> **For agentic workers:** Use `executing-plans` inline. Write pgTAP tests first.

**Goal:** Calculate editable activity EXP and permanent Protein and level rewards in Postgres.

**Architecture:** Project effective events onto per-user daily EXP ledger rows. Keep permanent Protein credits separately with unique reward keys; store the highest level independently of current EXP. Rebuilding the projection from effective events avoids a second mutable event queue.

**Spec:** `D:/Project/GymApp/PRD-aplikasi-gym.md` lines 118–146, 165, 184–196, 304, 381–424; Dev B builder prompt.

## Constraints

- Stack locally on rank commit `858ab09`. No changes to Dev A contracts, no dependencies, no remote actions.
- Scope: workout, cardio, food, level and skill points earned. Quest, streak, skill spending and multipliers land later.
- Workout: 5 EXP/set up to 20/day; a session with ≥6 sets awards 50 EXP and 15 Protein once/day. Cardio: 3 EXP/min up to 30 min/day; full food day (≥3 entries and ≥2 meal slots): 30 EXP and 10 Protein once/day.
- Level L starts at `50 * L * (L - 1)` total EXP. Each new highest level awards 50 Protein; one point per three highest levels.

## Tasks

- [x] Add `supabase/tests/b_exp_level_test.sql`: level boundaries, daily caps, cross-account isolation, event deletion/replay, permanent Protein, highest level, malformed payloads and local date eligibility.
- [x] Add `supabase/migrations/20261207090100_b_exp_level.sql`: private `exp_ledger`, `protein_ledger`, and level state; `level_for_exp(bigint)` and authenticated `get_my_exp()` with restricted grants and locked `search_path`. Serialize rebuilds per user; use `(type family, source_id)` and deterministic ordering. Replacing a day’s EXP cannot delete earned Protein.
- [x] Run local reset, pgTAP (228 total), regenerate database types, and test serialized concurrent rebuilds. Document separate current/highest level and supported/backfilled event sources.
- [x] Resolve and re-review correctness findings with regression coverage.
