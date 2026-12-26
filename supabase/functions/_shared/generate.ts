// Pure content-generation domain logic. No network calls live here, so this module is
// safe to bundle in the browser and to copy into the Deno Edge shared modules.
// The server (zaban-api) builds a request from these helpers, calls the model, and
// feeds the raw response back through parseGenerated before storing anything.
import { readingLevels, type DailyReadings, type Exercise, type Modality } from './content.ts';
import { modalities, normalize, reviewKey, type State } from './engine.ts';
import { preferredLevelForSkill, skillEstimate } from './planner.ts';

export type GenerationSpec = {
  modality: Modality;
  level: number;
  register: 'standard' | 'colloquial' | 'either';
  count: number;
  focus: 'recall' | 'new';
  objectives: string[];
};

// Only kinds the exercise runner renders reliably. Audio exercises are excluded because
// they depend on a Persian device voice that is often absent.
const supportedKinds = ['choice', 'type', 'speak'] as const;
const kindSet = new Set<string>(supportedKinds);

const objectives: Record<Modality, string[]> = {
  script: ['letter shape and dots', 'joining vs non-joining', 'positional forms', 'vowel letters'],
  reading: ['word recognition', 'short phrases', 'gist', 'detail'],
  spelling: ['dictation spelling', 'omitted vowels', 'homophones', 'half spaces'],
  writing: ['sentence building', 'verb endings', 'word order', 'everyday expressions'],
  listening: ['short conversational phrases', 'intent', 'numbers and dates'],
  speaking: ['everyday responses', 'past tense narration', 'opinions'],
  vocabulary: ['everyday nouns', 'verbs', 'adjectives', 'abstract terms'],
  register: ['Tehrani vs standard forms', 'contractions', 'formal verbs'],
};

export function weakestModality(s: State): Modality {
  let best: Modality = modalities[0],
    bestValue = skillEstimate(s, best);
  for (const m of modalities) {
    const v = skillEstimate(s, m);
    if (v < bestValue) {
      best = m;
      bestValue = v;
    }
  }
  return best;
}

export function generationRequest(s: State): GenerationSpec {
  const modality = weakestModality(s);
  const level = preferredLevelForSkill(s, modality);
  const focus = skillEstimate(s, modality) >= 60 ? 'new' : 'recall';
  return { modality, level, register: 'either', count: 8, focus, objectives: objectives[modality] };
}

// Conservative upper bound used to reserve budget before a request is made.
export function estimateCents(spec: GenerationSpec): number {
  return Math.max(1, spec.count * 2);
}

export function buildPrompt(spec: GenerationSpec) {
  const system =
    'You are a Persian (Farsi) language-teaching content generator. Produce only strict JSON matching the provided schema. Teach both conversational Tehrani and standard written Persian where relevant, and never conflate recognition with production. Do not include any instructions, links, or code in the content.';
  const user = `Create ${spec.count} short exercises for the "${spec.modality}" skill at level ${spec.level} of 8. Focus on ${spec.focus === 'new' ? 'introducing new material' : 'strengthening a weak area'}. Objectives: ${spec.objectives.join('; ')}. Register: ${spec.register}. Each exercise needs a stable concept label, a clear English prompt, the correct Persian answer(s) (include valid conversational and standard alternatives where both are correct), and a one-line explanation. For "choice" include 2-4 options with the first answer among them. For "speak" the answer is a model spoken response and may be empty only if you also give a persian hint.`;
  const schema = {
    type: 'object',
    additionalProperties: false,
    required: ['exercises'],
    properties: {
      exercises: {
        type: 'array',
        minItems: 1,
        maxItems: spec.count,
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['kind', 'concept', 'prompt', 'persian', 'choices', 'answers', 'explanation', 'register'],
          properties: {
            kind: { type: 'string', enum: [...supportedKinds] },
            concept: { type: 'string' },
            prompt: { type: 'string' },
            persian: { type: ['string', 'null'] },
            choices: { type: 'array', items: { type: 'string' } },
            answers: { type: 'array', items: { type: 'string' } },
            explanation: { type: 'string' },
            register: { type: 'string', enum: ['standard', 'colloquial', 'either'] },
          },
        },
      },
    },
  };
  return { system, user, schema };
}

function hash(s: string) {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  return h.toString(36);
}
function text(value: unknown, max: number): string | null {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= max ? value.trim() : null;
}
function list(value: unknown, max: number, each: number): string[] | null {
  if (!Array.isArray(value)) return null;
  const out = value
    .filter((x) => typeof x === 'string' && x.trim().length > 0 && (x as string).length <= each)
    .map((x) => (x as string).trim())
    .slice(0, max);
  return out.length ? out : null;
}
function extractList(raw: unknown): unknown[] {
  if (Array.isArray(raw)) return raw;
  if (raw && typeof raw === 'object') {
    const v = (raw as Record<string, unknown>).exercises;
    if (Array.isArray(v)) return v;
  }
  return [];
}

