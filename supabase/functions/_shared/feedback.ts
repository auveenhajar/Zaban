import { englishQuotePunctuation } from './content.ts';

const persianScript = /\p{Script=Arabic}/u;
const latinScript = /\p{Script=Latin}/u;

export const practiceFeedbackReasons = {
  natural: ['Your answer fits the prompt.', 'Compare your answer with the expected response.'],
  spelling: [
    'Your meaning is clear. Check the spelling in the model answer.',
    'Check the spelling in the model answer.',
  ],
  grammar: [
    'Your meaning is clear. Use the grammatical construction shown in the example.',
    'Try the grammatical construction shown in the example.',
  ],
  missing_detail: ['You conveyed the main idea.', 'Include the detail asked for in the prompt.'],
  extra_words: ['Your answer fits the prompt.', 'Leave out wording that isn’t needed to answer the prompt.'],
  meaning: ['You conveyed the intended meaning.', 'Make sure your answer conveys the meaning in the prompt.'],
  register: [
    'Your answer uses the requested register.',
    'Use the level of formality requested in the prompt.',
  ],
  language: ['Your answer uses the requested language.', 'Answer in the language requested in the prompt.'],
  unclear: ['Your answer fits the prompt.', 'Try again with a clearer response.'],
} as const;

export function practiceFeedbackForReason(reason: unknown, correct: boolean) {
  const key =
    typeof reason === 'string' && Object.hasOwn(practiceFeedbackReasons, reason)
      ? (reason as keyof typeof practiceFeedbackReasons)
      : 'natural';
  return practiceFeedbackReasons[key][correct ? 0 : 1];
}

export function practiceFeedback(text: string, correct: boolean) {
  const tip = englishQuotePunctuation(
    text
      .trim()
      .replace(/^AI feedback:\s*/i, '')
      .replace(/\s+/g, ' '),
  );
  // Apostrophes inside words are not quotation marks. Never split or strip quoted spans.
  const quotes = tip.replace(/(?<=\p{L})['’](?=\p{L})/gu, '').match(/["'“”‘’]/g) ?? [];
  const pairs: Record<string, string> = { '"': '"', "'": "'", '“': '”', '‘': '’' };
  const open: string[] = [];
  for (const quote of quotes) {
    if (open.at(-1) === quote) open.pop();
    else if (pairs[quote]) open.push(pairs[quote]);
    else open.push('unmatched closing quote');
  }
  if (!open.length && !persianScript.test(tip) && latinScript.test(tip) && /[.!?]["'”’]?$/.test(tip))
    return tip;
  return practiceFeedbackForReason('natural', correct);
}

export function feedbackLines(text: string) {
  return text.split(/\r?\n/).flatMap((line) => {
    const value = line.trim();
    if (!value) return [];
    if (!persianScript.test(value)) return [{ text: englishQuotePunctuation(value), persian: false }];
    if (!latinScript.test(value)) return [{ text: value, persian: true }];

    // Existing lesson snapshots also contain glosses such as «پیشگیری — prevention.».
    const pair = value.match(/^(.+?)\s+(?:—|–|·|means|=)\s+(.+)$/iu);
    if (pair) {
      const [, left, right] = pair;
      if (persianScript.test(left) && !latinScript.test(left) && !persianScript.test(right))
        return [
          { text: englishQuotePunctuation(right), persian: false },
          { text: left, persian: true },
        ];
      if (persianScript.test(right) && !latinScript.test(right) && !persianScript.test(left))
        return [
          { text: englishQuotePunctuation(left), persian: false },
          { text: right, persian: true },
        ];
    }

    // Keep quoted Persian spans on their own line even if an older explanation or AI output mixes scripts.
    const spans = value.split(/((?:[\p{Script=Arabic}\p{M}\u200c\u200d]+[ \t،؛]*)+[.!?؟…]?)/u);
    return spans.flatMap((span) => {
      const cleaned = span
        .trim()
        .replace(/^["'“”‘’«»]+|["'“”‘’«»]+$/g, '')
        .trim();
      if (persianScript.test(cleaned)) return [{ text: cleaned, persian: true }];
      return latinScript.test(cleaned) ? [{ text: englishQuotePunctuation(cleaned), persian: false }] : [];
    });
  });
}
