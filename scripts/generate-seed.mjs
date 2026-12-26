import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { lessons, levels } from '../src/content.ts';
const q = (v) => "'" + String(v).replaceAll("'", "''") + "'";
const lines = ['-- Generated draft content. Native-speaker review required before publication.', 'begin;'];
levels.forEach((l, i) => {
  lines.push(
    `insert into public.levels(id,title,ordinal) values ('level-${i + 1}',${q(l)},${i + 1}) on conflict(id) do nothing;`,
  );
  lines.push(
    `insert into public.units(id,level_id,title,ordinal) values ('unit-${i + 1}','level-${i + 1}',${q(l)},1) on conflict(id) do nothing;`,
  );
});
const skills = new Set(lessons.flatMap((l) => l.exercises.map((e) => e.skill)));
for (const s of skills)
  lines.push(
    `insert into public.skills(id,modality,title) values (${q(s)},${q(s)},${q(s)}) on conflict(id) do nothing;`,
  );
for (const l of lessons) {
  lines.push(
    `insert into public.lessons(id,unit_id,title,published) values (${q(l.id)},'unit-${l.level}',${q(l.title)},false) on conflict(id) do nothing;`,
  );
  for (const e of l.exercises)
    lines.push(
      `insert into public.exercises(id,lesson_id,skill_id,content,published) values (${q(e.id)},${q(l.id)},${q(e.skill)},${q(JSON.stringify(e))}::jsonb,false) on conflict(id) do nothing;`,
    );
}
lines.push('commit;');
const destination = new URL('../supabase/seed.sql', import.meta.url);
const seed = lines.join('\n') + '\n';
if (process.argv.includes('--check')) {
  if (!existsSync(destination) || readFileSync(destination, 'utf8') !== seed) {
    console.error('Curriculum seed is out of date: supabase/seed.sql');
    process.exitCode = 1;
  }
} else {
  writeFileSync(destination, seed);
}
