# AI-built app rescue: 3 bugs, before and after

> This is a demo I built to show how I work. It is not a client project.
> All data is made up, and payments are simulated locally.

**[Watch the 67-second walkthrough](https://danh02071998.github.io/ai-app-rescue-demo/)**

Invoice Desk is a small app. I planted three bugs of the kind that can reach production in AI-built apps, then fixed them.

| What the user sees | Cause | Fix |
|---|---|---|
| Login succeeds, then the login page comes back | Session cookie has no `Path` | [`login.js`](fixed/login.js) |
| Ben can see Anna's invoices | Row level security is off | [`data.sql`](fixed/data.sql) |
| Customer pays but stays on Free | Stripe body is changed before its signature is checked | [`payment.js`](fixed/payment.js) |

Compare `broken/` and `fixed/`: those three files are the only difference.

## Run it

Needs Node 20 or later, on macOS or Linux.

    npm install
    npm run broken        # http://localhost:4100  login loops
    npm run login-fixed   # http://localhost:4101  data and payment still broken
    npm run fixed         # http://localhost:4102  everything works

The login form is already filled in with a sample account.

## Check it

    npm run test:broken   # 3 of 5 tests fail, one for each bug
    npm test              # all 5 pass

## What is real and what is simulated

- **Real:** Postgres row level security (via PGlite, using Supabase-style roles and `auth.uid()`), and signature checks by the official Stripe library.
- **Simulated:** Supabase hosting and login, and Stripe itself. The app signs its own test event, so no keys or accounts are needed.
