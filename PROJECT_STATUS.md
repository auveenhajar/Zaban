# Zaban project status

Last verified: 2026-12-26. Owner: auveenhajar. Supabase project: `fgqbwgjnobwxeuijjqkd` (Zaban, us-west-2).
Start with [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md) for the current snapshot and backlog. This file records milestone and rollout evidence; update it after significant milestones. Older milestone snapshots below are historical.

Legend: **[verified]** = reproduced/observed this session · **[reported]** = stated in prior docs, not independently re-verified · **[gap]** = known missing/broken.

## Persian logo (2026-12-26)

- Replaced the Latin Z with a hand-drawn Persian ز in ivory and gold on deep green. The shared SVG supplies the in-app mark, startup and install artwork; its raster exports are used by the PWA manifest, Apple touch icon and notifications. Renamed the icon assets and refreshed the service-worker cache so the web app fetches the new artwork.
- All 59 unit/PGlite tests, six preview browser tests and the production build passed. A built-app browser check verified the install and navigation logos and confirmed that the service worker caches the new manifest icons.
- Pages run `52022708754` published `85966a5`. The live site serves the new SVG and both PNGs and references them from the page and manifest. Icon replacement on existing physical-device installations was not verified.

## Listening playback, feedback and startup (2026-12-26)

- Correct listening choices rotate between positions and stay in place on resume. The ear uses the native media player and is gray while loading or playing, then returns to green. Cached replay keeps the existing budget behavior. Physical iPhone playback is still unverified.
- The AI grader returns a reason; Zaban renders a complete English sentence for it and shows any Persian example separately. Mixed-script legacy tips fall back to English copy. Cloud startup and progress loading show the centered Z app icon.
- 59 unit/PGlite tests, six preview browser tests, both builds and both Edge typechecks passed. Mocked cloud Chromium and WebKit used a real WAV fixture to verify playback and replay, along with the button colors, startup logo and feedback. No paid verification calls were made.
- Pages run `52021075722` published `2307ae6`; CI passed and the live bundle includes the startup logo and playback update. The updated `zaban-api` returned 401 for an unauthenticated audio request.

## Practice pronunciation and feedback (2026-12-26)

- Persian production answers show the model spelling, English-letter pronunciation when available, and an animated ear button. The listening prompt uses the same ear control and offers its transcript only after a tap. Playback activity stays in the button, and revealing transcripts still prevents a listening score.
- Feedback keeps complete sentences together, validates quotation punctuation and falls back to standard copy for malformed text. Removed the feedback label, review reminder and recording sentence from the runner. Answer audio uses the existing practice gate and budget; Edge only accepts the last saved attempt in the current session for answer pronunciation.
- Chromium and WebKit with a mocked cloud API exercised ear playback with WAV decoding, transcript gating, cached replay and feedback formatting. No paid verification calls were made.
- Pages run `52019324659` published `fab2b7c`, CI passed, and the live bundle contains the new ear controls. The updated `zaban-api` was deployed; a hosted audio request without credentials returned 401.

## Development handoff

- `AGENTS.md` now defines the session workflow; `DEVELOPMENT_STATUS.md` summarizes shipped features, outstanding work, and recent changes. Baseline checks passed: 55 unit/PGlite tests, five Chromium preview tests, preview and cloud builds, and both Edge typechecks. The cloud build still emits a chunk-size warning. No deployment or paid verification was performed for the handoff.

## Practice mini-lessons (2026-12-26)

- The daily planner can schedule one optional mini-lesson before a related exercise after placement. Eight built-in topics explain rules with Persian and English examples and a practical tip. Topics include verb endings, polite and conversational forms, compound verbs, short vowels, joins, S-letter confusions, and dictation.
- Recent mistakes prioritize relevant lessons. The planner also checks for repeated swaps among س، ص and ث. A topic can return after a week if it is still weak. No lesson-generation or pattern-analysis API calls are made. No lesson appears during placement, and reading or skipping one does not affect the exercise score.
- The server keeps the scheduled lesson, dismissal and time with the resumable practice session. All 55 unit/SQL tests, five preview browser tests, preview/cloud builds and both Edge checks passed. Mocked cloud mobile WebKit and Chromium exercised reading/skipping and continuing practice.
- `zaban-api` is live and Pages run `52016774723` published `4aba9b1`; CI passed. Mobile WebKit verified the updated production bundle and the hosted mini-lesson action returned 401 without authentication.

