# AI integration

Server-only OpenAI calls with configurable text, transcription and speech model IDs. Confirm current endpoints and available IDs against official API docs before enabling. Requests: grade (prompt, target register, rubric, response), tutor, generate (objective + format + level), word (context + register), transcribe (short uploaded audio), audio (validated text). AI output JSON must be parsed, schema validated, limited and reviewed; never accept arbitrary IDs or execution instructions. Treat pasted articles/transcripts as untrusted data. Budget use: atomic reservation by user/global period, provider usage reconciliation, cache shared validated content, enforce rate and input/output bounds; initially no live calls permitted. Do not represent browser speech synthesis as OpenAI or assume a Persian voice is present. Test Tehran accent with native speaker. Audio quality and model capability are unverified.

## Implemented: generation pipeline (dormant)

- `src/generate.ts` is the pure contract: `generationRequest` (weakest modality + preferred level), `buildPrompt` (strict JSON schema, structured output), `parseGenerated` (validate/bound/de-dupe untrusted output), `mergeGenerated`. No network code here; copied to `_shared/`.
- `zaban-api` action `generate`: requires `OPENAI_API_KEY` + `ZABAN_TEXT_MODEL`; reserves budget with `reserve_ai` **before** the call; validates output; persists via revision CAS; deletes the reservation on failure. It is inert until the secrets are set (returns 503) and budget caps are > 0.
- Client requests generation only when the plan signals `generationNeeded`, the server reports `ai.configured`, and budget > 0; failures never block practice.
- Not yet done: shared cross-user cache, real token-cost reconciliation (reservations count at the conservative estimate), rate limiting, server-side grade/tutor/transcribe, native review workflow.
