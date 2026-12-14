# Profile Remake Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild `/profile` as the Figma view-first profile page with hero, decorations, showcase, streak bonus, and picker dialogs, while preserving every existing profile action and real data source.

**Architecture:** The route owns data loading, action state, dialog state, and the mobile/desktop composition. Pure display rules live in `src/features/profile/lib/profileItems.ts`; presentational pieces live in focused profile components. The shared `Dialog` is reused, and a profile-local focus hook handles web keyboard behavior without changing shared contracts.

**Tech Stack:** Expo Router, React Native Web, TypeScript, Vitest, Supabase JS, existing GymApp tokens and UI primitives.

**Spec:** `docs/superpowers/specs/2026-12-14-b-profile-remake-design.md`

## Global Constraints

- Work only on branch `feat/b-profile-remake`, based on `065d1113f9570d71dc0d5733c27381ce1fff27d6`.
- Do not modify `/u/[id]`, Milestones, Settings, Store, Rank, Skill Tree screens, AppShell, SQL/RPC, shared contracts, global tokens, or icon assets.
- Do not add dependencies or new icon assets.
- Keep `/profile` data and behavior: photo change, equip/remove, achievement showcase, loading, error, retry, and feedback.
- Use real data for item names, counts, equipped state, and empty states. Never hardcode `Volt`, `Studio`, `2 owned`, or `6 / 6` from Figma.
- Streak bonus values are the real migration values at `supabase/migrations/20261207090200_b_quest_streak.sql`: 7 days +50, 30 days +200, 100 days +500. Re-check the file before implementing.
- All new user-facing copy goes in `src/features/profile/i18n/en.json` and `id.json` with identical keys.
- The final screenshots are Indonesian at 390 px and 1440 px.
- Browser evidence uses Google Chrome Beta at `C:\Program Files\Google\Chrome Beta\Application\chrome.exe`. Do not silently switch browsers.
- Fixture evidence and real Supabase evidence must be labeled separately in the final report.
- Commit only on `feat/b-profile-remake`. Do not open a PR, merge, or deploy.
- Authored text and UI copy must not use em dashes.

## Review Focus

1. Dialog focus: opening from a decoration row or showcase cell, Tab and Shift+Tab stay inside, Escape closes, and focus returns to the opener. Verify with Playwright and Chrome Beta.
2. Equip failure: the dialog stays open, the error is visible, and busy state prevents duplicate RPC calls. Verify with a fixture that fails `set_my_profile_slot`.
3. Empty states: store-backed slots show a real Store CTA; title and achievement slots do not. Verify with empty inventory and empty title fixtures.
4. Achievement uniqueness: one achievement cannot occupy two showcase slots. Unit test the state rule and verify the disabled row in the picker.
5. Cosmetic visibility: banner, name color, background, stickers, frame, title, and achievements all remain visible effects. Verify at 390 and 1440 with fixtures that equip each kind.

---

### Task 1: Profile Item Rules

**Files:**
- Create: `src/features/profile/lib/profileItems.ts`
- Test: `src/features/profile/lib/profileItems.test.ts`

**Interfaces:**
- Produces:
  - `ProfileItem = { kind: string; item: string }`
  - `CosmeticSlot = 'title' | 'frame' | 'banner' | 'name_color' | 'background' | 'sticker_1' | 'sticker_2' | 'sticker_3'`
  - `AchievementSlot = 'achievement_1' | ... | 'achievement_6'`
  - `ProfileSlot = CosmeticSlot | AchievementSlot`
  - `cosmeticSlots: CosmeticSlot[]`
  - `achievementSlots: AchievementSlot[]`
  - `STREAK_PROTEIN_MILESTONES: ReadonlyArray<{ days: number; amount: number }>`
  - `slotKind(slot: ProfileSlot): string`
  - `itemLabel(kind: string, item: string, locale: 'id' | 'en'): string`
  - `itemsForSlot(items: ProfileItem[], slot: ProfileSlot): ProfileItem[]`
  - `ownedDecorationCount(items: ProfileItem[]): number`
  - `AchievementState = 'available' | 'equipped' | 'in-other-slot' | 'not-earned'`
  - `achievementState(key: string, items: ProfileItem[], cosmetics: Record<string, string>, slot: AchievementSlot): AchievementState`
  - `cosmeticAccent(item?: string | null): string | undefined`

- [ ] **Step 1: Write the failing tests**

