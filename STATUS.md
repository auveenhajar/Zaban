# Status — 2026-12-25, milestone 0.1

Historical milestone notes. See [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md) for the current implementation and verification baseline.

## Implemented in local preview

- React/TS/Vite/Tailwind responsive learner/admin UI, PWA manifest, icon, service worker app-shell/static asset cache and push receipt/click handler.
- Device chooser walkthrough and local remembered login/installation state.
- 24 seed lessons, fixed levels and preview path, letter/word recognition, typed responses and known alternatives, dictation/device speech, recorded speaking (self-evaluated), Tehrani/standard practice, reading stories and original fictional headline exercises. Seed examples are unreviewed.
- Independent browser-local account state, one-time local invite, suspension toggle, basic owner console, progress data export.
- Real ts-fsrs scheduler per concept and skill, due queue, review, unassisted accuracy, attempt history, XP/gems, activity, basic freeze consumption and purchase, basic badges, goal preferences.
- Glossary-assisted reader and pasted text, saved vocabulary, recall practice; real external news import and contextual AI lookup not implemented.
- Short baseline skill-check exercise set and assessment score storage; not a validated placement test or automatic prerequisite/test-out mechanism.
- Reminder settings and deterministic slot/quiet-hours/suppression helper; NOT actual notification scheduling/delivery.

## Foundational server code (not deployed, not integrated, not validated)

Dedicated Supabase migration with profile/shared content/private user rows, RLS and restricted writes, atomic AI reservation default zero; starter Edge Function for authenticated admin invite/status and own export, hard disabled by default; auth disabled public signup config. Real user redemption, profile bootstrap, deletion, session revocation, sync and authoritative learning transactions need completion. RLS and Edge Function tests against actual Postgres/Supabase are outstanding. Reminder function deliberately returns unavailable.

## Pending, carried forward in product scope

Production authentication and account controls, cross-device progress, server-owned attempt/FSRS/streak transactions, richer adaptive selection and prerequisite graph, robust modality placement and monthly held-out assessment; curriculum generation/400 objectives and native review; actual OpenAI structured generation/flexible grading/explanations/tutor/audio synthesis/caching/transcription; validated speech and iPhone mic; real contextual lookup/news integration and comprehension; full admin content generation/editor/review/audio/analytics/logs/limits UI; actual subscriptions/VAPID/cron, retries and delivery recheck, iOS/Android tests; secure offline mutation sync, server budget reconciliation and rate limiting, audit/exports/deletion, backup restore, security tests. No external infrastructure created.

## Tests

- npm test: 8 engine tests passed.
- npm run build: TypeScript and Vite production build passed.
- Playwright test suite authored; browser execution status below.
- The initial missing-browser issue was resolved with a temporary Chromium installation; desktop and narrow-mobile screenshots inspected.
- Playwright: 3 tests passed (walkthrough/attempt persistence/account separation, local one-use invitation, 390px mobile reader/vocabulary).
- PGlite PostgreSQL test: 5 passed, with simulated Supabase auth roles and claims; actual migration compiled, cross-account read and insert denied, self promotion and browser budget/progress writes denied, suspended reads blocked, budget zero/limit enforced. This is NOT live Supabase authentication or full production security validation.
- Versioned SQL seed file contains the same draft curriculum for eventual server-side review/publication; the SQL migration and draft seed are not applied to a remote project.

## Live development infrastructure — 2026-12-25

- Dedicated Supabase project Zaban verified healthy (US West); foundation migration applied once and draft seed loaded.
- Verified 20/20 public tables with RLS enabled; 8 levels, 24 unpublished lessons and 147 draft exercises; 0 learner profiles; global AI budget 0 cents.
- Explicit grants; role/status helpers moved to non-exposed zaban_private schema, budget function uses invoker privileges, foreign-key/index coverage added. Local 13 tests and build passed after these changes.
- Security advisor: 3 intentional server-only tables with RLS and no client policies (ai_limits, audit_logs, invitations); two warnings refer to the pre-existing Supabase RLS auto-enable event-trigger function, not a Zaban RPC. No real user accounts, session auth tests, frontend adapter, or edge functions deployed. No AI expenses.
- Hosted Auth signup settings and invitation redirect URLs must be configured separately; local config does not change hosted project. Do not publish the local preview as a real learner app.

## Milestone 0.2 — automatic daily learning, cloud foundation

This section supersedes earlier contradictory milestone status.

- Local preview: 28 seed lessons / 163 draft exercises; placement expanded to 20 prompts (including receptive listening and separate self-rated speaking, not a validated proficiency instrument). One button starts placement, resumes exactly, or selects a personalized session. Due FSRS, mistakes, newly saved vocabulary, distinct skill estimates, review/maintenance and new content are interleaved automatically; optional manual navigation remains. Seed exhaustion still yields review; new AI exercises are NOT generated yet.
- Added server-owned session transition module, service-only private state writes and owner bootstrap, authenticated Edge API and opt-in cloud frontend. Cloud sources build, but hosted auth, Edge, signup restrictions, real invitations, cross-device session integration and actual device/audio behavior have not been validated end-to-end. Edge function not deployed; no public Pages rollout. Cloud feature parity with preview remains incomplete.
- Dev Supabase: additive migration applied and 28/163 draft seed verified; 22/22 public tables RLS enabled; authenticated role cannot update learner_state or execute owner claim; one pending owner email privately reserved; zero real profiles. Global AI budget still zero; no paid calls.
- Local tests: 28 passed (8 engine, 8 planner, 5 server session, 7 PGlite migration/security), TypeScript/Vite build passed, 3 Playwright desktop/mobile preview tests passed. SQL security tests use synthetic roles/users; not live Auth tests.
- Pending: hosted invitation and password setup, deployment authorization, open signup restriction & redirect verification, complete cloud integrations, reliable audio/AI grading/generation and budget reconciliation, push delivery, comprehensive admin, longitudinal metrics and security/backup validation. No secrets or personal owner email committed.

