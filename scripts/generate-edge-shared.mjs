import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const destination = new URL('supabase/functions/_shared/', root);
const check = process.argv.includes('--check');
const lockfile = JSON.parse(readFileSync(new URL('package-lock.json', root), 'utf8'));
const fsrsVersion = lockfile.packages['node_modules/ts-fsrs'].version;

if (!check) mkdirSync(destination, { recursive: true });

for (const name of [
  'engine',
  'content',
  'planner',
  'session',
  'generate',
  'practice-audio',
  'mini-lessons',
  'feedback',
  'pronunciation',
]) {
  const source = readFileSync(new URL(`src/${name}.ts`, root), 'utf8')
    .replace(/from 'ts-fsrs'/g, `from 'npm:ts-fsrs@${fsrsVersion}'`)
    .replace(/from '\.\/([\w-]+)'/g, "from './$1.ts'");
  const output = new URL(`${name}.ts`, destination);
  if (check) {
    if (!existsSync(output) || readFileSync(output, 'utf8') !== source) {
      console.error(`Edge copy is out of date: supabase/functions/_shared/${name}.ts`);
      process.exitCode = 1;
    }
  } else {
    writeFileSync(output, source);
  }
}
