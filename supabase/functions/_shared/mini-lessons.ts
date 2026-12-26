import type { Exercise } from './content.ts';

type Example = { fa: string; en: string; note?: string };
export type MiniLesson = { title: string; rule: string; examples: readonly Example[]; tip: string };

export const sLetters = ['س', 'ص', 'ث'];

export const miniLessons = {
  'three-s-letters': {
    title: 'Three letters, one S sound',
    rule: 'In modern Iranian Persian, these three letters are normally pronounced the same way. When you hear /s/, sound alone usually can’t tell you how to spell the word. In writing, learn the letter as part of the whole word.',
    examples: [
      { fa: 'سرد', en: 'Cold', note: 'Starts with sin, the letter with three teeth and no dots.' },
      { fa: 'صدا', en: 'Sound', note: 'Starts with sād, which has a rounded loop.' },
      { fa: 'ثبت', en: 'Registration', note: 'Starts with se, which has three dots above it.' },
    ],
    tip: 'When you miss a spelling, compare the first letters, then write the full word once from memory.',
  },
  'letter-joins': {
    title: 'Why some letters leave a gap',
    rule: 'Persian runs right to left. Alef, dāl, zāl, re, ze, zhe, and vāv can join to the letter on their right, but never join to the next letter on their left. The visible break does not mean a new word has started.',
    examples: [
      { fa: 'باران', en: 'Rain', note: 'The re breaks the join. It is still one word.' },
      { fa: 'لباس', en: 'Clothes', note: 'Alef leaves a break before the last letter.' },
    ],
    tip: 'Look at a letter’s dots and shape before assuming the gap marks a word boundary.',
  },
  'short-vowels': {
    title: 'Read beyond the written vowels',
    rule: 'Ordinary Persian writing usually leaves out the short vowels a, e, and o. A familiar word can therefore contain more sounds than its visible letters suggest. Use the surrounding sentence to decide which word makes sense.',
    examples: [
      { fa: 'گُل', en: 'Flower (gol)' },
      { fa: 'گِل', en: 'Mud (gel)' },
    ],
    tip: 'Without the vowel marks, these look the same. Memorize each word with a short phrase, so context helps you tell them apart.',
  },
  'verb-endings': {
    title: 'Let the verb tell you who',
    rule: 'Persian often leaves out the subject when the verb ending already says who acted. In these simple past examples, the ending -am means “I” and -im means “we.” The same verb stem can take different endings.',
    examples: [
      { fa: 'دیروز زنگ زدم.', en: 'I called yesterday.', note: 'The ending -am supplies the “I.”' },
      { fa: 'دیروز زنگ زدیم.', en: 'We called yesterday.', note: 'Changing the ending gives you “we.”' },
    ],
    tip: 'When reading or translating, check the end of the verb before deciding whether to write “I,” “you,” or “we.”',
  },
  'polite-forms': {
    title: 'Choose the right level of politeness',
    rule: 'With a close friend, use the familiar singular form. With a stranger, an elder, or a group, the polite or plural form is often appropriate. A plural verb ending can address one person politely as well as several people.',
    examples: [
      { fa: 'بفرما بنشین.', en: 'Please sit down.', note: 'Familiar singular.' },
      { fa: 'بفرمایید بنشینید.', en: 'Please sit down.', note: 'Polite singular or plural.' },
    ],
    tip: 'Choose the tone from your relationship to the listener, not just from the English word “you.”',
  },
  'spoken-written': {
    title: 'Convert the form, not the meaning',
    rule: 'Conversational Tehrani Persian often shortens forms you see in standard writing. When an exercise asks for a different register, preserve the person, tense, and meaning while changing the form of the word or verb.',
    examples: [
      { fa: 'نمی‌شه.', en: 'It isn’t possible.', note: 'Everyday Tehrani speech.' },
      { fa: 'نمی‌شود.', en: 'It isn’t possible.', note: 'Standard written Persian.' },
    ],
    tip: 'Check negation too: a shorter form is not a reason to drop “not.”',
  },
  'compound-verbs': {
    title: 'Read Persian verbs in pieces',
    rule: 'Many Persian verbs combine a noun or another word with a common verb such as kardan (“to do”). Read the pieces together for their meaning. The verb at the end usually carries the tense and person.',
    examples: [
      {
        fa: 'تیم تحقیق کرد.',
        en: 'The team did research.',
        note: 'Read the two parts together as “did research.”',
      },
      {
        fa: 'تیم تحقیق می‌کند.',
        en: 'The team does research.',
        note: 'The first part stays the same; the verb carries the tense.',
      },
    ],
    tip: 'In a headline, look for the word before a familiar verb instead of translating the verb by itself.',
  },
  dictation: {
    title: 'Listen for a word before spelling it',
    rule: 'In dictation, first identify the word or expression you heard. Then recall how it is written. Short vowels may be audible even when they are not written, and a sound can correspond to more than one letter.',
    examples: [
      { fa: 'دفتر', en: 'Notebook (daftar)', note: 'The short a sounds do not need their own letters.' },
      { fa: 'صبح', en: 'Morning (sobh)', note: 'Recognizing the word tells you which S letter it uses.' },
    ],
    tip: 'On a replay, check the boundaries and ending of the word rather than writing a new letter for every sound.',
  },
} satisfies Record<string, MiniLesson>;

export type MiniLessonId = keyof typeof miniLessons;

export function topicForExercise(e: Exercise): MiniLessonId | undefined {
  if (e.skill === 'script') {
    const letter = e.concept.replace(/^letter:/, '');
    if (sLetters.includes(letter)) return 'three-s-letters';
    if (['ا', 'د', 'ذ', 'ر', 'ز', 'ژ', 'و'].includes(letter)) return 'letter-joins';
    return;
  }
  if (e.audio && !e.choices?.length) return 'dictation';
  const lesson = e.id.split('-')[0];
  if (/^L(?:09|1[0-4])$/.test(lesson)) return 'short-vowels';
  if (lesson === 'L16' || lesson === 'L20' || e.concept === 'day') return 'verb-endings';
  if (lesson === 'L17' || lesson === 'L25') return 'polite-forms';
  if (lesson === 'L18' || lesson === 'L19') return 'spoken-written';
  if (lesson === 'L21') return 'compound-verbs';
}
