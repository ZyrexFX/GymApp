# Skill Tree Remake Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the `/game` Skill Tree in the Figma mobile language, adapt it for desktop, and preserve every unlock rule and state.

**Architecture:** Keep data fetching and RPC calls in `app/(app)/game.tsx`. Move deterministic node state and path metadata into `src/features/game/lib/skillTree.ts`. Render the whole Skill Tree section with a focused `SkillTree` component that takes the tree state, copy, and callbacks. The daily quest card stays in `game.tsx` and moves below the tree.

**Tech Stack:** React Native via Expo, React Native Web, TypeScript, Vitest, shared UI components (`Button`, `Card`, `InlineNotice`, `AppText`, `Icon`), existing tokens, existing `react-native-svg` icons.

**Spec:** `docs/superpowers/specs/2026-12-13-b-skill-tree-remake-design.md`

## Global Constraints

- Work only in `D:\Project\GymApp\worktrees\feat-b-skill-tree-remake` on `feat/b-skill-tree-remake`.
- Preserve four paths, five nodes per path, costs `1, 1, 2, 2, 3`, prerequisites, shared points, and the 500 Protein reset.
- Do not change SQL, RPCs, database types, AppShell, global theme tokens, Rank, Store, Profile, quests, EXP, or economy.
- Do not add icons or assets. Reuse `train`, `run`, `food`, `flame`, `zap`, `lock`, `check`, `star`, `rank`, and `store`.
- No em dashes in authored copy.
- Real Supabase is unavailable. Label fixture screenshots and interaction evidence separately from database-backed results.
- Commit and push only to `feat/b-skill-tree-remake`. No PR, merge, or deploy.

## Review Focus

- A user with zero points taps an otherwise available node: the tile must show "Not enough points" / "Poin tidak cukup", must not be a keyboard stop, and must not call `unlock_skill_node`.
- A user resets the tree: the first tap only opens confirmation, the second tap calls reset, and the refreshed tree returns points and Protein without a stale unlocked node.
- A fully unlocked path: the frame tile shows the owned frame and title and cannot be unlocked again.
- A failed reload with stale tree data: the error state appears, actions are disabled, and retry does not fire duplicate RPCs through rapid taps.
- Keyboard use on web: Tab reaches only available nodes, Enter unlocks exactly once, locked nodes stay out of the tab order, and the focus ring stays visible.

---

### Task 1: Skill Tree model and status rules

**Files:**
- Create: `src/features/game/lib/skillTree.ts`
- Create: `src/features/game/lib/skillTree.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces:
  - `skillPaths: readonly ['strength', 'endurance', 'nutrition', 'discipline']`
  - `type SkillPath`
  - `skillCosts: readonly [1, 1, 2, 2, 3]`
  - `skillTitles: readonly ['Ironclad', 'Marathoner', 'Macro Master', 'Unbroken']`
  - `skillFrames: readonly ['Forge', 'Pulse', 'Grove', 'Ember']`
  - `type SkillUnlock = { path: SkillPath; node: number }`
  - `type SkillTreeState = { points_earned: number; points_available: number; protein_balance: number; unlocks: SkillUnlock[] }`
  - `type SkillNodeStatus = 'active' | 'available' | 'locked' | 'short'`
  - `getNodeStatus(input: { path: SkillPath; node: number; unlocks: SkillUnlock[]; cost: number; pointsAvailable: number }): SkillNodeStatus`
  - `countUnlocked(unlocks: SkillUnlock[], path: SkillPath): number`
  - `formatCost(cost: number, singular: string, plural: string): string`

- [ ] **Step 1: Write the failing tests**

```ts
import { describe, expect, it } from 'vitest';

import {
  countUnlocked,
  formatCost,
  getNodeStatus,
  skillCosts,
  skillPaths,
} from './skillTree';

const unlocks = [{ path: 'strength' as const, node: 1 }];

