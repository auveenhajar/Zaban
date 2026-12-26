import { describe, expect, it } from 'vitest';
import { englishQuotePunctuation, exercisePrompt, lessons } from '../src/content';
import { feedbackLines, practiceFeedback } from '../src/feedback';
import { answerPronunciation, pronunciationAnswer } from '../src/pronunciation';

const exercises = lessons.flatMap((lesson) => lesson.exercises);

describe('exercise copy', () => {
  it('makes translation and answer language explicit on both new and previously saved exercises', () => {
    const greeting = exercises.find((exercise) => exercise.concept === 'greet' && exercise.kind === 'type')!;
    expect(exercisePrompt(greeting)).toBe('Translate into Persian: Hello, how are you?');
    const tea = exercises.find((exercise) => exercise.prompt === 'Write in Persian: tea')!;
    expect(exercisePrompt(tea)).toBe(tea.prompt);
    expect(exercisePrompt({ ...tea, prompt: 'Write “prevention”.' })).toBe('Write in Persian: “prevention.”');
    expect(englishQuotePunctuation('Use “first”, then “second”.')).toBe('Use “first,” then “second.”');
  });

  it('separates bilingual glosses and keeps punctuation with the text it belongs to', () => {
    expect(feedbackLines('پیشگیری — prevention.')).toEqual([
      { text: 'prevention.', persian: false },
      { text: 'پیشگیری', persian: true },
    ]);
    expect(feedbackLines('پارک means park.')).toEqual([
      { text: 'park.', persian: false },
      { text: 'پارک', persian: true },
    ]);
    expect(feedbackLines('Another way to say it: «سلام، چطوری؟»').map((line) => line.persian)).toEqual([
      false,
      true,
    ]);
  });

  it('keeps feedback sentences and their quotes intact or uses complete fallback copy', () => {
    expect(practiceFeedback(`You spelled “مادر” correctly, which means 'mother'.`, true)).toBe(
      `You spelled “مادر” correctly, which means 'mother.'`,
    );
    expect(practiceFeedback(`That's correct.`, true)).toBe(`That's correct.`);
    expect(practiceFeedback(`You spelled “مادر” correctly, which means 'mother.`, true)).toBe(
      'Your answer fits the prompt.',
    );
  });

  it('supplies accurate phonetics for authored answer text and never substitutes an English gloss', () => {
    for (const exercise of exercises) {
      const answer = pronunciationAnswer(exercise);
      if (answer) expect(answerPronunciation(answer), exercise.prompt).toBeDefined();
    }
    expect(answerPronunciation('پیشگیری', 'prevention')).toBe('pishgiri');
    expect(answerPronunciation('استدلال')).toBe('estedlaal');
    expect(answerPronunciation('مادر')).toBe('maadar');
    expect(answerPronunciation('رودخانه', 'roodkhaaneh')).toBe('roodkhaaneh');
    expect(answerPronunciation('رودخانه')).toBeUndefined();
  });
});
