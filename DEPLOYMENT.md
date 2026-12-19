# Deploying

The app is a standard Next.js 16 project. These notes cover Vercel for hosting,
a managed Postgres for data, and Stripe for subscriptions.

SQLite is for local development only. Vercel's filesystem is read-only apart
from a scratch directory that is wiped on every deploy, so a SQLite file there
would lose every account.

The same schema runs on SQLite and Postgres. The driver and the Prisma
`provider` are both chosen from the shape of `DATABASE_URL`
(`scripts/set-db-provider.mjs` runs from `postinstall`, `build` and `setup`),
so there is no code to change between the two.

---

## 1. Create the database

Any Postgres works: Neon, Supabase and Vercel Postgres all have free tiers. Use
the **pooled** connection string and make sure it ends with `?sslmode=require`.

- Neon: the default string already points at the pooler.
- Supabase: Connect → Connection pooling, port `6543`.
- Vercel Postgres: use `POSTGRES_PRISMA_URL`.

---

## 2. Environment variables

Vercel → Project → Settings → Environment Variables.

| Variable | Required | What it is |
|---|---|---|
| `DATABASE_URL` | yes | Pooled Postgres connection string |
| `AUTH_SECRET` | yes | 32+ random bytes; signs the session cookie |
| `APP_URL` | yes | Public URL, e.g. `https://yourdomain.com`; used for Stripe redirects |
| `ADMIN_EMAILS` | yes | Comma-separated emails that get admin (all Plus features, question importer) |
| `STRIPE_SECRET_KEY` | for payments | `sk_live_…` (or `sk_test_…` on a preview) |
| `STRIPE_WEBHOOK_SECRET` | for payments | `whsec_…` from the webhook you create in step 4 |
| `STRIPE_PRICE_MONTHLY` | for payments | Price ID of the monthly plan |
| `STRIPE_PRICE_YEARLY` | for payments | Price ID of the yearly plan |
| `ANTHROPIC_API_KEY` / `OPENAI_API_KEY` | for the AI tutor | Your key; every tutor message is billed to it |
| `SIGNUP_CLOSED` | no | `true` pauses new signups |

Generate the secret:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

Rotating `AUTH_SECRET` signs everyone out.

Without the Stripe variables the site still runs: the pricing page says online
payments are not switched on, and everything free works.

---

## 3. Deploy

Import the repository on Vercel. Because `package.json` has a `vercel-build`
script, Vercel runs:

```
node scripts/set-db-provider.mjs   # provider = postgresql
prisma generate
prisma db push                     # create or update tables
npm run db:seed                    # taxonomy + built-in questions, idempotent
next build
```

The seed only upserts the built-in questions. It never touches accounts,
subscriptions, progress, or questions added through the importer.

---

## 4. Stripe

1. In the Stripe dashboard, create a Product ("Plus") with two recurring
   prices, monthly and yearly. Put their IDs in `STRIPE_PRICE_MONTHLY` and
   `STRIPE_PRICE_YEARLY`. The pricing page reads the amounts from Stripe, so
   the price is set in one place only.
2. Developers → Webhooks → Add endpoint:
   `https://yourdomain.com/api/stripe/webhook`, listening for
   `checkout.session.completed`, `customer.subscription.created`,
   `customer.subscription.updated`, `customer.subscription.deleted`,
   `customer.subscription.paused`, `customer.subscription.resumed`,
   `invoice.paid` and `invoice.payment_failed`. Copy the signing secret into
   `STRIPE_WEBHOOK_SECRET`.
3. Settings → Billing → Customer portal: turn it on and allow cancelling and
   switching between the two prices. The "Manage billing" button in Settings
   opens it.
4. Test the whole loop in test mode first with card `4242 4242 4242 4242`:
   subscribe, check Settings shows Plus, cancel in the portal, check access
   stays until the period ends.

To test webhooks locally:

```bash
stripe listen --forward-to localhost:3000/api/stripe/webhook
```

---

## 5. First admin

Sign up with an address listed in `ADMIN_EMAILS`. Admin is re-checked at every
sign-in, so removing an address from the list removes admin next time that
person signs in.

---

## Before launch

- [ ] Replace the placeholder brand in `src/lib/brand.ts` (name, support email,
      social links) and the favicon
- [ ] Check `SAT_DATES` in `src/lib/brand.ts` against the College Board's
      published calendar
- [ ] Have a lawyer review `/terms` and `/privacy` (both are marked as drafts)
- [ ] Stripe loop tested end to end in test mode, then switched to live keys
- [ ] `npm test`, `npm run typecheck` and `npm run lint` pass

---

## Growing the question bank

The number of numbered practice tests is set by the **scarcest domain**: a
test needs 14 Information and Ideas, 15 Craft and Structure, 11 Expression of
Ideas and 14 Conventions questions, plus 15/15/7/7 across the Math domains.
Plenty of one domain does not make more tests while another is short.

Three sources feed the bank, each with its own checks:

1. **Generated Math (4,400 items).** Parameterised generators in
   `src/lib/generators/`, built at seed time. Every item is re-solved
   independently (each option substituted back into the problem; exactly one
   may pass) and gated on schema, grid-in rules, unique options and
   duplicates. Run `npx tsx scripts/generate-bank.ts --sample` for the gate
   report and a review sample in `scripts/out/review-sample.csv`.
2. **Rule-based R&W (about 410 items).** Conventions and Transitions built
   from an original sentence corpus (`src/lib/generators/rw-corpus.ts`) and
   checked by grammar rules independent of the builder.
3. **LLM-drafted R&W, blind-audited.** Passage questions (and more
   Conventions and Transitions) come from `scripts/llm-generate-rw.ts`:

   ```bash
   npx tsx scripts/llm-generate-rw.ts plan
   ```

   ```bash
   npx tsx scripts/llm-generate-rw.ts submit --per-skill 10
   ```

   ```bash
   npx tsx scripts/llm-generate-rw.ts audit
   ```

   ```bash
   npx tsx scripts/llm-generate-rw.ts finish
   ```

   `plan` prints what each skill still needs and an estimated cost (it calls
   no API). Drafts are written by one model under strict originality and
   ambiguity rules, gated locally, then answered blind by a different model;
   any disagreement, any second defensible option or any reported problem
   rejects the item. `finish` writes an import file and the measured cost per
   accepted question. **Run a small wave first**, read the file, then import
   it at `/admin/import` and scale up. Uses the Batch API (half price); it
   needs `ant auth login` or `ANTHROPIC_API_KEY`, and it spends money.

After any import, students can report a question; three reports quarantine it
until an admin reviews it at `/admin/reports`.

The importer only accepts questions you wrote or own the rights to sell.
Official College Board material (Bluebook, the educator question bank) and
other companies' questions cannot be used in a paid product.

---

## Known limitations

- **Scores are estimates.** The College Board equates each real form with
  conversion tables it does not publish. The scoring here is a cautious
  approximation, labelled as an estimate everywhere it appears.
- **The routing threshold is not published.** Practice tests use two-thirds of
  module 1, a single constant in `src/lib/domain/exam.ts`.
- **Blitz uses polling, not websockets**, so it runs on Vercel with no extra
  service. Each player polls about once a second while in a room.
- **Changing the bank reshuffles the numbered tests.** A test is a seed over
  the bank, so adding questions changes which ones Test 1 draws. Past attempts
  are unaffected.

---

## Backups

Users can export their own data from Settings. For the database, use your
provider's snapshots, or:

```bash
pg_dump "$DATABASE_URL" > backup-$(date +%F).sql
```