```ts
import { describe, expect, it } from 'vitest';

import {
  STREAK_PROTEIN_MILESTONES,
  achievementState,
  itemLabel,
  itemsForSlot,
  ownedDecorationCount,
  slotKind,
  type ProfileItem,
} from './profileItems';

const items: ProfileItem[] = [
  { kind: 'title', item: 'skill_strength' },
  { kind: 'title', item: 'skill_strength' },
  { kind: 'frame', item: 'frame_epic' },
  { kind: 'frame', item: 'skill_strength' },
  { kind: 'banner', item: 'banner_rare' },
  { kind: 'name_color', item: 'name_color_common' },
  { kind: 'sticker', item: 'sticker_epic' },
  { kind: 'achievement', item: 'first_session' },
  { kind: 'achievement', item: 'streak_7' },
];

describe('profile item labels', () => {
  it('labels store items from kind and rarity', () => {
    expect(itemLabel('frame', 'frame_rare', 'en')).toBe('Rare frame');
    expect(itemLabel('frame', 'frame_rare', 'id')).toBe('Frame langka');
  });

  it('labels skill frames and titles without raw codes', () => {
    expect(itemLabel('frame', 'skill_strength', 'en')).toBe('Ironclad frame');
    expect(itemLabel('frame', 'skill_strength', 'id')).toBe('Frame Ironclad');
    expect(itemLabel('title', 'skill_strength', 'en')).toBe('Ironclad');
  });

  it('labels achievements with the existing achievement names', () => {
    expect(itemLabel('achievement', 'first_session', 'en')).toBe('First Session');
    expect(itemLabel('achievement', 'first_session', 'id')).toBe('Langkah Pertama');
  });

  it('falls back to the raw item', () => {
    expect(itemLabel('title', 'Disciplined', 'en')).toBe('Disciplined');
    expect(itemLabel('mystery', 'mystery_item', 'en')).toBe('mystery_item');
  });
});

describe('profile item collection rules', () => {
  it('maps sticker and achievement slots to their item kinds', () => {
    expect(slotKind('sticker_3')).toBe('sticker');
    expect(slotKind('achievement_2')).toBe('achievement');
    expect(slotKind('frame')).toBe('frame');
  });

  it('filters items by slot kind', () => {
    expect(itemsForSlot(items, 'sticker_2')).toEqual([
      { kind: 'sticker', item: 'sticker_epic' },
    ]);
    expect(itemsForSlot(items, 'frame')).toEqual([
      { kind: 'frame', item: 'frame_epic' },
      { kind: 'frame', item: 'skill_strength' },
    ]);
  });

  it('counts unique non-achievement decorations', () => {
    expect(ownedDecorationCount(items)).toBe(6);
  });

  it('describes achievement availability', () => {
    expect(achievementState('first_session', items, {}, 'achievement_1')).toBe('available');
    expect(
      achievementState('first_session', items, { achievement_1: 'first_session' }, 'achievement_1'),
    ).toBe('equipped');
    expect(
      achievementState('first_session', items, { achievement_2: 'first_session' }, 'achievement_1'),
    ).toBe('in-other-slot');
    expect(achievementState('streak_30', items, {}, 'achievement_1')).toBe('not-earned');
  });

  it('mirrors the real streak protein milestones', () => {
    expect(STREAK_PROTEIN_MILESTONES).toEqual([
      { days: 7, amount: 50 },
      { days: 30, amount: 200 },
      { days: 100, amount: 500 },
    ]);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run src/features/profile/lib/profileItems.test.ts`
Expected: FAIL because `profileItems.ts` does not exist.

- [ ] **Step 3: Implement `profileItems.ts`**

Keep the module pure except `cosmeticAccent`, which may import `colors`. Use the existing `achievementName` helper for achievement labels. Use these exact label rules:

- `frame_rare` -> EN `Rare frame`, ID `Frame langka`.
- `skill_strength` in kind `frame` -> EN `Ironclad frame`, ID `Frame Ironclad`.
- `skill_strength` in kind `title` -> `Ironclad`.
- `first_session` in kind `achievement` -> `achievementName`.
- Unknown combinations -> raw item.

`ownedDecorationCount` deduplicates by `${kind}:${item}` and excludes `kind === 'achievement'`.

`achievementState` returns `not-earned` if the key is absent from items with kind `achievement`, `equipped` if `cosmetics[slot] === key`, `in-other-slot` if any other `achievement_N` slot holds it, otherwise `available`.

