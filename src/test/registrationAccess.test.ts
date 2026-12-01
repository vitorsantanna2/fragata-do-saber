// @vitest-environment node
import { afterAll, beforeAll, expect, it } from 'vitest'
import { PGlite } from '@electric-sql/pglite'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'
import { readFileSync } from 'node:fs'

const db = new PGlite({ extensions: { pgcrypto } })
const codeId = '00000000-0000-4000-8000-000000000001'
const student = '00000000-0000-4000-8000-000000000002'
const admin = '00000000-0000-4000-8000-000000000003'
const legacy = '00000000-0000-4000-8000-000000000004'
const sql = readFileSync('supabase/supabase_registration_access.sql', 'utf8')
beforeAll(async () => {
  await db.exec(`create role anon; create role authenticated;
    create schema auth; create schema extensions; create extension pgcrypto with schema extensions;
    create table auth.users(id uuid primary key, email text, is_anonymous boolean default false, raw_user_meta_data jsonb default '{}', created_at timestamptz default now());
    create function auth.uid() returns uuid language sql as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
    create function public.is_admin() returns boolean language sql as $$select auth.uid() = '${admin}'::uuid$$;
    create function public.record_simulation_offensive() returns integer language plpgsql security definer as $$
begin
return 1;
end;
$$;
    create table public.access_codes(id uuid primary key,code_hash text,is_active boolean,expires_at timestamptz);
    create table public.access_grants(user_id uuid primary key references auth.users(id),access_code_id uuid references public.access_codes(id),expires_at timestamptz not null,created_at timestamptz default now());
    create table public.questions(id integer); alter table public.questions enable row level security;
    grant usage on schema auth to authenticated; grant select on questions to authenticated;
    create policy original_read on questions for select to authenticated using(true);
    insert into questions values(1);
    insert into auth.users(id,email) values('${admin}','admin@test.com'),('${legacy}','legacy@test.com');
    insert into access_codes values('${codeId}',extensions.crypt('VALID',extensions.gen_salt('bf')),true,now()+interval '1 day');
    insert into access_grants(user_id,access_code_id,expires_at) values('${legacy}','${codeId}',now()+interval '1 day');`)
  await db.exec(sql)
  await db.exec('grant execute on function public.has_active_access() to authenticated;')
}, 30_000)
afterAll(async () => { await db.close() })

it('validates registration in the database and removes the supplied code', async () => {
  for (const metadata of [{}, { registration_access_code: 'BAD' }, { validated_registration_code: codeId }]) {
    await expect(db.query('insert into auth.users(id,email,raw_user_meta_data) values(gen_random_uuid(),$1,$2)', ['invalid@test.com', metadata])).rejects.toThrow()
  }
  await expect(db.exec(`insert into auth.users(id,is_anonymous) values(gen_random_uuid(),true)`)).rejects.toThrow()
  await db.query('insert into auth.users(id,email,raw_user_meta_data) values($1,$2,$3)', [student, 'student@test.com', { registration_access_code: 'VALID' }])
  expect((await db.query<{ raw_user_meta_data: unknown }>('select raw_user_meta_data from auth.users where id=$1', [student])).rows[0].raw_user_meta_data).toEqual({})
  expect((await db.query('select expires_at from access_grants where user_id=$1', [student])).rows[0]).toEqual({ expires_at: null })
})

it('keeps lifetime access after the registration code expires or is disabled', async () => {
  await db.exec(`update access_codes set is_active=false,expires_at=now()-interval '1 day'; set test.uid='${student}';`)
  expect((await db.query('select has_active_access() as active')).rows[0]).toEqual({ active: true })
  expect((await db.query('select record_simulation_offensive() as n')).rows[0]).toEqual({ n: 1 })
  await expect(db.query('insert into auth.users(id,email,raw_user_meta_data) values(gen_random_uuid(),$1,$2)', ['late@test.com', { registration_access_code: 'VALID' }])).rejects.toThrow()
})

it('allows only admins to list and revoke; RLS blocks a revoked session and legacy redemption', async () => {
  await db.exec(`set role authenticated; set test.uid='${student}';`)
  await expect(db.exec('select * from admin_list_access()')).rejects.toThrow()
  await expect(db.query('select admin_revoke_access($1)', [student])).rejects.toThrow()
  await expect(db.query('select redeem_access_code($1)', ['VALID'])).rejects.toThrow()
  expect((await db.query('select * from questions')).rows).toHaveLength(1)
  await db.exec(`set test.uid='${admin}';`)
  expect((await db.query('select * from admin_list_access()')).rows).toHaveLength(3)
  await db.query('select admin_revoke_access($1)', [student])
  await db.exec(`set test.uid='${student}';`)
  expect((await db.query('select has_active_access() as active')).rows[0]).toEqual({ active: false })
  expect((await db.query('select * from questions')).rows).toHaveLength(0)
  await expect(db.exec('select record_simulation_offensive()')).rejects.toThrow()
  await db.exec('reset role;')
  await db.exec(sql)
  expect((await db.query('select has_active_access() as active')).rows[0]).toEqual({ active: false })
  await db.exec(`set test.uid='${legacy}';`)
  expect((await db.query('select has_active_access() as active')).rows[0]).toEqual({ active: true })
})

it('grants lifetime access without a code, restores revoked access and rejects unauthorized grants', async () => {
  await db.exec(readFileSync('supabase/supabase_admin_grant_access.sql', 'utf8'))
  await db.exec(`set role authenticated; set test.uid='${student}';`)
  await expect(db.query('select admin_grant_access($1)', [student])).rejects.toThrow()
  await db.exec(`set test.uid='${admin}';`)
  await expect(db.query('select admin_grant_access($1)', ['00000000-0000-4000-8000-000000000099'])).rejects.toThrow()
  await db.query('select admin_grant_access($1)', [student])
  // The existing administrator has an account but no access grant or registration code.
  await db.query('select admin_grant_access($1)', [admin])
  await db.exec(`set test.uid='${student}';`)
  expect((await db.query('select has_active_access() as active')).rows[0]).toEqual({ active: true })
  expect((await db.query('select * from questions')).rows).toHaveLength(1)
  await db.exec(`set test.uid='${admin}';`)
  expect((await db.query('select has_active_access() as active')).rows[0]).toEqual({ active: true })
  await db.exec('reset role;')
  expect((await db.query('select access_code_id,expires_at,granted_by from access_grants where user_id=$1', [admin])).rows[0])
    .toEqual({ access_code_id: null, expires_at: null, granted_by: admin })
})
