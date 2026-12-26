# Zaban agent handoff

Zaban is a mobile-first, adaptive Persian learning PWA for beginners and heritage speakers. React, TypeScript, Vite and Tailwind provide the UI; `ts-fsrs` schedules recall; Supabase provides hosted Auth, Postgres and Deno Edge Functions. GitHub Pages serves the cloud build.

## Session workflow

- Start with [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md), `git status --short --branch`, and recent commits. Read only the files relevant to the task; use `PRODUCT_SPEC.md`, `ARCHITECTURE.md`, `CURRICULUM.md`, `DATABASE.md`, `AI_INTEGRATION.md` or `BETA_RUNBOOK.md` for specific questions. Prefer current code and verified results when older docs disagree.
- Preserve existing behavior and user changes. Fix issues at the appropriate shared layer, follow surrounding TypeScript and Prettier conventions, and keep changes scoped to the request.
- After significant changes, refresh the current snapshot in `DEVELOPMENT_STATUS.md` and record milestone/rollout details in `PROJECT_STATUS.md`. Report checks actually run and distinguish local, mocked, and hosted verification.

## Hard rules

- Preserve invitation-only access, a single Start/Continue action with exact resume, FSRS per concept × modality, and support for conversational Tehrani and standard written Persian. Recognition and production are distinct; transcript feedback does not measure pronunciation.
- Never make paid OpenAI calls or enable a live server or AI gate without explicit owner approval. Leave existing production gates as configured unless a change is approved.
- Never embed secrets. No privileged/service-role or OpenAI keys in frontend or `VITE_*` (see `.env.example`). Server secrets live only in Supabase Edge Function secrets.
- Do not use OHSU research infrastructure.

## Standing authorization

Commit and push completed Zaban changes to GitHub, including documentation-only changes. The owner granted **standing, ongoing permission** (reconfirmed 2026-12-26) to deploy requested Zaban changes without asking each time:

- commit and push to `main` (the repo is public — never push secrets);
- deploy the `zaban-api` Edge Function: `supabase functions deploy zaban-api --project-ref fgqbwgjnobwxeuijjqkd --yes`;
- deploy the `reminders` Edge Function: `supabase functions deploy reminders --project-ref fgqbwgjnobwxeuijjqkd --yes`;
- trigger the Pages deploy: `gh workflow run pages.yml --ref main` then `gh run watch` (the `gh` CLI is authenticated).

Always run `npm run format`, `npm test`, and `npm run build` before pushing, and keep CI green. Still surface (and get a yes for) anything that spends money, is destructive/irreversible (dropping data, rotating secrets), or touches a project other than Zaban. Never expose credentials.

## Environment

- Node 22+ (CI uses 22). Run `npm ci` first — dependencies are not committed.
- Supabase project ref `fgqbwgjnobwxeuijjqkd` (Zaban, us-west-2). Read-only SQL on the linked project: `supabase db query --remote --read-only "…"`. Last confirmed hosted state: `zaban-api` active with `ZABAN_SERVER_ENABLED=true`, public signup and anonymous Auth disabled. Never touch the separate `FratctureScore-Research` project.
- GitHub Pages is live at `https://auveenhajar.github.io/Zaban/` serving a cloud-mode build; the deploy workflow uses `workflow_dispatch`. The repo is public — never commit `.env`, service-role/OpenAI keys, or the owner email.

## Commands

- `npm run dev` — Vite dev server (host 0.0.0.0).
- `npm test` — `vitest run tests` (unit + engine/planner/session + PGlite SQL security tests). Run this and `npm run build` after changes.
- `npm run build` — `tsc -b && vite build` (typecheck + production build).
- `npm run test:e2e` — Playwright; needs Chromium (`npx playwright install chromium`). Serves on 127.0.0.1:4173. If a Chromium already exists, set `CHROMIUM_PATH` to its path.
- `npm run format` / `npm run format:check` — Prettier (config in `.prettierrc.json`). Format before committing.
- CI (`.github/workflows/ci.yml`) checks formatting, unused TypeScript locals/parameters, and generated files, then runs unit/SQL tests, the build, Edge typechecks and Playwright. Run Playwright for UI changes and typecheck both Edge Functions for server changes: `deno check --node-modules-dir=none --no-lock supabase/functions/{zaban-api,reminders}/index.ts`.

## Source-of-truth and codegen

- Domain logic lives in `src/`: `engine.ts` (grading, FSRS and progress), `planner.ts` (adaptive practice), `session.ts` (state transitions), `content.ts` and `mini-lessons.ts` (curriculum), `generate.ts` (pure AI prompt/schema helpers), and `practice-audio.ts` (audio format).
- UI entry points are `src/{App,CloudApp,Runner,Onboarding}.tsx`, with focused cloud screens in `src/{ManageLearners,PasswordResetRequest}.tsx` and shared UI in `src/ui.tsx`. `src/main.tsx` picks the root by mode; `src/cloud.ts` and `src/local.ts` are the two data adapters.
- After changing a shared module, run `node scripts/generate-edge-shared.mjs` to regenerate the Deno copies in `supabase/functions/_shared/`. Do not hand-edit those copies.
- `node scripts/generate-seed.mjs` generates `supabase/seed.sql` from `src/content.ts`. Seed content is draft/unpublished and requires native-speaker review.
- `npm run check:generated` verifies both generated outputs without rewriting files.

## Modes

- Preview (default): `VITE_ZABAN_MODE=preview`, localStorage accounts/progress, no real auth.
- Cloud: `VITE_ZABAN_MODE=cloud` + `VITE_SUPABASE_URL` + `VITE_SUPABASE_PUBLISHABLE_KEY`. Missing config fails closed (`src/cloud.ts`); never fall back to preview on failed Auth. `public/sw.js` handles app-shell caching and push receipt.

## Database and security tests

- Use additive migrations in `supabase/migrations/` and preserve RLS and restricted grants. The authenticated `zaban-api` enforces confirmed email, active account and claimed-owner checks where applicable. `reminders` is a scheduled Edge Function using Web Push/VAPID.
- Cloud progress lives in `learner_state`; the API validates exercise order, grades and deduplicates attempts, then saves via revision compare-and-swap. Browser writes and browser owner claiming are denied. Keep AI server-only, schema-validated, budget-reserved and fail-closed.
- `tests/security.test.ts` applies the real SQL migrations in PGlite with simulated Auth roles/claims; hosted validation is separate. Browser tests live in `e2e/`.
- Hosted Auth settings and redirects are configured separately from project SQL (`BETA_RUNBOOK.md`).
