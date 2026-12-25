# Zaban · زبان

Zaban is a private, adaptive Persian (Farsi) language-learning app. Its goal is simple: make daily
practice effortless. One tap starts a session tailored to what you actually need — new material, due
reviews, recently saved words, and the skills you're weakest in — without ever asking you to choose a
method or a category.

It's built for learners at any level: complete beginners, and heritage speakers who speak fluently but
read and write with less confidence. The app never conflates recognizing a word with producing it, and
it treats conversational Tehrani and standard written Persian as equally valid.

## Highlights

- **Adaptive placement.** A short first session samples every skill and sets an independent starting
  point for each, so fluent speakers aren't sent back to the alphabet.
- **One button, one plan.** The primary action either starts placement, resumes your unfinished session
  at the exact next exercise, or builds today's personalized practice.
- **Spaced repetition, done right.** Memory scheduling (FSRS) runs separately per skill and concept, so
  reading, writing, listening, and speaking each progress on their own.
- **Automatic recall.** Due reviews, past mistakes, and newly saved words resurface on their own.
- **Independent skill tracking.** Reading, writing, spelling, listening, speaking, vocabulary, and
  register each have their own progress.
- **Explore.** Graded Persian readings with a tap-to-define glossary and a personal vocabulary you can
  practice later.
- **Progress you can feel.** Daily goals, streaks with streak freezes, XP, and gems.
- **Mobile-first PWA.** Designed for the phone and installable to your home screen.

## Tech stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS, `ts-fsrs`, `lucide-react`.
- **Backend:** Supabase — Auth, Postgres with row-level security, and Edge Functions (Deno).
- **Modes:** a fully local preview for development (no backend required) and a cloud mode backed by
  Supabase.

The learning engine is pure, deterministic TypeScript shared between the browser and the server, so the
same logic grades and schedules practice in both places. The server is the source of truth for progress.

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
npm run format  # format with Prettier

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
  generate.ts   AI content-generation contract (prompt, schema, validation)
  session.ts    server-authoritative session commands
  App.tsx       local preview UI
  CloudApp.tsx  cloud (Supabase) UI
  Runner.tsx    the exercise runner
  Onboarding.tsx, ui.tsx, cloud.ts, local.ts
supabase/
  migrations/   versioned SQL (schema, row-level security)
  functions/    Edge Functions and shared domain modules
tests/          unit, planner, session, and Postgres security tests
e2e/            Playwright browser tests
```

## Documentation

- `PRODUCT_SPEC.md` — product vision and learner journey
- `ARCHITECTURE.md` — how the system is wired together
- `CURRICULUM.md` — the learning path and skill map
- `DATABASE.md` — data model and security model
- `AI_INTEGRATION.md` — server-side AI content generation
- `ROADMAP.md` / `DEV_ROADMAP.md` — direction and prioritized backlog
- `PROJECT_STATUS.md` — current implementation state

## Access and privacy

Zaban is invitation-only: there is no public sign-up, and each learner's progress is private to their
own account. Recordings and personal responses are never exposed across accounts.
