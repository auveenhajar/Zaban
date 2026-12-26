# Database and state ownership

Supabase Auth provides identity. Postgres `profiles` stores app account status and budget limits. The private `owner_bootstrap` reservation binds owner actions to one verified Auth identity. The browser cannot claim the owner, manage accounts directly, or modify budget data.

`learner_state` stores the authoritative session cursor, attempts, practice time, review cards, preferences and vocabulary for each learner. `zaban-api` validates commands and writes using optimistic revision checks; attempt IDs prevent duplicate credit. Foundational normalized progress tables are not the source of current practice progress.

Other server-owned data includes the shared daily-reading cache, the AI usage and reservation ledger, account audit records, and reminder delivery claims. RLS and restricted grants separate shared content, per-learner data and service-only operations.

- `supabase/migrations/` is the additive schema history; keep applied versions intact.
- `supabase/seed.sql` is generated from `src/content.ts` and remains unpublished until native-speaker review.
- `tests/security.test.ts` applies the real migrations to PGlite and exercises role isolation, privileged writes, and budget limits. Hosted Auth settings and end-to-end smoke tests are separate; see the [deployment runbook](BETA_RUNBOOK.md).
