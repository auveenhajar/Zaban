import { describe, it, expect } from 'vitest';
import { fresh } from '../src/engine';
import { answeredExercise, mutateSession, needsLanguageGrade } from '../src/session';
import { lessons } from '../src/content';
const session = '12345678-1234-4234-8234-123456789012',
  attempt = '12345678-1234-4234-8234-123456789013',
  now = new Date('2026-12-25T19:00:00Z');
describe('server adaptive session contract', () => {
  it('allows pronunciation only for the most recently answered exercise and its saved attempt', () => {
    const started = mutateSession(fresh(), { action: 'start', session_id: session }, now);
    const [first, second] = started.pendingSession!.exercises;
    expect(() => answeredExercise(started, session, first.id, attempt)).toThrow();
    const answered = mutateSession(
      started,
      {
        action: 'answer',
        session_id: session,
        exercise_id: first.id,
        attempt_id: attempt,
        response: '',
        unknown: true,
      },
      now,
    );
    expect(answeredExercise(answered, session, first.id, attempt)).toMatchObject({
      exercise: first,
      result: { attemptId: attempt, unknown: true },
    });
    expect(() => answeredExercise(answered, session, second.id, attempt)).toThrow();
    expect(() => answeredExercise(answered, session, first.id, session)).toThrow();
    expect(() => answeredExercise(answered, attempt, first.id, attempt)).toThrow();
  });
  it('saves a mini-lesson on the active cursor without changing recall scores or repeating its time on retry', () => {
    const initial = fresh();
    initial.prefs.timezone = 'UTC';
    const s = mutateSession(initial, { action: 'start', session_id: session }, now);
    s.pendingSession!.miniLesson = { id: 'spoken-written', before: 0 };
    const command = {
      action: 'mini_lesson' as const,
      session_id: session,
      lesson_id: 'spoken-written',
      total_elapsed_ms: 30000,
    };
    expect(() => mutateSession(s, { ...command, lesson_id: 'unrelated' }, now)).toThrow();
    const dismissed = mutateSession(s, command, now);
    expect(dismissed).toMatchObject({
      pendingSession: { cursor: 0, elapsedMs: 30000, results: [], miniLesson: { dismissed: true } },
      miniLessonDates: { 'spoken-written': '2026-12-25' },
      attempts: [],
      xp: 0,
    });
    expect(mutateSession(dismissed, command, now)).toBe(dismissed);
    expect(
      mutateSession(
        dismissed,
        { action: 'pause', session_id: session, cursor: 0, total_elapsed_ms: 30000 },
        now,
      ).activity['2026-12-25'],
    ).toBe(0.5);
  });
  it('credits paused time once and finishes the resumed session without double counting', () => {
    const initial = fresh();
    initial.prefs.timezone = 'UTC';
    let s = mutateSession(initial, { action: 'start', session_id: session }, now);
    const e = s.pendingSession!.exercises[0];
    s.pendingSession!.exercises = [e];
    const pause = { action: 'pause' as const, session_id: session, cursor: 0, total_elapsed_ms: 30000 };
    s = mutateSession(s, pause, now);
    expect(s.activity['2026-12-25']).toBe(0.5);
    expect(s.pendingSession?.cursor).toBe(0);
    expect(s.gems).toBe(0);
    expect(mutateSession(s, pause, now)).toBe(s);
    s = mutateSession(
      s,
      {
        action: 'answer',
        session_id: session,
        exercise_id: e.id,
        attempt_id: attempt,
        response: e.answers[0],
        elapsed_ms: 45000,
        total_elapsed_ms: 45000,
      },
      now,
    );
    expect(s.pendingSession?.elapsedMs).toBe(45000);
    expect(s.pendingSession?.cursor).toBe(1);
    expect(mutateSession(s, pause, now)).toBe(s);
    s = mutateSession(s, { action: 'finish', session_id: session }, now);
    expect(s.activity['2026-12-25']).toBe(0.75);
    expect(s.gems).toBe(5);
  });
  it('charges 500 gems for new streak freezes and keeps the existing inventory cap', () => {
    expect(() => mutateSession({ ...fresh(), gems: 499 }, { action: 'freeze' }, now)).toThrow();
    const purchased = mutateSession({ ...fresh(), gems: 500 }, { action: 'freeze' }, now);
    expect(purchased).toMatchObject({ gems: 0, freezes: 3 });
    expect(() => mutateSession({ ...purchased, gems: 500 }, { action: 'freeze' }, now)).toThrow();
  });
  it('starts placement once and resumes the same cursor', () => {
    const s = mutateSession(fresh(), { action: 'start', session_id: session }, now);
    expect(s.pendingSession?.assessment).toBe(true);
    expect(mutateSession(s, { action: 'start', session_id: attempt }, now)).toBe(s);
  });
  it('grades from server exercise content and prevents duplicate progress', () => {
    let s = mutateSession(fresh(), { action: 'start', session_id: session }, now);
    const e = s.pendingSession!.exercises[0];
    const c = {
      action: 'answer' as const,
      session_id: session,
      exercise_id: e.id,
      attempt_id: attempt,
      response: e.answers[0],
    };
    s = mutateSession(s, c, now);
    expect(s.pendingSession?.cursor).toBe(1);
    expect(s.xp).toBe(10);
    expect(mutateSession(s, c, now)).toBe(s);
  });
  it('rejects out of order answers, forged exercise IDs, and premature finish', () => {
    const s = mutateSession(fresh(), { action: 'start', session_id: session }, now);
    expect(() =>
      mutateSession(
        s,
        { action: 'answer', session_id: session, exercise_id: 'fake', attempt_id: attempt, response: 'foo' },
        now,
      ),
    ).toThrow();
    expect(() => mutateSession(s, { action: 'finish', session_id: session }, now)).toThrow();
  });
  it('does not convert skipped exercises into false mastery', () => {
    const s = mutateSession(fresh(), { action: 'start', session_id: session }, now);
    const e = s.pendingSession!.exercises[0];
    const n = mutateSession(
      s,
      {
        action: 'answer',
        session_id: session,
        exercise_id: e.id,
        attempt_id: attempt,
        response: '',
        skip: true,
      },
      now,
    );
    expect(n.attempts).toHaveLength(0);
    expect(n.pendingSession?.results?.[0].assessed).toBe(false);
  });
  it('prevents a browser from sending a state replacement or changing role', () => {
    expect(() => mutateSession(fresh(), { action: 'set_state', role: 'admin' } as never, now)).toThrow();
  });
  it('routes all submitted free responses to feedback but preserves exact scoring for spelling and dictation', () => {
    const exercises = lessons.flatMap((l) => l.exercises);
    const writing = exercises.find((e) => e.skill === 'writing' && e.kind === 'type')!;
    const s = mutateSession(fresh(), { action: 'start', session_id: session }, now);
    s.pendingSession!.exercises = [writing];
    const c = {
      action: 'answer' as const,
      session_id: session,
      exercise_id: writing.id,
      attempt_id: attempt,
      response: 'سلام چطوری',
      correct: true,
    };
    expect(needsLanguageGrade(writing, c)).toBe(true);
    expect(needsLanguageGrade(writing, { ...c, response: writing.answers[0] })).toBe(true);
    for (const e of exercises.filter((e) => e.choices?.length)) expect(needsLanguageGrade(e, c)).toBe(false);
    const spelling = exercises.find((e) => e.kind === 'type' && e.skill === 'spelling')!;
    const dictation = exercises.find((e) => e.audio && !e.choices?.length)!;
    for (const e of [spelling, dictation]) {
      const state = { ...s, pendingSession: { ...s.pendingSession!, exercises: [e] } };
      const cmd = { ...c, exercise_id: e.id, response: 'incorrect', played: true };
      expect(needsLanguageGrade(e, cmd)).toBe(true);
      const graded = mutateSession(state, cmd, now, { correct: true, feedback: 'Check the letters.' });
      expect(graded.pendingSession?.results?.[0]).toMatchObject({
        correct: false,
        feedback: 'Check the letters.',
      });
    }
    expect(needsLanguageGrade(dictation, c)).toBe(false);
    expect(needsLanguageGrade(dictation, { ...c, played: true, revealed: true })).toBe(false);
    expect(mutateSession(s, c, now).attempts[0].correct).toBe(false);
    const evaluation = { correct: true, feedback: 'Natural in conversation.' };
    const n = mutateSession(s, c, now, evaluation);
    expect(n.attempts[0].correct).toBe(true);
    expect(n.pendingSession?.results?.[0]).toMatchObject({
      ...evaluation,
      attemptId: attempt,
      assessed: true,
    });
    expect(mutateSession(n, c, now, evaluation)).toBe(n);
  });
  it('records a learner-declared miss without submitting text, scoring it as self-rated, or using AI', () => {
    const s = mutateSession(fresh(), { action: 'start', session_id: session }, now);
    const speaking = s.pendingSession!.exercises.find((e) => e.kind === 'speak')!;
    s.pendingSession!.exercises = [speaking];
    const c = {
      action: 'answer' as const,
      session_id: session,
      exercise_id: speaking.id,
      attempt_id: attempt,
      response: 'placeholder',
      unknown: true,
      self_correct: true,
    };
    expect(needsLanguageGrade(speaking, c)).toBe(false);
    const n = mutateSession(s, c, now);
    expect(n.attempts[0]).toMatchObject({ correct: false, skill: 'speaking', response: '' });
    expect(n.pendingSession?.results?.[0]).toMatchObject({ unknown: true, assessed: true, selfRated: false });
    expect(mutateSession(n, c, now)).toBe(n);
  });
  it('records transcribed speech as speaking practice, and retries a skip idempotently', () => {
    const s = mutateSession(fresh(), { action: 'start', session_id: session }, now);
    const speaking = s.pendingSession!.exercises.find((e) => e.kind === 'speak')!;
    s.pendingSession!.exercises = [speaking];
    const c = {
      action: 'answer' as const,
      session_id: session,
      exercise_id: speaking.id,
      attempt_id: attempt,
      response: '',
    };
    expect(() => mutateSession(s, c, now)).toThrow('recording');
    const transcript = 'سلام';
    const n = mutateSession(s, c, now, { correct: true, feedback: 'Natural greeting.', transcript });
    expect(n.attempts[0]).toMatchObject({ skill: 'speaking', response: transcript, assisted: false });
    expect(n.pendingSession?.results?.[0]).toMatchObject({ selfRated: false, assessed: true });
    const skipped = mutateSession(s, { ...c, skip: true }, now);
    expect(skipped.attempts).toHaveLength(0);
    expect(mutateSession(skipped, { ...c, skip: true }, now)).toBe(skipped);
  });
  it('accepts only valid daily reminder times before the last call', () => {
    const state = fresh();
    expect(mutateSession(state, { action: 'reminders', time: '23:29' }, now).prefs.time).toBe('23:29');
    for (const time of ['23:30', '23:31', '24:00', '7:00', '']) {
      expect(() => mutateSession(state, { action: 'reminders', time }, now)).toThrow(
        'Choose 11:29 PM or earlier.',
      );
    }
  });
});
