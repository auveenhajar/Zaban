// USD per million tokens is also microdollars per token. See AI_INTEGRATION.md.
export const practiceModels = {
  grade: 'gpt-4o-mini',
  transcription: 'gpt-transcribe',
  audio: 'gpt-realtime-2.1-mini',
} as const;
export const gradeOutputLimit = 256;
export const gradePromptByteLimit = 10000;

function tokens(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

// Return cents rounded up to the nearest microdollar. Null keeps the reservation held.
export function gradeCost(input: unknown, output: unknown, cached: unknown): number | null {
  if (!tokens(input) || !tokens(output) || !tokens(cached) || cached > input || !input) return null;
  return Math.ceil(((input - cached) * 150 + cached * 75 + output * 600) / 1000) / 10000;
}

export function transcriptionCost(seconds: unknown): number | null {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds <= 0) return null;
  return Math.ceil(seconds * 75) / 10000; // $0.0045/minute
}

type RealtimeUsage = {
  input_tokens?: unknown;
  output_tokens?: unknown;
  input_token_details?: {
    text_tokens?: unknown;
    audio_tokens?: unknown;
    image_tokens?: unknown;
    cached_tokens?: unknown;
  };
  output_token_details?: { text_tokens?: unknown; audio_tokens?: unknown };
};

export function audioCost(usage: RealtimeUsage | undefined): number | null {
  const input = usage?.input_tokens;
  const output = usage?.output_tokens;
  const outText = usage?.output_token_details?.text_tokens;
  const outAudio = usage?.output_token_details?.audio_tokens;
  if (
    !tokens(input) ||
    !tokens(output) ||
    !tokens(outText) ||
    !tokens(outAudio) ||
    outText + outAudio !== output ||
    !outAudio ||
    usage?.input_token_details?.text_tokens !== input ||
    usage?.input_token_details?.audio_tokens !== 0 ||
    (usage?.input_token_details?.image_tokens ?? 0) !== 0
  )
    return null;
  const cached = usage.input_token_details.cached_tokens ?? 0;
  if (!tokens(cached) || cached > input) return null;
  return Math.ceil(((input - cached) * 600 + cached * 60 + outText * 2400 + outAudio * 20000) / 1000) / 10000;
}
