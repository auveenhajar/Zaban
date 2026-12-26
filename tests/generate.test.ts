import { describe, it, expect } from 'vitest';
import { fresh } from '../src/engine';
import { lessons, readingForDay, readingLevels, type Exercise } from '../src/content';
import { parseDailyReadings, persianName } from '../src/generate';
import { planDaily } from '../src/planner';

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

it('accepts a Persian spelling and rejects mixed script and empty model output', () => {
  expect(persianName(' ميسون ')).toBe('میسون');
  expect(persianName('علی‌رضا نوری')).toBe('علی‌رضا نوری');
  expect(persianName('Mason')).toBeNull();
  expect(persianName('میسون Mason')).toBeNull();
  expect(persianName('   ')).toBeNull();
});

it('keeps previously saved generated exercises available for practice', () => {
  const at = new Date('2026-12-25T19:00:00Z');
  const exercise: Exercise = {
    id: 'gen:reading:existing',
    kind: 'choice',
    skill: 'reading',
    concept: 'previously-generated',
    prompt: 'What does این mean?',
    choices: ['this', 'that'],
    answers: ['this'],
    explanation: 'این — this.',
    register: 'either',
    level: 3,
  };
  const state = { ...fresh(), onboarded: true, generated: [exercise] };
  state.attempts = lessons
    .flatMap((lesson) => lesson.exercises)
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
  expect(planDaily(state, at).exercises.some((e) => e.id === exercise.id)).toBe(true);
});
