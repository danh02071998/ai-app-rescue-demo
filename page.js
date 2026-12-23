const esc = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const usd = (cents) => (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' });

const layout = (body) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Invoice Desk (demo)</title><link rel="icon" href="data:,">
<style>
  * { box-sizing: border-box }
  body { margin: 0; background: #f3f5f4; color: #17211d; font: 17px/1.5 system-ui, sans-serif }
  .bar { background: #17392d; color: #fff; padding: 14px 24px; display: flex; justify-content: space-between; gap: 16px; flex-wrap: wrap }
  main { max-width: 720px; margin: 40px auto; padding: 0 20px }
  h1 { font-size: 30px; line-height: 1.2; margin: 0 0 8px }
  section, form.login { background: #fff; border: 1px solid #d5ddd9; border-radius: 8px; padding: 24px; margin-top: 24px }
  h2 { font-size: 19px; margin: 0 0 12px }
  label { display: block; margin-bottom: 16px; font-weight: 600 }
  input { display: block; width: 100%; margin-top: 6px; padding: 10px; font: inherit; border: 1px solid #8a9992; border-radius: 6px }
  button { font: inherit; font-weight: 600; padding: 10px 18px; border: 0; border-radius: 6px; background: #1d6b4f; color: #fff; cursor: pointer }
  button:hover { background: #15533d }
  button:focus-visible, input:focus-visible { outline: 3px solid #e0a526; outline-offset: 2px }
  .bar button { background: transparent; padding: 0; text-decoration: underline }
  table { width: 100%; border-collapse: collapse }
  th, td { text-align: left; padding: 10px 8px 10px 0; border-bottom: 1px solid #e3e9e6 }
  th:last-child, td:last-child { text-align: right; padding-right: 0; font-variant-numeric: tabular-nums }
  .note { padding: 12px 16px; border-radius: 6px; background: #fff3d6; margin-top: 20px }
  .muted { color: #52625b }
</style></head><body>${body}</body></html>`;

export const loginPage = (error) => layout(`
<div class="bar"><strong>Invoice Desk</strong><span>Demo app, sample data</span></div>
<main><h1>Log in</h1>
${error ? `<p class="note" role="alert">${esc(error)}</p>` : ''}
<form class="login" method="post" action="/auth/login">
  <label>Email<input name="email" type="email" value="ben@example.com" autocomplete="username" required></label>
  <label>Password<input name="password" type="password" value="demo-only" autocomplete="current-password" required></label>
  <button>Log in</button>
</form></main>`);

export const homePage = ({ user, invoices, payment }) => layout(`
<div class="bar"><strong>Invoice Desk</strong>
  <form method="post" action="/auth/logout">${esc(user.email)} &nbsp; <button>Log out</button></form></div>
<main><h1>Your invoices</h1>
${payment ? `<p class="note" role="status">Test payment sent. The app answered Stripe's event with <strong>HTTP ${esc(payment)}</strong>.</p>` : ''}
<section><h2>${invoices.length} invoices</h2>
<table><thead><tr><th>No.</th><th>Client</th><th>Amount</th></tr></thead><tbody>
${invoices.map((i) => `<tr><td>${i.id}</td><td>${esc(i.client)}</td><td>${usd(i.amount_cents)}</td></tr>`).join('')}
</tbody></table></section>
<section><h2>Your plan: ${esc(user.plan)}</h2>
${user.plan === 'Pro' ? '<p>Payment confirmed. Pro is active.</p>' : `
<p class="muted">Sends a signed Stripe test event to this app. No card, no real money.</p>
<form method="post" action="/demo/pay"><button>Simulate $19 payment</button></form>`}
</section></main>`);
