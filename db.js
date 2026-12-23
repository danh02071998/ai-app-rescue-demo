import { readFile } from 'node:fs/promises';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';

export const ANNA = '11111111-1111-4111-8111-111111111111';
export const BEN = '22222222-2222-4222-8222-222222222222';
export const DEMO_PASSWORD = 'demo-only';

function hash(password, salt = randomBytes(16).toString('hex')) {
  return `${salt}:${scryptSync(password, salt, 32).toString('hex')}`;
}

export async function createDb(dataVariant) {
  const db = new PGlite(); // real Postgres, in memory
  // Same shape as Supabase: an "authenticated" role and auth.uid().
  await db.exec(`
    create role authenticated nologin;
    create schema auth;
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
    grant usage on schema auth to authenticated;
    create table users (
      id uuid primary key, email text unique not null,
      password_hash text not null, plan text not null default 'Free'
    );
    create table invoices (
      id int primary key, user_id uuid not null references users(id),
      client text not null, amount_cents int not null
    );
  `);
  for (const [id, email] of [[ANNA, 'anna@example.com'], [BEN, 'ben@example.com']]) {
    await db.query('insert into users (id, email, password_hash) values ($1, $2, $3)',
      [id, email, hash(DEMO_PASSWORD)]);
  }
  await db.query(`insert into invoices values
    (1001, $1, 'Northwind Studio', 240000), (1002, $1, 'Harbor Dental', 86000),
    (2001, $2, 'Pine Street Cafe', 45000), (2002, $2, 'Lumen Yoga', 32000)`, [ANNA, BEN]);
  await db.exec(await readFile(new URL(`./${dataVariant}/data.sql`, import.meta.url), 'utf8'));

  return {
    async checkLogin(email, password) {
      const { rows: [user] } = await db.query('select * from users where email = $1', [email]);
      if (!user) return null;
      const [salt, expected] = user.password_hash.split(':');
      const actual = scryptSync(password, salt, 32);
      return timingSafeEqual(actual, Buffer.from(expected, 'hex')) ? user : null;
    },
    async getUser(id) {
      return (await db.query('select id, email, plan from users where id = $1', [id])).rows[0];
    },
    async setPro(id) {
      await db.query("update users set plan = 'Pro' where id = $1", [id]);
    },
    // Runs as the signed-in user, like a Supabase client query. There is no
    // WHERE clause on purpose: the database policy must protect the data.
    async listInvoices(userId) {
      return db.transaction(async (tx) => {
        await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [userId]);
        await tx.exec('set local role authenticated');
        return (await tx.query('select * from invoices order by id')).rows;
      });
    },
    close: () => db.close(),
  };
}
