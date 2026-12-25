import { describe, it, expect } from 'vitest';
import { lessons, type Exercise } from '../src/content';
import { fresh, record, reviewKey, type State, modalities } from '../src/engine';
import {
  planDaily,
  placementPlan,
  placementScores,
  beginPlan,
  advancePlan,
  skillEstimate,
  savedWordExercise,
} from '../src/planner';
const at = new Date('2026-12-25T19:00:00Z'),
  ex = lessons.flatMap((l) => l.exercises);
const enrolled = (placement: State['placement'] = {}): State => ({ ...fresh(), onboarded: true, placement });
const lessonFor = (e: Exercise) => lessons.find((l) => l.exercises.some((x) => x.id === e.id));
describe('one-button adaptive learning', () => {
  it('makes placement the first action and samples every skill', () => {
    const plan = planDaily(fresh(), at);
    expect(plan.assessment).toBe(true);
    expect(new Set(plan.exercises.map((x) => x.skill))).toEqual(new Set(modalities));
    expect(new Set(plan.exercises.map((x) => x.id)).size).toBe(plan.exercises.length);
  });
  it('separates self-rated oral proficiency, skipped questions and measured reading', () => {
    const { placement, selfReported } = placementScores([
      { skill: 'reading', correct: true, exerciseId: 'a' },
      { skill: 'reading', correct: false, exerciseId: 'b', assessed: false },
      { skill: 'speaking', correct: true, selfRated: true, exerciseId: 'c' },
      { skill: 'listening', correct: false, assessed: false, exerciseId: 'd' },
    ]);
    expect(placement).toEqual({ reading: 100 });
    expect(selfReported).toEqual({ speaking: 100 });
  });
  it('chooses independent oral starting points for a beginner versus a fluent heritage learner', () => {
    const novice = planDaily(enrolled({ speaking: 0, listening: 0, script: 0, reading: 0 }), at);
    const heritage = planDaily(enrolled({ speaking: 100, listening: 100, script: 0, reading: 0 }), at);
    const a = novice.exercises.find((e) => e.skill === 'speaking' || e.skill === 'listening')!,
      b = heritage.exercises.find((e) => e.skill === 'speaking' || e.skill === 'listening')!;
    expect(lessonFor(a)?.level).toBe(1);
    expect(lessonFor(b)?.level).toBeGreaterThan(1);
    expect(heritage.exercises.some((e) => e.skill === 'script')).toBe(true);
    expect(novice.exercises.map((e) => e.id)).not.toEqual(heritage.exercises.map((e) => e.id));
  });
  it('automatically resurfaces a forgotten word from FSRS and leaves other learners untouched', () => {
    let own = enrolled();
    const e = ex.find((e) => e.skill === 'spelling' && e.concept === 'کتاب')!;
    own = record(own, e, 'کتب', false, false, 'miss', new Date('2026-12-23T19:00:00Z'));
    const plan = planDaily(own, at),
      other = planDaily(enrolled(), at);
    const item = plan.exercises.find((x) => reviewKey(x) === reviewKey(e));
    expect(item).toBeDefined();
    expect(plan.reasons?.[item!.id]).toBe('due');
    expect(Object.values(other.reasons || {})).not.toContain('due');
  });
  it('automatically adds custom vocabulary into the daily mix', () => {
    const s = { ...enrolled(), words: [{ fa: 'همدلی', en: 'Empathy' }] };
    const p = planDaily(s, at);
    expect(p.exercises.some((e) => e.id === 'saved:همدلی')).toBe(true);
    expect(p.reasons?.['saved:همدلی']).toBe('saved');
  });
  it('keeps going with targeted maintenance when the seed pool has been exhausted', () => {
    const s = enrolled();
    s.attempts = ex.map((e, i) => ({
      id: String(i),
      exerciseId: e.id,
      skill: e.skill,
      concept: e.concept,
      correct: true,
      assisted: false,
      response: e.answers[0] || '',
      at: at.toISOString(),
    }));
    const p = planDaily(s, at);
    expect(p.generationNeeded).toBe(true);
    expect(p.exercises.length).toBeGreaterThan(0);
    expect(Object.values(p.reasons || {})).toContain('maintenance');
    expect(new Set(p.exercises.map(reviewKey)).size).toBe(p.exercises.length);
  });
  it('asks for new content proactively, keeping a reserve of unseen material', () => {
    const attempt = (e: Exercise, i: number) => ({
      id: String(i),
      exerciseId: e.id,
      skill: e.skill,
      concept: e.concept,
      correct: true,
      assisted: false,
      response: e.answers[0] || '',
      at: at.toISOString(),
    });
    const plenty = enrolled();
    plenty.attempts = ex.slice(0, 50).map(attempt);
    expect(planDaily(plenty, at).generationNeeded).toBe(false);
    const nearlyDone = enrolled();
    nearlyDone.attempts = ex.slice(0, ex.length - 5).map(attempt);
    expect(planDaily(nearlyDone, at).generationNeeded).toBe(true);
  });
  it('resumes the exact session and cursor after interruption', () => {
    const s = enrolled();
    const plan = beginPlan(planDaily(s, at), 'session', '2026-12-25');
    const e = plan.exercises[0];
    const progressed = advancePlan(plan, { exerciseId: e.id, skill: e.skill, correct: true }, 1000);
    expect(progressed.cursor).toBe(1);
    expect(
      planDaily({ ...s, pendingSession: JSON.parse(JSON.stringify(progressed)) }, new Date('2026-12-26')),
    ).toEqual(progressed);
    expect(advancePlan(progressed, { exerciseId: e.id, skill: e.skill, correct: true }, 1000)).toBe(
      progressed,
    );
  });
  it('uses recent independent modality performance rather than a global level', () => {
    const s = enrolled({ script: 0, reading: 100, speaking: 100 });
    expect(skillEstimate(s, 'reading')).toBe(100);
    expect(skillEstimate(s, 'script')).toBe(0);
    const e = ex.find((x) => x.skill === 'reading')!;
    const n = record(s, e, 'wrong', false, false, 'a', at);
    expect(skillEstimate(n, 'reading')).toBeLessThan(100);
    expect(skillEstimate(n, 'speaking')).toBe(100);
  });
});