## Practice layout, pause time, and freeze price (2026-12-26)

- New streak freezes cost 500 gems in both shops and in the server purchase command. Purchased inventory and the three-freeze cap are unchanged.
- The shared runner removes the practice/category eyebrow, uses the same explicit task wording as the AI grader, shows full-width choice rows, and renders English and Persian feedback on separate lines. Persian examples and bilingual glosses are centered; English AI tips are left-aligned. The shared formatter works for existing pending exercises.
- X checkpoints the current session and credits foreground practice time to the daily goal while keeping the next unanswered item available. Pause retries and finishing a resumed session do not count credited time again. Activity records use fractional minutes; the home dashboard displays tenths of a minute.
- All 53 unit/SQL tests, 4 preview browser tests, builds, and both Edge typechecks passed. Mobile WebKit and Chromium with a mocked cloud API verified full-width choices, explicit prompt text, separate directions, pause and resume, and the existing listening/speaking/writing flow. No paid calls were made.
- `zaban-api` and Pages run `52014732761` deployed `025e43f`. Mobile WebKit verified the updated production bundle; the hosted pause endpoint rejected unauthenticated access with 401. Authenticated pause and AI grading were verified with mocks, not a live learner account.

## Unknown answers and AI feedback coverage (2026-12-26)

- **I don't know** reveals examples without a paid call and records a missed recall when the question was assessable. Skip remains unscored. Every submitted free-text or recorded answer in cloud practice can receive AI feedback; script, spelling, and dictation keep exact-form scoring. The hosted ledger already showed four metered grades before this expansion; the older wording in the screenshot is absent from the updated bundle.
- App-shell navigations now bypass the browser HTTP cache when online and refresh the offline fallback. Production checks for updates when brought back to the foreground. An already-running legacy installation needs to be reopened to load the new code.
- 49 unit/SQL tests, 4 preview browser tests, both builds and Edge typechecks passed. Mobile WebKit and Chromium also passed mocked listening, recording, feedback, "I don't know," and stale-cache/offline fallback checks. No new paid verification calls were made for this update.
- Updated `zaban-api` is deployed. Pages run `51940044968` published `5660532`; live mobile WebKit verified the new bundle and service worker, and hosted unauthenticated answer requests returned 401.

## Practice AI budget reconciliation (2026-12-26)

- Practice now holds $0.002 for AI feedback, $0.0012 for transcription, and $0.012 for new listening synthesis. Speaking holds the first two in a single budget transaction. Metered provider output releases the unused portion, using microdollar precision; uncertain provider attempts retain their hold. The owner report separates metered costs from remaining holds.
- The cloud runner sends capped PCM WAV and the server validates the actual sample count before forwarding audio. Approved model prices are pinned in the meter. Existing cent-denominated limits and historical ledger rows still count toward app and account budgets.
- Migration `20261226140000` and `zaban-api` are live, and Pages run `51939016206` published `8846971`. The owner approved activation, and `ZABAN_PRACTICE_AI_ENABLED=true` was set after the Pages build was verified live. Hosted checks confirmed the $5 app-wide and $3 owner limits, fractional ledger precision, and authenticated-browser denial on the budget RPC.
- All 48 unit/SQL tests, 3 preview browser tests, production builds, both Edge typechecks, and rollout CI passed. Mobile WebKit and Chromium verified the PCM upload and feedback flow with a mock API; an isolated paid provider verification had already succeeded. A human recording on a physical installed device has not been checked.

## Shared practice runner and AI feedback (2026-12-26)

