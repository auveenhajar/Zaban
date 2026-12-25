# Zaban | زبان
A private, adaptive Persian language-learning PWA — first development milestone, **not a production-ready service**.

## Run the local preview
Requires Node.js 22+ and npm.
```bash
npm ci
npm run dev
```
Open the URL shown by Vite. Choose a device or skip the walkthrough, then select the synthetic owner or learner account. The walk-through is remembered in this browser. Local progress is per preview account and persisted in localStorage; this is NOT real authentication or secure privacy isolation. Do not enter sensitive information or publish this preview as a real invitation-only service.

```bash
npm test
npm run build
npm run preview
```
The production build enables the manifest and service worker on localhost/HTTPS. On a Mac you can also use `npx vite --host 127.0.0.1`. Browser tests: `npx playwright install chromium && npm run test:e2e`. If you already have an actual Chromium executable, set CHROMIUM_PATH to its path.

## What to try
1. Press Start placement. Answer or skip the 20 baseline prompts; speaking is self-rated. Finish it, then press Start my personalized practice. Quit mid-session and resume at the exact next prompt.
2. Complete a lesson, review the calendar and freeze balance.
3. Save a new word. The daily planner pulls it, due cards and mistakes into practice automatically; Review remains optional.
4. Open Explore, tap glossary words, save them, paste text.
5. Open Profile to change goals/reminder preferences and export local progress.
6. In Admin create a local invitation, sign out, redeem it once, verify separate progress. It works only in the same browser storage.
7. Try recording a short spoken response; locally replay it. Persian device voice playback is only available if your browser exposes a Persian voice. No OpenAI calls.

## Hosted development setup
The dedicated Zaban Supabase has both versioned migrations and the 28-lesson draft seed. The private owner email is reserved in the database, not stored in source. No real Auth identity or active account is created yet.
The default frontend is still a local preview. For a cloud beta, configure the public variables in `.env.example` with `VITE_ZABAN_MODE=cloud`; configure hosted Auth to disable public signups and use the approved exact app redirect. Deploy the Edge Function with its shared modules only after testing, set its exact allowed origin/redirect and enable `ZABAN_SERVER_ENABLED`. Then provision a verified owner Auth account, test login/invitations/suspension/isolation/resume across devices, and verify no mock fallback. A cloud-mode build with missing configuration fails closed. No service role or OpenAI secrets in the frontend. GitHub Pages deployment remains manual; do not publish the preview as a real invitation-only app. No paid AI calls or production publishing authorized.
The cloud beta currently supports core learning, basic account admin, vocabulary, reader, and goal preferences; some preview features are not yet integrated in cloud mode (see STATUS).

## Documents
PRODUCT_SPEC, ARCHITECTURE, CURRICULUM, DATABASE, AI_INTEGRATION, ROADMAP, STATUS, AGENTS. See STATUS for realistic implementation/test state.

### Fast preview without installing npm dependencies
The delivered ZIP also contains the prebuilt `dist/` output. After unzipping, enter the Zaban directory in Terminal and run:
```bash
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```
Open http://127.0.0.1:8000 in your browser. This is just the local prototype, not a hosted app. Stop it with Ctrl+C.
