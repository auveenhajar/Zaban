import { fsrs, createEmptyCard, Rating, type Card, type Grade } from 'npm:ts-fsrs@5.4.2';
import { lessons, type Exercise, type Modality } from './content.ts';
import type { PlannedPractice } from './planner.ts';
export const modalities: Modality[] = [
  'script',
  'reading',
  'spelling',
  'writing',
  'listening',
  'speaking',
  'vocabulary',
  'register',
];
export type Attempt = {
  id: string;
  exerciseId: string;
  skill: Modality;
  concept: string;
  correct: boolean;
  assisted: boolean;
  at: string;
  response: string;
};
export type Review = { exerciseId: string; card: Card; skill: Modality; concept: string };
export type Prefs = {
  goal: number;
  timezone: string;
  reminders: boolean;
  time: string;
  faName?: string; // An empty string is an explicitly cleared display name.
};
export type State = {
  attempts: Attempt[];
  reviews: Record<string, Review>;
  completed: string[];
  activity: Record<string, number>;
  sessions: Record<string, string>;
  frozen: string[];
  freezes: number;
  xp: number;
  gems: number;
  words: { fa: string; en: string; pronunciation?: string }[];
  prefs: Prefs;
  placement: Partial<Record<Modality, number>>;
  selfReported?: Partial<Record<Modality, number>>;
  pendingSession?: PlannedPractice;
  onboarded: boolean;
  flags: string[];
  assessments: { at: string; score: number }[];
  generated?: Exercise[];
  miniLessonDates?: Record<string, string>;
};
export const fresh = (): State => ({
  attempts: [],
  reviews: {},
  completed: [],
  activity: {},
  sessions: {},
  frozen: [],
  freezes: 2,
  xp: 0,
  gems: 0,
  words: [],
  prefs: {
    goal: 20,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    reminders: false,
    time: '17:00',
  },
  placement: {},
  onboarded: false,
  flags: [],
  assessments: [],
  generated: [],
});
export function normalize(s: string) {
  return s
    .normalize('NFKC')
    .replace(/ي|ى/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[\s\u200c\u200d،؛؟!.,?]/g, '')
    .toLowerCase();
}
export const matches = (e: Exercise, answer: string) =>
  !!answer.trim() && e.answers.some((x) => normalize(x) === normalize(answer));
export const dateKey = (date: Date, tz: string) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
export const shiftDay = (s: string, d: number) => {
  const t = new Date(s + 'T12:00:00Z');
  t.setUTCDate(t.getUTCDate() + d);
  return t.toISOString().slice(0, 10);
};
export const reviewKey = (e: Exercise) => e.skill + ':' + e.concept;
const scheduler = fsrs({ enable_fuzz: false });
export function record(
  s: State,
  e: Exercise,
  response: string,
  correct: boolean,
  assisted: boolean,
  id: string,
  at = new Date(),
): State {
  if (s.attempts.some((a) => a.id === id)) return s;
  const key = reviewKey(e),
    previous = s.reviews[key]?.card;
  const card = previous
    ? {
        ...previous,
        due: new Date(previous.due),
        last_review: previous.last_review ? new Date(previous.last_review) : undefined,
      }
    : createEmptyCard(at);
  const grade: Grade = !correct ? Rating.Again : assisted ? Rating.Hard : Rating.Good;
  const next = scheduler.next(card, at, grade).card;
  return {
    ...s,
    attempts: [
      ...s.attempts,
      {
        id,
        exerciseId: e.id,
        skill: e.skill,
        concept: e.concept,
        correct,
        assisted,
        at: at.toISOString(),
        response,
      },
    ],
    reviews: { ...s.reviews, [key]: { exerciseId: e.id, card: next, skill: e.skill, concept: e.concept } },
    xp: s.xp + (correct ? (assisted ? 2 : 10) : 0),
  };
}
type StreakState = Pick<State, 'activity' | 'frozen'> & { prefs: Pick<Prefs, 'goal' | 'timezone'> };
export const qualified = (s: Pick<StreakState, 'activity' | 'prefs'>, day: string) =>
  (s.activity[day] || 0) >= s.prefs.goal;
