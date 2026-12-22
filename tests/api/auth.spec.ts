import { DemoPayClient } from '../../src/demopay-client';
import { expect, expectError, test } from '../../src/fixtures';
import { Account } from '../../src/schemas';
import { RULES } from '../../src/test-data';

test.describe('Authentication', () => {
  test('API-AUTH-01 valid credentials give access to the account @smoke', async ({ api, customer }) => {
    const response = await api.account();
    expect(response.status()).toBe(200);
    expect(Account.parse(await response.json())).toMatchObject({ username: customer.username, balance: customer.balance });
  });

  test('API-AUTH-02 wrong password and unknown user return the same error', async ({ request, customer }) => {
    const client = new DemoPayClient(request);
    const wrongPassword = await client.login(customer.username, 'wrong');
    const unknownUser = await client.login('nobody', 'wrong');
    await expectError(wrongPassword, 401, 'INVALID_CREDENTIALS');
    // An identical body means an attacker cannot find out which usernames exist.
    expect(await unknownUser.json()).toEqual(await wrongPassword.json());
  });

  test('API-AUTH-03 account locks after five failed attempts, even with the right password', async ({ request, customer }) => {
    const client = new DemoPayClient(request);
    for (let attempt = 1; attempt <= RULES.maxLoginAttempts; attempt++) {
      await expectError(await client.login(customer.username, 'wrong'), 401, 'INVALID_CREDENTIALS');
    }
    await expectError(await client.login(customer.username, customer.password), 423, 'ACCOUNT_LOCKED');
  });

  test('API-AUTH-04 requests without a valid token are refused', async ({ request }) => {
    const anonymous = new DemoPayClient(request, 'not-a-token');
    await expectError(await anonymous.account(), 401, 'UNAUTHENTICATED');
    await expectError(await anonymous.listTransfers(), 401, 'UNAUTHENTICATED');
  });
});