## Private beta rollout — 2026-12-25

- Owner authorized private beta deployment, not paid AI use. Cloud-only Pages workflow configured with the project's public/publishable key (not a privileged key) and URL; manual deployment requires GitHub Pages source setup. No preview accounts on a cloud build.
- Cloud onboarding now includes the device walkthrough, PWA service worker registration, and a password setup screen for invitation/recovery redirects. These are not yet validated with real Auth redirects.
- Supabase Edge Function zaban-api deployed v1 with JWT verification and the default disabled server gate; deployment metadata reports ACTIVE but API access is intentionally not enabled until hosted Auth configuration is secured.
- Live database verification: 22/22 RLS tables, no real Auth accounts or profiles, one private pending owner, zero global AI budget; browser cannot mutate authoritative state or claim owner. Previous CI passed; 28 local tests, build and 3 preview browser tests passed after rollout changes.
- Remaining: hosted Auth disable signup/anonymous signup and configure exact redirects, set server enable secret, configure Pages source/run cloud workflow, provision verified owner, test actual owner and synthetic learner login/invite/resume/isolation. No live frontend or sign-in verified yet.

## Daily Reminders UI polish

- Cloud Profile: the time field fits inside the card, with a more compact heading and enabled status. The inline iPhone installation note was removed.
- Verification: 39 unit/SQL tests, production build, and 3 Playwright preview tests passed. Both cloud reminder states were checked at 320px and 390px in WebKit with mocked cloud and push responses.

## Daily Reminders scheduling update — 2026-12-26

- One configurable reminder time, limited to 11:29 PM or earlier. The sender schedules an automatic midpoint and an 11:30 PM last call for subscribed devices, and suppresses all three once the daily goal is met.
- 43 unit/SQL tests, 3 Playwright preview tests, mobile WebKit UI checks with mocked cloud/push responses, the production build, and both Edge Function typechecks passed. Both functions and the Pages update are live; the scheduled sender returned HTTP 200. Physical-device delivery was not tested in this rollout.

## Read Persian and Profile update — 2026-12-26

- Cloud: single-border reading cards, joined Persian placement wordmark, updated Your Profile with five expandable sections, and animated streak-freeze inventory.
- Daily passages advance on the learner's local date. The owner approved daily AI generation within Zaban's existing $5/month app-wide budget, and it is enabled. The first eligible Explore visit triggers generation for all three levels. Built-in readings rotate when there is no generated set.
- 46 unit/SQL tests, 3 preview browser tests, mobile WebKit checks with mocked cloud data, production build, and API typecheck passed.

## Account recovery and mobile layout — 2026-12-26

- Supabase email password recovery is available from Sign In and Account Settings. Hosted Auth has the exact live redirect URL; WebKit exercised valid and expired recovery links against a mocked Auth API.
- Fixed the expanded reader background and spacing above mobile navigation. Profile Sign Out is full-width, and Save Name becomes active only for a changed Persian name.

## Owner-only learner management — 2026-12-26

- Account Settings has one Reset Password button. Manage Learners has collapsible invitations and displays learners, streaks, monthly OpenAI usage, and account access controls.
- Access is restricted to the claimed owner in both the API and database. Usage shows per-model token counts for new requests, with shared and historical usage labeled separately. Reservations are estimates; actual invoice reconciliation is not implemented.
- Exercise generation was removed; existing saved exercises, daily readings, and vocabulary lookup remain available.

## Invitation confirmation and month picker — 2026-12-26

- Add Learners now names the recipient on success and explains that the owner shares the invitation link manually. The Learners month picker fits inside the card. Both changes were checked in mobile WebKit at 320px and 390px with mocked cloud data.

## Learner reactivation — 2026-12-26

- Active and Disabled accounts appear in separate groups. Disabled starts collapsed, and the owner appears in Active without a disable action.
- Reactivated accounts can share a setup link: a replacement invitation for pending accounts or the app sign-in/install link for confirmed accounts. Mobile WebKit and mocked Edge checks verified both paths.

## Practice runner and adaptive feedback — 2026-12-26

- Listening, speaking and meaning-based typed responses have server-side OpenAI paths behind a separate spend gate. Device preview remains local. The progress header stays visible on scroll, with separate LTR/RTL rendering for answer examples and choices.
- Mobile WebKit and Chromium verified the installed-app flow, audio playback/replay, recording upload, grading and a budget failure with mocks. Paid model output, native-speaker voice quality, and installed-device recording remain unverified. See `PROJECT_STATUS.md` for rollout status.

## Editable AI limits and Persian names — 2026-12-26

- The owner can edit monthly AI limits on the roster. Active learner actions are full-width.
- Cloud profiles without a saved Persian name get a one-time, app-budgeted transliteration from the display name. Manual edits and cleared names are preserved, and the input has no placeholder.
- 42 unit/SQL tests, 3 browser tests, mobile WebKit and mocked Edge checks, the production build, and Deno typechecks passed.
