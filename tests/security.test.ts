import { beforeAll, afterAll, describe, it, expect } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
let db: PGlite;
const u1 = '11111111-1111-4111-8111-111111111111',
  u2 = '22222222-2222-4222-8222-222222222222';
async function as(id: string) {
  await db.exec('reset role');
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [id]);
  await db.exec('set role authenticated');
}
beforeAll(async () => {
  db = new PGlite();
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 grant usage on schema auth to authenticated,anon,service_role;grant execute on function auth.uid() to authenticated,anon,service_role;`);
  const dir = new URL('../supabase/migrations/', import.meta.url);
  for (const file of readdirSync(dir)
    .filter((f) => f.endsWith('.sql'))
    .sort())
    await db.exec(readFileSync(new URL(file, dir), 'utf8'));
  await db.exec(`insert into auth.users values ('${u1}'),('${u2}');insert into public.profiles(id,name) values ('${u1}','One'),('${u2}','Two');
 insert into public.saved_vocabulary values ('${u1}','کتاب','book'),('${u2}','خانه','house');`);
}, 20000);
afterAll(async () => {
  await db?.close();
});
describe('Postgres migration (simulated Supabase auth context)', () => {
  it('isolates vocabulary and profile rows across accounts', async () => {
    await as(u1);
    const r = await db.query('select persian from public.saved_vocabulary');
    expect(r.rows).toEqual([{ persian: 'کتاب' }]);
    expect((await db.query('select name from public.profiles')).rows).toEqual([{ name: 'One' }]);
    await as(u2);
    expect((await db.query('select persian from public.saved_vocabulary')).rows).toEqual([
      { persian: 'خانه' },
    ]);
  });
  it('blocks cross-account insert and self-promotion', async () => {
    await as(u1);
    await expect(
      db.query('insert into public.saved_vocabulary values ($1,$2,$3)', [u2, 'آب', 'water']),
    ).rejects.toThrow();
    await expect(db.query("update public.profiles set role='admin' where id=$1", [u1])).rejects.toThrow();
  });
  it('blocks browser progress and budget writes', async () => {
    await as(u1);
    await expect(
      db.query('insert into public.daily_activity values ($1,current_date,999,true)', [u1]),
    ).rejects.toThrow();
    await expect(db.query('select public.reserve_ai($1,1)', [u1])).rejects.toThrow();
  });
  it('keeps daily reading claims server-only and unique by date', async () => {
    await as(u1);
    await expect(db.query('select * from public.daily_readings')).rejects.toThrow();
    await expect(db.query('insert into public.daily_readings values (current_date)')).rejects.toThrow();
    await db.exec('reset role; set role service_role');
    const claim =
      'insert into public.daily_readings (civil_day) values (current_date) on conflict do nothing returning civil_day';
    expect((await db.query(claim)).rows).toHaveLength(1);
    expect((await db.query(claim)).rows).toHaveLength(0);
  });
  it('denies suspended users', async () => {
    await db.exec('reset role');
    await db.query("update public.profiles set status='suspended' where id=$1", [u2]);
    await as(u2);
    expect((await db.query('select * from public.saved_vocabulary')).rows).toHaveLength(0);
  });
  it('defaults to zero budget and enforces global/user reservation limits', async () => {
    await db.exec('reset role');
    await expect(db.query('select public.reserve_ai($1,1)', [u1])).rejects.toThrow();
    await db.exec('update public.ai_limits set monthly_limit_cents=10');
    await db.query('select public.reserve_ai($1,8)', [u1]);
    await expect(db.query('select public.reserve_ai($1,3)', [u1])).rejects.toThrow();
  });
  it('isolates authoritative state and prohibits client changes', async () => {
    await db.exec('reset role');
    await db.exec(
      `insert into public.learner_state(user_id,state) values ('${u1}','{"xp":10}'),('${u2}','{"xp":20}')`,
    );
    await as(u1);
    expect((await db.query('select state from public.learner_state')).rows).toEqual([{ state: { xp: 10 } }]);
    await expect(db.query('update public.learner_state set revision=99')).rejects.toThrow();
    await expect(db.query('select * from public.owner_bootstrap')).rejects.toThrow();
  });
  it('allows only trusted service role to claim reserved owner once', async () => {
    const owner = '33333333-3333-4333-8333-333333333333';
    await db.exec('reset role');
    await db.exec(
      `insert into auth.users values ('${owner}');insert into public.owner_bootstrap(email) values ('owner@example.test')`,
    );
    await as(u1);
    await expect(
      db.query('select public.claim_zaban_owner($1,$2)', [u1, 'owner@example.test']),
    ).rejects.toThrow();
    await db.exec('reset role;set role service_role');
    expect(
      (await db.query('select public.claim_zaban_owner($1,$2) as claimed', [owner, 'wrong@example.test']))
        .rows,
    ).toEqual([{ claimed: false }]);
    expect(
      (await db.query('select public.claim_zaban_owner($1,$2) as claimed', [owner, 'owner@example.test']))
        .rows,
    ).toEqual([{ claimed: true }]);
    expect(
      (await db.query('select public.claim_zaban_owner($1,$2) as claimed', [u1, 'owner@example.test'])).rows,
    ).toEqual([{ claimed: false }]);
    await db.exec('reset role');
  });
});
