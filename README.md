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
1. Run several alphabet exercises; check feedback, XP, and saved history.
2. Complete a lesson, review the calendar and freeze balance.
3. Open Review, add vocabulary, practice it, and see FSRS due cards.
4. Open Explore, tap glossary words, save them, paste text.
5. Open Profile to change goals/reminder preferences and export local progress.
6. In Admin create a local invitation, sign out, redeem it once, verify separate progress. It works only in the same browser storage.
7. Try recording a short spoken response; locally replay it. Persian device voice playback is only available if your browser exposes a Persian voice. No OpenAI calls.

## Next step — authorization needed
Create a NEW GitHub repository named Zaban and dedicated Supabase project. Keep this separate from OHSU and FractureScore. Before any hosted changes, confirm which repo/project to use and authorize development infrastructure. We can then implement and validate the production authentication/data adapter, apply migration against a disposable local/dev Supabase instance, configure disabled public sign-up and secure admin bootstrap, and test RLS. Do not send service-role or OpenAI secrets in chat; enter them as server-side secrets through approved setup. Supabase URL and publishable/anon key can be public; service key must never ship. OpenAI model IDs and actual pricing/availability must be verified before integration and the owner must define a budget. VAPID keys, notification scheduler and secure subscription handling also need configuration. 
No production deployment or paid API calls are authorized by this package. GitHub Pages workflow is manual and currently builds the LOCAL preview, not a secure service; do not run it until the preview is explicitly approved, or production adapter is completed.

## Documents
PRODUCT_SPEC, ARCHITECTURE, CURRICULUM, DATABASE, AI_INTEGRATION, ROADMAP, STATUS, AGENTS. See STATUS for realistic implementation/test state.

### Fast preview without installing npm dependencies
The delivered ZIP also contains the prebuilt `dist/` output. After unzipping, enter the Zaban directory in Terminal and run:
```bash
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```
Open http://127.0.0.1:8000 in your browser. This is just the local prototype, not a hosted app. Stop it with Ctrl+C.
