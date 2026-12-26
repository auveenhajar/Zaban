import { englishQuotePunctuation } from './content.ts';

const persianScript = /\p{Script=Arabic}/u;
const latinScript = /\p{Script=Latin}/u;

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
  if (!open.length && latinScript.test(tip) && /[.!?]["'”’]?$/.test(tip)) return tip;
  return correct ? 'Your answer fits the prompt.' : 'Compare your answer with the expected response.';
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
