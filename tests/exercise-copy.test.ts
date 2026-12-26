import { describe, expect, it } from 'vitest';
import { englishQuotePunctuation, exercisePrompt, lessons } from '../src/content';
import { feedbackLines, practiceFeedback, practiceFeedbackForReason } from '../src/feedback';
import { practiceChoices } from '../src/planner';
import { answerPronunciation, isPersianExample, pronunciationAnswer } from '../src/pronunciation';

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

  it('keeps feedback prose English-only and puts Persian in the separate example', () => {
    const mixed = `The correct phrase is simply 'خیلی ممنون.' The use of 'استم' is incorrect in this context.`;
    expect(practiceFeedback(mixed, false)).toBe('Compare your answer with the expected response.');
    expect(practiceFeedbackForReason('extra_words', false)).toBe(
      'Leave out wording that isn’t needed to answer the prompt.',
    );
    expect(isPersianExample('خیلی ممنون.')).toBe(true);
    expect(isPersianExample('Use خیلی ممنون.')).toBe(false);
    expect(practiceFeedback(`Use the word 'mother'.`, true)).toBe(`Use the word 'mother.'`);
    expect(practiceFeedback(`That's correct.`, true)).toBe(`That's correct.`);
    expect(practiceFeedback(`You spelled “مادر” correctly, which means 'mother.`, true)).toBe(
      'Your answer fits the prompt.',
    );
  });

  it('varies correct listening positions without changing choices on resume', () => {
    const listening = exercises.filter((e) => e.audio && e.choices?.length === 3);
    const plan = {
      id: 'listening',
      title: 'Listening',
      exercises: listening,
      sessionId: '12345678-1234-4234-8234-123456789012',
    };
    const positions = listening.map((exercise, i) => {
      const choices = practiceChoices(plan, i)!;
      expect(new Set(choices)).toEqual(new Set(exercise.choices));
      expect(practiceChoices({ ...plan, cursor: i }, i)).toEqual(choices);
      return choices.indexOf(exercise.answers[0]);
    });
    expect(new Set(positions.slice(0, 3))).toEqual(new Set([0, 1, 2]));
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
