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
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key, email text);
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
  it('limits the learner report to the claimed owner and separates usage by month and purpose', async () => {
    const owner = '33333333-3333-4333-8333-333333333333';
    await db.exec('reset role');
    await db.query("update public.profiles set role='admin' where id=$1", [u1]);
    await db.query("update auth.users set email='learner@example.test' where id=$1", [u2]);
    await db.query(
      `insert into public.ai_usage
         (user_id,month,reserved_cents,purpose,model,input_tokens,cached_input_tokens,output_tokens)
       values ($1,'2026-11-01',1,'word_lookup','test-model',200,50,20),
              ($1,'2026-11-01',4,'daily_readings','test-model',300,0,100),
              ($1,'2026-10-01',1,'legacy',null,null,null,null)`,
      [u2],
    );
    const report = 'select id,status,usage from public.zaban_learner_report($1,$2) order by id';
    const inviteStatus = 'select public.zaban_invitation_status($1,$2) as status';
    await as(u1);
    expect((await db.query('select name from public.profiles')).rows).toEqual([{ name: 'One' }]);
    await expect(db.query(report, [owner, '2026-11-01'])).rejects.toThrow();
    await expect(db.query(inviteStatus, [owner, 'learner@example.test'])).rejects.toThrow();
    await as(owner);
    expect((await db.query('select id from public.profiles')).rows).toHaveLength(3);
    await expect(db.query(report, [owner, '2026-11-01'])).rejects.toThrow();
    await db.exec('reset role; set role service_role');
    expect((await db.query(report, [u1, '2026-11-01'])).rows).toEqual([]);
    expect((await db.query(inviteStatus, [u1, 'learner@example.test'])).rows).toEqual([{ status: null }]);
    expect((await db.query(inviteStatus, [owner, 'LEARNER@example.test'])).rows).toEqual([
      { status: 'suspended' },
    ]);
    expect((await db.query(report, [owner, '2026-11-01'])).rows).toEqual([
      { id: u1, status: 'active', usage: [] },
      {
        id: u2,
        status: 'suspended',
        usage: [
          expect.objectContaining({ purpose: 'daily_readings', input_tokens: 300, reserved_cents: 4 }),
          expect.objectContaining({
            purpose: 'word_lookup',
            model: 'test-model',
            requests: 1,
            input_tokens: 200,
            cached_input_tokens: 50,
            output_tokens: 20,
            actual_cents: null,
          }),
        ],
      },
      { id: owner, status: 'active', usage: [] },
    ]);
    for (const purpose of ['practice_grade', 'practice_audio', 'practice_transcription']) {
      await db.exec('begin');
      try {
        const tagged = await db.query<{ id: string }>('select public.reserve_ai_usage($1,1,$2) as id', [
          u1,
          purpose,
        ]);
        expect(
          (await db.query('select purpose from public.ai_usage where id=$1', [tagged.rows[0].id])).rows,
        ).toEqual([{ purpose }]);
      } finally {
        await db.exec('rollback');
      }
    }
    const tagged = await db.query<{ id: string }>(
      "select public.reserve_ai_usage($1,1,'word_lookup') as id",
      [u1],
    );
    expect(
      (await db.query('select purpose from public.ai_usage where id=$1', [tagged.rows[0].id])).rows,
    ).toEqual([{ purpose: 'word_lookup' }]);
    await db.exec('reset role');
  });
  it('lets only the owner edit monthly limits, including their own', async () => {
    const owner = '33333333-3333-4333-8333-333333333333';
    const edit = 'select public.zaban_set_ai_limit($1,$2,$3) as cents';
    await as(owner);
    await expect(db.query(edit, [owner, u1, 300])).rejects.toThrow();
    await db.exec('reset role; set role service_role');
    await expect(db.query(edit, [u1, u1, 300])).rejects.toThrow('Owner access required');
    await expect(db.query(edit, [owner, u1, -1])).rejects.toThrow('Invalid monthly AI limit');
    expect((await db.query(edit, [owner, owner, 300])).rows).toEqual([{ cents: 300 }]);
    expect((await db.query(edit, [owner, u1, 0])).rows).toEqual([{ cents: 0 }]);
    expect(
      (
        await db.query(
          "select details->>'monthly_limit_cents' as cents from public.audit_logs where actor=$1 and action='ai_limit_changed' order by (details->>'monthly_limit_cents')::int",
          [owner],
        )
      ).rows,
    ).toEqual([{ cents: '0' }, { cents: '300' }]);
    await db.exec('reset role');
  });
  it('initializes a Persian name once within the shared budget and preserves manual clears', async () => {
    const owner = '33333333-3333-4333-8333-333333333333';
    const reserve = 'select public.zaban_reserve_persian_name($1) as reservation';
    const save = 'select public.zaban_save_persian_name($1,$2) as name';
    await as(u2);
    await expect(db.query(reserve, [u2])).rejects.toThrow();
    await expect(db.query(save, [u2, 'میسون'])).rejects.toThrow();
    await db.exec('reset role');
    await db.query("update public.profiles set status='active', monthly_limit_cents=0 where id=$1", [u2]);
    await db.query(`update public.learner_state set state='{"xp":20,"prefs":{}}' where user_id=$1`, [u2]);
    await db.query(`insert into public.learner_state(user_id,state) values ($1,'{"prefs":{"faName":""}}')`, [
      owner,
    ]);
    await db.exec('set role service_role');
    await db.query('update public.ai_limits set monthly_limit_cents=9');
    expect((await db.query(reserve, [u2])).rows).toEqual([{ reservation: null }]);
    await db.query('update public.ai_limits set monthly_limit_cents=20');
    expect((await db.query(reserve, [owner])).rows).toEqual([{ reservation: null }]);
    expect((await db.query(reserve, [u2])).rows).toEqual([{ reservation: expect.any(String) }]);
    expect((await db.query(reserve, [u2])).rows).toEqual([{ reservation: null }]);
    expect((await db.query(save, [owner, 'آوین'])).rows).toEqual([{ name: null }]);
    expect((await db.query(save, [u2, 'میسون'])).rows).toEqual([{ name: 'میسون' }]);
    expect((await db.query(save, [u2, 'مِیسون'])).rows).toEqual([{ name: null }]);
    expect((await db.query('select state from public.learner_state where user_id=$1', [u2])).rows).toEqual([
      { state: { xp: 20, prefs: { faName: 'میسون' } } },
    ]);
    await db.query('select public.zaban_set_ai_limit($1,$2,1)', [owner, u2]);
    expect((await db.query("select public.reserve_ai_usage($1, 1, 'word_lookup') as id", [u2])).rows).toEqual(
      [{ id: expect.any(String) }],
    );
    await db.exec('reset role');
  });
  it('atomically budgets speaking with fractional cents, then releases the difference when metered', async () => {
    const owner = '33333333-3333-4333-8333-333333333333';
    const reserve = 'select public.zaban_reserve_practice($1,$2) as ids';
    await as(u1);
    await expect(db.query(reserve, [u1, 'speaking'])).rejects.toThrow();
    await db.exec('reset role; begin; set local role service_role');
    try {
      await db.exec('delete from public.ai_usage; update public.ai_limits set monthly_limit_cents=1');
      await db.query('update public.profiles set monthly_limit_cents=1 where id=$1', [u1]);
      const speaking = (await db.query<{ ids: Record<string, string> }>(reserve, [u1, 'speaking'])).rows[0]
        .ids;
      expect(speaking).toMatchObject({
        practice_grade: expect.any(String),
        practice_transcription: expect.any(String),
      });
      await db.query(reserve, [u1, 'speaking']);
      await db.query(reserve, [u1, 'speaking']);
      expect((await db.query(reserve, [u1, 'speaking'])).rows).toEqual([{ ids: null }]);
      expect((await db.query('select count(*)::int as rows from public.ai_usage')).rows).toEqual([
        { rows: 6 },
      ]);
      await db.query('update public.ai_usage set actual_cents=0.006 where id=$1', [speaking.practice_grade]);
      await db.query('update public.ai_usage set actual_cents=0.0225 where id=$1', [
        speaking.practice_transcription,
      ]);
      expect((await db.query(reserve, [u1, 'speaking'])).rows[0]).toMatchObject({
        ids: { practice_grade: expect.any(String) },
      });
      expect((await db.query(reserve, [u1, 'writing'])).rows).toEqual([{ ids: null }]);
      const rows = await db.query<{ usage: unknown[] }>(
        "select usage from public.zaban_learner_report($1,date_trunc('month', now() at time zone 'UTC')::date) where id=$2",
        [owner, u1],
      );
      expect(rows.rows[0].usage).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ purpose: 'practice_grade', held_cents: 0.6, actual_cents: 0.006 }),
          expect.objectContaining({
            purpose: 'practice_transcription',
            held_cents: 0.36,
            actual_cents: 0.0225,
          }),
        ]),
      );
    } finally {
      await db.exec('rollback');
    }
  });
});
