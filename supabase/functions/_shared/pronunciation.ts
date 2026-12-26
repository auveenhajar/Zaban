import type { Exercise } from './content.ts';

const persianText = /^[\p{Script=Arabic}\p{M}\p{P}\p{Zs}\u200c\u200d]+$/u;

export function isPersianExample(text: string) {
  return persianText.test(text) && /\p{Script=Arabic}/u.test(text);
}

export function pronunciationAnswer(exercise: Exercise, example?: string) {
  if (exercise.choices?.length || exercise.skill === 'script') return;
  const text = exercise.answers[0] || (exercise.kind === 'speak' ? example : undefined);
  if (text && isPersianExample(text)) return text;
}

export function parsePronunciation(value: unknown) {
  if (typeof value !== 'string' || value.length > 320) return;
  const text = value.trim();
  if (/^[A-Za-zāīūé -][A-Za-zāīūé ,.'’!?-]*$/iu.test(text) && /[a-z]/i.test(text)) return text;
}

// Persian normally omits short vowels; use authored pronunciations for seed content and old snapshots.
const seedPronunciations = new Map(
  Object.entries({
    مادر: 'maadar',
    پدر: 'pedar',
    خواهر: 'khaahar',
    برادر: 'baraadar',
    کتاب: 'ketaab',
    میز: 'miz',
    در: 'dar',
    پنجره: 'panjereh',
    نان: 'naan',
    آب: 'aab',
    چای: 'chaay',
    برنج: 'berenj',
    خانه: 'khaaneh',
    خیابان: 'khiyaabaan',
    مدرسه: 'madreseh',
    بیمارستان: 'bimaarestaan',
    رفتن: 'raftan',
    آمدن: 'aamadan',
    دیدن: 'didan',
    گفتن: 'goftan',
    امروز: 'emrooz',
    دیروز: 'dirooz',
    فردا: 'fardaa',
    اینجا: 'injaa',
    دوست: 'doost',
    'می‌خوام برم خونه': 'mikhaam beram khooneh',
    'کجا می‌ری': 'kojaa miri',
    'کتاب خواندم': 'ketaab khaandam',
    'سلام خوبی': 'salaam, khoobi?',
    'فردا می‌بینمت': 'fardaa mibinamet',
    'خیلی ممنون': 'kheyli mamnoon',
    می‌خواهم: 'mikhaaham',
    نمی‌دانم: 'nemidaanam',
    نون: 'noon',
    می‌تونم: 'mitoonam',
    'چی می‌خوای': 'chi mikhaay',
    توسعه: "towse'eh",
    زیرساخت: 'zirsaakht',
    استدلال: 'estedlaal',
    پیامد: 'payaamad',
    مسئولیت: 'mas-ooliyat',
    پیش‌بینی: 'pishbini',
    بهبود: 'behbood',
    سلام: 'salaam',
    ممنون: 'mamnoon',
    'بله نه': 'baleh, na',
    خداحافظ: 'khodaahaafez',
    تاب‌آوری: 'taabaavari',
    شواهد: 'shavaahed',
    پیشگیری: 'pishgiri',
    تحلیل: 'tahlil',
    ارزیابی: 'arzyaabi',
    دولت: 'dowlat',
    شهروندان: 'shahrvandaan',
    عمومی: 'omoomi',
    حمل‌ونقل: 'haml-o-naghl',
    کاهش: 'kaahesh',
    ترافیک: 'teraafik',
    زندگی: 'zendegi',
    کیفیت: 'keyfiyat',
    هدف: 'hadaf',
    برنامه‌ای: 'barnaameh-i',
    اعلام: "e'laam",
  }),
);

export function answerPronunciation(text: string, pronunciation?: string) {
  const key = text
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[\p{M}]/gu, '')
    .replace(/[.!?؟]+$/, '');
  return seedPronunciations.get(key) ?? parsePronunciation(pronunciation);
}
