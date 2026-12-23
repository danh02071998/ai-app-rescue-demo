import http from 'node:http';
import { randomBytes } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import Stripe from 'stripe';
import { createDb } from './db.js';
import { homePage, loginPage } from './page.js';

const MAX_BODY = 1_000_000;

async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) throw new Error('Body too large');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

// fixes: any of "login", "data", "payment". Everything else runs broken.
export async function startApp({ port = 0, fixes = [] } = {}) {
  const variant = (name) => (fixes.includes(name) ? 'fixed' : 'broken');
  const { sessionCookie } = await import(`./${variant('login')}/login.js`);
  const { readStripeEvent } = await import(`./${variant('payment')}/payment.js`);
  const db = await createDb(variant('data'));

  const stripe = new Stripe('sk_test_placeholder_never_sent'); // no API calls are made
  const webhookSecret = `whsec_${randomBytes(24).toString('hex')}`;
  const sessions = new Map();
  let cookieName;
  let origin;

  // Stands in for Stripe: signs a pretty-printed event, as Stripe does.
  async function sendPayment(userId) {
    const payload = JSON.stringify({
      id: `evt_${randomBytes(8).toString('hex')}`, object: 'event',
      type: 'checkout.session.completed',
      data: { object: { object: 'checkout.session', client_reference_id: userId, payment_status: 'paid' } },
    }, null, 2);
    const signature = stripe.webhooks.generateTestHeaderString({ payload, secret: webhookSecret });
    const res = await fetch(`${origin}/webhooks/stripe`, {
      method: 'POST', body: payload,
      headers: { 'content-type': 'application/json', 'stripe-signature': signature },
    });
    return res.status;
  }

  async function handle(req, res) {
    const url = new URL(req.url, origin);
    const route = `${req.method} ${url.pathname}`;
    const send = (status, body, headers = {}) =>
      res.writeHead(status, { 'content-type': 'text/html; charset=utf-8', ...headers }).end(body);
    const redirect = (location, headers = {}) => send(303, '', { location, ...headers });

    const sid = (req.headers.cookie ?? '').split('; ')
      .find((c) => c.startsWith(`${cookieName}=`))?.slice(cookieName.length + 1);
    const userId = sessions.get(sid);

    if (route === 'POST /auth/login') {
      const form = new URLSearchParams((await readBody(req)).toString());
      const user = await db.checkLogin(form.get('email') ?? '', form.get('password') ?? '');
      if (!user) return send(401, loginPage('Wrong email or password.'));
      const id = randomBytes(32).toString('hex');
      sessions.set(id, user.id);
      return redirect('/', { 'set-cookie': sessionCookie(cookieName, id) });
    }
    if (route === 'POST /auth/logout') {
      sessions.delete(sid);
      return redirect('/', { 'set-cookie': `${cookieName}=; Path=/; Max-Age=0` });
    }
    if (route === 'POST /webhooks/stripe') {
      let event;
      try {
        event = readStripeEvent({
          stripe, rawBody: await readBody(req),
          signature: req.headers['stripe-signature'] ?? '', secret: webhookSecret,
        });
      } catch {
        return send(400, 'Invalid Stripe event');
      }
      const session = event.data.object;
      if (event.type === 'checkout.session.completed' && session.payment_status === 'paid') {
        await db.setPro(session.client_reference_id);
      }
      return send(200, 'ok');
    }
    if (route === 'POST /demo/pay') {
      if (!userId) return redirect('/');
      return redirect(`/?payment=${await sendPayment(userId)}`);
    }
    if (route === 'GET /') {
      if (!userId) return send(200, loginPage());
      return send(200, homePage({
        user: await db.getUser(userId), invoices: await db.listInvoices(userId),
        payment: url.searchParams.get('payment'),
      }));
    }
    return send(404, 'Not found');
  }

  const server = http.createServer((req, res) => {
    handle(req, res).catch((err) => {
      console.error(err);
      if (!res.headersSent) res.writeHead(500);
      res.end('Server error');
    });
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', resolve);
  });
  origin = `http://localhost:${server.address().port}`;
  // Cookies ignore ports, so each running copy needs its own cookie name.
  cookieName = `sid_${server.address().port}`;

  return {
    origin,
    close: async () => {
      server.closeAllConnections();
      await new Promise((resolve) => server.close(resolve));
      await db.close();
    },
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const fixes = (process.env.FIX ?? '').split(',').filter(Boolean);
  const app = await startApp({ port: Number(process.env.PORT ?? 4100), fixes });
  console.log(`${app.origin}  fixed: ${fixes.join(', ') || 'nothing'}`);
}
