# Zaban development status

Baseline: `705ef49` on `main`, reviewed after the 2026-12-26 mini-lesson rollout. Start here and in [AGENTS.md](AGENTS.md). [PROJECT_STATUS.md](PROJECT_STATUS.md) keeps the dated verification and rollout history. Older status and roadmap entries can describe earlier states.

## Implemented

- **Adaptive practice:** one Start/Continue action runs a 20-prompt placement across eight modalities, resumes the exact pending exercise, or plans a daily session from due FSRS reviews, recent mistakes, saved words and level-appropriate material. Optional, built-in mini-lessons target recurring mistakes after placement. Pause credits practice time without double-counting on resume. Assessable “I don't know” responses count as missed recall; skips are unscored.
- **Preview:** synthetic local accounts and progress, shared exercise runner, local speaking self-rating, Learn path, mistakes review, glossary and pasted-text reader. No hosted Auth or paid services.
- **Cloud:** invite-only Supabase Auth, password setup and recovery, server-owned practice and progress, vocabulary lookup and saved-word practice, levelled daily readings with built-in fallback, goals, streaks and freeze purchases. The claimed owner can issue setup links, disable/reactivate learners, edit AI limits and view usage.
- **Audio, feedback and reminders:** cloud practice supports synthesized listening, recorded speech transcription and free-response feedback; exact-form scoring is preserved for script, spelling and dictation. Practice AI and daily reading generation were last recorded as enabled under owner-approved budgets. Web Push uses a daily reminder, midpoint when distinct, and 11:30 PM local last call; delivery is suppressed once the goal is met.

## Limitations and next work

1. **Verify the hosted learner journey end to end.** Owner sign-in, the exact Auth redirect and unauthenticated API rejection are documented. A single hosted smoke test covering invite redemption, independent placement, cross-browser resume, account isolation and suspension denial is still outstanding. Live recovery email delivery has not been verified.
2. **Validate real devices and Persian content.** Test physical-device recording, audio playback and installed iOS/Android push delivery, including DST and subscription cleanup. Server cron and mocked browser checks do not verify delivery. Speaking feedback evaluates the transcript; it cannot measure pronunciation. The seed is draft and needs native-speaker review and expansion; exercise generation was removed, and practice falls back to review when new material runs low.
3. **Close cloud gaps for daily use.** The Learn path, dedicated mistakes review, tap-glossary/custom-text reader and offline progress sync are still missing. The service worker caches the app shell. Comprehension and grammar are not independently tracked, and held-out assessments and normalized progress reporting remain pending.
4. **Address maintenance and operational gaps.** The cloud JS bundle is about 558 kB minified and triggers Vite's chunk warning. Dependency audit reports three dev-tool advisories; `npm audit --omit=dev` reported none. Content review/publishing, flag triage, and a backup/restore drill remain outstanding.

## Recent changes

- `4aba9b1`, `705ef49`: Adaptive, optional mini-lessons; production rollout recorded.
- `025e43f`: Clearer prompts and bilingual feedback, full-width choices, pause-time accounting, 500-gem streak freezes.
- `5660532`: Added “I don't know,” expanded feedback to submitted free responses, refreshed app-shell caching.
- `8846971`, `81bde0c`: Cloud practice audio and grading, validated recordings, microdollar budget reconciliation.

## Verification baseline

- **Local:** 55 unit/PGlite tests, five Chromium preview tests, preview and cloud builds, and Deno checks for both Edge Functions passed. PGlite simulates Supabase roles; the browser suite uses synthetic preview data.
- **Last recorded hosted rollout:** Pages run `52016774723` published `4aba9b1`; the updated `zaban-api` was deployed and rejected an unauthenticated mini-lesson request with 401. The handoff review did not run hosted learner flows or make paid calls.