- The shared practice header stays visible below the iOS status bar; moving to the next exercise starts at the top. Answer examples and choices use their own text direction, and reader translations are explicitly LTR.
- Cloud listening can request OpenAI speech for the server's current exercise; speaking uploads a short recording for transcription and language feedback; unmatched meaning-based typed responses get a server-validated semantic verdict and a tip. Choice, known matches, spelling and dictation remain deterministic. The planner favors curated recognition choices for new receptive material while retaining existing recall and placement. Preview remains browser-only.
- Playwright mobile WebKit (320px/390px) and Chromium (393px) verified the installed-app flow with a mocked cloud API and synthetic mic input. Mock Edge checks covered active-exercise authorization, budget refusal, malformed provider responses, deterministic answers, retry idempotency, and saved speaking/writing grades. No paid calls were made in those tests. The initial release kept the production practice AI gate off.
- All 44 unit/SQL tests, 3 preview browser tests, preview and cloud builds, and both Edge typechecks passed. Migration `20261226130000` and the updated `zaban-api` are deployed. Hosted checks confirmed unauthenticated audio requests return 401, browser roles cannot reserve budget, and there were zero practice AI usage rows after rollout.
- Pages run `51937432613` published `81bde0c`. Mobile WebKit verified the live cloud sign-in and the updated practice bundle; live authenticated practice and paid provider output were not exercised.
- Owner-approved paid verification (isolated from learner traffic): `gpt-realtime-2.1-mini` produced a 2.75-second Persian greeting, `gpt-transcribe` returned `سلام. خوبی؟ امروز چطوری؟`, and `gpt-4o-mini` accepted it for “Say hello to a friend.” Provider-reported usage at published rates was ~$0.001272 for synthesis, $0.000225 for transcription, and $0.000059 for grading. A speaking attempt (transcription + grade) was ~$0.000284; synthesized audio was the separate test fixture. These are usage-based estimates rather than invoice reconciliation. The temporary test function was removed, the practice AI gate remained off, and hosted checks confirmed zero learner practice requests and unchanged $5 app-wide/$3 owner limits. The existing speaking path reserves 2¢ per attempt, much more than this measured provider cost; revisit that accounting before rollout. Human speech and physical-device recording remain unverified.

## Editable AI limits and Persian names (2026-12-26)

- The owner can edit any account's monthly AI limit in dollars, including their own. The API stores
  cents, audits changes, and uses the existing budget lock. The app-wide cap is unchanged.
- Active learner actions are full-width green buttons. For a new or existing account with no saved
  Persian name, Zaban fills the greeting and name field using the existing Persian spelling or one
  budget-gated transliteration. Automatic name setup uses the shared app budget and is shown separately
  in usage. Manual spellings and deliberately cleared names are preserved; the editor has no placeholder.
- 42 unit/SQL tests, 3 preview browser tests, the production build, and both Edge typechecks passed.
  Mobile WebKit and a mocked Edge API verified limit editing, full-width actions, automatic names,
  and preserving a cleared name. No paid calls were made in verification.
- Migration `20261226120000` and the updated API are live. Pages run `51932474546` published
  `21c84fb` on its second attempt after runner test timeouts. Hosted checks confirmed the $5 app cap
  and $3 owner cap were unchanged, and no name request had yet been made in production.

## Learner reactivation and setup links (2026-12-26)

- The roster includes the owner and separates Active accounts from a collapsed Disabled list. The
  owner cannot be disabled. Reactivation retains the existing account and makes Get Setup Link available.
- For pending accounts, the owner can generate and share a replacement one-time invitation. For
  confirmed accounts, the same action shares the app's installation/sign-in link without changing
  credentials. Duplicate invitations direct the owner back to the existing roster entry.
- Mobile WebKit at 320px and 390px verified grouping, reactivation and copying both link types with
  mock data. A mocked Edge API run checked owner authorization, duplicate and disabled states, and
  selection of the correct link. Before rollout the one existing learner was active and confirmed.
- Migration `20261226110000` and the updated API are live. Pages run `51930876564` published `a1ca31a`.
  The hosted roster query returned both accounts, including exactly one owner row. All 39 unit/SQL
  tests, 3 browser tests, the production build, and the API Deno check passed.

## Invitation confirmation and month picker (2026-12-26)

- Add Learners creates a private, single-use link for the owner to share. It does not send email.
  After creation, the form is replaced by a confirmation with the recipient's name and email, a
  copy-link button, and an explicit action to invite another learner.
- Scoped the native month input to the Learners card. Mobile WebKit at 320px and 390px verified
  the input width, month filtering, and the invitation confirmation and copy flow with mocked cloud data.

## Owner-only learner management (2026-12-26)

- Account Settings has one Reset Password button. Manage Learners contains an Add Learners dropdown,
  a roster with current streaks and enable/disable controls, and monthly OpenAI usage by model and purpose.
- The server and DB authorize management against the single claimed owner identity, not merely a role.
  Hosted read-only checks found one active claimed owner and no other accounts before rollout.
- New requests record provider-reported tokens; historical rows without tokens are labeled unclassified.
  Shared readings are labeled app-wide. Budget reservations are displayed separately from recorded costs;
  the report does not calculate invoices.
- Manual and automatic exercise generation were removed. Previously saved exercises, vocabulary lookup,
  and daily reading generation remain available.
