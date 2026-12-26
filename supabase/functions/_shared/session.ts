import { lessons, type Exercise } from './content.ts';
import {
  complete,
  creditPracticeTime,
  dateKey,
  isReminderTime,
  matches,
  record,
  streakFreezeCost,
  type State,
} from './engine.ts';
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
      unknown?: boolean;
      revealed?: boolean;
      played?: boolean;
      self_correct?: boolean;
      elapsed_ms?: number;
      total_elapsed_ms?: number;
    }
  | { action: 'pause'; session_id: string; cursor: number; total_elapsed_ms: number }
  | { action: 'mini_lesson'; session_id: string; lesson_id: string; total_elapsed_ms: number }
  | { action: 'finish'; session_id: string }
  | { action: 'word'; fa: string; en: string }
  | { action: 'word_remove'; fa: string }
  | { action: 'goal'; minutes: number }
  | { action: 'name'; faName: string }
  | { action: 'reminders'; time: string }
  | { action: 'flag'; exercise_id: string }
  | { action: 'freeze' };
export class SessionError extends Error {}
const uuid = (s: unknown): s is string =>
  typeof s === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
export type AnswerCommand = Extract<SessionCommand, { action: 'answer' }>;
export type PracticeEvaluation = {
  correct: boolean;
  feedback: string;
  example?: string;
  pronunciation?: string;
  transcript?: string;
};
export function currentExercise(s: State, sessionId: unknown, exerciseId: unknown): Exercise {
  const p = s.pendingSession;
  if (!p || p.sessionId !== sessionId || !uuid(sessionId))
    throw new SessionError('Session unavailable; refresh your practice.');
  const e = p.exercises[p.cursor || 0];
  if (!e || e.id !== exerciseId) throw new SessionError('Exercise out of sequence.');
  return e;
}
export function answeredExercise(s: State, sessionId: unknown, exerciseId: unknown, attemptId: unknown) {
  const p = s.pendingSession;
  if (!p || p.sessionId !== sessionId || !uuid(sessionId) || !uuid(attemptId))
    throw new SessionError('Session unavailable; refresh your practice.');
  const exercise = p.exercises[(p.cursor ?? 0) - 1];
  const result = p.results?.at(-1);
  if (
    !exercise ||
    exercise.id !== exerciseId ||
    result?.exerciseId !== exercise.id ||
    result.attemptId !== attemptId
  )
    throw new SessionError('Exercise out of sequence.');
  return { exercise, result };
}
export function answerExercise(s: State, c: AnswerCommand) {
  const p = s.pendingSession;
  if (!uuid(c.attempt_id)) throw new SessionError('Invalid attempt');
  if (
    s.attempts.some((a) => a.id === c.attempt_id) ||
    (p?.sessionId === c.session_id &&
      p?.results?.some(
        (r) =>
          r.attemptId === c.attempt_id ||
          (!r.attemptId &&
            r.exerciseId === c.exercise_id &&
            p.exercises[p.cursor || 0]?.id !== c.exercise_id),
      ))
  )
    return null;
  if (typeof c.response !== 'string' || c.response.length > 2000) throw new SessionError('Invalid response');
  const e = currentExercise(s, c.session_id, c.exercise_id);
  if (c.total_elapsed_ms !== undefined) elapsedSinceCheckpoint(p?.elapsedMs || 0, c.total_elapsed_ms);
  return e;
}
export const needsLanguageGrade = (e: Exercise, c: AnswerCommand) =>
  !c.skip &&
  c.unknown !== true &&
  !c.revealed &&
  (!e.audio || c.played === true) &&
  !e.choices?.length &&
  (e.kind === 'speak' || !!c.response.trim());

export const strictWrittenRecall = (e: Exercise) =>
  e.kind !== 'speak' && !e.choices?.length && (e.skill === 'script' || e.skill === 'spelling' || !!e.audio);

function elapsedSinceCheckpoint(saved: number, total: unknown) {
  if (typeof total !== 'number' || !Number.isSafeInteger(total) || total < 0 || total > saved + 120000)
    throw new SessionError('Invalid practice time. Close and resume to refresh progress.');
  return Math.max(0, total - saved);
}

