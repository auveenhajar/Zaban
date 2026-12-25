# Zaban prioritized development roadmap

Companion to `PROJECT_STATUS.md` (current state) and `ROADMAP.md` (product phases). Ordered by priority.
Each item lists why it matters, the concrete work, and how to know it is done. Keep changes incremental and re-verify with `npm test` + `npm run build`.

Guiding constraints: invitation-only, server-authoritative progress, modality-specific recall, no paid AI or deploys without owner approval, never commit secrets.

---

## P0 — Private beta blockers (finish before inviting real users)

1. **Redeploy Pages from `main`.**
   - *Why*: the live site serves an older bundle than source.
   - *Do*: owner runs Actions → "Deploy Zaban private beta" (`workflow_dispatch`). Confirm the deployed hash changes.
   - *Done*: `https://auveenhajar.github.io/Zaban/` serves the current `main` build; unauthenticated visit shows sign-in, never synthetic preview users.

2. ~~Provision + validate the owner account~~ — **done 2026-12-25**: 1 admin profile, `owner_bootstrap` claimed once, `learner_state` created via a real `me` call. Remaining: confirm the reserved email is the intended owner.

3. **Verify Auth redirect allowlist** (not API-checkable).
   - *Why*: invite/recovery links must return to the exact app origin.
   - *Do*: in Supabase Auth URL Configuration set Site URL + allowed redirect to `https://auveenhajar.github.io/Zaban/` exactly, no wildcards.
   - *Done*: an invite link lands on the password-setup screen (owner sign-in already implies this works).

4. **Synthetic learner end-to-end smoke test.**
   - *Do*: create an invitation as owner; sign in as the learner; verify placement runs, resume from a second browser, suspend the learner and confirm API denial, confirm anonymous signup is rejected.
   - *Done*: all pass with zero AI spend; record results in `PROJECT_STATUS.md`.

5. **Reconcile docs with reality.**
   - *Why*: `STATUS.md` says the server is disabled; it is currently enabled and Auth signup restrictions are verified.
   - *Done*: `STATUS.md` updated; `PROJECT_STATUS.md` reflects the live state.

---

## P1 — Core product gaps for the first real learners

6. **Cloud feature parity for daily use.**
   - *Gap*: cloud lacks the Learn path, mistakes list, interactive reader (tap-glossary + custom text), reminder settings, freeze purchase.
   - *Do*: port the highest-value preview flows into `CloudApp`, backed by existing server actions (`word`, `goal`, `flag`, `freeze`); add read paths for attempts/mistakes if needed.
   - *Done*: a cloud learner can complete placement, a daily session, save/recall words, and read with tap-glossary.

7. **Sustainable curriculum (never "runs out").**
   - *Gap*: seed exhaustion yields maintenance-only practice (`generationNeeded`); the generation pipeline exists but is **dormant** (no key/budget).
   - *Do*: (a) enable the AI pipeline (see "Enabling AI" in `PROJECT_STATUS.md`) and inspect a small batch; (b) in parallel expand the reviewed seed toward the level map in `CURRICULUM.md`, prioritizing the user's weak areas (reading/writing for heritage speakers).
   - *Done*: a learner at any level has weeks of non-recycled, level-appropriate material with AI as a top-up.

8. **First-class comprehension + grammar tracking.**
   - *Gap*: 8 modalities exist (script, reading, spelling, writing, listening, speaking, vocabulary, register); "comprehension" and "grammar" are not separate skills per the product requirements.
   - *Do*: decide whether to add `comprehension`/`grammar` modalities or map them onto existing ones; if added, extend `Modality`, planner tiering, and placement sampling consistently (and regenerate Edge shared modules + seed).
   - *Done*: progress surfaces independent comprehension and grammar signals.

9. **Hosted DB verification with authorized credentials.**
   - *Do*: once DB credentials are available, confirm table/RLS/seed/profile state matches `PROJECT_STATUS.md`.
   - *Done*: recorded; remove the "not independently verified" caveat.

---

## P2 — Capability build-out (requires owner approval where noted)

10. **Secure AI integration** *(generation pipeline **done** in `src/generate.ts` + `zaban-api`; remaining work is enabling + hardening).* Still to do: enable per owner approval and inspect quality; add a shared cross-user generation cache; reconcile reservations to real token cost; implement server-side `grade`/`tutor`/`transcribe`. Follow `AI_INTEGRATION.md`; keep fail-closed.
11. **Web Push reminders.** Implement `reminders`, VAPID, per-slot dedup, quiet hours/DST, subscription management; validate on installed iOS/Android.
12. **Admin console completion.** Content draft/review/publish, flags triage, analytics, limits, audit, export/backup — beyond current invite/suspend.
13. **Offline + conflict handling.** Cache practice offline, sync with idempotency IDs and revision CAS; define conflict UX.
14. **Assessments + analytics.** Monthly held-out assessments, longitudinal skill trends.

---

## P3 — Quality and scale

15. Code-split the cloud bundle (currently >500 kB, single chunk).
16. Bump dev-dependency vulnerabilities safely (`vitest`/`tinypool`) without breaking tests.
17. Accessibility and i18n polish; broader device testing.
18. Backup/restore drill and load/security review before any wider launch.

---

## Definition of done for every change

- `npm test` (28+) and `npm run build` pass; run `npm run test:e2e` for UI changes.
- If `src/{engine,content,planner,session}.ts` changed: run `node scripts/generate-edge-shared.mjs` (and `node scripts/generate-seed.mjs` for content) and commit the generated output.
- Update `PROJECT_STATUS.md`; mark demo vs verified production honestly.