- Verification: 39 unit/SQL tests, 3 preview browser tests, the production build, and both Deno
  typechecks passed. Mobile WebKit with mocked cloud data tested owner-only navigation, invitations,
  status changes, month filtering, token display, and the single password-reset button.
- Migration `20261226100000` and the updated API are live. Hosted grants confirm the browser role
  cannot execute the report, and production still has exactly one active claimed owner and no
  learner accounts. Pages run `51927404094` published `5a04ad5`; the live site serves the new assets.

## Account recovery and mobile layout (2026-12-26)

- **Forgot Password?** on cloud Sign In and under **Account Settings** opens an email form and uses
  hosted Supabase Auth recovery. Recovery links return to the app's new-password screen. The exact
  production redirect was confirmed in hosted Auth; no Supabase config change was needed.
- Profile **Sign Out** and the final reader card can scroll fully above the safe-area-aware bottom
  navigation. An expanded reader uses one background. **Save Name** stays disabled until the
  trimmed Persian name differs from the saved value.
- Mobile WebKit verified both reset entry points, valid and expired links, and the password update
  with mocked Auth, plus 320px/390px layout and name-save behavior. Live email delivery was not tested.
- All 46 unit/SQL tests, 3 preview browser tests, and the production build passed. Pages run
  `51924894238` published `4121632`; WebKit confirmed the reset email form opens on the live site.

## Reader and Profile update (2026-12-26)

- Cloud reader levels use a single card and the placement wordmark uses normal Persian letter spacing.
  Your Profile groups progress, goal, name, shop, and reminders into collapsible sections.
- The reader changes passages on the learner's local date. Its authenticated API can generate and
  share one set of three bilingual readings per date, with a server-only claim and budget reservation.
  The owner approved paid daily reading generation within Zaban's existing $5/month app-wide
  budget, and `ZABAN_DAILY_READINGS_ENABLED` is on. The first eligible Explore visit triggers that
  date's generation. Built-in passages rotate when no generated set is available.
- Verification: 46 unit/SQL tests, 3 preview browser tests, production build, and `zaban-api` Deno
  typecheck passed. Mobile WebKit at 320px and 390px checked reader layout and translation,
  preference saves, freeze availability and purchase, and reminders layout with mocked cloud data.
- The new migration and API are live. Pages run `51922741900` published `b99ac31` and the live site
  serves the updated assets. Hosted checks confirmed RLS is enabled and the reading cache is
  server-only; no generated sets were saved during rollout.

## Daily Reminders schedule update (2026-12-26)

- Profile exposes one daily reminder time, capped at 11:29 PM. Subscribed devices get that reminder,
  a halfway reminder (rounded down to the minute), and a fixed 11:30 PM local last call. At 11:29 PM
  there is no distinct midpoint; legacy times at or after 11:30 PM get only the last call until changed.
- The sender checks the learner's daily goal again before dispatch and claims each device/day/slot
  before sending. The existing notification history key and slot constraint were verified on hosted
  Supabase; this change needed no migration. Deployed `reminders` v4 and `zaban-api` v15, and
  verified that Pages run `51919691107` published `6e03104`. The minute cron's HTTP call returned 200.
- The owner confirmed that requested Zaban changes should be deployed automatically after checks;
  `AGENTS.md` records the standing authorization.
- Verification: 43 unit/SQL tests, the production build, 3 Playwright preview tests, and Deno checks
  for both functions passed. Mobile WebKit verified the 320px setup and 390px saved states with
  mocked cloud and push responses, including replacement of a legacy 11:30 PM time.

## Recent changes (2026-12-25)

- **Daily Reminders polish:** the native time field now fits the card in both setup and saved states,
  the heading and enabled status use tighter spacing, and the inline iPhone install note was removed.
  Checked both states at 320px and 390px in Playwright WebKit with mocked cloud and push responses,
  including the AM/PM status and 11:30 PM save cutoff. All 39 unit/SQL tests and 3 preview browser
  tests passed, as did the production build.
- **UI restructure:** the monolithic `src/main.tsx` was split into `App.tsx` (preview), `CloudApp.tsx`
  (cloud), `Runner.tsx`, `Onboarding.tsx`, and shared `ui.tsx`; `main.tsx` is now just the entry point.
  The whole repo is formatted with **Prettier** (`npm run format`); no more minified one-line files.
- **UI fixes:** the Farsi brand mark (`زبان`) now renders like the preview everywhere; the greeting is
  fully Farsi via a new per-learner "Persian name" preference (`prefs.faName`, greeting falls back to the
  account name); beta/cloud/pilot wording removed from the UI.