Add a comment above `STREAK_PROTEIN_MILESTONES` citing `supabase/migrations/20261207090200_b_quest_streak.sql`.

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run src/features/profile/lib/profileItems.test.ts`
Expected: PASS.

- [ ] **Step 5: Run typecheck**

Run: `npm run typecheck`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/features/profile/lib/profileItems.ts src/features/profile/lib/profileItems.test.ts
git commit -m "feat: add profile display rules"
```

---

### Task 2: Profile Copy

**Files:**
- Modify: `src/features/profile/i18n/en.json`
- Modify: `src/features/profile/i18n/id.json`
- Test: `src/shared/i18n/__tests__/parity.test.ts`

**Interfaces:**
- Produces translation keys consumed by Tasks 3 to 7:
  - `profile.eyebrow`, `profile.title`, `profile.description`
  - `profile.hero.*`, `profile.decorations.*`, `profile.slots.*`, `profile.items.*`
  - `profile.showcase.*`, `profile.streak.*`, `profile.shortcuts.*`
  - `profile.picker.*`, `profile.feedback.*`, `profile.errors.*`

- [ ] **Step 1: Replace the page copy and add the new keys**

Update the existing `eyebrow`, `title`, and `description` values, then add the objects below. Use these exact values.

EN:

```json
{
  "eyebrow": "Athlete ID",
  "title": "Profile",
  "description": "Decorations change your look, not your Rank.",
  "hero": {
    "changePhoto": "Change profile photo",
    "level": "Level {level}",
    "levelExp": "Level {level} · {into} / {target} EXP",
    "streak": "{days} days",
    "private": "Private",
    "sticker": "Sticker {index}"
  },
  "decorations": {
    "title": "Profile decorations",
    "owned": "{count} owned",
    "all": "All decorations",
    "empty": "No decorations yet.",
    "emptyBody": "Visit the Store to unlock frames, banners, and more.",
    "openStore": "Open Store",
    "notEquipped": "Not equipped",
    "equipped": "Equipped",
    "equip": "Equip",
    "change": "Change",
    "loading": "Loading decorations…",
    "error": "Could not load decorations."
  },
  "slots": {
    "title": "Title",
    "frame": "Frame",
    "banner": "Banner",
    "name_color": "Name color",
    "background": "Background",
    "sticker_1": "Sticker 1",
    "sticker_2": "Sticker 2",
    "sticker_3": "Sticker 3",
    "achievement": "Showcase slot {slot}"
  },
  "items": {
    "rarity": { "common": "Common", "rare": "Rare", "epic": "Epic" },
    "kind": {
      "frame": "frame",
      "banner": "banner",
      "name_color": "name color",
      "background": "background",
      "sticker": "sticker"
    },
    "label": "{rarity} {kind}",
    "skillFrame": "{title} frame",
    "empty": "You do not own any {kind} yet."
  },
  "showcase": {
    "title": "Showcase",
    "count": "{count} / 6",
    "empty": "Add achievement",
    "loading": "Loading achievements…",
    "none": "Earn achievements to fill your showcase.",
    "earned": "Earned",
    "notEarned": "Not earned",
    "inSlot": "In slot {slot}"
  },
  "streak": {
    "title": "Streak protein bonuses",
    "body": "7 days +50 · 30 days +200 · 100 days +500"
  },
  "shortcuts": {
    "skillTree": "Skill tree",
    "settings": "Settings"
  },
  "picker": {
    "choose": "Choose {slot}",
    "back": "All decorations",
    "saving": "Saving…",
    "failed": "Could not save that change. Try again.",
    "removeCurrent": "Remove current {slot}"
  },
  "feedback": {
    "saved": "Profile updated.",
    "photoSaved": "Profile photo updated.",
    "photoFailed": "Could not complete the request. Try again. Photos must be JPG, PNG, or WebP up to 5 MB."
  },
  "errors": {
    "card": "Could not load your profile card.",
    "items": "Could not load your decorations."
  }
}
```

ID:

