# Skill Tree Implementation Plan

> **For agentic workers:** Use `executing-plans` with TDD. Keep the branch local.

**Base:** Store `8fc64c0`. **Spec:** PRD Skill Tree and Aturan Server. Historical attribution and the free Reroll limit await approval.

- [x] Add failing DB contract tests for `get_my_skill_tree()`, `unlock_skill_node(text, integer)` and `reset_skill_tree(uuid)`, then implement in `20261207090400_b_skill_tree.sql`. Take the Store/EXP account lock before reading available points or balance. Use verified highest level divided by three minus costs of current unlocks. Record unlock windows and a unique reset debit; do not replace prior migrations.
- [x] Focused check: 31 pgTAP for prerequisites, costs, highest-level budget, reset rollback and replay, direct-access denial, and unchanged rank records/projection. Concurrent reset/unlock observed an advisory wait and exactly one debit; replay left the new unlock intact. Node five is a backend entitlement for Profil, not a profile editor.
- [ ] After approval, project bonus per source using historical unlock windows, cap before multiplying and floor per transaction. Test offline arrivals, edits, deletes, replay, set grouping, each path, and rank candidate exclusion. Integrate Discipline with the approved daily Reroll policy. Do not enable disconnected effects.
- [ ] Implement ID/EN Skill Tree on Game, then verify real unlock/reset on desktop/mobile, full DB reset and suite, concurrency, typegen, lint, typecheck, Vitest, build, review and diff. Commit only the verified branch.

## Effect integration gates

- Existing effective workout, cardio, food, quest, and streak projections can supply base amounts and caps for passive bonuses. Endurance node 3 needs the same historical attribution for the extra 10 cardio minutes. Nutrition node 3 must keep its 5 Protein credit idempotent per date. Persist attribution windows; do not read only current unlocks.
- Strength node 3 needs a read-only signal for a new accepted personal record, including accepted non-outliers. `confirmed_at is not null` alone excludes legitimate records; `rank_summary.alltime_record_id` alone loses intermediate records on rebuild. Define eligibility timing for a pending record when it is later confirmed. Do not consume pending candidates or change rank data.
- Discipline node 3 should share one successful reroll/day with Store. Reuse the current incomplete-light-quest rule and rebuild first. The current daily guard requires a paid inventory reference; free usage needs a separate source value under the same unique account/day key.
- Node five saves entitlement by path. Profile rendering/equipping is out of scope. EXP Boost and Streak Shield remain off.