- **New session command:** `name` (sets `prefs.faName`) added to `session.ts` and the `zaban-api` action list.
- **Docs:** `README.md` rewritten to be professional and inviting; this file and `AGENTS.md` updated.
- **Content top-up fixes:** generated content now appears in the _same_ session (the `generate` action
  rebuilds an unstarted `pendingSession`); the planner tops up proactively, keeping roughly two sessions
  of unseen material in reserve (`generationNeeded` = unseen `< max(limit*2, 12)`).
- **Frictionless vocabulary:** the cloud Review tab takes an **English** word and the new `lookup` action
  uses AI to produce the Persian flashcard (with half-space/register notes); saved words feed the daily plan.
- **Profile:** added a **gems shop** (buy streak freezes via the `freeze` action) and **daily reminder
  settings** (`reminders` action: time + two follow-ups).
- **Chrome:** the greeting renders RTL (correct Farsi punctuation); the sidebar shows the account name
  above a full-width **Sign out** button.
- **Onboarding rework:** the install walkthrough shows **all steps for a device on one page** (no
  next/back/skip/continue), the landing copy starts at the top (no more bottom-anchored layout), the
  forced line break and "WELCOME TO ZABAN" eyebrow are gone, and an installed app (`display-mode:
standalone`) skips the walkthrough straight to sign-in.
- **Home + mobile polish:** RTL right-aligned greeting (sub-text removed), a dedicated **streak bar**,
  the daily card is just `x / y min` (no recall line), the footer note is gone, and safe-area padding
  stops content sitting under the iOS status bar. Inputs are 16px so iOS never auto-zooms. Install page:
  animated demo restored, **one-tap Android install** (`beforeinstallprompt`), Desktop option removed,
  and "choose a different device" is a proper button.
- **Vocabulary + reading:** Review is now **"Your Words"** with a description, a visible library, and a
  clean "−" remove button (`word_remove` command); the redundant "Start daily practice" button is gone.
  **Read Persian** now rotates one text per level each day and reveals English on demand. Punctuation
  inside quotes corrected across the UI. **Streak now requires meeting the daily goal** (`qualified`
  helper); freezes cover any non-qualifying day.
- **Web Push reminders (deployed):** `reminders` Edge Function sends push notifications
  (`npm:web-push`, VAPID), de-duplicated per device/day/slot, and skips users who met their daily goal.
  `pg_cron` runs it every minute. The 11:30 PM last call uses slot 3, and reminders cannot be
  scheduled past that cutoff. In-app setup: Profile → Daily Reminders → **Enable notifications**
  (subscribes via `push_subscribe`). Secrets: `VAPID_PUBLIC_KEY`,
  `VAPID_PRIVATE_KEY`, `ZABAN_CRON_SECRET`. iOS requires the PWA be added to the Home Screen first.

---

## 1. Verification performed this session