```json
{
  "eyebrow": "Identitas atlet",
  "title": "Profil",
  "description": "Dekorasi mengubah tampilanmu, bukan Rank-mu.",
  "hero": {
    "changePhoto": "Ganti foto profil",
    "level": "Level {level}",
    "levelExp": "Level {level} · {into} / {target} EXP",
    "streak": "{days} hari",
    "private": "Privat",
    "sticker": "Stiker {index}"
  },
  "decorations": {
    "title": "Dekorasi profil",
    "owned": "{count} dimiliki",
    "all": "Semua dekorasi",
    "empty": "Belum ada dekorasi.",
    "emptyBody": "Kunjungi Store untuk membuka frame, banner, dan lainnya.",
    "openStore": "Buka Store",
    "notEquipped": "Belum dipasang",
    "equipped": "Terpasang",
    "equip": "Pasang",
    "change": "Ganti",
    "loading": "Memuat dekorasi…",
    "error": "Gagal memuat dekorasi."
  },
  "slots": {
    "title": "Title",
    "frame": "Frame",
    "banner": "Banner",
    "name_color": "Warna nama",
    "background": "Latar",
    "sticker_1": "Stiker 1",
    "sticker_2": "Stiker 2",
    "sticker_3": "Stiker 3",
    "achievement": "Slot showcase {slot}"
  },
  "items": {
    "rarity": { "common": "Umum", "rare": "Langka", "epic": "Epik" },
    "kind": {
      "frame": "frame",
      "banner": "banner",
      "name_color": "warna nama",
      "background": "latar",
      "sticker": "stiker"
    },
    "label": "{kind} {rarity}",
    "skillFrame": "Frame {title}",
    "empty": "Kamu belum punya {kind}."
  },
  "showcase": {
    "title": "Showcase",
    "count": "{count} / 6",
    "empty": "Tambah pencapaian",
    "loading": "Memuat pencapaian…",
    "none": "Dapatkan pencapaian untuk mengisi showcase.",
    "earned": "Diraih",
    "notEarned": "Belum diraih",
    "inSlot": "Di slot {slot}"
  },
  "streak": {
    "title": "Bonus protein dari streak",
    "body": "7 hari +50 · 30 hari +200 · 100 hari +500"
  },
  "shortcuts": {
    "skillTree": "Skill tree",
    "settings": "Pengaturan"
  },
  "picker": {
    "choose": "Pilih {slot}",
    "back": "Semua dekorasi",
    "saving": "Menyimpan…",
    "failed": "Perubahan gagal disimpan. Coba lagi.",
    "removeCurrent": "Lepas {slot} saat ini"
  },
  "feedback": {
    "saved": "Profil diperbarui.",
    "photoSaved": "Foto profil diperbarui.",
    "photoFailed": "Perubahan gagal. Coba lagi. Foto harus JPG, PNG, atau WebP maksimal 5 MB."
  },
  "errors": {
    "card": "Gagal memuat kartu profil.",
    "items": "Gagal memuat dekorasi."
  }
}
```

Keep the existing `card`, `yourCard`, `publicNote`, `public`, and other keys that are still used. `status`, `statusBody`, `branch`, and `planned` may remain.

- [ ] **Step 2: Run the i18n parity test**

Run: `npx vitest run src/shared/i18n/__tests__/parity.test.ts`
Expected: PASS. If it fails, add the missing key to the other locale.

- [ ] **Step 3: Run typecheck**

Run: `npm run typecheck`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add src/features/profile/i18n/en.json src/features/profile/i18n/id.json
git commit -m "feat: add profile remake copy"
```

---

### Task 3: Profile Hero

**Files:**
- Create: `src/features/profile/components/ProfileHero.tsx`

**Interfaces:**
- Consumes: `PublicProfileCard`, `RewardSummaryData`, `Avatar`, `Badge`, `Card`, `Icon`, `cosmeticAccent`, `itemLabel`.
- Produces: `ProfileHero({ card, avatarUrl, rewards, busy, onChangePhoto })`.

- [ ] **Step 1: Implement the component**

Props:

```ts
export type ProfileHeroProps = {
  card: PublicProfileCard;
  avatarUrl: string | null;
  rewards: RewardSummaryData | null;
  busy: boolean;
  onChangePhoto: () => void;
};
```

Render inside `Card padding="none"` with `tone={cosmetics.background ? 'sunken' : 'accent'}` and a local dashed lime border:

- Optional banner strip at the top using `cosmeticAccent(cosmetics.banner)`.
- Padded body with the identity row, title badge, level/EXP line, streak, and three lift tiles.
- Avatar 64 px, ring color `cosmeticAccent(card.frame_key)`, photo button overlay with `nativeID="profile-photo"`, `accessibilityLabel={t('profile.hero.changePhoto')}`, 44 px hit area, `image-plus` icon, `ActivityIndicator` while `busy`.
- Name color `cosmeticAccent(cosmetics.name_color)`.
- Sticker chips for `sticker_1..3` with `accessibilityLabel={`${t('profile.hero.sticker', { index })}: ${itemLabel('sticker', item, locale)}`}`.
- Level/EXP text: `t('profile.hero.levelExp', { level, into: formatNumber(...), target: formatNumber(...) })` when both EXP numbers exist, otherwise `t('profile.hero.level', { level })`.
- Streak: `card.streak ?? rewards?.streak_days ?? null`, `t('profile.hero.streak', { days })`, or `t('profile.hero.private')`.
- Tier tiles use the existing tier color mapping and `t('profile.card.squat')`, `bench`, `deadlift`. Null tier uses `t('profile.hero.private')`.
- No progress bar in the hero.

- [ ] **Step 2: Run typecheck**

Run: `npm run typecheck`
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add src/features/profile/components/ProfileHero.tsx
git commit -m "feat: add profile hero"
```