describe('getNodeStatus', () => {
  it('prefers active over every other state', () => {
    expect(
      getNodeStatus({
        path: 'strength',
        node: 1,
        unlocks,
        cost: 1,
        pointsAvailable: 0,
      }),
    ).toBe('active');
  });

  it('locks a node when the previous node is missing', () => {
    expect(
      getNodeStatus({
        path: 'strength',
        node: 3,
        unlocks,
        cost: 2,
        pointsAvailable: 9,
      }),
    ).toBe('locked');
  });

  it('marks the next node as short when points cannot cover the cost', () => {
    expect(
      getNodeStatus({
        path: 'strength',
        node: 2,
        unlocks,
        cost: 1,
        pointsAvailable: 0,
      }),
    ).toBe('short');
  });

  it('marks the next node as available when points cover the cost', () => {
    expect(
      getNodeStatus({
        path: 'strength',
        node: 2,
        unlocks,
        cost: 1,
        pointsAvailable: 1,
      }),
    ).toBe('available');
  });
});

describe('countUnlocked', () => {
  it('counts only nodes on the requested path', () => {
    expect(
      countUnlocked(
        [
          { path: 'strength', node: 1 },
          { path: 'strength', node: 2 },
          { path: 'endurance', node: 1 },
        ],
        'strength',
      ),
    ).toBe(2);
  });
});

describe('formatCost', () => {
  it('uses the singular unit for one point', () => {
    expect(formatCost(1, 'point', 'points')).toBe('1 point');
  });

  it('uses the plural unit for more than one point', () => {
    expect(formatCost(2, 'point', 'points')).toBe('2 points');
  });
});

