# Skill Tree Remake Design

## Intent

The `/game` screen is the only surface in scope. Its Skill Tree should match the Figma mobile frames for ID and EN, and should use a deliberate desktop adaptation because the Figma file has no Web Skill Tree frame. The unlock mechanics must stay exactly as shipped: four paths, five sequential nodes per path, costs of 1, 1, 2, 2, 3, prerequisites, shared points, and the 500 Protein reset.

## Goals

- Match the Figma mobile composition at 360 and 390 px: activity eyebrow, large "Skill tree" title, supporting line, points summary, four branch cards with accent icon tiles, per-branch counters, and node tiles.
- Build a desktop layout at 1280 and 1440 px that uses the width for branch hierarchy, not a widened phone card.
- Keep every node, cost, prerequisite, state, reset rule, loading state, error state, retry, and existing notice.
- Make available nodes keyboard operable with a visible focus ring on web.
- Keep all work inside the Skill Tree presentation and the local Game screen.

## Non-goals

- No change to daily quests, streaks, EXP, Protein, Rank, Store, Profile, or AppShell.
- No SQL, RPC, database type, game economy, or global token change.
- No new skill, path, node, icon, or image asset.
- No new PR, merge, or deploy.

## Anti-goals

- Stretching the mobile card across the desktop viewport.
- Hiding nodes or costs so the screen can show Figma's `x/2` counter.
- Restyling the daily quest card as part of this work.

## Constraints

- Figma source: file `l25POpTG6FsOFEiJBXIs8d`, mobile nodes `EN 08 · Skill tree` and `ID 08 · Skill tree`. The Web frames stop at `Web 07 · Profile`.
- Branch: `feat/b-skill-tree-remake`, worktree `D:\Project\GymApp\worktrees\feat-b-skill-tree-remake`, created from `origin/develop` at `065d111`.
- Local Supabase and Docker are unavailable. Visual and interaction evidence from fixtures must be labeled separately from real Supabase-backed results.
- The AppShell top bar, sidebar, and bottom navigation stay unchanged.

## Approaches

### Node representation

- **A. Keep five nodes, borrow the Figma card language (picked).** Each branch shows four compact effect tiles plus one wide frame tile, a `x/5` counter, and a cost chip on every node. It preserves mechanics and still reads like the mockup.
- **B. Copy the two-tile branch exactly.** This hides the special node and the five costs, so it fails the preservation requirement.
- **C. Two summary tiles that expand into node lists.** Closer to Figma, but it adds an extra interaction layer and hides prerequisites until expanded.

### Desktop adaptation

- **A. Four branch columns (picked).** A hero and points band sits on top, then four vertical skill tracks. Four columns at 1280 px and wider, two columns from 1024 to 1279 px.
- **B. 2x2 branch grid with a left rail.** Denser and shorter, but branch comparison is weaker.
- **C. Centered single column.** Closest to mobile, but leaves most of the desktop width unused.

## Design

### Header and summary

- Eyebrow: "Activity bonuses" / "Bonus aktivitas".
- Title: "Skill tree" in both locales, matching the ID mockup.
- Supporting line: "Four paths with EXP bonuses and exclusive frames." / "Empat jalur untuk bonus EXP dan frame khusus."
- Summary card: available points as the dominant number, a lime "Doesn't change Rank" / "Tidak ubah Rank" badge, the line "Effects apply to activity, not strength." / "Efek berlaku pada aktivitas, bukan kekuatan.", and the earned total as secondary text.
- On desktop the hero and summary share a two-column band. On mobile they stack.

### Branches and nodes

