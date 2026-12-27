# Plately

Plately is a collaborative meal planner for families. Plan meals by day, week, or month,
keep a shared grocery list, and pull nutrition data for any dish. Changes sync in real time
across everyone in the household, and the app installs as a PWA with cached views and an offline fallback.

Live: https://mealplanners.vercel.app

## Features

- Day, week, and month planning views
- Real-time sync so every family member sees updates instantly (Firestore snapshots)
- Family workspaces with an invite/join onboarding flow
- Shared shopping checklist, copyable list, and ingredient imports from a day, week, or month
- Optional nutrition lookup while editing recipes (USDA FoodData Central, with a Google Gemini fallback)
- Installable PWA with cached views and a reconnect prompt for edits
- Light and dark themes
- Completion tracking for planned meals

## Tech stack

- Framework: Next.js 16 (App Router), React 19, TypeScript
- Styling: Tailwind CSS, Radix UI primitives, Framer Motion
- State: Zustand (with persistence)
- Auth & data: Firebase Authentication and Cloud Firestore
- Nutrition/AI: USDA FoodData Central and Google Gemini, called from a Next.js Route Handler (`/api/nutrition`) so keys stay on the server
- PWA: `@ducanh2912/next-pwa`
- Testing: Vitest, Testing Library, jsdom
- Tooling: ESLint, Prettier, Husky, lint-staged

## How it works

The front end talks directly to Firebase. Authentication and family membership are handled by
Firebase Auth; meal plans, grocery items, and family data live in Firestore, and the UI
subscribes to Firestore snapshots so an edit from one member shows up immediately for the rest.
Nutrition enrichment is handled by `app/api/nutrition`. The browser posts a meal name
to that Route Handler; the server queries USDA FoodData Central and may ask Gemini to
interpret the result. USDA and Gemini keys never ship to the client.

## Getting started

Prerequisites: Node.js 20+, a Firebase project, and (optionally) USDA and Gemini API keys.

```bash
git clone https://github.com/HarishKarthickS/Plately.git
cd Plately
npm install
cp .env.local.example .env.local   # fill in the values below
npm run dev
```

Open http://localhost:3000.

## Environment variables

Set these in `.env.local`:

```env
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=
USDA_API_KEY=                  # https://fdc.nal.usda.gov — server only
GEMINI_API_KEY=                # https://ai.google.dev — server only
```

## Scripts

- `npm run dev` — start the dev server
- `npm run build` / `npm run start` — production build and serve
- `npm run test` / `npm run test:coverage` — run tests
- `npm run lint` / `npm run format` — lint and format
- `npm run verify` — lint, format check, and coverage (run before pushing)

## Testing and quality

Unit and component tests run on Vitest with Testing Library. Husky runs lint-staged on commit,
and `npm run verify` runs lint, formatting checks, and a fresh coverage report before a push.
Use the generated coverage output for the current results.

## Project structure

```
app/                 App Router routes (thin pages)
app/api/nutrition    USDA + Gemini Route Handler
features/plan        Day plans and meal library hooks
features/grocery     Shared list
features/family      Auth store + kitchen onboarding
features/nutrition   Server enrichment + client search helper
features/kitchen     Cookbook chrome (ribbon, dock, chapter nav)
components/          Shared UI, landing, auth
lib/                 Firebase, auth guard, utils
types/               Shared TypeScript types
```

## Deployment

Deployed on Vercel. Set the same environment variables in the Vercel project settings; the
Firebase project handles data and auth across environments.

The checked-in rules now scope household data to members. Separate minimal invitation
documents support joining without reading private household metadata first. Eight local
emulator scenarios cover creation, joining, invite revocation, private reads and tampering.
**Deploy the application and rules together**, following [the access release guide](docs/household-access-release.md).
Existing correctly modeled members retain access; owners must create fresh invitation
codes from Settings before new members join. No production rules or household records
are automatically changed by a frontend deployment. Use an isolated staging project
until the deployed rules and two-account workflow are verified.

The build generates the PWA worker files in `public/`. Serve them from the same
build that generated the application assets.

Run `npm run test:rules` with Java 25+ for the local demo emulator. The emulator uses no
production Firebase credentials. Runtime dependencies were patched with compatible
framework/transport updates; run `npm audit --omit=dev` before release and review any
remaining build-tool advisories separately from runtime exposure.

## License

MIT
