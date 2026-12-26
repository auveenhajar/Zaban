import { lessons } from './content.ts';
import { complete, dateKey, matches, record, type State } from './engine.ts';
import { advancePlan, beginPlan, planDaily, placementScores, type Result } from './planner.ts';
export type SessionCommand =
  | { action: 'start'; session_id: string }
  | {
      action: 'answer';
      session_id: string;
      exercise_id: string;
      attempt_id: string;
      response: string;
      skip?: boolean;
      revealed?: boolean;
      played?: boolean;
      self_correct?: boolean;
      elapsed_ms?: number;
    }
  | { action: 'finish'; session_id: string }
  | { action: 'word'; fa: string; en: string }
  | { action: 'word_remove'; fa: string }
  | { action: 'goal'; minutes: number }
  | { action: 'name'; faName: string }
  | {
      action: 'reminders';
      reminders?: boolean;
      time?: string;
      follow1?: number;
      follow2?: number;
      quietStart?: string;
      quietEnd?: string;
    }
  | { action: 'flag'; exercise_id: string }
  | { action: 'freeze' };
export class SessionError extends Error {}
const uuid = (s: unknown): s is string =>
  typeof s === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
export function mutateSession(s: State, c: SessionCommand, now = new Date()): State {
  switch (c.action) {
    case 'start': {
      if (!uuid(c.session_id)) throw new SessionError('Invalid session');
      if (s.pendingSession) return s;
      return {
        ...s,
        pendingSession: beginPlan(planDaily(s, now), c.session_id, dateKey(now, s.prefs.timezone)),
      };
    }
    case 'answer': {
      const p = s.pendingSession;
      if (
        s.attempts.some((a) => a.id === c.attempt_id) ||
        (p?.results?.some((r) => r.exerciseId === c.exercise_id) &&
          p.exercises[p.cursor || 0]?.id !== c.exercise_id)
      )
        return s;
      if (!p || p.sessionId !== c.session_id || !uuid(c.attempt_id))
        throw new SessionError('Session unavailable; refresh your practice.');
      const e = p.exercises[p.cursor || 0];
      if (!e || e.id !== c.exercise_id) throw new SessionError('Exercise out of sequence.');
      if (typeof c.response !== 'string' || c.response.length > 2000)
        throw new SessionError('Invalid response');
      const self = e.kind === 'speak' && typeof c.self_correct === 'boolean';
      if (!c.skip && e.kind === 'speak' && !self) throw new SessionError('Self-evaluate your spoken answer.');
      const assessed = !c.skip && (!e.audio || c.played === true) && (!c.revealed || self);
      const correct = c.skip ? false : self ? c.self_correct === true : matches(e, c.response);
      const result: Result = { skill: e.skill, exerciseId: e.id, correct, assessed, selfRated: self };
      const elapsed = typeof c.elapsed_ms === 'number' && Number.isFinite(c.elapsed_ms) ? c.elapsed_ms : 0;
      const n = assessed ? record(s, e, c.response, correct, !!c.revealed || self, c.attempt_id, now) : s;
      return { ...n, pendingSession: advancePlan(p, result, elapsed) };
    }
    case 'finish': {
      if (s.sessions[c.session_id]) return s;
      const p = s.pendingSession;
      if (!p || p.sessionId !== c.session_id || (p.cursor || 0) !== p.exercises.length)
        throw new SessionError('Finish the current practice first.');
      const results = p.results || [],
        measured = results.filter((x) => x.assessed !== false && !x.selfRated);
      let n = complete(s, p.id, c.session_id, (p.elapsedMs || 0) / 60000, now);
      if (p.assessment) {
        const scores = placementScores(results);
        n = {
          ...n,
          placement: scores.placement,
          selfReported: scores.selfReported,
          onboarded: true,
          assessments: [
            ...n.assessments,
            {
              at: now.toISOString(),
              score: measured.length
                ? Math.round((100 * measured.filter((x) => x.correct).length) / measured.length)
                : 0,
            },
          ],
        };
      }
      const seen = new Set(n.attempts.map((a) => a.exerciseId));
      return {
        ...n,
        pendingSession: undefined,
        completed: [
          ...new Set([
            ...n.completed,
            ...lessons.filter((l) => l.exercises.every((e) => seen.has(e.id))).map((l) => l.id),
          ]),
        ],
      };
    }
    case 'word': {
      if (
        typeof c.fa !== 'string' ||
        typeof c.en !== 'string' ||
        !c.fa.trim() ||
        !c.en.trim() ||
        c.fa.length > 200 ||
        c.en.length > 300
      )
        throw new SessionError('Invalid vocabulary');
      return s.words.some((w) => w.fa === c.fa.trim())
        ? s
        : { ...s, words: [...s.words, { fa: c.fa.trim(), en: c.en.trim() }] };
    }
    case 'word_remove': {
      if (typeof c.fa !== 'string') throw new SessionError('Invalid vocabulary');
      return { ...s, words: s.words.filter((w) => w.fa !== c.fa) };
    }
    case 'goal': {
      if (!Number.isInteger(c.minutes) || c.minutes < 5 || c.minutes > 60)
        throw new SessionError('Choose a goal between 5 and 60 minutes.');
      return { ...s, prefs: { ...s.prefs, goal: c.minutes } };
    }
    case 'name': {
      if (typeof c.faName !== 'string' || c.faName.length > 40) throw new SessionError('Invalid name');
      const faName = c.faName.trim();
      return { ...s, prefs: { ...s.prefs, faName: faName || undefined } };
    }
    case 'reminders': {
      const clock = /^([01]\d|2[0-3]):[0-5]\d$/;
      const p = { ...s.prefs };
      if (typeof c.reminders === 'boolean') p.reminders = c.reminders;
      if (typeof c.time === 'string' && clock.test(c.time) && c.time <= '23:30') p.time = c.time;
      if (typeof c.follow1 === 'number' && Number.isInteger(c.follow1) && c.follow1 >= 15 && c.follow1 <= 720)
        p.follow1 = c.follow1;
      if (
        typeof c.follow2 === 'number' &&
        Number.isInteger(c.follow2) &&
        c.follow2 > p.follow1 &&
        c.follow2 <= 1440
      )
        p.follow2 = c.follow2;
      if (typeof c.quietStart === 'string' && clock.test(c.quietStart)) p.quietStart = c.quietStart;
      if (typeof c.quietEnd === 'string' && clock.test(c.quietEnd)) p.quietEnd = c.quietEnd;
      return { ...s, prefs: p };
    }
    case 'flag': {
      if (
        !lessons.some((l) => l.exercises.some((e) => e.id === c.exercise_id)) &&
        !(s.generated ?? []).some((e) => e.id === c.exercise_id)
      )
        throw new SessionError('Unknown exercise');
      return s.flags.includes(c.exercise_id) ? s : { ...s, flags: [...s.flags, c.exercise_id] };
    }
    case 'freeze': {
      if (s.freezes >= 3 || s.gems < 25) throw new SessionError('Not enough gems or already at the limit');
      return { ...s, freezes: s.freezes + 1, gems: s.gems - 25 };
    }
    default:
      throw new SessionError('Unsupported action');
  }
}