- Path names follow the mockup: Training, Cardio, Nutrition, Consistency in EN; Latihan, Kardiо, Nutrisi, Konsistensi in ID.
- Branch header: accent icon tile (train, run, food, flame), branch name, and `x/5`. A five-segment progress bar under the header shows owned nodes.
- Branch accents are local palette values: lime for Training, blue for Cardio, amber for Nutrition, violet for Consistency.
- Node 1 and 2: EXP bonus, +5% of the path's EXP source. Node 3: path special. Node 4: EXP bonus, +10%. Node 5: frame and title.
- Frame names follow the mockup: Forge, Pulse, Grove, Ember. The existing titles Ironclad, Marathoner, Macro Master, and Unbroken stay in the node subtitle.
- Every node shows its cost: 1, 1, 2, 2, 3 points.
- Mobile node layout: nodes 1 to 4 in a 2x2 grid, node 5 as one wide frame tile. This echoes the mockup's two-tile rows while keeping all five nodes.
- Desktop node layout at 1280 px and wider: one vertical rail of five tiles per branch, so each path reads as a track.
- Node states:
  - Active: filled accent treatment, check icon, "Active" / "Aktif".
  - Available: tile is a button, shows "Available" / "Tersedia" and its cost.
  - Prerequisite locked: lock icon, "Unlock the previous node" / "Buka node sebelumnya".
  - Not enough points: lock icon, "Need N points" / "Butuh N poin".
- Only available nodes are focusable and pressable. Busy or confirmation states disable every unlock action.
- On web, keyboard focus uses the shared focus ring. Enter and Space activate the tile.

### Reset and supporting actions

- The reset card moves below the branches and keeps the Protein balance, the 500 Protein rule, the two-step confirmation, the cancel action, and all existing copy.
- Rank and Store shortcuts move into the reset card as secondary links. Navigation behavior does not change.
- The daily quest card keeps its current content and behavior, but moves below the Skill Tree and reset card so the Skill Tree starts the page.

### Loading, error, and notice

- Loading keeps the existing text inside a quiet card with a live region.
- Error keeps the danger text and reload button.
- Failed and changed notices keep their live regions and copy.
- The tree does not appear until data exists, as today.

### Data flow and files

- `app/(app)/game.tsx` keeps fetching, RPC calls, reset state, notices, busy state, and the quest board. It renders the new Skill Tree component.
- `src/features/game/components/SkillTree.tsx` owns the presentation: header band, summary, branch grid, node tiles, progress, reset panel, and state styling.
- `src/features/game/lib/skillTree.ts` owns path metadata, costs, node status derivation, and small formatting helpers, so the state rules are testable without a database.
- `src/features/game/lib/skillTree.test.ts` covers active, available, prerequisite, insufficient, and cost formatting behavior.

### Accessibility

- Branch names are section headings.
- Available node buttons announce the path, node effect, and point cost.
- Locked and active nodes stay in the reading order but are not keyboard stops.
- Focus ring is visible on every actionable node and button.
- Node tap targets stay at least 44 px tall.
- Live regions remain on loading, error, and change notices.

## Figma Deviations

- Figma shows `x/2` and two tiles per branch. The shipped tree has five nodes, so the screen shows `x/5`, four compact effect tiles, and one frame tile.
- Figma has no reset or Protein management panel. The reset card is required by the shipped feature and stays.
- Figma has no daily quest card or Rank/Store shortcuts. They stay on the page below the tree.
- Figma has no Web Skill Tree frame. The four-column desktop board is an adaptation, not a traced frame.
- The Figma frame includes a brand and currency row. In the app that row belongs to AppShell, which is out of scope.

## Verification

- Unit tests for node status and cost formatting.
- `npm run typecheck`, `npm run lint`, related Vitest files, and `npm run build:web`.
- Browser checks at 390 and 1440 px in ID and EN, plus 360 px regression.
- Locked and insufficient-points states, Tab order, Enter activation, visible focus, reset confirmation, loading, error, and retry.
- Temporary fixture data for visual and interaction evidence, removed before commit and labeled as fixture-based.

## Files

- `app/(app)/game.tsx`
- `src/features/game/components/SkillTree.tsx`
- `src/features/game/lib/skillTree.ts`
- `src/features/game/lib/skillTree.test.ts`
- `docs/superpowers/specs/2026-12-13-b-skill-tree-remake-design.md`

## Open Decisions

None. The only open choice was the desktop layout, and the four-column board was picked.
