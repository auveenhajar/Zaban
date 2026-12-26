import { describe, expect, it } from 'vitest';
import { recordingDuration, recordingSampleRate, recordingWave } from '../src/practice-audio';
import { audioCost, gradeCost, transcriptionCost } from '../supabase/functions/zaban-api/practice-cost';

describe('practice usage accounting', () => {
  it('meters brief feedback and a real verification sample at microdollar precision', () => {
    expect(gradeCost(287, 27, 0)).toBe(0.006);
    expect(gradeCost(1000, 100, 1000)).toBe(0.0135);
    expect(transcriptionCost(3)).toBe(0.0225);
    expect(transcriptionCost(15)).toBe(0.1125);
    expect(
      audioCost({
        input_tokens: 74,
        output_tokens: 108,
        input_token_details: { text_tokens: 74, audio_tokens: 0, cached_tokens: 0 },
        output_token_details: { text_tokens: 53, audio_tokens: 55 },
      }),
    ).toBe(0.1272);
  });
  it('keeps the reservation when provider usage cannot be priced reliably', () => {
    expect(gradeCost(100, 10, 101)).toBeNull();
    expect(transcriptionCost(undefined)).toBeNull();
    expect(audioCost({ input_tokens: 74, output_tokens: 108 })).toBeNull();
  });
  it('derives the time limit from the PCM samples and rejects forged headers and overlong uploads', () => {
    const valid = recordingWave(new Float32Array(17 * recordingSampleRate));
    expect(recordingDuration(valid.buffer)).toBe(15);
    expect(recordingDuration(recordingWave(new Float32Array(recordingSampleRate / 2)).buffer)).toBe(0.5);
    expect(recordingDuration(new ArrayBuffer(valid.length + 2))).toBeNull();
    const header = new DataView(valid.buffer);
    header.setUint32(24, 8000, true);
    expect(recordingDuration(valid.buffer)).toBeNull();
  });
});
