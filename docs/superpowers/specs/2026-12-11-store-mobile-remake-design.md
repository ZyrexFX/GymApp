# Store mobile remake

## Intent
Remake Dev B's Store screen to match the approved mobile-first Figma mockup. Keep existing store rules and transaction behavior intact; prepare the work for Dev A to review on a separate branch.

## Approaches
- **Polish current layout:** smallest diff, but cannot reliably match the new Figma structure.
- **Replace Store presentation in place (chosen):** follow the mobile Figma frame while reusing the current data, handlers, shared UI, and installed icons. Best match with least functional risk.

## Scope and constraints
- Work only on `app/(app)/store.tsx` and narrowly necessary Store-local presentation files/tests. No global tokens, shared contracts, navigation, or Dev A screens.
- Reference: Figma mobile `EN 06 · Store` (`node-id=3-3506`) plus the same file's Web `EN 06 · Store` (`node-id=17-1028`) and Web `ID 06 · Store` (`node-id=17-993`). Mobile-first means 360-390 px first, then tablet and desktop 1280-1440 px adapt the grid, content width, and hierarchy rather than merely enlarging the mobile stack.
- Use the Indonesian mobile copy and Web ID frame for copy/layout validation.
- Preserve existing offers, purchase confirmation/transaction handling, Reroll, inventory/equip or activation, EXP Boost, loading/error/retry behavior, and current data contract.
- No new wishlist behavior: the current Store model has no wishlist, so the Figma wishlist strip and Edit control are omitted and reported as a product proposal. Do not invent the feature without an existing contract.
- Reuse existing assets/icons; no generated or new icon assets. Do not change game economy, SQL, shared contracts, or unrelated features.
- Branch `feat/b-store-mobile-remake`, based on `origin/develop` at `482d9fc`. Push this branch only; no PR, merge, or deployment.

## Verification
Run the relevant tests and project checks; inspect mobile renders at 360 and 390 px and desktop renders at 1280 and 1440 px in Indonesian and English. Confirm purchase, Reroll, and activation feedback still run through the existing handlers, and report any backend-dependent behavior that could not be exercised locally.
