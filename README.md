# Payment QA with Playwright

[![tests](https://github.com/basten08/payment-qa-playwright/actions/workflows/tests.yml/badge.svg)](https://github.com/basten08/payment-qa-playwright/actions/workflows/tests.yml)

API and UI test automation for an instant-payment app, written in TypeScript with Playwright.

The suite focuses on what goes wrong with money: double debits, missing reversals, off-by-one limits and one customer seeing another's data. The app under test, DemoPay, is fictional and included in this repo, so everything runs on your own machine with no accounts or secrets.

![DemoPay with a transfer ready to confirm](docs/demopay.png)

## Run it

You need Node.js 20 or newer.

```bash
npm ci
npx playwright install chromium firefox webkit
npm test
```

Playwright starts DemoPay by itself. To see the results, run `npm run report`.

| Command | What it does |
| --- | --- |
| `npm test` | API tests, plus UI tests on Chromium, Firefox, WebKit and a mobile viewport |
| `npm run test:api` | API tests only, no browser needed |
| `npm run test:ui` | UI tests on Chromium |
| `npm run test:smoke` | The critical paths only |
| `npm run test:debug` | Playwright UI mode |
| `npm run defects` | Checks that the tests catch known bugs |
| `npm run app` | DemoPay at http://127.0.0.1:4173 (sign in with `demo` / `demo1234`) |

## Do the tests catch real bugs?

A passing suite only proves something if it can also fail. DemoPay has eight bugs that can be switched on one at a time. `npm run defects` runs the suite against each and fails if any goes unnoticed.

| Defect | Caught by |
| --- | --- |
| Repeated request debits twice | API-IDM-01, 02, 03 and UI-NET-01 |
| Fee is not charged | API-TRF-01, 05 and others |
| Rejected transfer is not refunded | API-TRF-02, UI-TRF-03 |
| Maximum amount is refused | API-TRF-04 |
| Customer can read another customer's transfer | API-TRF-08 |
| Account never locks | API-AUTH-03 |
| Browser sends a new key on retry | UI-NET-01 |
| Transfer note is rendered as HTML | UI-TRF-05 |

## Three tests worth reading

- **[Retry after a lost response](tests/ui/resilience.spec.ts)**: the server processes the transfer, the connection drops before the answer arrives, and the customer presses Confirm again. They must be debited once.
- **[Ten simultaneous copies](tests/api/idempotency.spec.ts)**: ten identical requests sent together must create one transfer.
- **[Pending transfer](tests/api/transfers.spec.ts)**: the money is held at once, and settling later must not debit again. It polls for the status instead of sleeping.

## How it is built

```
app/                the app under test (Node.js, no dependencies)
src/
  demopay-client.ts API client
  fixtures.ts       a new customer, signed-in client and pages for each test
  pages/            page objects
  schemas.ts        response contracts (Zod)
  test-data.ts      business rules and test data
tests/api, tests/ui the specs
scripts/            defect check
docs/               test strategy
```

- **Each test creates its own customer.** Nothing is shared, so tests run in parallel and in any order.
- **Business rules are tested through the API.** UI tests cover what only the browser can show: the journey, messages, retries and accessibility.
- **Strict response contracts.** An unexpected field fails the test, which also catches leaked internal data.
- **No fixed waits.** Tests use Playwright's auto-waiting assertions and polling.

The risks, techniques and known gaps are in the [test strategy](docs/test-strategy.md).

## About me

**Basten**, QA Engineer in Indonesia (UTC+7). I test payment systems: real-time transfer APIs, e-channel platforms and ATM transactions. ISTQB CTFL certified.

[LinkedIn](https://www.linkedin.com/in/basten-96b481b5) · [Email](mailto:basten.ang@gmail.com)

DemoPay is not based on any employer's or client's system. Its banks, customers and rules are invented.
