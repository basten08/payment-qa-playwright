# Test strategy

## Scope

DemoPay lets a customer sign in, check a beneficiary, send money and see past transfers.

| Rule | Value |
| --- | --- |
| Amount | Rp10,000 to Rp250,000,000, whole rupiah |
| Fee | Rp2,500 for each transfer, returned if the transfer is rejected |
| Beneficiary account | 10 to 16 digits |
| Lockout | After 5 failed sign-ins |
| Idempotency | One key creates one transfer for each customer |

## Risks and coverage

Highest impact first.

| Risk | Impact | Tests |
| --- | --- | --- |
| Customer is debited twice | Critical | API-IDM-01 to 05, UI-NET-01 |
| Money is not returned after a rejection | Critical | API-TRF-02, UI-TRF-03 |
| Customer sees another customer's data | Critical | API-TRF-08 |
| Wrong amount or fee is debited | Critical | API-TRF-01, API-TRF-05, UI-TRF-01 |
| Transfer exceeds the balance or a limit | High | API-TRF-04, API-TRF-06 |
| Pending transfer is handled wrongly | High | API-TRF-03, UI-TRF-02 |
| Account is open to password guessing | High | API-AUTH-02, API-AUTH-03 |
| Access without a valid session | High | API-AUTH-04, UI-LGN-03 |
| Script injected through a transfer note | High | UI-TRF-05 |
| Money goes to the wrong beneficiary | High | API-INQ-01 to 04, UI-TRF-01 |
| Invalid input is accepted or badly explained | Medium | API-TRF-07, UI-TRF-04 |
| Server error loses the customer's work | Medium | UI-NET-02 |
| Page cannot be used with assistive technology | Medium | UI-A11Y-01, UI-A11Y-02 |
| Customer cannot sign in or out | Medium | API-AUTH-01, UI-LGN-01, UI-LGN-02 |

## Techniques

- **Boundary value analysis**: amount limits, account number length, exact balance.
- **Equivalence partitioning**: invalid amount types, beneficiary outcomes.
- **State transition**: pending to settled, rejected with reversal, account lockout.
- **Fault injection**: lost responses and server errors, using network interception.
- **Defect seeding**: known bugs switched on to measure the suite itself.

## Simulated outcomes

The last digits of the beneficiary account decide what happens.

| Account ends in | Result |
| --- | --- |
| 9999 | Beneficiary not found |
| 8888 | Pending, settles after about one second |
| 7777 | Rejected, money returned |
| Anything else | Settled |

## When tests run

| Stage | What runs |
| --- | --- |
| Before a commit | `npm run test:smoke` |
| Pull request and `main` | Type check, full suite on all browsers, defect check |

A failed test keeps its trace and screenshot in the HTML report. CI allows one retry, and Playwright marks a test that passes only on retry as flaky. Locally there are no retries.

## Not covered

- **Load and performance.** This needs a separate tool and a realistic environment.
- **Database and settlement checks.** DemoPay keeps its data in memory.
- **Real devices.** The mobile project emulates a phone in Chromium.
- **Full accessibility.** Automated rules find only some issues. Keyboard and screen reader checks are manual.
