import { describe, it, expect } from 'vitest';
import { fresh } from '../src/engine';
import { mutateSession } from '../src/session';
const session = '12345678-1234-4234-8234-123456789012',
  attempt = '12345678-1234-4234-8234-123456789013',
  now = new Date('2026-12-25T19:00:00Z');
describe('server adaptive session contract', () => {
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
