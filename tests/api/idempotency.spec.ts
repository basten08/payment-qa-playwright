import { randomUUID } from 'node:crypto';
import { DemoPayClient } from '../../src/demopay-client';
import { expect, expectError, test } from '../../src/fixtures';
import { RULES, transferRequest } from '../../src/test-data';

test.describe('Idempotency', () => {
  const body = transferRequest();
  const total = body.amount + RULES.fee;

  test('API-IDM-01 repeating a request returns the first transfer and debits once @smoke', async ({ api, customer }) => {
    const key = randomUUID();
    const first = await api.transfer(body, key);
    const repeat = await api.transfer(body, key);
    expect(first.status()).toBe(201);
    expect(repeat.status()).toBe(200);
    expect(await repeat.json()).toEqual(await first.json());
    expect(await api.balance()).toBe(customer.balance - total);
  });

  test('API-IDM-02 ten simultaneous copies create one transfer', async ({ api, customer }) => {
    const key = randomUUID();
    const responses = await Promise.all(Array.from({ length: 10 }, () => api.transfer(body, key)));
    expect(responses.filter((r) => r.status() === 201)).toHaveLength(1);
    expect(await api.transfers()).toHaveLength(1);
    expect(await api.balance()).toBe(customer.balance - total);
  });

  test('API-IDM-03 reusing a key for a different transfer is a conflict', async ({ api, customer }) => {
    const key = randomUUID();
    await api.transfer(body, key);
    await expectError(await api.transfer({ ...body, amount: body.amount + 1 }, key), 409, 'IDEMPOTENCY_CONFLICT');
    expect(await api.balance()).toBe(customer.balance - total);
  });

  test('API-IDM-04 a transfer without a key is refused', async ({ api, customer }) => {
    await expectError(await api.transfer(body, null), 400, 'IDEMPOTENCY_KEY_REQUIRED');
    expect(await api.balance()).toBe(customer.balance);
  });

  test('API-IDM-05 two customers can use the same key independently', async ({ api, request }) => {
    const key = randomUUID();
    const other = await DemoPayClient.signIn(request, await DemoPayClient.createCustomer(request, 1_000_000));
    expect((await api.transfer(body, key)).status()).toBe(201);
    expect((await other.transfer(body, key)).status()).toBe(201);
  });
});
