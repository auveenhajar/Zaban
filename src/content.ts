export type Modality =
  'script' | 'reading' | 'spelling' | 'writing' | 'listening' | 'speaking' | 'vocabulary' | 'register';
export type Exercise = {
  id: string;
  kind: 'choice' | 'type' | 'audio' | 'speak' | 'reveal' | 'assemble';
  skill: Modality;
  concept: string;
  prompt: string;
  persian?: string;
  choices?: string[];
  answers: string[];
  explanation: string;
  pronunciation?: string;
  audio?: string;
  register?: 'standard' | 'colloquial' | 'either';
  level?: number;
};
export type Lesson = {
  id: string;
  level: number;
  title: string;
  subtitle: string;
  skill: Modality;
  exercises: Exercise[];
};

export function englishQuotePunctuation(text: string) {
  const inside = (phrase: string, punctuation: string) => (/[.!?…]$/.test(phrase) ? '' : punctuation);
  return text
    .replace(
      /(“[^”\n]*|"[^"\n]*|‘[^’\n]*)([”"’])([.,])/g,
      (_match, phrase: string, quote: string, punctuation: string) =>
        phrase + inside(phrase, punctuation) + quote,
    )
    .replace(
      /(^|[\s(])'([^'\n]+)'([.,])/g,
      (_match, prefix: string, phrase: string, punctuation: string) =>
        `${prefix}'${phrase}${inside(phrase, punctuation)}'`,
    );
}

