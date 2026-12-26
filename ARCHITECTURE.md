# Architecture

## Runtime modes

- **Preview:** `App` loads synthetic accounts and progress through `src/local.ts`. All practice and grading run in the browser. No hosted credentials are needed.
- **Cloud:** `CloudApp` uses the Supabase client in `src/cloud.ts` for Auth and calls the `zaban-api` Edge Function for learner and owner actions. Missing configuration or Auth failures never fall back to preview. GitHub Pages builds this mode explicitly.
- **Shared UI:** `Runner` renders the exercises in both modes. `Onboarding` handles installation; `ManageLearners` and `PasswordResetRequest` own their cloud screens. The service worker caches the app shell and receives Web Push. Cloud practice requires a connection to save progress.

## Practice and progress

`src/content.ts` defines draft exercises and stable IDs. `planner.ts` chooses placement, resumes a pending practice session, or builds a daily plan from FSRS, recent mistakes, saved words and skill estimates. `engine.ts` owns progress, review and streak rules. FSRS tracks each concept and modality independently.

`session.ts` validates active sessions, cursor order and attempt IDs. In cloud mode the Edge Function verifies Auth and account status, computes the transition, and persists it with a revision compare-and-swap. The browser cannot write `learner_state` or claim the owner. See [database details](DATABASE.md).

The browser and Edge share the pure TypeScript modules. `scripts/generate-edge-shared.mjs` produces Deno-compatible copies in `supabase/functions/_shared/`; `scripts/generate-seed.mjs` derives the draft SQL seed. `npm run check:generated` detects drift.

## Hosted services

- `zaban-api` serves authenticated practice, account and owner commands. Provider requests are server-only and budget-gated. See [AI integration](AI_INTEGRATION.md).
- `reminders` is invoked by the hosted cron, checks learner-local time and daily progress, claims each device/day/slot, and sends VAPID Web Push. Subscription setup is per device.
- Hosted Auth settings, Edge deployment and the Pages workflow are covered in the [deployment runbook](BETA_RUNBOOK.md). See [development status](DEVELOPMENT_STATUS.md) for verification boundaries and gaps.
