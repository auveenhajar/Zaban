import { describe, it, expect } from 'vitest';
import { fresh, reviewKey, type State } from '../src/engine';
import { lessons, readingForDay, readingLevels } from '../src/content';
import {
  buildPrompt,
  estimateCents,
  generationRequest,
  mergeGenerated,
  parseGenerated,
  parseDailyReadings,
  weakestModality,
  type GenerationSpec,
} from '../src/generate';
import { planDaily } from '../src/planner';
const at = new Date('2026-12-25T19:00:00Z');
const enrolled = (placement: State['placement'] = {}): State => ({ ...fresh(), onboarded: true, placement });
const spec: GenerationSpec = {
  modality: 'reading',
  level: 3,
  register: 'either',
  count: 3,
  focus: 'new',
  objectives: ['gist'],
};
const item = (over: Record<string, unknown> = {}) => ({
  kind: 'choice',
  concept: 'generated-one',
  prompt: 'What does این mean?',
  persian: 'این',
  choices: ['this', 'that'],
  answers: ['this'],
  explanation: 'این — this.',
  register: 'either',
  ...over,
});
describe('daily readings', () => {
  const sample = {
    Beginner: { text: 'امروز باران می‌بارد.', translation: 'It is raining today.' },
    Intermediate: {
      text: 'در بازار، فروشندگان مشغول گفت‌وگو بودند.',
      translation: 'At the market, vendors were chatting.',
    },
    Advanced: {
      text: 'خاطره‌های جمعی در گذر زمان دگرگون می‌شوند.',
      translation: 'Collective memories change over time.',
    },
  };
  it('rotates the fallback for every level on the next calendar day', () => {
    for (const level of readingLevels)
      expect(readingForDay(level, '2027-01-01')).not.toEqual(readingForDay(level, '2026-12-31'));
  });
  it('requires all three bilingual passages and rejects repeats from yesterday', () => {
    expect(parseDailyReadings(sample)).toEqual(sample);
    expect(parseDailyReadings({ ...sample, Advanced: undefined })).toBeNull();
    expect(parseDailyReadings({ ...sample, Advanced: sample.Beginner })).toBeNull();
    const yesterday = {
      Beginner: { ...sample.Beginner, text: 'امروز باران می بارد!' },
      Intermediate: readingForDay('Intermediate', '2026-12-25'),
      Advanced: readingForDay('Advanced', '2026-12-25'),
    };
    expect(parseDailyReadings(sample, yesterday)).toBeNull();
  });
});
describe('AI content generation domain (no network)', () => {
  it('targets the weakest modality and its preferred level', () => {
    const s = enrolled({ speaking: 10, reading: 90, script: 80 });
    expect(weakestModality(s)).toBe('speaking');
    const req = generationRequest(s);
    expect(req.modality).toBe('speaking');
    expect(req.level).toBe(1); // weak speaking => foundational oral level
    expect(req.count).toBe(8);
  });
  it('estimates a conservative positive budget', () => {
    expect(estimateCents(spec)).toBeGreaterThan(0);
    expect(estimateCents({ ...spec, count: 0 })).toBe(1);
  });
  it('builds a strict JSON schema for the model', () => {
    const { schema, user } = buildPrompt(spec);
    expect((schema as any).required).toContain('exercises');
    expect(user).toContain('reading');
    expect(JSON.stringify(schema)).toContain('choice');
  });
  it('parses, bounds and stamps generated exercises', () => {
    const out = parseGenerated(spec, { exercises: [item()] });
    expect(out).toHaveLength(1);
    expect(out[0].id.startsWith('gen:reading:')).toBe(true);
    expect(out[0].skill).toBe('reading');
    expect(out[0].level).toBe(3);
  });
  it('rejects malformed, unknown-kind, over-long and inconsistent choice items', () => {
    const bad = [
      item({ kind: 'essay' }),
      item({ prompt: 'x'.repeat(400) }),
      item({ choices: ['a', 'b'], answers: ['c'] }),
      item({ answers: [] }),
      'not an object',
    ];
    expect(parseGenerated(spec, { exercises: bad })).toHaveLength(0);
  });
  it('de-duplicates against existing content and within a batch, and caps at the request count', () => {
    const a = item({ concept: 'dup', prompt: 'Same prompt' });
    const existing = [reviewKey({ ...a, id: 'x', skill: 'reading' } as any)];
    expect(parseGenerated(spec, { exercises: [a] }, existing)).toHaveLength(0);
    expect(parseGenerated(spec, { exercises: [a, a] })).toHaveLength(1);
    expect(
      parseGenerated(
        { ...spec, count: 1 },
        { exercises: [item({ concept: 'a', prompt: 'p1' }), item({ concept: 'b', prompt: 'p2' })] },
      ),
    ).toHaveLength(1);
  });
  it('merges idempotently and keeps FSRS keys distinct', () => {
    const s = enrolled();
    const gen = parseGenerated(spec, { exercises: [item()] });
    const once = mergeGenerated(s, gen);
    expect(once.generated).toHaveLength(1);
    expect(mergeGenerated(once, gen)).toBe(once);
  });
  it('feeds generated content into daily practice when the seed pool is exhausted', () => {
    const s = enrolled();
    s.attempts = lessons
      .flatMap((l) => l.exercises)
      .map((e, i) => ({
        id: String(i),
        exerciseId: e.id,
        skill: e.skill,
        concept: e.concept,
        correct: true,
        assisted: false,
        response: e.answers[0] || '',
        at: at.toISOString(),
      }));
    const gen = parseGenerated(
      { ...spec, count: 1 },
      { exercises: [item({ concept: 'fresh-concept', prompt: 'A newly generated prompt' })] },
    );
    const withGen = mergeGenerated(s, gen);
    const plan = planDaily(withGen, at);
    expect(gen).toHaveLength(1);
    expect(plan.exercises.some((e) => e.id === gen[0].id)).toBe(true);
  });
});
