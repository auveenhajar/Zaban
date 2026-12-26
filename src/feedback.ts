import { englishQuotePunctuation } from './content';

const persianScript = /\p{Script=Arabic}/u;
const latinScript = /\p{Script=Latin}/u;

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
