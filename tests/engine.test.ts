import { describe, it, expect } from 'vitest';
import { lessons, type Exercise } from '../src/content';
import {
  fresh,
  record,
  complete,
  streak,
  normalize,
  matches,
  due,
  reminderSlot,
  reserveBudget,
  reviewKey,
  dateKey,
} from '../src/engine';
const at = new Date('2026-12-25T19:00:00Z');
const e: Exercise = {
  id: 'x',
  kind: 'type',
  skill: 'spelling',
  concept: 'کتاب',
  prompt: 'Book',
  answers: ['کتاب'],
  explanation: 'Book',
};
describe('learning engine', () => {
  it('seeds 28 distinct, nonempty lessons', () => {
    expect(lessons).toHaveLength(28);
    expect(new Set(lessons.map((x) => x.id)).size).toBe(28);
    expect(lessons.every((x) => x.exercises.length > 0)).toBe(true);
  });
  it('normalizes Persian Unicode variants but does not forgive spelling', () => {
    expect(normalize('كِتاب‌!')).toBe('کتاب');
    expect(matches(e, 'كِتاب')).toBe(true);
    expect(matches(e, 'کتب')).toBe(false);
  });
  it('supports accepted alternatives', () => {
    expect(matches({ ...e, answers: ['می‌خواهم', 'می‌خوام'] }, 'می خوام')).toBe(true);
  });
  it('schedules using FSRS and keeps modalities separate', () => {
    let s = record(fresh(), e, 'کتاب', true, false, 'a', at);
    const k = reviewKey(e);
    expect(s.reviews[k].card.reps).toBe(1);
    s = record(s, { ...e, skill: 'reading' }, 'no', false, false, 'b', at);
    expect(Object.keys(s.reviews)).toHaveLength(2);
    expect(s.reviews[k].card.reps).toBe(1);
    expect(due(s, new Date('2027-12-25')).length).toBe(2);
  });
  it('does not duplicate attempts or XP', () => {
    const s = record(fresh(), e, 'کتاب', true, false, 'a', at);
    expect(record(s, e, 'کتاب', true, false, 'a', at)).toBe(s);
    expect(s.xp).toBe(10);
  });
  it('does not duplicate completed sessions or consume freezes twice', () => {
    let s = fresh();
    s.prefs.timezone = 'UTC';
    s = complete(s, 'L01', 'a', 20, new Date('2026-12-22T12:00Z'));
    s = complete(s, 'L02', 'b', 20, new Date('2026-12-25T12:00Z'));
    expect(s.freezes).toBe(0);
    expect(streak(s, new Date('2026-12-25T12:00Z'))).toBe(4);
    expect(complete(s, 'L02', 'b', 20, at)).toBe(s);
  });
  it('counts a day toward the streak only once the daily goal is met', () => {
    let s = fresh();
    s.prefs.timezone = 'UTC';
    s.prefs.goal = 20;
    // 10 minutes is below the 20-minute goal, so it does not qualify.
    s = complete(s, 'L01', 'a', 10, new Date('2026-12-25T12:00Z'));
    expect(streak(s, new Date('2026-12-25T12:00Z'))).toBe(0);
    // Reaching the goal qualifies the day.
    s = complete(s, 'L02', 'b', 12, new Date('2026-12-25T13:00Z'));
    expect(streak(s, new Date('2026-12-25T13:00Z'))).toBe(1);
  });
  it('checks local date and reminder suppression', () => {
    const p = { ...fresh().prefs, timezone: 'America/Los_Angeles', reminders: true, time: '17:00', goal: 20 };
    const t = new Date('2026-12-26T01:01:00Z');
    expect(dateKey(t, p.timezone)).toBe('2026-12-25');
    expect(reminderSlot(p, t, 0)).toBe(0);
    expect(reminderSlot(p, t, 20)).toBeNull();
    expect(reminderSlot(p, t, 0, [0])).toBeNull();
  });
  it('sends a standard 11:30 PM last call and never runs past it', () => {
    const p = { ...fresh().prefs, timezone: 'UTC', reminders: true, time: '23:00', goal: 20 };
    expect(reminderSlot(p, new Date('2026-12-25T23:30:00Z'), 0)).toBe(3);
    // A follow-up that would cross the cutoff simply never fires.
    expect(
      reminderSlot({ ...p, time: '23:20', follow1: 60, follow2: 120 }, new Date('2026-12-26T00:30:00Z'), 0),
    ).toBeNull();
    // No last call once the goal is met.
    expect(reminderSlot(p, new Date('2026-12-25T23:30:00Z'), 20)).toBeNull();
  });
  it('fails budget reservation if over limit or malformed', () => {
    expect(reserveBudget(100, 20, 10, 130)).toBe(true);
    expect(reserveBudget(100, 20, 11, 130)).toBe(false);
    expect(reserveBudget(0, 0, -1, 100)).toBe(false);
  });
});
