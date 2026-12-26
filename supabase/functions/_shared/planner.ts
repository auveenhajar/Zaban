import { lessons, type Exercise, type Modality } from './content.ts';
import { dateKey, due, matches, normalize, reviewKey, shiftDay, type State, modalities } from './engine.ts';
import { sLetters, topicForExercise, type MiniLessonId } from './mini-lessons.ts';
export type Result = {
  skill: Modality;
  correct: boolean;
  assessed?: boolean;
  selfRated?: boolean;
  exerciseId: string;
  attemptId?: string;
  feedback?: string;
  example?: string;
  pronunciation?: string;
  transcript?: string;
  unknown?: boolean;
};
export type PlannedPractice = {
  id: string;
  title: string;
  exercises: Exercise[];
  assessment?: boolean;
  adaptive?: boolean;
  sessionId?: string;
  cursor?: number;
  results?: Result[];
  elapsedMs?: number;
  creditedMs?: number;
  createdDay?: string;
  miniLesson?: { id: MiniLessonId; before: number; dismissed?: true };
  reasons?: Record<string, 'placement' | 'due' | 'saved' | 'weak' | 'new' | 'maintenance'>;
};

export function practiceChoices(plan: PlannedPractice, index: number) {
  const exercise = plan.exercises[index];
  const choices = exercise.choices;
  if (!exercise.audio || !choices || choices.length < 2) return choices;
  const correct = choices.findIndex((choice) => matches(exercise, choice));
  if (correct < 0) return choices;
  // Rotate through positions within the session and keep the order stable when it resumes.
  const seed = plan.sessionId ? Number.parseInt(plan.sessionId.slice(-6), 16) || 0 : 0;
  const previous = plan.exercises
    .slice(0, index)
    .filter((item) => item.audio && item.choices?.length === choices.length).length;
  const rotation = (correct - ((seed + previous) % choices.length) + choices.length) % choices.length;
  return [...choices.slice(rotation), ...choices.slice(0, rotation)];
}
const all = () => lessons.flatMap((l) => l.exercises);
const info = new Map(
  lessons.flatMap((l) => l.exercises.map((e) => [e.id, { level: l.level, lesson: l.id }] as const)),
);
const rank = (e: Exercise) => e.level ?? info.get(e.id)?.level ?? 1;
const oralSkill = (skill: Modality) => skill === 'speaking' || skill === 'listening';
const oral = (e: Exercise) => oralSkill(e.skill);
const byId = (id: string) => all().find((e) => e.id === id);
export function savedWordExercise(w: State['words'][number]): Exercise {
  return {
    id: 'saved:' + w.fa,
    kind: 'type',
    skill: 'vocabulary',
    concept: w.fa,
    prompt: 'Recall this word in Persian: ' + w.en,
    answers: [w.fa],
    explanation: w.fa + ' — ' + w.en,
    pronunciation: w.pronunciation,
  };
}
export function placementPlan(): PlannedPractice {
  // Deliberate breadth and distinct concepts; audio comprehension is not spelling.
  const ids = [
    'L01-0',
    'L02-3',
    'L05-4',
    'L07-3',
    'L09-0',
    'L12-2',
    'L20-0',
    'L21-1',
    'L09-3',
    'L11-5',
    'L16-0',
    'L17-0',
    'L18-0',
    'L19-1',
    'L26-0',
    'L27-1',
    'L25-0',
    'L22-0',
    'L28-1',
    'L28-2',
  ];
  const exercises = ids.map(byId).filter((e): e is Exercise => !!e);
  // Distinguish early script/recognition from difficult written/expressive tasks, without blocking oral proficiency.
  return {
    id: 'assessment',
    title: 'Find your starting point',
    exercises,
    assessment: true,
    adaptive: true,
    reasons: Object.fromEntries(exercises.map((e) => [e.id, 'placement'])),
  };
}
export function placementScores(results: Result[]): {
  placement: State['placement'];
  selfReported: Partial<Record<Modality, number>>;
} {
  const placement: State['placement'] = {},
    selfReported: Partial<Record<Modality, number>> = {};
  for (const skill of modalities) {
    const r = results.filter((x) => x.skill === skill && x.assessed !== false && !x.selfRated),
      self = results.filter((x) => x.skill === skill && x.assessed !== false && x.selfRated);
    if (r.length) placement[skill] = Math.round((100 * r.filter((x) => x.correct).length) / r.length);
    if (self.length)
      selfReported[skill] = Math.round((100 * self.filter((x) => x.correct).length) / self.length);
  }
  return { placement, selfReported };
}
export function skillEstimate(s: State, skill: Modality): number {
  const a = s.attempts.filter((x) => x.skill === skill && !x.assisted).slice(-12);
  const baseline = s.placement[skill] ?? s.selfReported?.[skill] ?? 40;
  return a.length
    ? Math.round((baseline * 3 + 100 * a.filter((x) => x.correct).length) / (3 + a.length))
    : baseline;
}
export function preferredLevelForSkill(s: State, skill: Modality): number {
  const v = skillEstimate(s, skill);
  const literacyReady = skillEstimate(s, 'script') >= 65 || skillEstimate(s, 'reading') >= 75;
  if (oralSkill(skill)) return v >= 75 ? 7 : v >= 45 ? 4 : 1;
  if (skill === 'script') return 1;
  if (skill === 'reading' || skill === 'spelling') return literacyReady ? (v >= 80 ? 5 : v >= 50 ? 3 : 2) : 2;
  if (skill === 'writing' || skill === 'register') return literacyReady ? (v >= 80 ? 4 : 3) : 2;
  return v >= 65 ? 7 : 2;
}
function recentByKey(s: State) {
  const map = new Map<string, { attempt: State['attempts'][number]; index: number }>();
  s.attempts.forEach((attempt, index) => map.set(attempt.skill + ':' + attempt.concept, { attempt, index }));
  return map;
}
function recallFor(pool: Exercise[], skill: Modality, concept: string, id: string) {
  return (
    pool.find(
      (e) => e.skill === skill && e.concept === concept && e.kind !== 'choice' && !e.choices?.length,
    ) ||
    pool.find((e) => e.id === id) ||
    pool.find((e) => e.skill === skill && e.concept === concept)
  );
}
function chooseMiniLesson(
  s: State,
  today: string,
  ordered: Exercise[],
  recent: ReturnType<typeof recentByKey>,
): PlannedPractice['miniLesson'] {
  const history = s.miniLessonDates ?? {};
  if (Object.values(history).includes(today)) return;
  const mixedUpS =
    s.attempts
      .slice(-40)
      .filter(
        (attempt) =>
          attempt.skill === 'script' &&
          !attempt.correct &&
          !attempt.assisted &&
          sLetters.includes(attempt.concept.replace(/^letter:/, '')) &&
          sLetters.includes(normalize(attempt.response)) &&
          normalize(attempt.response) !== attempt.concept.replace(/^letter:/, ''),
      ).length >= 2;
  let best: PlannedPractice['miniLesson'];
  let bestPriority = 0;
  for (const [before, exercise] of ordered.entries()) {
    const id = topicForExercise(exercise);
    if (!id) continue;
    const priority =
      id === 'three-s-letters' && mixedUpS
        ? 3
        : recent.get(reviewKey(exercise))?.attempt.correct === false
          ? 2
          : 1;
    if (history[id] && (priority === 1 || history[id] > shiftDay(today, -7))) continue;
    if (priority <= bestPriority) continue;
    best = { id, before };
    bestPriority = priority;
  }
  return best;
}
export function planDaily(s: State, now = new Date()): PlannedPractice {
  if (s.pendingSession?.exercises.length) return s.pendingSession;
  if (!s.onboarded) return placementPlan();
  const pool = [...all(), ...s.words.map(savedWordExercise), ...(s.generated ?? [])];
  const today = dateKey(now, s.prefs.timezone),
    remain = Math.max(5, s.prefs.goal - (s.activity[today] || 0));
  // Sessions are useful chunks, not a false promise of a precise duration.
  const limit = Math.max(6, Math.min(18, Math.ceil(remain * 0.95)));
  const recent = recentByKey(s);
  const used = new Set<string>();
  const taken: Exercise[] = [];
  const reasons: NonNullable<PlannedPractice['reasons']> = {};
  const seenIds = new Set(s.attempts.map((a) => a.exerciseId));
  const add = (e: Exercise | undefined, why: NonNullable<PlannedPractice['reasons']>[string]) => {
    if (!e || used.has(reviewKey(e)) || taken.length >= limit) return false;
    used.add(reviewKey(e));
    taken.push(e);
    reasons[e.id] = why;
    return true;
  };
  const dueItems = due(s, now)
    .map((r) => recallFor(pool, r.skill, r.concept, r.exerciseId))
    .filter((e): e is Exercise => !!e);
  // Reserve space for weak areas and new material unless a learner has a backlog and all else exhausted.
  for (const e of dueItems) {
    if (taken.length >= Math.ceil(limit * 0.45)) break;
    add(e, 'due');
  }
  const dueKeys = new Set(dueItems.map(reviewKey));
  const failed = [...recent.values()]
    .filter((x) => !x.attempt.correct && s.attempts.length - 1 - x.index >= 2)
    .reverse();
  for (const r of failed) {
    if (taken.length >= Math.ceil(limit * 0.65)) break;
    add(recallFor(pool, r.attempt.skill, r.attempt.concept, r.attempt.exerciseId), 'weak');
  }
  for (const w of s.words) {
    if (taken.length >= Math.ceil(limit * 0.7)) break;
    const e = savedWordExercise(w);
    if (!recent.has(reviewKey(e))) add(e, 'saved');
  }
  // Each track has its own estimate; never force a heritage speaker to repeat beginner oral lessons.
  const eligible = pool.filter((e) => !seenIds.has(e.id) && !e.id.startsWith('saved:'));
  const preferredLevel = (e: Exercise) => preferredLevelForSkill(s, e.skill);
  const freshSorted = eligible.sort((a, b) => {
    const score = (e: Exercise) =>
      Math.abs(rank(e) - preferredLevel(e)) * 25 +
      skillEstimate(s, e.skill) +
      (recent.has(reviewKey(e)) ? 18 : 0);
    return score(a) - score(b) || a.id.localeCompare(b.id);
  });
  // Introduce receptive material with curated choices when the same objective has both formats.
  // Keep dictation, placement, and due/weak production recall on their existing paths.
  const choiceIntroductions = new Map<string, Exercise>();
  for (const e of freshSorted) {
    const key = reviewKey(e);
    if (
      e.choices?.length &&
      (e.skill === 'script' || e.skill === 'reading' || e.skill === 'vocabulary') &&
      !recent.has(key) &&
      !choiceIntroductions.has(key)
    )
      choiceIntroductions.set(key, e);
  }
  // Always leave an oral opportunity available; keep a strong oral learner on appropriately hard material.
  if (!taken.some(oral)) {
    const e = freshSorted.find(oral);
    if (e) add(e, 'new');
    else
      add(
        dueItems.find(oral) ||
          pool
            .filter(oral)
            .sort(
              (a, b) => (recent.get(reviewKey(a))?.index ?? -1) - (recent.get(reviewKey(b))?.index ?? -1),
            )[0],
        'maintenance',
      );
  }
  // Interleave modalities; weak modalities get more turns, but no single skill can consume every new slot.
  const skillCount: Partial<Record<Modality, number>> = {};
  for (const e of taken) skillCount[e.skill] = (skillCount[e.skill] || 0) + 1;
  while (taken.length < limit) {
    const options = freshSorted.filter((e) => !used.has(reviewKey(e)));
    if (!options.length) break;
    options.sort((a, b) => {
      const score = (e: Exercise) =>
        Math.abs(rank(e) - preferredLevel(e)) * 25 +
        skillEstimate(s, e.skill) +
        (skillCount[e.skill] || 0) * 14 +
        (recent.has(reviewKey(e)) ? 18 : 0);
      return score(a) - score(b) || a.id.localeCompare(b.id);
    });
    const e = options[0];
    add(choiceIntroductions.get(reviewKey(e)) ?? e, 'new');
    skillCount[e.skill] = (skillCount[e.skill] || 0) + 1;
  }
  // If new content is exhausted keep practicing due, then weak/least-recently-retrieved cards.
  for (const e of dueItems) add(e, 'due');
  const maintenance = pool
    .filter((e) => !used.has(reviewKey(e)))
    .sort((a, b) => {
      const x = recent.get(reviewKey(a)),
        y = recent.get(reviewKey(b));
      return (
        Number(x?.attempt.correct ?? false) - Number(y?.attempt.correct ?? false) ||
        (x?.index ?? -1) - (y?.index ?? -1)
      );
    });
  for (const e of maintenance) add(recallFor(pool, e.skill, e.concept, e.id) || e, 'maintenance');
  // Prioritize memory retrieval immediately, then interleave the remainder by skill.
  const ordered: Exercise[] = [];
  const rest = [...taken];
  while (rest.length) {
    const last = ordered.at(-1);
    let i = last ? rest.findIndex((e) => e.skill !== last.skill) : -1;
    if (i < 0) i = 0;
    ordered.push(rest.splice(i, 1)[0]);
  }
  return {
    id: 'daily',
    title: 'Your personalized practice',
    exercises: ordered,
    adaptive: true,
    reasons,
    miniLesson: chooseMiniLesson(s, today, ordered, recent),
  };
}
export function beginPlan(plan: PlannedPractice, sessionId: string, day: string): PlannedPractice {
  return {
    ...plan,
    sessionId,
    createdDay: day,
    cursor: plan.cursor ?? 0,
    results: plan.results ?? [],
    elapsedMs: plan.elapsedMs ?? 0,
  };
}
export function advancePlan(plan: PlannedPractice, result: Result, elapsedMs: number): PlannedPractice {
  const cursor = plan.cursor ?? 0;
  if (cursor >= plan.exercises.length || plan.exercises[cursor].id !== result.exerciseId) return plan;
  return {
    ...plan,
    cursor: cursor + 1,
    results: [...(plan.results || []), result],
    elapsedMs: (plan.elapsedMs || 0) + Math.max(0, Math.min(120000, elapsedMs)),
  };
}
