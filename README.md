# Zaban · زبان

Zaban is an invitation-only Persian learning app for beginners and heritage speakers. One tap opens a
practice session that adapts to each learner’s reading, writing, listening, and speaking skills.

It's built for learners at any level: complete beginners, and heritage speakers who speak fluently but
read and write with less confidence. The app never conflates recognizing a word with producing it, and
it treats conversational Tehrani and standard written Persian as equally valid.

## Highlights

- **Adaptive placement.** A short first session samples every skill and sets an independent starting
  point for each, so fluent speakers aren't sent back to the alphabet.
- **One button, one plan.** The primary action either starts placement, resumes your unfinished session
  at the exact next exercise, or builds today's personalized practice.
- **Modality-specific spaced repetition.** Memory scheduling (FSRS) runs separately per skill and concept, so
  reading, writing, listening, and speaking each progress on their own.
- **Automatic recall.** Due reviews, past mistakes, and newly saved words resurface on their own.
- **Independent skill tracking.** Reading, writing, spelling, listening, speaking, vocabulary, and
  register each have their own progress.
- **Explore.** Levelled Persian readings and a vocabulary library that feeds daily practice. The local
  preview also includes a tap-to-define glossary and a pasted-text reader.
- **Progress you can feel.** Daily goals, streaks with streak freezes, XP, and gems.
- **Mobile-first PWA.** Designed for the phone and installable to your home screen.

## Tech stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS, `ts-fsrs`, `lucide-react`.
- **Backend:** Supabase — Auth, Postgres with row-level security, and Edge Functions (Deno).
- **Modes:** a fully local preview for development (no backend required) and a cloud mode backed by
  Supabase.

The browser and server share deterministic practice and scheduling logic. Cloud progress is
server-authoritative, and optional language feedback runs through the hosted API.

## Getting started

Requires Node.js 22+ and npm.

```bash
npm ci
npm run dev
```

Open the URL Vite prints. The default build runs in **preview mode**, a self-contained sandbox with
sample accounts and browser-local progress — no backend or credentials needed.

## Testing and building

```bash
npm test        # unit + SQL security tests
npm run build   # type-check and production build
npm run format:check
npm run check:generated  # verify Edge copies and SQL seed

# Browser tests (installs Chromium once)
npx playwright install chromium
npm run test:e2e
```

## Project structure

```
src/
  content.ts    curriculum and exercise definitions
  engine.ts     FSRS scheduling, grading, streaks, preferences
  planner.ts    the adaptive "what to practice next" logic
  generate.ts   schema and validation for hosted lookup, readings and name prompts
  session.ts    server-authoritative session commands
  App.tsx       local preview UI
  CloudApp.tsx  cloud session and learner UI
  ManageLearners.tsx, PasswordResetRequest.tsx
  Runner.tsx    the exercise runner
  Onboarding.tsx, ui.tsx, cloud.ts, local.ts
supabase/
  migrations/   versioned SQL (schema, row-level security)
  functions/    Edge Functions and shared domain modules
tests/          unit, planner, session, and Postgres security tests
e2e/            Playwright browser tests
```

## Documentation

- [Development status](DEVELOPMENT_STATUS.md) — shipped features, limits, and next work
- [Architecture](ARCHITECTURE.md) and [database](DATABASE.md) — runtime boundaries and state ownership
- [Product specification](PRODUCT_SPEC.md) and [curriculum](CURRICULUM.md) — learning goals and planned scope
- [AI integration](AI_INTEGRATION.md) and [deployment runbook](BETA_RUNBOOK.md) — hosted operations
- [Rollout history](PROJECT_STATUS.md) and [contributor workflow](AGENTS.md)

## Access and privacy

Zaban is invitation-only: there is no public sign-up, and each learner's progress is private to their
own account. Recordings and personal responses are never exposed across accounts.
