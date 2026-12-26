import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const root = new URL('../', import.meta.url);
const dst = new URL('supabase/functions/_shared/', root);
mkdirSync(dst, { recursive: true });
const pkg = JSON.parse(readFileSync(new URL('package-lock.json', root), 'utf8'));
const fsrsVersion = pkg.packages['node_modules/ts-fsrs'].version;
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
  let source = readFileSync(new URL('src/' + name + '.ts', root), 'utf8')
    .replace(/from 'ts-fsrs'/g, "from 'npm:ts-fsrs@" + fsrsVersion + "'")
    .replace(/from '\.\/(engine|content|planner|session|mini-lessons|pronunciation)'/g, "from './$1.ts'");
  writeFileSync(new URL(name + '.ts', dst), source);
}
