import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startApp } from '../server.js';
import { createDb, BEN } from '../db.js';

const fixes = (process.env.FIX ?? '').split(',').filter(Boolean);
let app;       // the version under test
let paymentApp; // login always works here, so the payment bug is tested alone
before(async () => {
  app = await startApp({ fixes });
  paymentApp = await startApp({ fixes: [...new Set([...fixes, 'login'])] });
});
after(async () => { await app.close(); await paymentApp.close(); });

const login = (target, password = 'demo-only') => fetch(`${target.origin}/auth/login`, {
  method: 'POST', redirect: 'manual',
  body: new URLSearchParams({ email: 'ben@example.com', password }),
});

test('login: the session cookie is valid for the whole site', async () => {
  const cookie = (await login(app)).headers.get('set-cookie');
  assert.match(cookie, /; Path=\/(;|$)/);
});

test('data: Ben sees only his own invoices', async () => {
  const db = await createDb(fixes.includes('data') ? 'fixed' : 'broken');
  const rows = await db.listInvoices(BEN);
  await db.close();
  assert.deepEqual(rows.map((r) => r.id), [2001, 2002]);
});

test('payment: a genuine Stripe event upgrades the user', async () => {
  const cookie = (await login(paymentApp)).headers.get('set-cookie').split(';')[0];
  const paid = await fetch(`${paymentApp.origin}/demo/pay`, {
    method: 'POST', redirect: 'manual', headers: { cookie },
  });
  assert.equal(paid.headers.get('location'), '/?payment=200');
  const html = await (await fetch(paymentApp.origin, { headers: { cookie } })).text();
  assert.match(html, /Your plan: Pro/);
});

test('safety: a wrong password is rejected', async () => {
  assert.equal((await login(app, 'nope')).status, 401);
});

test('safety: a forged Stripe event is rejected', async () => {
  const res = await fetch(`${app.origin}/webhooks/stripe`, {
    method: 'POST', headers: { 'stripe-signature': 't=1,v1=bad' },
    body: JSON.stringify({ type: 'checkout.session.completed', data: { object: {} } }),
  });
  assert.equal(res.status, 400);
});