---

### Task 4: Decorations and Showcase

**Files:**
- Create: `src/features/profile/components/ProfileDecorationsCard.tsx`
- Create: `src/features/profile/components/ProfileShowcase.tsx`

**Interfaces:**
- `ProfileDecorationsCard({ items, loading, error, cosmetics, onOpenSlot, onOpenAll, onRetry, onOpenStore })`
- `ProfileShowcase({ items, cosmetics, loading, onOpenSlot })`
- `onOpenSlot` signatures include the opener element id:
  - `(slot: CosmeticSlot, openerId: string) => void`
  - `(slot: AchievementSlot, openerId: string) => void`

- [ ] **Step 1: Implement `ProfileDecorationsCard`**

Use `items: ProfileItem[] | null`, `loading: boolean`, `error: boolean`, `cosmetics: Record<string, string>`.

- Header via `SectionHeader` with `Badge label={t('profile.decorations.owned', { count: ownedDecorationCount(items ?? []) })}`.
- Loading with no items: `t('profile.decorations.loading')`.
- Error with no items: `InlineNotice tone="danger" body={t('profile.decorations.error')}` and a `Button` retry calling `onRetry`.
- Empty items: `t('profile.decorations.empty')`, `t('profile.decorations.emptyBody')`, and a secondary `Button` `t('profile.decorations.openStore')`.
- Rows for `frame`, `banner`, `title` using `nativeID={`profile-open-${slot}`}`.
- Row icons: frame `image-plus`, banner `flag`, title `star`.
- Row text: `t('profile.slots.{slot}')`, `itemLabel(kind, item, locale)` or `t('profile.decorations.notEquipped')`.
- Right side: `Badge label={t('profile.decorations.equipped')}` or `AppText variant="smallStrong" tone="primary"` with `t('profile.decorations.equip')`.
- Row accessibility label includes slot, current item, and action.
- Add an `All decorations` row with `nativeID="profile-open-all"` that calls `onOpenAll('profile-open-all')`.

- [ ] **Step 2: Implement `ProfileShowcase`**

Use `items: ProfileItem[] | null`, `cosmetics`, `loading`.

- Header via `SectionHeader` with `Badge label={t('profile.showcase.count', { count })}` where `count` is the number of `achievementSlots` present in cosmetics.
- Grid is 2 rows of 3 cells. Each cell is a `Pressable` with `nativeID={`profile-showcase-${slot}`}`, focus ring, minimum height 96, centered.
- Filled cell: `trophy` icon in `colors.primary`, `achievementName(cosmetics[slot], locale)`.
- Empty cell: `plus` icon in `colors.textDim`, `t('profile.showcase.empty')`.
- Accessibility label states slot number, achievement name or empty, and action.
- If loading with no items: `t('profile.showcase.loading')`.
- If loaded and no achievements: show `t('profile.showcase.none')` below the grid.

- [ ] **Step 3: Run typecheck**

