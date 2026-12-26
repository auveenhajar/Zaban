# Zaban deployment and hosted verification

This runbook applies only to the dedicated Zaban Supabase project (`fgqbwgjnobwxeuijjqkd`) and [GitHub Pages site](https://auveenhajar.github.io/Zaban/). See [AGENTS.md](AGENTS.md) for standing authorization, tests and commands. Never put server credentials or the reserved owner email in GitHub or frontend environment variables.

## Configuration

- In hosted Supabase Auth, keep public signup and anonymous sign-in disabled, retain confirmed email/password access, and use `https://auveenhajar.github.io/Zaban/` as the exact Site URL and allowed redirect. SQL migrations do not update these settings.
- The Edge API checks Auth, confirmed email and active status; the hosted server gate is already enabled. Do not change server or AI gates without explicit owner approval. Use the `reminders` deploy command only when its code changes.
- GitHub Pages uses GitHub Actions and the `pages.yml` workflow on `main`. It builds cloud mode with only the Supabase URL and publishable browser key. Confirm that the public page opens installation or sign-in and never preview accounts.

## Hosted smoke tests

1. Verify the site serves the intended release and the API rejects unauthenticated requests. Check CI and the deployment run before recording the rollout.
2. For initial provisioning only, invite the reserved owner via Supabase Auth after verifying the redirects. The owner sets a password; the API claims `owner_bootstrap` using verified Auth identity. Do not create Auth users directly in SQL.
3. With approved synthetic learners, verify delivery of invite and recovery flows, one-use redemption, independent placement, cross-browser resume, account isolation, suspension denial and disabled public signup. Do not make paid provider calls to finish a smoke test without approval.
4. Record actual results in [PROJECT_STATUS.md](PROJECT_STATUS.md). PGlite and mocked browser runs do not substitute for hosted sign-in or physical-device audio and notification checks.