| Check                       | Command                                            | Result                                                                                                                                                                                                                           |
| --------------------------- | -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit + SQL security tests   | `npm test`                                         | **36 passed** (engine 8, planner 8, session 5, generate 8, PGlite security 7) **[verified]**                                                                                                                                     |
| Deno function typecheck     | `deno check supabase/functions/zaban-api/index.ts` | **passes** **[verified]**                                                                                                                                                                                                        |
| Production build (preview)  | `npm run build` (`tsc -b && vite build`)           | **passes** **[verified]**                                                                                                                                                                                                        |
| Production build (cloud)    | `VITE_ZABAN_MODE=cloud … npm run build`            | **passes** (525 kB JS chunk; chunk-size warning only) **[verified]**                                                                                                                                                             |
| Browser e2e                 | `npm run test:e2e`                                 | **3 passed** after `npx playwright install chromium` **[verified]**                                                                                                                                                              |
| Edge `_shared` sync         | regenerate into temp + diff                        | **in sync** with `src/{engine,content,planner,session}.ts` **[verified]**                                                                                                                                                        |
| Supabase project reachable  | `GET /auth/v1/health` (apikey)                     | **200** **[verified]**                                                                                                                                                                                                           |
| Anonymous DB access blocked | `GET /rest/v1/levels` / `learner_state` (anon)     | **401 permission denied** (no anon grants) **[verified]**                                                                                                                                                                        |
| Edge CORS                   | `POST /functions/v1/zaban-api` bad `Origin`        | **403 Forbidden origin** **[verified]**                                                                                                                                                                                          |
| Edge auth                   | POST no token / fake token                         | **401**; JWT verified by platform (`verify_jwt=true`) **[verified]**                                                                                                                                                             |
| Hosted Auth signup          | `GET /auth/v1/settings`                            | `disable_signup:true`, `anonymous_users:false`, `mailer_autoconfirm:false` **[verified]**                                                                                                                                        |
| GitHub Pages                | `GET https://auveenhajar.github.io/Zaban/`         | **200**, serving a **cloud-mode** bundle (older hash than `main`) **[verified]**                                                                                                                                                 |
| Edge function deployed      | `supabase functions list`                          | `zaban-api` **ACTIVE v2**; `reminders` **not deployed** (intentional stub) **[verified]**                                                                                                                                        |
| Remote DB contents          | `supabase db query --remote --read-only`           | 28 lessons / 163 exercises / 8 levels+units+skills; **22/22 public tables RLS-enabled**; 0 published lessons; global AI budget 0; 0 ai_usage; `attempts`/`daily_activity`/`review_cards`/`saved_vocabulary` empty **[verified]** |
| Owner account provisioned   | `supabase db query --remote`                       | `profiles` = 1 (`admin`,`active`); `owner_bootstrap` claimed=1/1; `learner_state` created `2026-12-25 19:54:49Z` (onboarded=false, 0 attempts) — **owner has signed in end-to-end** **[verified]**                               |
| Schema lint                 | `supabase db lint --remote`                        | only a pre-existing `extensions.grant_pg_net_api_access` platform warning, no Zaban-owned issues **[verified]**                                                                                                                  |

Prerequisites to reproduce: Node 22+ (CI uses 22; local ran v26), `npm ci` first (deps are not committed). Supabase CLI: `supabase link --project-ref fgqbwgjnobwxeuijjqkd`; read-only SQL requires `supabase db query --remote --read-only`.

Known non-blocking issues: `npm audit` reports 3 **dev-only** vulnerabilities (`@vitest/mocker`, `tinypool`) — not in the production bundle. Do not `npm audit fix --force` blindly (it changes test tooling).

---

## 2. What is actually implemented

### 2.1 Local preview app (`VITE_ZABAN_MODE=preview`, default) — the most complete surface

- React 19 + TypeScript + Vite 6 + Tailwind 4 PWA; single-file UI in `src/main.tsx` (two roots: `App` preview, `CloudApp` cloud).
- Device walkthrough (iPhone/Android/Desktop) + "skip", remembered per browser; synthetic accounts (`preview-owner`, `preview-learner`) stored in localStorage (`src/local.ts`).
- **One-button adaptive flow**: first sign-in → 20-prompt placement across all 8 modalities; otherwise resume the exact pending session cursor, or build today's personalized plan.
- Planner (`src/planner.ts`): FSRS due priority (≤45% of session), recent unresolved mistakes (≤65%), newly saved words (≤70%), competency-specific new-material selection, mandatory oral interleave, modality interleaving, maintenance fallback + `generationNeeded` signal, deterministic ordering.
- Engine (`src/engine.ts`): FSRS per concept×modality (`ts-fsrs`), Persian Unicode normalization (`ي→ی`, `ك→ک`, diacritics, ZWNJ), accepted alternatives, XP/gems, streak with automatic freeze consumption, activity ledger, per-timezone civil day, reminder-slot helper (pure; not delivered), budget helper.
- 28 seed lessons / 163 draft exercises (`src/content.ts`), 8 levels, Tehrani↔standard register tasks, dictation, speaking (self-rated), reading, news, vocabulary; 3 readings + glossary.
- Runner UI: choice/type/audio/speak exercises, mic recording with local replay, reveal/skip, per-exercise flagging, "keep learning" chaining, retry-on-save.
- Explore reader with tap-to-glossary + save word; Profile with skill bars, goal/timezone/reminder prefs, JSON progress export; Admin with local invite/suspend + curriculum preview.
- PWA manifest + service worker (app-shell/static cache + push receipt handler).

### 2.2 Cloud mode (`VITE_ZABAN_MODE=cloud`) — real Supabase, incomplete parity **[gap]**