Run: `npm run typecheck`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add src/features/profile/components/ProfileDecorationsCard.tsx src/features/profile/components/ProfileShowcase.tsx
git commit -m "feat: add profile decorations and showcase"
```

---

### Task 5: Streak, Shortcuts, and Privacy

**Files:**
- Create: `src/features/profile/components/StreakBonusCard.tsx`
- Create: `src/features/profile/components/ProfileShortcuts.tsx`
- Create: `src/features/profile/components/ProfilePrivacyCard.tsx`

**Interfaces:**
- `StreakBonusCard({ children }: { children?: ReactNode })`
- `ProfileShortcuts({ onOpenSkills, onOpenSettings }: { onOpenSkills: () => void; onOpenSettings: () => void })`
- `ProfilePrivacyCard({ note, viewLabel, onView }: { note: string; viewLabel: string; onView: () => void })`

- [ ] **Step 1: Implement `StreakBonusCard`**

`Card tone="sunken"` with `AppText variant="eyebrow"` for `t('profile.streak.title')`, `AppText variant="small"` for `t('profile.streak.body')`, and optional children below.

- [ ] **Step 2: Implement `ProfileShortcuts`**

Two side-by-side `Pressable` buttons with `background colors.limeSurface`, `color colors.primary`, `borderRadius radii.md`, `minHeight 44`, focus ring. Left uses `gamepad`, right uses `settings`. Labels `t('profile.shortcuts.skillTree')` and `t('profile.shortcuts.settings')`. Accessibility role button.

- [ ] **Step 3: Implement `ProfilePrivacyCard`**

`Card tone="sunken"` with shield icon, `t('settings.privacy.title')`, `AppText variant="tiny"` note, and a secondary small `Button` with `viewLabel` calling `onView`.

- [ ] **Step 4: Run typecheck**

Run: `npm run typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/profile/components/StreakBonusCard.tsx src/features/profile/components/ProfileShortcuts.tsx src/features/profile/components/ProfilePrivacyCard.tsx
git commit -m "feat: add profile streak and privacy cards"
```

---

### Task 6: Picker Dialog and Web Focus

**Files:**
- Create: `src/features/profile/lib/dialogFocus.ts`
- Test: `src/features/profile/lib/dialogFocus.test.ts`
- Create: `src/features/profile/hooks/useDialogFocus.ts`
- Create: `src/features/profile/components/ProfilePickerDialog.tsx`

**Interfaces:**
- `nextFocusIndex(current: number, length: number, shift: boolean): number`
- `focusableSelector: string`
- `useDialogFocus({ visible, viewKey, openerId, onEscape, contentRef })`
- `PickerView = { kind: 'hub' } | { kind: 'slot'; slot: CosmeticSlot } | { kind: 'achievement'; slot: AchievementSlot }`
- `ProfilePickerDialog({ visible, view, items, cosmetics, busy, error, onClose, onBack, onOpenSlot, onSelect, onOpenStore, openerId })`

- [ ] **Step 1: Write the failing focus index test**

```ts
import { describe, expect, it } from 'vitest';

import { nextFocusIndex } from './dialogFocus';

