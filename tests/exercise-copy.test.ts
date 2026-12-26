import { describe, expect, it } from 'vitest';
import { englishQuotePunctuation, exercisePrompt, lessons } from '../src/content';
import { feedbackLines } from '../src/feedback';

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
});
