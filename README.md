# Upscore

A Digital SAT practice site: public marketing pages, free accounts, and a paid
Plus plan through Stripe. "Upscore" is a placeholder name; rename it in
`src/lib/brand.ts`.

## What it does

| Feature | Free | Plus |
|---|---|---|
| Numbered full-length adaptive practice tests | Test 1 | All |
| Section tests (R&W only, Math only, one module) | | ✓ |
| Question bank by skill and difficulty | 25 a day | Unlimited |
| AI tutor (explains your mistakes) | | ✓ (100 messages a day) |
| Blitz: solo, live multiplayer rooms, weekly leaderboard | ✓ | ✓ |
| Vocabulary flashcards with spaced repetition | ✓ | ✓ |
| Daily question with streaks | ✓ | ✓ |
| Score calculator | ✓ (public) | ✓ |
| Study plan | ✓ | ✓ |

Public pages: `/`, `/practice-tests`, `/question-bank`, `/score-calculator`,
`/daily`, `/leaderboard`, `/pricing`, `/terms`, `/privacy`.

## Honest numbers

Every count the site shows is read from the database, never typed in. The
bank holds 291 hand-written questions plus about 4,800 generated ones: 4,400
Math items, each independently re-solved before it is kept, and about 410
rule-checked grammar and transition items. The number of practice tests is
whatever the **scarcest** domain can fill with the real test's domain mix,
which today is limited by passage-based Reading and Writing questions.
`scripts/llm-generate-rw.ts` drafts and blind-audits those in waves; see
DEPLOYMENT.md, "Growing the question bank".

Scores are estimates, labelled as such. Real SAT scores use per-form
conversion tables the College Board does not publish.

## Quick start

Needs Node 20.9 or newer.

```bash
npm install
```

```bash
npm run setup
```

```bash
npm run dev
```

`setup` creates `.env` from `.env.example`, builds a local SQLite database and
loads the question bank. Add your email to `ADMIN_EMAILS` in `.env` to get admin
(all Plus features, plus the importer) when you sign up.

## Checks

```bash
npm test
```

```bash
npm run typecheck
```

```bash
npm run lint
```

## How the main pieces work

- **Practice tests** (`src/lib/domain/forms.ts`, `src/lib/exam-service.ts`): a
  numbered test is a seed, so Test 2 is the same questions for everyone. Each
  question has a "home" test, and tests borrow from each other only when the
  bank runs short, which keeps overlap low. Module 2 is the easier or harder
  version depending on module 1, as on the real test.
- **Blitz** (`src/lib/domain/blitz.ts`, `src/lib/blitz.ts`,
  `src/app/api/blitz/[code]/route.ts`): solo and multiplayer share one engine.
  The server serves each question, times it and grades it, so a modified
  browser cannot fake a score. Rooms update by polling, so no websocket server
  is needed on Vercel.
- **Billing** (`src/lib/billing.ts`, `src/app/api/stripe/webhook/route.ts`):
  Stripe is the source of truth; a webhook re-reads the subscription on every
  event, so out-of-order deliveries are harmless. Access checks read a cached
  row, not the Stripe API.
- **Plan limits** (`src/lib/brand.ts` `FREE_LIMITS`) are enforced in server
  actions, not just hidden in the UI.

## Deploying

See [DEPLOYMENT.md](DEPLOYMENT.md): Vercel, Postgres, Stripe setup and a launch
checklist.

SAT® is a trademark registered by the College Board, which is not affiliated
with, and does not endorse, this product.
