# Zaban development status

Updated 2026-12-26 after the repository cleanup. Start here and in [AGENTS.md](AGENTS.md). [PROJECT_STATUS.md](PROJECT_STATUS.md) keeps dated verification and rollout history.

## Implemented

- **Adaptive practice:** one Start/Continue action runs a 20-prompt placement across eight modalities, resumes the exact pending exercise, or plans a daily session from due FSRS reviews, recent mistakes, saved words and level-appropriate material. Optional, built-in mini-lessons target recurring mistakes after placement. Pause credits practice time without double-counting on resume. Assessable “I don't know” responses count as missed recall; skips are unscored.
- **Preview:** synthetic local accounts and progress, shared exercise runner, local speaking self-rating, Learn path, mistakes review, glossary and pasted-text reader. No hosted Auth or paid services.
- **Cloud:** invite-only Supabase Auth, password setup and recovery, server-owned practice and progress, vocabulary lookup and saved-word practice, levelled daily readings with built-in fallback, goals, streaks and freeze purchases. The claimed owner can issue setup links, disable/reactivate learners, edit AI limits and view usage.
- **Audio, feedback and reminders:** cloud practice supports synthesized listening and model-answer pronunciation, recorded speech transcription, and free-response feedback. Persian production answers put the spelling and phonetics above the ear button. Listening transcripts become available after tapping the ear. Exact-form scoring is preserved for script, spelling and dictation. Practice AI and daily reading generation were last recorded as enabled under owner-approved budgets. Web Push uses a daily reminder, midpoint when distinct, and 11:30 PM local last call; delivery is suppressed once the goal is met.

## Limitations and next work

1. **Verify the hosted learner journey end to end.** Owner sign-in, the exact Auth redirect and unauthenticated API rejection are documented. A single hosted smoke test covering invite redemption, independent placement, cross-browser resume, account isolation and suspension denial is still outstanding. Live recovery email delivery has not been verified.
2. **Validate real devices and Persian content.** Test physical-device recording, audio playback and installed iOS/Android push delivery, including DST and subscription cleanup. Server cron and mocked browser checks do not verify delivery. Speaking feedback evaluates the transcript; it cannot measure pronunciation. Older custom words without stored or authored phonetics still offer audio where available. The seed is draft and needs native-speaker review and expansion; exercise generation was removed, and practice falls back to review when new material runs low.
3. **Close cloud gaps for daily use.** The Learn path, dedicated mistakes review, tap-glossary/custom-text reader and offline progress sync are still missing. The service worker caches the app shell. Comprehension and grammar are not independently tracked, and held-out assessments and normalized progress reporting remain pending.
4. **Address maintenance and operational gaps.** The cloud JS bundle is about 564 kB minified and triggers Vite's chunk warning. Content review/publishing, flag triage, load testing, and a backup/restore drill remain outstanding.

## Recent changes

- Separated cloud learner management and password reset into their own components, removed unused UI code and dependencies, consolidated outdated project documentation, and added CI checks for generated files and Edge types.
- Replaced the Latin Z logo with a custom Persian ز across app screens, installation artwork, favicon, home-screen assets and notifications. `public/zaban-icon.svg` is the source for both PNG sizes.
- Listening choices rotate through correct-answer positions and keep their order on resume. The ear uses native media playback and stays gray until playback ends. Feedback uses English sentence templates, with Persian examples separate, and cloud startup shows the centered Z icon.
- Standardized Persian answer feedback and added quiet animated ear controls for listening and model answers.
- `4aba9b1`, `705ef49`: Adaptive, optional mini-lessons; production rollout recorded.
- `025e43f`: Clearer prompts and bilingual feedback, full-width choices, pause-time accounting, 500-gem streak freezes.
- `5660532`: Added “I don't know,” expanded feedback to submitted free responses, refreshed app-shell caching.
- `8846971`, `81bde0c`: Cloud practice audio and grading, validated recordings, microdollar budget reconciliation.

## Verification baseline

- **Local:** 58 unit/PGlite tests and six Chromium preview tests passed. Both builds, both Edge typechecks, generated-file checks and strict unused-code checks passed for repository source; `npm audit` reported zero advisories. Mocked cloud Chromium and WebKit verified learner management, invitation and password reset. No paid calls were made for verification.
- **Last recorded hosted rollout:** Pages run `52022708754` published `85966a5`; the live page and install manifest reference the new Persian icons. The previous API rollout rejected unauthenticated audio requests with 401. Physical iPhone audio and replacement of the icon on existing installations remain unverified.
