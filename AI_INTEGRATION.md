# AI integration

Server-only OpenAI calls with configurable text, transcription and speech model IDs. Confirm current endpoints and available IDs against official API docs before enabling. Requests: grade (prompt, target register, rubric, response), tutor, generate (objective + format + level), word (context + register), transcribe (short uploaded audio), audio (validated text). AI output JSON must be parsed, schema validated, limited and reviewed; never accept arbitrary IDs or execution instructions. Treat pasted articles/transcripts as untrusted data. Budget use: atomic reservation by user/global period, provider usage reconciliation, cache shared validated content, enforce rate and input/output bounds; initially no live calls permitted. Do not represent browser speech synthesis as OpenAI or assume a Persian voice is present. Test Tehran accent with native speaker. Audio quality and model capability are unverified.

## Vocabulary lookups and usage

- The authenticated `lookup` action uses `OPENAI_API_KEY` and `ZABAN_TEXT_MODEL`, requires an atomic one-cent budget reservation, validates the response with `src/generate.ts`, and saves the word via revision CAS. Practice exercise generation has been removed; previously saved exercises remain available.
- The owner-only Manage Learners report groups usage by UTC month, model, and purpose. New provider responses record input, cached input, and output tokens. Shared daily readings and legacy entries are separate from vocabulary lookups. Reservations are estimates; actual invoice reconciliation is not implemented.

## Daily Read Persian passages

- On the first eligible Explore visit for a learner-local date, the authenticated `daily_readings` action can generate one bilingual set covering Beginner, Intermediate, and Advanced. A service-role-only row keyed by date prevents duplicate provider calls and shares the validated set across learners.
- The generation path requires `ZABAN_DAILY_READINGS_ENABLED=true`, configured text model credentials, and an atomic four-cent reservation against the existing account and global budgets. Enable only after owner spending approval and checking the selected model's pricing. Keep the reservation after a provider attempt because that attempt may have been billed.
- The reader uses its built-in rotation when the daily set is unavailable. No paid calls were made to verify this feature.
