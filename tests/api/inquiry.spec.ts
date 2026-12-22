import { expect, expectError, test } from '../../src/fixtures';
import { Inquiry } from '../../src/schemas';
import { BENEFICIARY } from '../../src/test-data';

test.describe('Beneficiary inquiry', () => {
  test('API-INQ-01 returns the beneficiary name for a valid account @smoke', async ({ api }) => {
    const response = await api.inquire({ bankCode: '901', accountNumber: BENEFICIARY.settles });
    expect(response.status()).toBe(200);
    expect(Inquiry.parse(await response.json()).beneficiaryName).toBe('Demo Customer 7890');
  });

  test('API-INQ-02 unknown account returns 404', async ({ api }) => {
    await expectError(await api.inquire({ bankCode: '901', accountNumber: BENEFICIARY.unknown }), 404, 'BENEFICIARY_NOT_FOUND');
  });

  const lengths = [
    { digits: 9, status: 400 },
    { digits: 10, status: 200 },
    { digits: 16, status: 200 },
    { digits: 17, status: 400 },
  ];
  for (const { digits, status } of lengths) {
    test(`API-INQ-03 account number with ${digits} digits returns ${status}`, async ({ api }) => {
      const response = await api.inquire({ bankCode: '901', accountNumber: '1'.repeat(digits) });
      expect(response.status()).toBe(status);
    });
  }

  test('API-INQ-04 unknown bank code is refused', async ({ api }) => {
    await expectError(await api.inquire({ bankCode: '000', accountNumber: BENEFICIARY.settles }), 400, 'VALIDATION_ERROR');
  });
});