- `src/cloud.ts` creates the client only when URL + publishable key exist; **fails closed** — no local fallback.
- `CloudApp` in `src/main.tsx`: walkthrough → invite/recovery password setup (`type=invite|recovery`) → email/password sign-in → server-owned daily practice via the `zaban-api` Edge Function.
- Server is authoritative: `mutateSession` (`src/session.ts`, shared to Edge) validates session/exercise order, grades server-side, dedupes attempts, and writes with optimistic `revision` compare-and-swap. Browser cannot write learner state (denied at DB level).
- Cloud Admin: create email invitations (Supabase `generateLink type=invite`), list learners, suspend/reactivate, audit log rows.
- **Cloud is missing vs preview**: the Learn/levels path, mistakes list, reader tap-glossary + custom-text reader, reminder settings UI, freeze purchase UI, richer admin (curriculum/content/flags/analytics), offline handling. Cloud reader renders static `<details>`.

### 2.3 Server / database foundation — deployed but not end-to-end validated **[gap]**

- Migrations `supabase/migrations/20261225190510_foundation.sql` (22 public tables, RLS on all, grants, `zaban_private.is_active/is_admin`, `reserve_ai`) and `20261225193341_learner_sessions.sql` (`learner_state`, `owner_bootstrap`, `claim_zaban_owner`). Filenames now match the applied remote versions (`zaban_foundation`, `zaban_learner_sessions`) so `supabase db push` / `migration list` track correctly.
- `zaban-api` (Deno): JWT + confirmed-email + active-profile checks, owner claim on first login, CORS to `ZABAN_APP_ORIGIN`, request size cap, `start/answer/finish/word/goal/flag/freeze/me/accounts/invite/account_status/export`, and **paid AI routes return 503** (disabled).
- `reminders` returns 503 (deliberately not implemented).
- Seed `supabase/seed.sql` = 28 draft lessons / 163 exercises, `published=false`.

### 2.4 AI content generation pipeline — built, dormant (no calls until configured) **[verified: 8 new tests, deno check]**

- `src/generate.ts` (pure): picks the weakest modality + preferred level, builds a strict JSON-schema prompt, validates/bounds/de-dupes an untrusted model response into `Exercise[]`, and merges into `State.generated`. Generated items carry `level` and stable `gen:<modality>:<hash>` IDs.
- Planner/engine treat `State.generated` as an extra exercise pool (like saved words), so generated items resurface through FSRS and appear in review.
- `zaban-api` `generate` action: requires `OPENAI_API_KEY` + `ZABAN_TEXT_MODEL`, **atomically reserves budget** (`reserve_ai`) before the call, validates the response, saves via revision CAS, and **deletes the reservation on failure**. Responses expose `ai:{configured,budget_cents}`.
- Client (`CloudApp.startPractice`) requests generation only when the plan reports `generationNeeded` **and** the server reports AI configured **and** budget > 0; failures never block practice.
- **Currently inert**: no key/model secret is set, so `generate` returns 503 and the client never calls it. See §"Enabling AI" below.

### 2.5 Not implemented at all **[gap]**

AI grading/tutoring/transcription/audio synthesis (routes still 503); Web Push delivery + scheduling; shared cross-user generation cache; usage reconciliation to real token cost (reservations currently count at the conservative estimate); real news import; normalized reporting/analytics; content generation/editor/review UI; backups/restore; monthly held-out assessments.

---

## 3. Architecture (how it is wired)

- **Source of truth for domain logic**: `src/{engine,content,planner,session}.ts`. `scripts/generate-edge-shared.mjs` copies them to `supabase/functions/_shared/` (rewrites `ts-fsrs` → `npm:ts-fsrs@<lock version>`, relative imports → `.ts`). **Regenerate after any domain change; never hand-edit `_shared`.**
- `scripts/generate-seed.mjs` regenerates `supabase/seed.sql` from `src/content.ts`.
- UI is intentionally two apps in one entry (`src/main.tsx`), selected at load by `cloudEnabled`.
- Data flow (cloud): Auth → `me` initializes `learner_state` with `fresh()` → `start` builds a `pendingSession` → `answer` records + advances cursor (CAS) → `finish` completes/streaks. Same pure functions run locally for preview.
- Security model: RLS everywhere; roles/status from server-managed `profiles`; no browser writes to authoritative tables; owner identity reserved privately in `owner_bootstrap` (email **not** in the repo); service-role/OpenAI secrets only in Edge secrets.

---

## 4. Live environment facts

