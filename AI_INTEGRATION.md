# AI integration

OpenAI calls use Supabase Edge Function secrets. Keep model IDs configurable, reserve against both account and app budgets, and validate provider output before it can affect progress.

## Practice feedback and audio

- Practice AI requires `ZABAN_PRACTICE_AI_ENABLED=true` plus `OPENAI_API_KEY`. Enabling this for signed-in learners incurs provider charges and requires explicit owner approval. The practice meter prices `gpt-4o-mini`, `gpt-transcribe`, and `gpt-realtime-2.1-mini`. Unpriced model overrides fail closed. The speech model uses the server-to-server Realtime WebSocket API.
- The authenticated `audio` action renders the current exercise's Persian script. Its pre-call ceiling is $0.012 per new synthesis; a warm Edge instance can reuse a recent clip and the learner can replay the already-loaded clip without another call. A supported device voice can still serve as a fallback. Revealed or skipped listening prompts do not update listening recall.
- The authenticated `answer` action accepts canonical mono PCM WAV. The browser prepares the clip from the local recording, and the server validates its format, length and 15-second maximum before reserving budget. Zaban forwards the clip to OpenAI for transcription and does not save the original recording; the transcript and score can be saved with progress. Speaking feedback evaluates wording and task completion from the transcript. It does not measure pronunciation. Unavailable grading or unclear speech can be retried or skipped unscored.
- The cloud answer action requests feedback for all submitted free-text answers and recorded responses, including exact matches. For meaning and register tasks it uses the AI verdict and can accept natural equivalents. Letter, spelling, and dictation scores still check the requested form; AI explains the result. Multiple choice, “I don't know,” skips, and already-revealed prompts do not use AI grading. An assessable “I don't know” counts as missed recall, so it can be reviewed again. New receptive material can use curated choices; recall and placement keep their production tasks.
- AI grading reserves up to $0.002; 15-second transcription reserves up to $0.0012. Speaking reserves both amounts atomically ($0.0032). Pricing uses the public OpenAI model rates verified 2026-12-26: grade $0.15/$0.075 cached/$0.60 per million tokens, transcription $0.0045/minute, and Realtime text $0.60/$0.06 cached/$2.40 and audio output $20 per million tokens. The ledger releases the unused hold when usage is metered, rounds up to the nearest microdollar, and keeps uncertain holds when billing data is missing. Model prices must be updated with their ceilings if rates change. Older requests retain their previous accounting. The app and account budgets apply to all AI usage; provider invoicing is separate. Native-speaker review and a physical-device audio check remain outstanding.

## Vocabulary lookups and usage

- The authenticated `lookup` action uses `OPENAI_API_KEY` and `ZABAN_TEXT_MODEL`, requires an atomic one-cent budget reservation, validates the response with `src/generate.ts`, and saves the word via revision CAS. Practice exercise generation has been removed; previously saved exercises remain available.
- The owner-only Manage Learners report groups usage by UTC month, model, and purpose. New provider responses record input, cached input, and output tokens. Shared daily readings and legacy entries are separate from vocabulary lookups. Reservations are estimates; actual invoice reconciliation is not implemented.

## Daily Read Persian passages

- On the first eligible Explore visit for a learner-local date, the authenticated `daily_readings` action can generate one bilingual set covering Beginner, Intermediate, and Advanced. A service-role-only row keyed by date prevents duplicate provider calls and shares the validated set across learners.
- The generation path requires `ZABAN_DAILY_READINGS_ENABLED=true`, configured text model credentials, and an atomic four-cent reservation against the existing account and global budgets. Enable only after owner spending approval and checking the selected model's pricing. Keep the reservation after a provider attempt because that attempt may have been billed.
- The reader uses its built-in rotation when the daily set is unavailable. No paid calls were made to verify this feature.