describe('nextFocusIndex', () => {
  it('moves forward and wraps', () => {
    expect(nextFocusIndex(0, 3, false)).toBe(1);
    expect(nextFocusIndex(2, 3, false)).toBe(0);
  });

  it('moves backward and wraps', () => {
    expect(nextFocusIndex(0, 3, true)).toBe(2);
    expect(nextFocusIndex(1, 3, true)).toBe(0);
  });

  it('handles an empty focus list', () => {
    expect(nextFocusIndex(0, 0, false)).toBe(-1);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run src/features/profile/lib/dialogFocus.test.ts`
Expected: FAIL because `dialogFocus.ts` does not exist.

- [ ] **Step 3: Implement `dialogFocus.ts` and `useDialogFocus.ts`**

`focusableSelector` covers `a[href]`, `button`, `input`, `select`, `textarea`, and `[tabindex]:not([tabindex="-1"])`.

`useDialogFocus` runs only on web:

- Save `document.activeElement` when the dialog becomes visible.
- Focus the first focusable element inside `contentRef` after mount.
- Add a capture-phase `keydown` listener.
- Escape calls `onEscape`.
- Tab and Shift+Tab call `nextFocusIndex` over focusables in the nearest `[aria-modal="true"]` or `[role="dialog"]` ancestor, falling back to `contentRef`.
- On close, focus `document.getElementById(openerId)` or the saved element.
- Re-focus the first focusable when `viewKey` changes.

Do not modify `Dialog.tsx`.

- [ ] **Step 4: Implement `ProfilePickerDialog`**

Use the shared `Dialog` with a `ScrollView` body, `ref={contentRef}` on the body wrapper, and `maxHeight: 380`.

Titles:

- Hub: `t('profile.decorations.all')`
- Slot: `t('profile.picker.choose', { slot: t(`profile.slots.${slot}`) })`
- Achievement: `t('profile.picker.choose', { slot: t('profile.slots.achievement', { slot: Number(slot.slice(-1)) }) })`

Hub rows: all `cosmeticSlots`, each showing `itemLabel` or `notEquipped`, and calling `onOpenSlot(slot)`.

Slot view:

- Back button `t('profile.picker.back')` calling `onBack`.
- Remove button if `cosmetics[slot]` exists: `t('profile.picker.removeCurrent', { slot: t(`profile.slots.${slot}`) })`, calling `onSelect(slot, null)`.
- List `itemsForSlot(items, slot)`.
- Empty list: `t('profile.items.empty', { kind: t(`profile.items.kind.${slotKind(slot)}`) })`. Show `Open Store` only when `slotKind(slot)` is not `title`.
- Row press calls `onSelect(slot, item)`. Equipped row is disabled with an `Equipped` badge.

Achievement view:

- Back button.
- Remove current button if `cosmetics[slot]` exists.
- List `achievementKeys` with `achievementName`.
- `not-earned`: disabled, `notEarned` label.
- `in-other-slot`: disabled, `inSlot` label with the other slot number.
- `equipped`: disabled with `equipped` badge.
- `available`: press calls `onSelect(slot, key)`.

Show `t('profile.picker.saving')` with `accessibilityLiveRegion="polite"` while `busy`. Show the `error` string in an `InlineNotice tone="danger"` above the list.

Footer: secondary `Close` button using `t('common.close')`.

- [ ] **Step 5: Run the tests**

Run: `npx vitest run src/features/profile/lib/dialogFocus.test.ts`
Expected: PASS.

- [ ] **Step 6: Run typecheck**

Run: `npm run typecheck`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add src/features/profile/lib/dialogFocus.ts src/features/profile/lib/dialogFocus.test.ts src/features/profile/hooks/useDialogFocus.ts src/features/profile/components/ProfilePickerDialog.tsx
git commit -m "feat: add profile picker dialog and focus handling"
```

---

### Task 7: Route Wiring and Responsive Composition

**Files:**
- Create: `src/features/profile/hooks/useProfileCollection.ts`
- Modify: `app/(app)/profile.tsx`

**Interfaces:**
- `useProfileCollection()` returns `{ items, rewards, loading, error, reload }`.
- `items: ProfileItem[] | null`, `rewards: RewardSummaryData | null`, `loading: boolean`, `error: boolean`, `reload(signal?: AbortSignal): Promise<void>`.

- [ ] **Step 1: Implement `useProfileCollection`**

Call `get_my_achievements`, then `get_my_profile_items` and `get_my_exp` in parallel, keeping the current abort behavior. On missing data or error, set `error` true and `loading` false. Keep the existing EXP formula:

```ts
exp_into_level: snapshot.total_exp - 50 * level * (level - 1),
exp_for_next_level: 100 * level,
```

- [ ] **Step 2: Rewrite the route**

State: `busy`, `actionError`, `notice`, `photoError`, `dialog` where `dialog` is `{ view: PickerView; openerId: string } | null`.

Data: `useAuth`, `usePublicProfileCard`, `useProfileCollection`, `useResponsive`.

On focus: `reload()` then `refresh()`.

`change(slot, item)`:

- Guard `supabase`, `profile`, and `acting.current`.
- Call `set_my_profile_slot` with `p_slot: slot` and `p_item: item ?? ''`.
- On success: `await refresh()`, close dialog, set success notice `t('profile.feedback.saved')`.
- On failure: keep dialog open and set `actionError` to `t('profile.picker.failed')`.
- Always clear busy and acting.

`changePhoto()`:

- Launch image picker. If canceled, return.
- `uploadAvatar`, then `updateProfile({ avatar_url: path })`, then `refresh()`.
- On success: success notice `t('profile.feedback.photoSaved')`.
- On failure: `photoError` `t('profile.feedback.photoFailed')`.

Composition:

- Header via `PageHeader` with the new eyebrow, title, and description. No action.
- Page notices under the header: success `notice`, `photoError` danger, `cardError` danger with retry.
- Hero: loading card while `cardLoading && !card`, error card with retry when `cardError && !card`, otherwise `ProfileHero`.
- Decorations card with `onOpenSlot={(slot, openerId) => setDialog({ view: { kind: 'slot', slot }, openerId })}` and `onOpenAll`.
- Showcase with `onOpenSlot` for achievement slots.
- Mobile order: hero, decorations, showcase, `StreakBonusCard` with `ProfileShortcuts`, `RewardSummary`, `ProfilePrivacyCard`, `ProfilePosts`.
- Desktop columns: main has hero, showcase, posts; side has decorations, streak card without shortcuts, reward summary, privacy. No shortcuts on desktop.
- `ProfilePrivacyCard` `onView` pushes `/u/${profile.id}`.
- `ProfileShortcuts` pushes `/game` and `/settings`.
- `ProfilePickerDialog` receives the dialog view, items, cosmetics, busy, actionError, and handlers. `onOpenStore` closes the dialog and pushes `/store`.
- Keep `ProfilePosts` unchanged.

- [ ] **Step 3: Run typecheck, lint, and tests**

Run: `npm run typecheck`
Expected: PASS.

Run: `npm run lint`
Expected: PASS.

Run: `npm test`
Expected: PASS.

- [ ] **Step 4: Run the web build**

Run: `npm run build:web`
Expected: PASS and `dist` is produced.

- [ ] **Step 5: Commit**

```bash
git add app/(app)/profile.tsx src/features/profile/hooks/useProfileCollection.ts
git commit -m "feat: rebuild profile screen"
```

---

### Task 8: Fixture Verification and Screenshots

**Files:**
- No committed test files.
- External fixture server and Playwright script under `C:\Users\ANITZA FAHIRA Z\AppData\Local\Temp\opencode\profile-verify`.
- Output images under `screenshots/profile-remake/`.

- [ ] **Step 1: Re-check the streak migration values**

Run:

```powershell
Select-String -Path 'supabase\migrations\20261207090200_b_quest_streak.sql' -Pattern '\(7,50\),\(30,200\),\(100,500\)'
```

Expected: one match at the streak protein bonus insert.

- [ ] **Step 2: Start the fixture Supabase server**

Implement endpoints for auth, profiles, storage, and these RPCs:

- `get_profile_card`
- `get_my_exp`
- `get_my_achievements`
- `get_my_profile_items`
- `set_my_profile_slot`
- `list_feed`

Fixture profile: Indonesian locale, `onboarded_at` set, display name `Nara Putri`, username `nara`, level 12, EXP 772 / 1200, streak 8, tiers Silver / Bronze / Gold. Seed real item codes and achievements. Provide controls for `emptyInventory`, `failEquip`, and `failPhoto`.

- [ ] **Step 3: Build or serve the app with fixture env**

Use the fixture Supabase URL and anon key, serve the app on a local port, and open it with Google Chrome Beta. Do not use another browser.

- [ ] **Step 4: Run the interaction checks**

Use Playwright from the temporary tool directory and launch Chrome Beta by executable path:

- Open `/profile` at 390 px and 1440 px in Indonesian.
- Confirm the hero, decorations, showcase, streak card, reward summary, privacy card, and posts render.
- Open the frame picker, select a different frame, confirm the row and hero ring update, then remove it and confirm `Not equipped`.
- Open a showcase cell, confirm an achievement equipped in another slot is disabled, select an available achievement, confirm the grid updates.
- Set `emptyInventory` and confirm the empty state. Confirm the title picker has no Store CTA.
- Set `failEquip`, attempt equip, confirm the dialog stays open and shows the failure notice.
- Test photo success with a small PNG through the file chooser, then set `failPhoto` and confirm the failure notice.
- Keyboard: focus a row, press Enter, Tab through the dialog, Shift+Tab, press Escape, and assert focus returns to the opener element id.
- Capture Indonesian full-page screenshots at 390 and 1440.

- [ ] **Step 5: Clean generated graphify output**

Remove `src/graphify-out/` if it exists and is untracked. Confirm `git status --short` shows only intended profile, plan, spec, and screenshot files.

- [ ] **Step 6: Run the final checks**

Run: `npm run typecheck`
Expected: PASS.

Run: `npm run lint`
Expected: PASS.

Run: `npm test`
Expected: PASS.

Run: `npm run build:web`
Expected: PASS.

- [ ] **Step 7: Commit the final verification notes and screenshots, if tracked**

Add only intended files. If screenshots are not meant to be tracked, leave them outside the commit but report their paths. Then push:

```bash
git push -u origin feat/b-profile-remake
```

Expected: branch pushed. Record the SHA and branch URL. Do not open a PR, merge, or deploy.
