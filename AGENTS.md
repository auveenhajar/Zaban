# Zaban agent handoff

Persian language-learning PWA. Local preview is a synthetic browser-only sandbox; the Supabase cloud adapter is a separate, explicitly opt-in path.

Start by reading **PROJECT_STATUS.md** (verified current state, live environment, decisions) and **DEV_ROADMAP.md** (prioritized backlog). Then PRODUCT_SPEC.md, ARCHITECTURE.md, CURRICULUM.md, DATABASE.md, AI_INTEGRATION.md, ROADMAP.md and STATUS.md. **Update PROJECT_STATUS.md after every significant milestone** so the next agent can resume. STATUS.md has drifted from reality in places; trust PROJECT_STATUS.md and verified commands.

## Hard rules

- Preserve: invitation-only access, modality-specific recall, Tehrani + standard register, fast exercise flow.
- Deploy requested Zaban changes under the standing authorization below. Never make paid OpenAI calls without explicit owner approval. No live server enable.
- Never embed secrets. No privileged/service-role or OpenAI keys in frontend or `VITE_*` (see `.env.example`). Server secrets live only in Supabase Edge Function secrets.
- Do not use OHSU research infrastructure.
- Mark demo vs verified production clearly in docs; update STATUS.md honestly with real test/build results.

## Standing authorization

The owner granted **standing, ongoing permission** (reconfirmed 2026-12-26) to automatically deploy requested Zaban changes **without asking each time**:

- commit and push to `main` (the repo is public — never push secrets);
- deploy the `zaban-api` Edge Function: `supabase functions deploy zaban-api --project-ref fgqbwgjnobwxeuijjqkd --yes`;
- deploy the `reminders` Edge Function: `supabase functions deploy reminders --project-ref fgqbwgjnobwxeuijjqkd --yes`;
- trigger the Pages deploy: `gh workflow run pages.yml --ref main` then `gh run watch` (the `gh` CLI is authenticated).

Always run `npm run format`, `npm test`, and `npm run build` before pushing, and keep CI green. Still surface (and get a yes for) anything that spends money, is destructive/irreversible (dropping data, rotating secrets), or touches a project other than Zaban. Never expose credentials.

## Environment (verified)

- Node 22+ (CI uses 22). Run `npm ci` first — dependencies are not committed.
- Supabase project ref `fgqbwgjnobwxeuijjqkd` (Zaban, us-west-2); CLI is authenticated and the repo is linked. Read-only SQL: `supabase db query --remote --read-only "…"`. The `zaban-api` Edge Function is deployed (ACTIVE) with `ZABAN_SERVER_ENABLED=true`; hosted Auth has signup/anonymous disabled. Never touch the separate `FratctureScore-Research` project.
- GitHub Pages is live at `https://auveenhajar.github.io/Zaban/` serving a cloud-mode build; the deploy workflow uses `workflow_dispatch`. The repo is public — never commit `.env`, service-role/OpenAI keys, or the owner email.

## Commands

- `npm run dev` — Vite dev server (host 0.0.0.0).
- `npm test` — `vitest run tests` (unit + engine/planner/session + PGlite SQL security tests). Run this and `npm run build` after changes.
- `npm run build` — `tsc -b && vite build` (typecheck + production build).
- `npm run test:e2e` — Playwright; needs Chromium (`npx playwright install chromium`). Serves on 127.0.0.1:4173. If a Chromium already exists, set `CHROMIUM_PATH` to its path.
- `npm run format` / `npm run format:check` — Prettier (config in `.prettierrc.json`). Format before committing.
- CI (`.github/workflows/ci.yml`) runs exactly: `npm ci` -> `npm test` -> `npm run build` -> Playwright.

## Source-of-truth and codegen

- Domain logic lives in `src/{engine,content,planner,session,generate}.ts` (TS + ts-fsrs). These are the single source of truth. `generate.ts` is pure (no network) and holds AI prompt/schema/validation logic.
- UI lives in `src/{App,CloudApp,Runner,Onboarding}.tsx` (preview app, cloud app, exercise runner, setup/sign-in) with shared helpers in `src/ui.tsx`; `src/main.tsx` only picks the root by mode. `src/cloud.ts` / `src/local.ts` are the two data adapters.
- `node scripts/generate-edge-shared.mjs` copies those files to `supabase/functions/_shared/`, rewriting ts-fsrs imports to `npm:ts-fsrs@<version>` and relative imports to `.ts` for Deno. Regenerate after any domain change; do not hand-edit `_shared`. Verify with `deno check supabase/functions/zaban-api/index.ts`.
- `node scripts/generate-seed.mjs` generates `supabase/seed.sql` from `src/content.ts`. Seed content is draft/unpublished and requires native-speaker review.

## Modes

- Preview (default): `VITE_ZABAN_MODE=preview`, localStorage accounts/progress, no real auth.
- Cloud: `VITE_ZABAN_MODE=cloud` + `VITE_SUPABASE_URL` + `VITE_SUPABASE_PUBLISHABLE_KEY`. Missing config fails closed (`src/cloud.ts`); never fall back to local mode on failed auth. Cloud feature parity with preview is incomplete — check STATUS.

## Database and security tests

- Migrations: `supabase/migrations/` (applied additively); Edge functions in `supabase/functions/` (`zaban-api`, `reminders`, `_shared`).
- `tests/security.test.ts` loads the real migrations into PGlite with simulated Supabase auth roles/claims. It is NOT live Supabase validation.
- Server is authoritative: browser writes to learner state and owner claiming are denied at the DB level; writes use optimistic revision compare-and-swap. Do not make client-written state authoritative.
- Hosted Auth settings and redirects are configured separately from project SQL (`BETA_RUNBOOK.md`).