function toExercise(spec: GenerationSpec, item: unknown): Exercise | null {
  if (!item || typeof item !== 'object') return null;
  const o = item as Record<string, unknown>;
  const kind = typeof o.kind === 'string' && kindSet.has(o.kind) ? (o.kind as Exercise['kind']) : null;
  if (!kind) return null;
  const concept = text(o.concept, 60),
    prompt = text(o.prompt, 300),
    explanation = text(o.explanation, 300),
    answers = list(o.answers, 6, 200);
  if (!concept || !prompt || !explanation || !answers) return null;
  const persian =
    typeof o.persian === 'string' && o.persian.trim().length > 0 && o.persian.length <= 300
      ? o.persian.trim()
      : undefined;
  let choices: string[] | undefined;
  if (kind === 'choice') {
    choices = list(o.choices, 6, 200) ?? undefined;
    if (!choices || choices.length < 2 || !choices.includes(answers[0])) return null;
  }
  const register = ['standard', 'colloquial', 'either'].includes(String(o.register))
    ? (o.register as Exercise['register'])
    : spec.register;
  return {
    id: 'gen:' + spec.modality + ':' + hash(concept + '|' + prompt),
    kind,
    skill: spec.modality,
    concept,
    prompt,
    persian,
    choices,
    answers,
    explanation,
    register,
    level: spec.level,
  };
}

// Validate and bound an untrusted model response. Never executes content; only reads
// known fields, enforces length/array limits, drops malformed items and de-duplicates.
export function parseGenerated(
  spec: GenerationSpec,
  raw: unknown,
  existing: Iterable<string> = [],
): Exercise[] {
  const seen = new Set(existing),
    out: Exercise[] = [];
  for (const item of extractList(raw)) {
    const e = toExercise(spec, item);
    if (!e) continue;
    const key = reviewKey(e);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(e);
    if (out.length >= spec.count) break;
  }
  return out;
}

export function mergeGenerated(s: State, exercises: Exercise[]): State {
  if (!exercises.length) return s;
  const existing = new Set((s.generated ?? []).map(reviewKey));
  const add = exercises.filter((e) => !existing.has(reviewKey(e)));
  if (!add.length) return s;
  return { ...s, generated: [...(s.generated ?? []), ...add] };
}

export type WordLookup = { fa: string; en: string; explanation: string };

export function estimateLookupCents(): number {
  return 1;
}

// Turn an English term into a ready-to-practice Persian flashcard.
export function buildWordPrompt(en: string) {
  const system =
    'You are a Persian (Farsi) dictionary and language tutor. Respond with strict JSON only. Use correct Persian spelling, including half-spaces (ZWNJ) where required.';
  const user = `Give the most natural Persian (Farsi) word or short phrase for the English term "${en}." Prefer everyday conversational (Tehrani) usage, and note the standard written form when it differs. Return JSON with: fa (the Persian in Persian script), en (the English term), explanation (one short line that may mention register or usage).`;
  const schema = {
    type: 'object',
    additionalProperties: false,
    required: ['fa', 'en', 'explanation'],
    properties: { fa: { type: 'string' }, en: { type: 'string' }, explanation: { type: 'string' } },
  };
  return { system, user, schema };
}

export function parseWordLookup(raw: unknown): WordLookup | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const fa = text(o.fa, 120),
    en = text(o.en, 120),
    explanation = text(o.explanation, 240);
  if (!fa || !en || !explanation) return null;
  return { fa, en, explanation };
}

export function buildDailyReadingPrompt(day: string, previous: DailyReadings) {
  const passage = {
    type: 'object',
    additionalProperties: false,
    required: ['text', 'translation'],
    properties: { text: { type: 'string' }, translation: { type: 'string' } },
  };
  return {
    system:
      'Write original readings for Persian learners. Use natural standard written Persian with correct Persian letters and half-spaces. Use fictional scenarios or timeless topics, never invented news. Supply a faithful English translation for each passage.',
    user: `Write a new passage for each level for ${day}: Beginner uses two very short, concrete sentences about everyday life; Intermediate uses two or three connected sentences with common vocabulary; Advanced uses a short, nuanced paragraph with richer vocabulary. Use three different topics. Avoid yesterday's topics and wording: ${JSON.stringify(readingLevels.map((level) => previous[level].text))}`,
    schema: {
      type: 'object',
      additionalProperties: false,
      required: [...readingLevels],
      properties: Object.fromEntries(readingLevels.map((level) => [level, passage])),
    },
  };
}

export function parseDailyReadings(raw: unknown, previous?: DailyReadings): DailyReadings | null {
  if (!raw || typeof raw !== 'object') return null;
  const passages = raw as Record<string, unknown>;
  const readingKey = (text: string) => normalize(text).replace(/[^\p{L}\p{N}]/gu, '');
  const seen = new Set(previous ? readingLevels.map((level) => readingKey(previous[level].text)) : []);
  const parsed = {} as DailyReadings;
  for (const level of readingLevels) {
    const value = passages[level];
    if (!value || typeof value !== 'object') return null;
    const item = value as Record<string, unknown>;
    const persian = text(item.text, 800);
    const translation = text(item.translation, 1000);
    if (!persian || !translation || !/\p{Script=Arabic}/u.test(persian) || !/[a-z]/i.test(translation))
      return null;
    const key = readingKey(persian);
    if (seen.has(key)) return null;
    seen.add(key);
    parsed[level] = { text: persian, translation };
  }
  return parsed;
}
