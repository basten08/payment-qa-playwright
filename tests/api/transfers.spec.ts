import { DemoPayClient } from '../../src/demopay-client';
import { expect, expectError, test } from '../../src/fixtures';
import { Transfer } from '../../src/schemas';
import { BENEFICIARY, RULES, transferRequest } from '../../src/test-data';

test.describe('Transfers', () => {
  test('API-TRF-01 settled transfer debits amount plus fee @smoke', async ({ api, customer }) => {
    const request = transferRequest({ note: 'Invoice 42' });
    const response = await api.transfer(request);
    expect(response.status()).toBe(201);
    const transfer = Transfer.parse(await response.json());
    expect(transfer).toMatchObject({ ...request, status: 'SETTLED', fee: RULES.fee, total: request.amount + RULES.fee });
    expect(await api.balance()).toBe(customer.balance - request.amount - RULES.fee);
    expect(await api.transfers()).toEqual([transfer]);
  });

  test('API-TRF-02 rejected transfer returns the full amount and fee', async ({ api, customer }) => {
    const response = await api.transfer(transferRequest({ accountNumber: BENEFICIARY.rejected }));
    expect(Transfer.parse(await response.json()).status).toBe('REJECTED');
    expect(await api.balance()).toBe(customer.balance);
  });

  test('API-TRF-03 pending transfer holds the money, then settles without a second debit', async ({ api, customer }) => {
    const response = await api.transfer(transferRequest({ accountNumber: BENEFICIARY.pendingThenSettles }));
    const { id, status, total } = Transfer.parse(await response.json());
    expect(status).toBe('PENDING');
    expect(await api.balance()).toBe(customer.balance - total);

    await expect.poll(async () => (await (await api.getTransfer(id)).json()).status).toBe('SETTLED');
    expect(await api.balance()).toBe(customer.balance - total);
  });

  test.describe('amount limits', () => {
    test.use({ openingBalance: 1_000_000_000 });
    const amounts = [
      { name: 'just below minimum', amount: RULES.minAmount - 1, status: 422 },
      { name: 'minimum', amount: RULES.minAmount, status: 201 },
      { name: 'maximum', amount: RULES.maxAmount, status: 201 },
      { name: 'just above maximum', amount: RULES.maxAmount + 1, status: 422 },
    ];
    for (const { name, amount, status } of amounts) {
      test(`API-TRF-04 ${name} (${amount}) returns ${status}`, async ({ api }) => {
        const response = await api.transfer(transferRequest({ amount }));
        expect(response.status()).toBe(status);
      });
    }
  });

  test.describe('balance limits', () => {
    test.use({ openingBalance: 100_000 + RULES.fee });

    test('API-TRF-05 a balance that exactly covers amount and fee goes to zero', async ({ api }) => {
      expect((await api.transfer(transferRequest({ amount: 100_000 }))).status()).toBe(201);
      expect(await api.balance()).toBe(0);
    });

    test('API-TRF-06 one rupiah short is refused and nothing is debited', async ({ api, customer }) => {
      await expectError(await api.transfer(transferRequest({ amount: 100_001 })), 422, 'INSUFFICIENT_FUNDS');
      expect(await api.balance()).toBe(customer.balance);
      expect(await api.transfers()).toEqual([]);
    });
  });

  const badAmounts = [{ amount: '100000' }, { amount: 10_000.5 }, { amount: null }, { amount: undefined }];
  for (const { amount } of badAmounts) {
    test(`API-TRF-07 amount ${JSON.stringify(amount) ?? 'missing'} is refused as invalid`, async ({ api, customer }) => {
      await expectError(await api.transfer({ ...transferRequest(), amount }), 400, 'VALIDATION_ERROR');
      expect(await api.balance()).toBe(customer.balance);
    });
  }

  test("API-TRF-08 a customer cannot read another customer's transfer", async ({ api, request }) => {
    const { id } = await (await api.transfer(transferRequest())).json();
    const stranger = await DemoPayClient.signIn(request, await DemoPayClient.createCustomer(request, 0));
    await expectError(await stranger.getTransfer(id), 404, 'TRANSFER_NOT_FOUND');
    expect(await stranger.transfers()).toEqual([]);
  });
});