- Supabase CLI is authenticated and the repo is now **linked** to `fgqbwgjnobwxeuijjqkd` (`supabase link --project-ref fgqbwgjnobwxeuijjqkd`). `supabase/.temp/` is CLI state and gitignored. Read-only SQL: `supabase db query --remote --read-only "…"`.
- **Server gate is ENABLED** (`ZABAN_SERVER_ENABLED=true`): `zaban-api` returns 401 "Authentication required", not 503. Consistent with verified Auth signup restrictions and the provisioned owner account; **contradicts STATUS.md**, which still says the server is intentionally not enabled. Reconcile the docs.
- **Migration filenames were reconciled this session** to the applied remote versions (`20261225190510_foundation`, `20261225193341_learner_sessions`) so the CLI tracks them correctly. Before this, local `20261225_001/002_*` parsed to the same version and would have re-applied on `db push`.
- **Owner account is live**: 1 admin profile, `owner_bootstrap` claimed, and a `learner_state` row created via the real `me` call — hosted Auth + Edge + claim flow work end-to-end. Placement has not been started yet.
- **GitHub Pages is live** at `https://auveenhajar.github.io/Zaban/` serving a cloud-mode build, but the deployed bundle hash is **older than current `main`** (deploy is manual `workflow_dispatch`).
- The GitHub repo is **public**. No secrets are committed; keep it that way (never commit `.env`, service-role keys, OpenAI keys, or the owner email).
- Do not touch the separate `FratctureScore-Research` Supabase project.

### Enabling AI content generation (owner-only, currently OFF)

1. Create an OpenAI API key with a hard account spend limit.
2. Set Edge secrets (never commit them, never paste into chat):
   `supabase secrets set OPENAI_API_KEY=sk-… ZABAN_TEXT_MODEL=gpt-… --project-ref fgqbwgjnobwxeuijjqkd`
3. Raise **both** budget caps (either is 0 ⇒ calls refused):
   `update public.ai_limits set monthly_limit_cents = 500 where id = true;` and
   `update public.profiles set monthly_limit_cents = 300 where role = 'admin';`
4. Redeploy the function: `supabase functions deploy zaban-api --project-ref fgqbwgjnobwxeuijjqkd` (then re-run the smoke tests).
5. Confirm `me` returns `ai:{configured:true,budget_cents>0}` and inspect a small generated batch before widening.
   Rollback: unset the secrets (or set `ZABAN_SERVER_ENABLED=false`), and set both budget caps back to 0.

---

## 5. Outstanding requirements for private beta (see `DEV_ROADMAP.md` for priority)

1. ~~Provision and test the owner account~~ — **done**: owner claimed exactly once and can reach the server. (Verify the reserved email is the intended owner.)
2. **Verify redirect allowlist** in Supabase Auth URL Configuration (`https://auveenhajar.github.io/Zaban/` exact, no wildcards) — not checkable via API; the owner sign-in suggests it is configured.
3. **Synthetic learner test**: create an invitation, sign in as a second account, verify independent placement, resume across browsers, suspension denies API access, anonymous signup denied.
4. **Redeploy Pages** from `main` so the live bundle matches source.
5. **Cloud feature parity** for the flows learners actually need (at minimum a working reader and mistake/vocabulary review).
6. ~~Independent verification of hosted DB contents~~ — **done** (see §1): tables/RLS/seed/profile counts confirmed. Note normalized tables (`attempts`, `daily_activity`, `review_cards`, `saved_vocabulary`) are still empty because progress lives in the `learner_state` JSON blob.

---

## 6. Development decisions to preserve

- Invitation-only, no public signup; server-side role enforcement (never trust the UI).
- Modality-specific FSRS; never conflate recognition with production or colloquial with "incorrect".
- Preview speaking is self-rated. Cloud speaking can assess the transcribed language; do not claim pronunciation measurement.
- One primary Start/Continue button decides activities; manual sections stay optional.
- Server computes grades/state; browser state is never authoritative.
- AI is server-only, schema-validated, budget-reserved, fail-closed, and requires explicit owner approval to enable.
- Keep seed content labeled **draft/unreviewed** until native-speaker review.

---

## 7. How to resume

```bash
npm ci
npm test          # 28 tests
npm run build     # tsc -b && vite build
npm run dev       # local preview (default mode)
npx playwright install chromium && npm run test:e2e
```

Cloud build: `VITE_ZABAN_MODE=cloud VITE_SUPABASE_URL=… VITE_SUPABASE_PUBLISHABLE_KEY=… npm run build`.
Pages deploys use `gh workflow run pages.yml --ref main` under the standing authorization in `AGENTS.md`.
