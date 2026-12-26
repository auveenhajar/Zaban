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
    expect(reminderSlot(p, new Date('2026-12-26T01:00:00Z'), 0)).toBe(0);
    expect(reminderSlot(p, t, 0)).toBeNull();
    expect(reminderSlot(p, t, 20)).toBeNull();
  });
  it.each([
    ['19:00', '21:15'],
    ['21:30', '22:30'],
    ['21:31', '22:30'],
  ])('schedules %s and its midpoint %s only before the daily goal is met', (time, halfway) => {
    const prefs = { ...fresh().prefs, timezone: 'UTC', time, goal: 20 };
    for (const [slot, at] of [
      [0, time],
      [1, halfway],
      [3, '23:30'],
    ] as const) {
      const now = new Date(`2026-12-25T${at}:00Z`);
      expect(reminderSlot(prefs, now, 19)).toBe(slot);
      expect(reminderSlot(prefs, now, 20)).toBeNull();
    }
  });
  it('never overlaps the last call or sends after it, even with legacy times', () => {
    const prefs = { ...fresh().prefs, timezone: 'UTC', time: '23:29' };
    const at = (time: string) => new Date(`2026-12-25T${time}:00Z`);
    expect(reminderSlot(prefs, at('23:28'), 0)).toBeNull();
    expect(reminderSlot(prefs, at('23:29'), 0)).toBe(0);
    expect(reminderSlot(prefs, at('23:30'), 0)).toBe(3);
    expect(reminderSlot(prefs, at('23:31'), 0)).toBeNull();
    expect(reminderSlot({ ...prefs, time: '23:30' }, at('23:30'), 0)).toBe(3);
    expect(reminderSlot({ ...prefs, time: '23:31' }, at('23:31'), 0)).toBeNull();
  });
  it('fails budget reservation if over limit or malformed', () => {
    expect(reserveBudget(100, 20, 10, 130)).toBe(true);
    expect(reserveBudget(100, 20, 11, 130)).toBe(false);
    expect(reserveBudget(0, 0, -1, 100)).toBe(false);
  });
});