export const streakFreezeCost = 500;
export function creditPracticeTime(s: State, elapsedMs: number, now = new Date()): State {
  if (!Number.isFinite(elapsedMs) || elapsedMs <= 0) return s;
  const day = dateKey(now, s.prefs.timezone);
  const totalMs = Math.round((s.activity[day] || 0) * 60000) + Math.round(elapsedMs);
  return { ...s, activity: { ...s.activity, [day]: totalMs / 60000 } };
}
export function complete(
  s: State,
  lessonId: string,
  sessionId: string,
  minutes: number,
  now = new Date(),
): State {
  if (s.sessions[sessionId]) return s;
  const today = dateKey(now, s.prefs.timezone);
  const frozen = [...s.frozen];
  let freezes = s.freezes;
  // A freeze protects any past day that did not meet the daily goal (not just empty days).
  const last = Object.keys(s.activity)
    .filter((d) => d < today && (s.activity[d] || 0) >= s.prefs.goal)
    .sort()
    .at(-1);
  if (last) {
    for (let d = shiftDay(last, 1); d < today; d = shiftDay(d, 1)) {
      if ((s.activity[d] || 0) >= s.prefs.goal || frozen.includes(d)) continue;
      if (freezes > 0) {
        frozen.push(d);
        freezes--;
      } else break;
    }
  }
  return {
    ...creditPracticeTime(s, minutes * 60000, now),
    sessions: { ...s.sessions, [sessionId]: today },
    completed: [...new Set([...s.completed, lessonId])],
    freezes,
    frozen,
    gems: s.gems + 5,
  };
}
export function streak(s: StreakState, now = new Date()) {
  // A day counts toward the streak only once the daily goal is met (or a freeze covers it).
  let d = dateKey(now, s.prefs.timezone);
  if (!qualified(s, d) && !s.frozen.includes(d)) d = shiftDay(d, -1);
  let count = 0;
  while (qualified(s, d) || s.frozen.includes(d)) {
    count++;
    d = shiftDay(d, -1);
  }
  return count;
}
export function due(s: State, now = new Date()) {
  return Object.values(s.reviews)
    .filter((r) => new Date(r.card.due) <= now)
    .sort((a, b) => new Date(a.card.due).getTime() - new Date(b.card.due).getTime());
}
export function mastery(s: State, skill: Modality) {
  const a = s.attempts.filter((x) => x.skill === skill);
  return a.length ? Math.round((100 * a.filter((x) => x.correct && !x.assisted).length) / a.length) : null;
}
export const nextLesson = (s: State) => lessons.find((l) => !s.completed.includes(l.id)) || lessons[0];
export function reviewExercises(s: State) {
  const all = [
    ...lessons.flatMap((l) => l.exercises),
    ...s.words.map((w) => ({
      id: 'saved:' + w.fa,
      kind: 'type' as const,
      skill: 'vocabulary' as const,
      concept: w.fa,
      prompt: 'Write in Persian: ' + w.en,
      answers: [w.fa],
      explanation: w.fa + ' — ' + w.en,
    })),
    ...(s.generated ?? []),
  ];
  return due(s)
    .map(
      (r) =>
        all.find((e) => e.skill === r.skill && e.concept === r.concept && e.kind !== 'choice') ||
        all.find((e) => e.id === r.exerciseId),
    )
    .filter((x): x is Exercise => !!x);
}
const mins = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};
export const LATEST_REMINDER_TIME = '23:29';
const LAST_CALL_MINUTES = mins(LATEST_REMINDER_TIME) + 1;
export function isReminderTime(time: unknown): time is string {
  return typeof time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(time) && time <= LATEST_REMINDER_TIME;
}

// An active device subscription is required by the sender for every slot.
export function reminderSlot(
  p: Pick<Prefs, 'goal' | 'time' | 'timezone'>,
  now: Date,
  activityMinutes: number,
): number | null {
  if (activityMinutes >= p.goal) return null;
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: p.timezone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(now);
  const minute = mins(parts);
  if (minute === LAST_CALL_MINUTES) return 3;
  // A legacy time at or past the cutoff still gets the last call.
  if (minute > LAST_CALL_MINUTES || !isReminderTime(p.time)) return null;
  const first = mins(p.time);
  if (minute === first) return 0;
  // Round down to a cron minute. At 23:29 the midpoint coincides with the first slot.
  const halfway = Math.floor((first + LAST_CALL_MINUTES) / 2);
  return minute === halfway ? 1 : null;
}
export function reserveBudget(used: number, reserved: number, estimate: number, limit: number) {
  return Number.isFinite(estimate) && estimate > 0 && used + reserved + estimate <= limit;
}
