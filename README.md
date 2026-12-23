# GymApp

GymApp is a universal fitness app for training logs, nutrition, strength rank,
levels, streaks, friends, and light gamification. It is a non-commercial
open-source project built with Expo (React Native + TypeScript), Supabase, and a
dark-first design system. Web is the primary target; Android and iOS run from the
same codebase.

The app supports Indonesian (`id`) and English (`en`) from day one.

> This repository contains **Fase 0 (foundation)** plus Dev A training logging and
> the food catalog. Training supports session and set editing with offline-safe
> drafts, a 120-exercise catalog with bilingual guides and ExerciseDB demo GIFs,
> plus cardio logs. The nutrition page searches USDA staples, Indonesian recipe
> samples, and Open Food Facts products, includes a FatSecret source ready for
> API-synced foods, and lets users add their own foods; the diary, social, rank,
> game, and store are still navigable placeholders.

## Stack

- **App:** Expo SDK 58, React Native 0.88, Expo Router, TypeScript (strict)
- **Backend:** Supabase (Postgres, Auth, Storage, Row Level Security)
- **UI:** custom design system on React Native primitives + `lucide-react-native`
- **Fonts:** Archivo
- **i18n:** in-house provider with locale persistence and key-parity tests
- **Tests:** Vitest (app) and pgTAP (database)
- **Hosting:** Cloudflare Pages (static web export), auto-deploy from `main`
- **License:** PolyForm Noncommercial 1.0.0

## Requirements

- Node.js **22.13.0 or newer** (see `engines` in `package.json`)
- Docker Desktop (for the local Supabase stack)
- A GitHub account for contributions

## Getting started

```bash
npm install
cp .env.example .env.local
```

Start the local database, then copy the local anon key into `.env.local`:

```bash
npm run db:start
npm run db:reset          # applies migrations and seed data
npx supabase status       # shows API URL and anon key
```

Run the app on web:

```bash
npm run web
```

The web app is served at `http://localhost:8081`.

### Seed accounts (local only)

| Email                | Username | Password     | Locale |
| -------------------- | -------- | ------------ | ------ |
| `dev-a@gymapp.local` | `dev_a`  | `GymApp123!` | `id`   |
| `dev-b@gymapp.local` | `dev_b`  | `GymApp123!` | `en`   |

These accounts and their sample events exist only after `supabase db reset`.

## Environment variables

Only the public Supabase URL and anon key are used by the app. Service keys and
API secrets must never be committed or exposed through `EXPO_PUBLIC_*`.

| Variable                        | Scope      | Purpose                           |
| ------------------------------- | ---------- | --------------------------------- |
| `EXPO_PUBLIC_SUPABASE_URL`      | app / CI   | Supabase project URL              |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | app / CI   | Public anon key                   |
| `EXPO_PUBLIC_SUPPORT_EMAIL`     | app        | Support contact shown in feed     |
| `FATSECRET_CLIENT_ID`           | import CLI | FatSecret OAuth 2.0 client ID     |
| `FATSECRET_CLIENT_SECRET`       | import CLI | FatSecret OAuth 2.0 client secret |

The app builds and renders an "Supabase not configured" notice without these
variables, so CI can validate the web bundle with placeholders. The FatSecret
variables are only read by `npm run foods:fatsecret`; add the machine's public IP
to the FatSecret application key settings before running it.

## Scripts

| Command                       | Description                                     |
| ----------------------------- | ----------------------------------------------- |
| `npm run web`                 | Start Expo for web                              |
| `npm run android`             | Start Expo for Android                          |
| `npm run ios`                 | Start Expo for iOS                              |
| `npm run lint`                | ESLint via `expo lint`                          |
| `npm run typecheck`           | TypeScript without emit                         |
| `npm test`                    | Vitest unit tests (i18n parity, helpers)        |
| `npm run build:web`           | Static web export to `dist/`                    |
| `npm run db:start`            | Start local Supabase                            |
| `npm run db:stop`             | Stop local Supabase                             |
| `npm run db:reset`            | Reset DB, re-run migrations and seed            |
| `npm run db:test`             | Run pgTAP database tests                        |
| `npm run db:types`            | Regenerate TypeScript types from local Supabase |
| `npm run foods:openfoodfacts` | Fetch Open Food Facts snapshot for curation     |
| `npm run foods:fatsecret`     | Fetch FatSecret snapshot for curation           |

Both food import commands write a local JSON snapshot (default
`openfoodfacts-export.json` / `fatsecret-export.json`, override with `--out`);
curated rows are then added to a new migration rather than applied at runtime.

## Project structure

```
app/                     Expo Router routes
  _layout.tsx            providers, fonts, auth gating
  (auth)/                welcome, sign-in, sign-up, password reset
  onboarding.tsx         4-step onboarding + consent
  (app)/                 authenticated feature screens + AppShell
  legal/                 privacy and terms
src/
  shared/                auth, i18n, supabase, theme, UI kit, nav
  features/              per-feature components/hooks/i18n
  contracts/             event and profile contracts shared with Dev B
supabase/
  migrations/            schema, functions, storage policies
  tests/                 pgTAP tests
  seed.sql               local seed accounts and example events
design-system/gymapp/    MASTER.md design reference
```

## Foundation contracts

Dev A and Dev B share a small contract surface so feature work can proceed in
parallel:

- `activity_events` types: `workout.saved`, `cardio.saved`, `food_day.updated`,
  `weight.logged` (see `src/contracts/activity-events.ts`).
- `public_profile_cards` view plus `ProfileCard`, `RewardSummary`, and the
  `/u/[id]` route.
- Stubs for `is_friend`, `is_blocked`, and `FriendActions` that return `false`
  until the social module fills them in.

`weight.logged` is written by a database trigger on `body_weights`, so clients
never write activity events directly. Workout sessions and sets are read-only for
clients and saved through `save_workout_session` / `delete_workout_session`, which
write `workout.saved` and `workout.deleted` in the same transaction. Cardio logs
follow the same pattern with `save_cardio_log` / `delete_cardio_log`. Exercise
catalog rows and demo GIFs come from ExerciseDB by AscendAPI (free /
non-commercial, attribution required). Food catalog rows are seeded by migration,
exposed through `search_foods` / `search_foods_filtered`, and custom foods are
created or removed with `create_custom_food` / `delete_custom_food`; catalog rows
carry USDA FoodData Central (CC0), Purwanto et al. (CC BY 4.0), Open Food Facts
(ODbL), or FatSecret Platform API attribution as applicable.

## Contributing

- Branch from `develop`; open pull requests into `develop`.
- Fill in the pull request template and keep `id.json` / `en.json` in parity.
- CI runs lint, typecheck, unit tests, the web build, `supabase db reset`, and
  database tests.

## Deployment

Pushes to `main` build the static web bundle and deploy it to Cloudflare Pages
via `.github/workflows/deploy-web.yml`. Configure these repository secrets:

- `CLOUDFLARE_API_TOKEN`
- `CLOUDFLARE_ACCOUNT_ID`
- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_ANON_KEY`

## License

PolyForm Noncommercial 1.0.0. See [LICENSE](./LICENSE).