export function mutateSession(
  s: State,
  c: SessionCommand,
  now = new Date(),
  evaluation?: PracticeEvaluation,
): State {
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
      const e = answerExercise(s, c);
      if (!e) return s;
      const unknown = c.unknown === true && !c.skip;
      const self =
        !evaluation && !c.skip && !unknown && e.kind === 'speak' && typeof c.self_correct === 'boolean';
      if (!c.skip && !unknown && e.kind === 'speak' && !self && !evaluation)
        throw new SessionError('Submit a recording for speaking feedback.');
      const assessed = !c.skip && (!e.audio || c.played === true) && (!c.revealed || self);
      const correct =
        c.skip || unknown
          ? false
          : self
            ? c.self_correct === true
            : strictWrittenRecall(e)
              ? matches(e, c.response)
              : (evaluation?.correct ?? matches(e, c.response));
      const result: Result = {
        ...evaluation,
        skill: e.skill,
        exerciseId: e.id,
        attemptId: c.attempt_id,
        correct,
        assessed,
        selfRated: self,
        ...(unknown ? { unknown } : {}),
      };
      const elapsed =
        c.total_elapsed_ms === undefined
          ? typeof c.elapsed_ms === 'number' && Number.isFinite(c.elapsed_ms)
            ? c.elapsed_ms
            : 0
          : elapsedSinceCheckpoint(s.pendingSession!.elapsedMs || 0, c.total_elapsed_ms);
      const n = assessed
        ? record(
            s,
            e,
            unknown ? '' : (evaluation?.transcript ?? c.response),
            correct,
            !!c.revealed || self,
            c.attempt_id,
            now,
          )
        : s;
      return { ...n, pendingSession: advancePlan(s.pendingSession!, result, elapsed) };
    }
    case 'pause': {
      const p = s.pendingSession;
      if (s.sessions[c.session_id]) return s;
      if (
        !p ||
        p.sessionId !== c.session_id ||
        !Number.isInteger(c.cursor) ||
        c.cursor < 0 ||
        c.cursor > (p.cursor ?? 0)
      )
        throw new SessionError('Practice changed on another device. Refresh to resume.');
      if (c.cursor < (p.cursor ?? 0)) return s;
      const saved = p.elapsedMs || 0;
      const total = saved + elapsedSinceCheckpoint(saved, c.total_elapsed_ms);
      const extra = total - (p.creditedMs || 0);
      if (extra <= 0) return s;
      return {
        ...creditPracticeTime(s, extra, now),
        pendingSession: { ...p, elapsedMs: total, creditedMs: total },
      };
    }
    case 'mini_lesson': {
      const p = s.pendingSession;
      const lesson = p?.miniLesson;
      if (!p || p.sessionId !== c.session_id || !lesson || lesson.id !== c.lesson_id)
        throw new SessionError('This mini-lesson is no longer available. Refresh to resume.');
      if (lesson.dismissed) return s;
      if ((p.cursor ?? 0) !== lesson.before)
        throw new SessionError('Practice moved to a different exercise. Refresh to resume.');
      const saved = p.elapsedMs || 0;
      return {
        ...s,
        miniLessonDates: { ...s.miniLessonDates, [lesson.id]: dateKey(now, s.prefs.timezone) },
        pendingSession: {
          ...p,
          elapsedMs: saved + elapsedSinceCheckpoint(saved, c.total_elapsed_ms),
          miniLesson: { ...lesson, dismissed: true },
        },
      };
    }
    case 'finish': {
      if (s.sessions[c.session_id]) return s;
      const p = s.pendingSession;
      if (!p || p.sessionId !== c.session_id || (p.cursor || 0) !== p.exercises.length)
        throw new SessionError('Finish the current practice first.');
      const results = p.results || [],
        measured = results.filter((x) => x.assessed !== false && !x.selfRated);
      let n = complete(
        s,
        p.id,
        c.session_id,
        Math.max(0, (p.elapsedMs || 0) - (p.creditedMs || 0)) / 60000,
        now,
      );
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
      return { ...s, prefs: { ...s.prefs, faName } };
    }
    case 'reminders': {
      if (!isReminderTime(c.time)) throw new SessionError('Choose 11:29 PM or earlier.');
      return { ...s, prefs: { ...s.prefs, time: c.time } };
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
      if (s.freezes >= 3 || s.gems < streakFreezeCost)
        throw new SessionError('Not enough gems or already at the limit');
      return { ...s, freezes: s.freezes + 1, gems: s.gems - streakFreezeCost };
    }
    default:
      throw new SessionError('Unsupported action');
  }
}