describe('tree metadata', () => {
  it('keeps four paths and five costs', () => {
    expect(skillPaths).toHaveLength(4);
    expect(skillCosts).toEqual([1, 1, 2, 2, 3]);
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run src/features/game/lib/skillTree.test.ts`
Expected: FAIL because `./skillTree` cannot be resolved.

- [ ] **Step 3: Implement `skillTree.ts`**

Implement the constants and types above. `getNodeStatus` order: active, then prerequisite (`node > 1` and previous node missing), then short (`cost > pointsAvailable`), then available. `formatCost` returns the singular unit only when `cost === 1`.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx vitest run src/features/game/lib/skillTree.test.ts`
Expected: PASS, 7 tests.

- [ ] **Step 5: Commit**

```bash
git add src/features/game/lib/skillTree.ts src/features/game/lib/skillTree.test.ts
git commit -m "feat(game): add skill tree state model"
```

---

### Task 2: Skill Tree presentation component

**Files:**
- Create: `src/features/game/components/SkillTree.tsx`
- Test: `src/features/game/lib/skillTree.test.ts` (already covers status)
- Reference: `src/shared/ui/Card.tsx`, `Button.tsx`, `AppText.tsx`, `InlineNotice.tsx`, `Icon.tsx`, `styles.ts`, `src/shared/theme/tokens.ts`

**Interfaces:**
- Consumes: everything from Task 1, `useResponsive`, `Card`, `Button`, `AppText`, `InlineNotice`, `Icon`, `focusRing`, `colors`, `spacing`, `radii`, `fonts`.
- Produces:
  - `type SkillTreeCopy = { eyebrow: string; title: string; subtitle: string; pointsLabel: string; earnedLabel: string; rankBadge: string; effectsNote: string; loading: string; error: string; retry: string; ready: string; owned: string; locked: string; short: string; open: string; point: string; pointOne: string; reset: string; cancel: string; confirm: string; failed: string; changed: string; management: string; related: string; names: string[]; exp: string[]; specialTitles: string[]; special: string[]; frames: string[]; cosmetic: string }`
  - `type SkillTreeProps = { tree?: SkillTreeState; loading: boolean; error: boolean; notice?: 'failed' | 'changed'; busy: boolean; confirm: boolean; copy: SkillTreeCopy; rankLabel: string; storeLabel: string; onRetry: () => void; onUnlock: (path: SkillPath, node: number) => void; onReset: () => void; onCancelReset: () => void; onRank: () => void; onStore: () => void }`
  - `function SkillTree(props: SkillTreeProps)`

- [ ] **Step 1: Build the header and state blocks**

Render, in order:
1. Eyebrow with `copy.eyebrow`, title with `copy.title` using `variant="display"`, subtitle with `copy.subtitle` and `tone="muted"`.
2. If `loading`, a `Card` with an `ActivityIndicator` and `copy.loading`, with `accessibilityLiveRegion="polite"`.
3. If `error`, an `InlineNotice tone="danger"` with `copy.error` and a `Button` labelled `copy.retry` that calls `onRetry`.
4. If `notice`, an `InlineNotice tone={notice === 'failed' ? 'warning' : 'info'}` with `copy[notice]`.

Do not render the summary or branches when `tree` is undefined.

- [ ] **Step 2: Build the summary card**

On desktop (`useResponsive().isDesktop`), the header text and summary sit in a row with the summary card at `flex: 0.9`; on mobile they stack. Summary content:
- `tree.points_available` as the large number, followed by `copy.pointsLabel`.
- `tree.points_earned` and `copy.earnedLabel` as secondary text.
- A lime badge with `copy.rankBadge`.
- `copy.effectsNote` with `tone="muted"`.

- [ ] **Step 3: Build the branch board**

Use a wrapping row. Four columns when `width >= 1280`, two columns when `isDesktop`, one column otherwise. Each branch card is `flexGrow: 1` with `flexBasis` of `'22%'`, `'45%'`, or `'100%'`.

Branch card content:
- Accent icon tile with `train`, `run`, `food`, or `flame`.
- Branch name from `copy.names[index]` as an `h3` with `accessibilityRole="header"`.
- Counter `countUnlocked(tree.unlocks, path) / 5`.
- Five-segment progress bar.
- Five node tiles.

Local accent palette:
```ts
const accents = {
  strength: { fg: colors.primary, bg: 'rgba(216, 251, 103, 0.10)', border: 'rgba(216, 251, 103, 0.30)' },
  endurance: { fg: '#8FB5FF', bg: 'rgba(143, 181, 255, 0.10)', border: 'rgba(143, 181, 255, 0.28)' },
  nutrition: { fg: colors.warning, bg: 'rgba(255, 209, 135, 0.10)', border: 'rgba(255, 209, 135, 0.28)' },
  discipline: { fg: '#B79CF6', bg: 'rgba(183, 156, 246, 0.10)', border: 'rgba(183, 156, 246, 0.28)' },
};
```

Node layout: nodes 1 to 4 in a 2x2 grid on mobile and two-column desktop; a single vertical rail per branch at four-column desktop; node 5 is full width in every layout.

- [ ] **Step 4: Build node tiles and states**

For each node:
- Status from `getNodeStatus` using `skillCosts[node - 1]`.
- Title: `EXP +5%` for nodes 1 and 2, `copy.specialTitles[index]` for node 3, `EXP +10%` for node 4, `Frame {copy.frames[index]}` for node 5.
- Detail: `copy.exp[index]` for EXP nodes, `copy.special[index]` for node 3, `{skillTitles[index]} · {copy.cosmetic}` for node 5.
- State line: `copy.owned`, `copy.ready`, `copy.locked`, or `copy.short`.
- Cost chip: `formatCost(skillCosts[node - 1], copy.pointOne, copy.point)`.
- Left icon: `zap` for EXP nodes, branch icon for node 3, `star` for the frame.
- Right icon: `check` for active, `lock` for locked or short, none for available.

Available tiles are `Pressable` with `accessibilityRole="button"`, a label that includes branch, node, effect, and cost, `onPress={() => onUnlock(path, node)}`, and `focusRing` on focus. Disable when `busy || confirm`. Active, locked, and short tiles are not pressable and not in the tab order.

- [ ] **Step 5: Build the reset and related-actions card**

After the branches, render a `Card` with:
- `{tree.protein_balance} Protein`.
- `copy.reset` button, disabled when `busy || tree.protein_balance < 500 || tree.unlocks.length === 0`.
- When `confirm`, `copy.confirm` text and a `copy.cancel` button that calls `onCancelReset`.
- `copy.management` as a heading and `copy.related` as a small label.
- `rankLabel` and `storeLabel` as secondary buttons calling `onRank` and `onStore`.

- [ ] **Step 6: Typecheck the component**

Run: `npm run typecheck`
Expected: PASS. No import cycles, no `any`, no unused symbols.

- [ ] **Step 7: Commit**

```bash
git add src/features/game/components/SkillTree.tsx
git commit -m "feat(game): build skill tree presentation"
```

---

### Task 3: Wire the Game screen and copy

**Files:**
- Modify: `app/(app)/game.tsx`

**Interfaces:**
- Consumes: `SkillTree`, `SkillTreeCopy` from Task 2; all model exports from Task 1.
- Produces: the final `/game` render order: header and tree, reset card, then the unchanged daily quest card.

- [ ] **Step 1: Replace local model declarations**

Remove `paths`, `costs`, `titles`, `type Path`, and `type Tree`. Import `SkillPath`, `SkillTreeState`, `SkillTree`, and `SkillTreeCopy`. Change `change(path?: SkillPath, node?: number)` and the `useState<SkillTreeState>()` type.

- [ ] **Step 2: Extend the copy objects**

Add the `SkillTreeCopy` keys to both locales. Use these values:

EN: `eyebrow: 'Activity bonuses'`, `title: 'Skill tree'`, `subtitle: 'Four paths with EXP bonuses and exclusive frames.'`, `pointsLabel: 'skill points'`, `earnedLabel: 'earned'`, `rankBadge: "Doesn't change Rank"`, `effectsNote: 'Effects apply to activity, not strength.'`, `ready: 'Available'`, `owned: 'Active'`, `locked: 'Unlock the previous node'`, `short: 'Not enough points'`, `point: 'points'`, `pointOne: 'point'`, `management: 'Skill management'`, `related: 'Related screens'`, `names: ['Training', 'Cardio', 'Nutrition', 'Consistency']`, `exp: ['workout EXP', 'cardio EXP', 'food log EXP', 'quest and streak EXP']`, `specialTitles: ['Record day', 'Cardio cap', 'Protein bonus', 'Quest reroll']`, `special: ['+20 EXP when a record is accepted', 'Cap rises from 30 to 40 minutes', '+5 Protein on complete food days', 'One free reroll per day']`, `frames: ['Forge', 'Pulse', 'Grove', 'Ember']`.

ID: `eyebrow: 'Bonus aktivitas'`, `title: 'Skill tree'`, `subtitle: 'Empat jalur untuk bonus EXP dan frame khusus.'`, `pointsLabel: 'poin skill'`, `earnedLabel: 'terkumpul'`, `rankBadge: 'Tidak ubah Rank'`, `effectsNote: 'Efek berlaku pada aktivitas, bukan kekuatan.'`, `ready: 'Tersedia'`, `owned: 'Aktif'`, `locked: 'Buka node sebelumnya'`, `short: 'Poin tidak cukup'`, `point: 'poin'`, `pointOne: 'poin'`, `management: 'Kelola skill'`, `related: 'Layar terkait'`, `names: ['Latihan', 'Kardio', 'Nutrisi', 'Konsistensi']`, `exp: ['EXP latihan', 'EXP cardio', 'EXP log makanan', 'EXP quest dan streak']`, `specialTitles: ['Hari rekor', 'Batas cardio', 'Bonus Protein', 'Ganti quest']`, `special: ['+20 EXP saat rekor diterima', 'Batas naik dari 30 ke 40 menit', '+5 Protein saat log lengkap', 'Satu ganti gratis per hari']`, `frames: ['Forge', 'Pulse', 'Grove', 'Ember']`.

Keep `cosmetic: 'Title and frame'` / `'Title dan bingkai'`, and keep the existing `loading`, `error`, `retry`, `open`, `reset`, `cancel`, `confirm`, `failed`, and `changed` strings. Remove the old `available` key.

- [ ] **Step 3: Replace the old tree JSX**

Delete the old title, Rank/Store button row, old loading and error blocks, notice block, available-points heading, `paths.map` branch cards, and reset card. The new component owns those states. Render:

```tsx
<SkillTree
  tree={tree}
  loading={!tree && !error}
  error={error}
  notice={notice}
  busy={busy}
  confirm={confirm}
  copy={text}
  rankLabel={t('game.rankCta')}
  storeLabel={t('game.storeCta')}
  onRetry={() => void reload()}
  onUnlock={(path, node) => void change(path, node)}
  onReset={() => (confirm ? void change() : setConfirm(true))}
  onCancelReset={() => setConfirm(false)}
  onRank={() => router.push('/rank')}
  onStore={() => router.push('/store')}
/>
{board && (
  <Card style={{ gap: spacing.sm }}>
    {/* keep the existing daily quest content unchanged */}
  </Card>
)}
```

The quest card must render after `SkillTree`, and its reroll condition must still read `tree?.unlocks`.

- [ ] **Step 4: Remove dead imports and state**

Remove imports that are no longer used by `game.tsx`, but keep `Card`, `spacing`, `Button`, and `AppText` because the quest card still uses them. Keep `useRouter` for the callbacks.

- [ ] **Step 5: Typecheck and lint**

Run: `npm run typecheck`
Run: `npm run lint`
Expected: both PASS.

- [ ] **Step 6: Start the web app and inspect the render**

Run with fixture credentials: `$env:EXPO_PUBLIC_SUPABASE_URL='http://127.0.0.1:54321'; $env:EXPO_PUBLIC_SUPABASE_ANON_KEY='fixture'; npx expo start --web --port 8092`
Expected: `/game` renders the Figma-style header, summary, four branch cards, reset card, then the quest card. No red screen.

- [ ] **Step 7: Commit**

```bash
git add 'app/(app)/game.tsx'
git commit -m "feat(game): wire remake into skill tree screen"
```

---

### Task 4: Fixture-based visual, state, and keyboard verification

**Files:**
- Create outside the repo: `%TEMP%\skill-tree-verify.mjs` (Playwright script, not committed)
- Create: `D:\Project\GymApp\screenshots\skill-tree-remake\` screenshots

**Interfaces:**
- Consumes: the running dev server on port 8092.
- Produces: fixture screenshots and a PASS/FAIL note per check.

- [ ] **Step 1: Start a fixture RPC endpoint**

The app still uses the real `AuthGate`. Seed a fake session before `/game` renders. Prefer route interception plus a sign-in through the existing form: fulfill `/auth/v1/token**` with a valid session, fulfill `/rest/v1/profiles**` with an onboarded profile, then navigate to `/game`. If the storage key blocks that route, use a temporary local bypass and revert it before any commit.

Use Playwright `page.route('http://127.0.0.1:54321/**')` and fulfill every request. Keep mutable fixture state in the script:

```js
let state = {
  points_earned: 6,
  points_available: 2,
  protein_balance: 500,
  unlocks: [{ path: 'strength', node: 1 }],
};
```

RPC responses:
- `get_my_skill_tree` returns `state`.
- `get_my_quest_streak` returns `{ local_date: '2026-12-13', refresh_at: '2026-12-14T00:00:00Z', current_streak: 4, shield_provisional: false, quests: [{ key: 'activity_sets', completed: true }, { key: 'nutrition_meals', completed: false }] }`.
- `unlock_skill_node` checks cost and prerequisite, mutates `state`, and returns `"unlocked"`.
- `reset_skill_tree` clears unlocks, adds 500 Protein, and returns `"reset"`.

- [ ] **Step 2: Capture ID and EN at the required sizes**

For each locale (`id`, `en`):
- 390x820 mobile: full page and viewport.
- 360x800 mobile regression.
- 1440x900 desktop.
- 1280x800 desktop.

Save to `D:\Project\GymApp\screenshots\skill-tree-remake\` with names such as `skill-tree-mobile-id-390.png` and `skill-tree-desktop-id-1440.png`. These are fixture screenshots and must be reported as such.

- [ ] **Step 3: Verify node states**

With `points_available: 2` and `unlocks: [{ strength, 1 }]`:
- Strength node 2 shows Available.
- Strength nodes 3 to 5 show the prerequisite lock.
- Endurance node 1 shows Available.
- With `points_available: 0`, the next node shows "Not enough points" and is not focusable.

- [ ] **Step 4: Verify unlock, reset, loading, error, and retry**

- Click Strength node 2: the fixture mutates, the count becomes 2/5, and points drop to 1.
- Click Reset once: only the confirmation appears. Click Confirm: unlocks clear, points return to 2, and Protein drops by 500.
- Force `get_my_skill_tree` to return 500: the error card and retry button appear. Retry with a successful response restores the tree.
- Slow the first `get_my_skill_tree` response: the loading card appears.

- [ ] **Step 5: Verify keyboard and focus on web**

- Press Tab until an available node receives focus. Confirm the lime focus ring is visible.
- Press Enter. Confirm one unlock occurs and the new state renders.
- Confirm locked and active nodes are skipped by Tab.
- Confirm the reset button and related links are reachable.

- [ ] **Step 6: Fix any visual or behavior defect and rerun**

Fix only Skill Tree presentation or local screen code. Rerun the affected checks. Do not commit the Playwright script or any fixture state.

- [ ] **Step 7: Commit fixes**

```bash
git add 'app/(app)/game.tsx' src/features/game/components/SkillTree.tsx src/features/game/lib/skillTree.ts src/features/game/lib/skillTree.test.ts
git commit -m "fix(game): polish skill tree states and focus"
```

Skip this commit if no fixes were needed.

---

### Task 5: Final verification, docs, and push

**Files:**
- Include: `docs/superpowers/specs/2026-12-13-b-skill-tree-remake-design.md`
- Include: `docs/superpowers/plans/2026-12-13-b-skill-tree-remake.md`

- [ ] **Step 1: Confirm no fixture or temp files are tracked**

Run: `git status --short`
Expected: only intended source, tests, spec, and plan files. No `.env.local`, Playwright script, fixture client, or screenshot is tracked.

- [ ] **Step 2: Run the full checks**

Run: `npm run typecheck`
Run: `npm run lint`
Run: `npx vitest run`
Run: `npm run build:web`
Expected: all PASS. Record counts and any warnings.

- [ ] **Step 3: Verify the diff scope**

Run: `git diff --stat origin/develop...HEAD`
Expected: `app/(app)/game.tsx`, `src/features/game/components/SkillTree.tsx`, `src/features/game/lib/skillTree.ts`, `src/features/game/lib/skillTree.test.ts`, and the two docs. No SQL, AppShell, token, Rank, Store, or asset changes.

- [ ] **Step 4: Commit remaining docs**

```bash
git add docs/superpowers/specs/2026-12-13-b-skill-tree-remake-design.md docs/superpowers/plans/2026-12-13-b-skill-tree-remake.md
git commit -m "docs(game): record skill tree remake design and plan"
```

- [ ] **Step 5: Push the branch**

```bash
git push -u origin feat/b-skill-tree-remake
git rev-parse HEAD
```

Expected: the branch tracks `origin/feat/b-skill-tree-remake`, and the SHA is recorded for the report.

- [ ] **Step 6: Write the delivery report**

Report:
- Branch URL and SHA.
- Test results for typecheck, lint, Vitest, and `build:web`.
- Figma deviations: `x/5` instead of `x/2`, five nodes instead of two, reset and quest content kept, four-column desktop adaptation, no Web frame.
- Two ID screenshots: 390 px mobile and 1440 px desktop.
- Explicit line separating fixture evidence from real Supabase-backed results.
- Confirmation that no PR, merge, or deploy was created.