// Interpret the same saved exercise consistently in the runner and the grader.
export function exercisePrompt(e: Exercise) {
  const prompt = englishQuotePunctuation(e.prompt);
  if (e.kind === 'speak' && !/\bPersian\b/i.test(prompt)) return `In Persian: ${prompt}`;
  if (e.kind !== 'type' || e.choices?.length || e.audio || e.persian || e.skill === 'script') return prompt;
  if (/\bin (?:standard |conversational )?Persian\b/i.test(prompt)) return prompt;
  if (/^Write the word for /i.test(prompt))
    return prompt.replace(/^Write the word for /i, 'Write in Persian: ');
  if (/^Write [“"]/i.test(prompt)) return prompt.replace(/^Write /i, 'Write in Persian: ');
  return /^(?:write|type|translate|rewrite|complete|fill|answer|respond|spell|convert|give|use)\b/i.test(
    prompt,
  )
    ? prompt
    : `Translate into Persian: ${prompt}`;
}
const lessons: Lesson[] = [];
function make(
  title: string,
  subtitle: string,
  level: number,
  skill: Modality,
  rows: Omit<Exercise, 'id' | 'skill'>[],
) {
  const id = 'L' + String(lessons.length + 1).padStart(2, '0');
  lessons.push({
    id,
    level,
    title,
    subtitle,
    skill,
    exercises: rows.map((x, i) => ({
      ...x,
      skill: skill === 'reading' && x.kind === 'type' ? 'spelling' : skill,
      id: id + '-' + i,
    })),
  });
}
const choose = (
  concept: string,
  prompt: string,
  choices: string[],
  answer: string,
  explanation: string,
  persian?: string,
): Omit<Exercise, 'id' | 'skill'> => ({
  kind: 'choice',
  concept,
  prompt,
  choices,
  answers: [answer],
  explanation,
  persian,
});
const type = (
  concept: string,
  prompt: string,
  answers: string[],
  explanation: string,
  persian?: string,
  register: Exercise['register'] = 'either',
): Omit<Exercise, 'id' | 'skill'> => ({
  kind: 'type',
  concept,
  prompt,
  answers,
  explanation,
  persian,
  register,
});
const audio = (concept: string, word: string, meaning: string): Omit<Exercise, 'id' | 'skill'> => ({
  kind: 'audio',
  concept,
  prompt: 'Listen and type what you hear.',
  audio: word,
  answers: [word],
  explanation: meaning,
});
const speak = (
  concept: string,
  prompt: string,
  answers: string[],
  explanation: string,
): Omit<Exercise, 'id' | 'skill'> => ({ kind: 'speak', concept, prompt, answers, explanation });
const letterGroups = [
  ['ب', 'پ', 'ت', 'ث'],
  ['ج', 'چ', 'ح', 'خ'],
  ['د', 'ذ', 'ر', 'ز', 'ژ'],
  ['س', 'ش', 'ص', 'ض'],
  ['ط', 'ظ', 'ع', 'غ'],
  ['ف', 'ق', 'ک', 'گ'],
  ['ل', 'م', 'ن', 'و', 'ه', 'ی'],
  ['ا', 'و', 'ی'],
];
const letterSound: Record<string, string> = {
  ب: 'b',
  پ: 'p',
  ت: 't',
  ث: 's',
  ج: 'j',
  چ: 'ch',
  ح: 'h',
  خ: 'kh',
  د: 'd',
  ذ: 'z',
  ر: 'r',
  ز: 'z',
  ژ: 'zh',
  س: 's',
  ش: 'sh',
  ص: 's',
  ض: 'z',
  ط: 't',
  ظ: 'z',
  ع: 'ʿ (often glottal/zero)',
  غ: 'gh',
  ف: 'f',
  ق: 'gh/q',
  ک: 'k',
  گ: 'g',
  ل: 'l',
  م: 'm',
  ن: 'n',
  و: 'v / u / o',
  ه: 'h / e',
  ی: 'y / i',
  ا: 'alef / vowel carrier',
};
const letterNames: Record<string, string> = {
  ب: 'be',
  پ: 'pe',
  ت: 'te',
  ث: 'se (three dots above)',
  ج: 'jim',
  چ: 'che',
  ح: 'he (curved, no dot)',
  خ: 'khe',
  د: 'dal',
  ذ: 'zal',
  ر: 're',
  ز: 'ze',
  ژ: 'zhe',
  س: 'sin',
  ش: 'shin',
  ص: 'sad',
  ض: 'zad',
  ط: 'ta (emphatic letter)',
  ظ: 'za (emphatic letter)',
  ع: 'eyn',
  غ: 'gheyn',
  ف: 'fe',
  ق: 'qaf',
  ک: 'kaf',
  گ: 'gaf',
  ل: 'lam',
  م: 'mim',
  ن: 'nun',
  و: 'vav',
  ه: 'he (round letter)',
  ی: 'ye',
  ا: 'alef',
};
letterGroups.forEach((g, i) =>
  make(
    [
      'Dots and shapes',
      'The curved family',
      'Non-joining letters',
      'S and sh',
      'Similar forms',
      'F, gh, k and g',
      'Common endings',
      'Vowel letters',
    ][i],
    'Recognize and recall each letter',
    1,
    'script',
    g.flatMap((l) => [
      choose(
        'letter:' + l,
        'Choose the letter ' + letterNames[l],
        g,
        l,
        l + ' represents ' + letterSound[l] + '. Distinguish the shape and dots.',
      ),
      type('letter:' + l, 'Type the letter named ' + letterNames[l], [l], l + ' · ' + letterSound[l]),
    ]),
  ),
);
const wordGroups = [
  ['Family', ['مادر', 'پدر', 'خواهر', 'برادر'], ['mother', 'father', 'sister', 'brother']],
  ['Everyday objects', ['کتاب', 'میز', 'در', 'پنجره'], ['book', 'table', 'door', 'window']],
  ['Food and drink', ['نان', 'آب', 'چای', 'برنج'], ['bread', 'water', 'tea', 'rice']],
  ['Around town', ['خانه', 'خیابان', 'مدرسه', 'بیمارستان'], ['house', 'street', 'school', 'hospital']],
  ['Actions', ['رفتن', 'آمدن', 'دیدن', 'گفتن'], ['to go', 'to come', 'to see', 'to say']],
  ['Time and place', ['امروز', 'دیروز', 'فردا', 'اینجا'], ['today', 'yesterday', 'tomorrow', 'here']],
] as const;
for (const [title, words, meanings] of wordGroups)
  make(
    title,
    'Connect spoken words to the script',
    2,
    'reading',
    words.flatMap((w, i) => [
      choose(w, 'What does this word mean?', [...meanings], meanings[i], w + ' — ' + meanings[i], w),
      type(w, 'Write in Persian: ' + meanings[i], [w], w + ' — ' + meanings[i]),
    ]),
  );
make('Spell from listening', 'Dictation with familiar words', 3, 'spelling', [
  audio('کتاب', 'کتاب', 'Book'),
  audio('خانه', 'خانه', 'House'),
  audio('دوست', 'دوست', 'Friend'),
  audio('بیمارستان', 'بیمارستان', 'Hospital'),
]);
make('Everyday sentences', 'Write common expressions', 3, 'writing', [
  type(
    'go-home',
    'I want to go home.',
    ['می‌خوام برم خونه', 'می‌خواهم به خانه بروم'],
    'Conversational or standard Persian accepted.',
  ),
  type(
    'where',
    'Where are you going?',
    ['کجا می‌ری', 'کجا می‌روی', 'کجا داری می‌ری'],
    'Different valid registers are accepted.',
  ),
  type(
    'book',
    'I read a book.',
    ['کتاب خواندم', 'کتاب خوندم', 'یک کتاب خواندم', 'یه کتاب خوندم'],
    'A subject pronoun is optional.',
  ),
]);
make('Text messages', 'Write to friends and family', 3, 'writing', [
  type(
    'greet',
    'Hello, how are you?',
    ['سلام خوبی', 'سلام چطوری', 'سلام حال شما چطور است', 'سلام حالت چطوره'],
    'Natural greetings can differ.',
  ),
  type(
    'tomorrow',
    'See you tomorrow.',
    ['فردا می‌بینمت', 'فردا می‌بینمتون', 'تا فردا'],
    'Friendly expressions vary.',
  ),
  type(
    'thanks',
    'Thank you very much.',
    ['خیلی ممنون', 'خیلی متشکرم', 'بسیار ممنونم'],
    'Informal and formal alternatives.',
  ),
]);
make('Tehrani to standard', 'Convert spoken forms', 4, 'register', [
  type('want', 'Write in standard Persian', ['می‌خواهم'], 'می‌خوام → می‌خواهم', 'می‌خوام', 'standard'),
  type('know', 'Write in standard Persian', ['نمی‌دانم'], 'نمی‌دونم → نمی‌دانم', 'نمی‌دونم', 'standard'),
  type('home', 'Write in standard Persian', ['خانه'], 'خونه → خانه', 'خونه', 'standard'),
]);
make('Standard to Tehrani', 'Recognize natural contractions', 4, 'register', [
  type('bread', 'Write the conversational form', ['نون'], 'نان → نون', 'نان', 'colloquial'),
  type('can', 'Write the conversational form', ['می‌تونم'], 'می‌توانم → می‌تونم', 'می‌توانم', 'colloquial'),
  type(
    'what',
    'Write the conversational form',
    ['چی می‌خوای', 'چی میخوای'],
    'چه می‌خواهی → چی می‌خوای',
    'چه می‌خواهی',
    'colloquial',
  ),
]);
make('A short story', 'Read for meaning', 5, 'reading', [
  choose(
    'story1',
    'Where did they go?',
    ['Park', 'School', 'Restaurant'],
    'Park',
    'پارک means park.',
    'دیروز با دوستم به پارک رفتم.',
  ),
  choose(
    'story2',
    'What did they drink?',
    ['Tea', 'Water', 'Coffee'],
    'Tea',
    'چای means tea.',
    'بعد از پیاده‌روی چای خوردیم.',
  ),
  type('story3', 'Write the word for friend.', ['دوست'], 'دوست means friend.'),
]);
make('News headlines', 'Understand formal news', 6, 'reading', [
  choose(
    'news',
    'What is the headline about?',
    ['Public transport', 'Football', 'Weather'],
    'Public transport',
    'حمل‌ونقل عمومی means public transport.',
    'توسعه حمل‌ونقل عمومی',
  ),
  choose(
    'announce',
    'What happened?',
    ['A plan was announced', 'A school closed', 'A team won'],
    'A plan was announced',
    'اعلام کرد means announced.',
    'دولت برنامه‌ای اعلام کرد.',
  ),
  type('development', 'Write the word for development.', ['توسعه'], 'توسعه — development.'),
]);
make('Advanced word recall', 'Keep your spoken vocabulary sharp', 7, 'speaking', [
  speak('infrastructure', 'Say “infrastructure” in Persian.', ['زیرساخت'], 'زیرساخت'),
  speak('reasoning', 'Say “reasoning” in Persian.', ['استدلال'], 'استدلال'),
  speak(
    'consequence',
    'Say “consequence” in Persian.',
    ['پیامد', 'نتیجه', 'عاقبت'],
    'پیامد، نتیجه or عاقبت depending on context.',
  ),
]);
make('Listen for meaning', 'Practice comprehension and dictation', 7, 'listening', [
  audio('responsibility', 'مسئولیت', 'Responsibility'),
  audio('prediction', 'پیش‌بینی', 'Prediction'),
  audio('improvement', 'بهبود', 'Improvement'),
]);
make('Talk about your day', 'Short spoken responses', 7, 'speaking', [
  speak('day', 'Describe what you did today in Persian.', [], 'Use past tense, e.g. امروز به سر کار رفتم.'),
  speak('work', 'Explain what you do at work.', [], 'Try using کار، پژوهش، مسئولیت.'),
  speak('future', 'Describe one thing you want to do tomorrow.', [], 'Try فردا می‌خوام…'),
]);
// Added after the original seeds so existing lesson/exercise IDs never change.
const hear = (
  concept: string,
  text: string,
  options: string[],
  answer: string,
  explanation: string,
): Omit<Exercise, 'id' | 'skill'> => ({
  kind: 'audio',
  concept,
  prompt: 'Listen. What does this mean?',
  audio: text,
  choices: options,
  answers: [answer],
  explanation,
});
make('First conversations', 'Build oral confidence independent of reading', 1, 'speaking', [
  speak('greeting', 'Say hello to a friend.', ['سلام', 'سلام خوبی'], 'سلام is a natural greeting.'),
  speak(
    'thanks-oral',
    'Say thank you.',
    ['ممنون', 'مرسی', 'متشکرم'],
    'All are common; متشکرم is more formal.',
  ),
  speak(
    'yes-oral',
    'Say yes and no in Persian.',
    ['بله نه', 'آره نه'],
    'آره is conversational; بله is polite.',
  ),
  speak('goodbye', 'Say goodbye.', ['خداحافظ', 'فعلاً'], 'خداحافظ is widely used.'),
]);
make('Everyday listening', 'Understand short conversational phrases', 1, 'listening', [
  hear(
    'hello-audio',
    'سلام، خوبی؟',
    ['Hello, how are you?', 'Good night', 'Where is the bus?'],
    'Hello, how are you?',
    'سلام، خوبی؟',
  ),
  hear(
    'water-audio',
    'آب می‌خوای؟',
    ['Do you want water?', 'I have a book', 'Are you tired?'],
    'Do you want water?',
    'آب می‌خوای؟',
  ),
  hear(
    'tomorrow-audio',
    'فردا می‌بینمت.',
    ['See you tomorrow', 'I saw you yesterday', 'I will call now'],
    'See you tomorrow',
    'فردا می‌بینمت.',
  ),
  hear(
    'where-audio',
    'کجا می‌ری؟',
    ['Where are you going?', 'What did you eat?', 'Who is calling?'],
    'Where are you going?',
    'کجا می‌ری؟',
  ),
]);
make('More conversational comprehension', 'Listen for intent and detail', 4, 'listening', [
  hear(
    'rain-audio',
    'اگه بارون بیاد، خونه می‌مونیم.',
    ['If it rains, we will stay home.', 'We stayed home yesterday.', 'We will go out in the rain.'],
    'If it rains, we will stay home.',
    'اگه بارون بیاد، خونه می‌مونیم.',
  ),
  hear(
    'late-audio',
    'ببخشید، یکم دیر می‌رسم.',
    ['Sorry, I will arrive a little late.', 'Sorry, I left early.', 'I arrived on time.'],
    'Sorry, I will arrive a little late.',
    'ببخشید، یکم دیر می‌رسم.',
  ),
  hear(
    'plan-audio',
    'قرار بود امروز بریم، ولی نشد.',
    [
      'We were supposed to go today, but it did not work out.',
      'We went yesterday.',
      'We will definitely go today.',
    ],
    'We were supposed to go today, but it did not work out.',
    'قرار بود امروز بریم، ولی نشد.',
  ),
]);
make('Recall precise words', 'Expand expressive vocabulary in context', 7, 'vocabulary', [
  type('resilience', 'Write “resilience” in Persian.', ['تاب‌آوری'], 'تاب‌آوری — resilience.'),
  type(
    'evidence',
    'Write “evidence” (as in research).',
    ['شواهد', 'مدرک', 'مدارک'],
    'شواهد علمی — scientific evidence.',
  ),
  type('prevention', 'Write “prevention.”', ['پیشگیری'], 'پیشگیری — prevention.'),
  type('analysis', 'Write “analysis.”', ['تحلیل', 'تجزیه و تحلیل'], 'تحلیل — analysis.'),
  type('assessment-word', 'Write “assessment” or “evaluation.”', ['ارزیابی'], 'ارزیابی — evaluation.'),
]);
export { lessons };
export const levels = [
  'Alphabet',
  'Words',
  'Sentences',
  'Spoken & written',
  'Reading fluency',
  'News & media',
  'Advanced Persian',
  'Maintenance',
];
export const vocab = [
  ['زیرساخت', 'Infrastructure'],
  ['مسئولیت', 'Responsibility'],
  ['پیامد', 'Consequence'],
  ['استدلال', 'Reasoning'],
  ['بهبود', 'Improvement'],
  ['پیش‌بینی', 'Prediction'],
  ['خانه', 'House'],
  ['کتاب', 'Book'],
  ['توسعه', 'Development'],
  ['دولت', 'Government'],
  ['دوست', 'Friend'],
  ['بیمارستان', 'Hospital'],
  ['شهروندان', 'Citizens'],
  ['عمومی', 'Public'],
  ['حمل‌ونقل', 'Transportation'],
  ['کاهش', 'Reduction'],
  ['ترافیک', 'Traffic'],
  ['زندگی', 'Life'],
  ['کیفیت', 'Quality'],
  ['هدف', 'Goal'],
  ['برنامه‌ای', 'A plan'],
  ['اعلام', 'Announcement'],
].map(([fa, en]) => ({ fa, en }));
export const readingLevels = ['Beginner', 'Intermediate', 'Advanced'] as const;
export type ReadingLevel = (typeof readingLevels)[number];
export type ReadingPassage = { text: string; translation: string };
export type DailyReadings = Record<ReadingLevel, ReadingPassage>;

export const readings = [
  {
    id: 'r1',
    title: 'یک روز خوب',
    en: 'A good day',
    level: 'Beginner',
    text: 'امروز با دوستم به پارک رفتم. بعد از پیاده‌روی چای خوردیم.',
    translation: 'Today I went to the park with my friend. After walking, we drank tea.',
  },
  {
    id: 'r1b',
    title: 'صبح من',
    en: 'My morning',
    level: 'Beginner',
    text: 'هر روز صبح نان و پنیر می‌خورم و بعد به کار می‌روم.',
    translation: 'Every morning I eat bread and cheese, and then I go to work.',
  },
  {
    id: 'r1c',
    title: 'گربهٔ خواهرم',
    en: "My sister's cat",
    level: 'Beginner',
    text: 'خواهرم یک گربه دارد. اسم گربه «ملوس» است و خیلی بازیگوش است.',
    translation: "My sister has a cat. The cat's name is Maloos, and it is very playful.",
  },
  {
    id: 'r2',
    title: 'توسعه حمل‌ونقل عمومی',
    en: 'Public transport development',
    level: 'Intermediate',
    text: 'دولت برنامه‌ای برای توسعه حمل‌ونقل عمومی اعلام کرد. هدف این برنامه کاهش ترافیک و بهبود کیفیت زندگی شهروندان است.',
    translation:
      'The government announced a plan to develop public transportation. The goal is to reduce traffic and improve citizens’ quality of life.',
  },
  {
    id: 'r2b',
    title: 'کتاب‌خوانی در میان جوانان',
    en: 'Reading among young people',
    level: 'Intermediate',
    text: 'در سال‌های اخیر، کتاب‌خوانی در میان جوانان کمتر شده است. بسیاری ترجیح می‌دهند وقت خود را در شبکه‌های اجتماعی بگذرانند.',
    translation:
      'In recent years, reading has decreased among young people. Many prefer to spend their time on social media.',
  },
  {
    id: 'r2c',
    title: 'سفر با قطار',
    en: 'Travelling by train',
    level: 'Intermediate',
    text: 'سفر با قطار در ایران محبوبیت زیادی دارد، چون هم ارزان‌تر است و هم می‌توان در طول مسیر منظره‌ها را تماشا کرد.',
    translation:
      'Travelling by train is very popular in Iran, because it is cheaper and you can watch the scenery along the way.',
  },
  {
    id: 'r3',
    title: 'پژوهش و پزشکی',
    en: 'Research and medicine',
    level: 'Advanced',
    text: 'پژوهش علمی نقش مهمی در بهبود درمان بیماران دارد. پزشکان برای تصمیم‌گیری به شواهد علمی نیاز دارند.',
    translation:
      'Scientific research plays an important role in improving patient treatment. Physicians need scientific evidence to make decisions.',
  },
  {
    id: 'r3b',
    title: 'زبان و فرهنگ',
    en: 'Language and culture',
    level: 'Advanced',
    text: 'زبان، آینهٔ فرهنگ است؛ هر واژه می‌تواند تاریخچه‌ای طولانی و پرمعنا را در خود پنهان داشته باشد.',
    translation:
      'Language is the mirror of culture; every word can hide within it a long and meaningful history.',
  },
  {
    id: 'r3c',
    title: 'تغییرات اقلیمی',
    en: 'Climate change',
    level: 'Advanced',
    text: 'تغییرات اقلیمی نه‌تنها بر محیط زیست، بلکه بر اقتصاد و مهاجرت مردم نیز تأثیر می‌گذارد.',
    translation:
      'Climate change affects not only the environment, but also the economy and the migration of people.',
  },
];

export function readingForDay(level: ReadingLevel, day: string): ReadingPassage {
  const collection = readings.filter((reading) => reading.level === level);
  const dayNumber = Date.parse(day + 'T00:00:00Z') / 86_400_000;
  return collection[dayNumber % collection.length];
}
