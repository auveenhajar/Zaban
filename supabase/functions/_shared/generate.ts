// Prompts and response validation for the server's vocabulary and daily reading requests.
import { readingLevels, type DailyReadings } from './content.ts';
import { normalize } from './engine.ts';
import { parsePronunciation } from './pronunciation.ts';

function text(value: unknown, max: number): string | null {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= max ? value.trim() : null;
}

export type WordLookup = { fa: string; en: string; explanation: string; pronunciation?: string };

export function estimateLookupCents(): number {
  return 1;
}

export function buildWordPrompt(en: string) {
  const system =
    'You are a Persian (Farsi) dictionary and language tutor. Respond with strict JSON only. Use correct Persian spelling, including half-spaces (ZWNJ) where required.';
  const user = `Give the most natural Persian (Farsi) word or short phrase for the English term "${en}." Prefer everyday conversational (Tehrani) usage, and note the standard written form when it differs. Return JSON with: fa (the Persian in Persian script), en (the English term), explanation (one short line that may mention register or usage), pronunciation (the sound of fa in English letters, including short vowels; use aa as in maadar and oo as in doost).`;
  const schema = {
    type: 'object',
    additionalProperties: false,
    required: ['fa', 'en', 'explanation', 'pronunciation'],
    properties: {
      fa: { type: 'string' },
      en: { type: 'string' },
      explanation: { type: 'string' },
      pronunciation: { type: 'string' },
    },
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
  const pronunciation = parsePronunciation(o.pronunciation);
  return pronunciation ? { fa, en, explanation, pronunciation } : { fa, en, explanation };
}

export function persianName(value: unknown): string | null {
  const name = text(value, 40);
  if (!name || !/^[\p{Script=Arabic}\p{M}\u200c -]+$/u.test(name) || !/\p{L}/u.test(name)) return null;
  return name.replace(/ي/g, 'ی').replace(/ك/g, 'ک');
}

export function buildPersianNamePrompt(name: string) {
  return {
    system:
      'Transliterate the given personal name as it is pronounced into natural Persian (Farsi) script. Preserve the name and its order; do not translate its meaning, substitute another name, or add a title or greeting. Return only the Persian spelling in the supplied JSON schema.',
    user: JSON.stringify({ name }),
    schema: {
      type: 'object',
      additionalProperties: false,
      required: ['name'],
      properties: { name: { type: 'string' } },
    },
  };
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
