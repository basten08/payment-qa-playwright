import { expect, test } from '../../src/fixtures';
import { BENEFICIARY, RULES, rupiah } from '../../src/test-data';

test.describe('Transfer journey', () => {
  test('UI-TRF-01 customer reviews, confirms and sees the transfer in history @smoke', async ({ homePage, customer }) => {
    await homePage.reviewTransfer({ accountNumber: BENEFICIARY.settles, amount: '150000', note: 'Lunch' });
    await expect(homePage.review).toContainText('Demo Customer 7890, Bank Samudra Demo');
    await expect(homePage.review).toContainText(rupiah(150_000 + RULES.fee));

    await homePage.confirm.click();
    await expect(homePage.receipt).toContainText('Transfer successful');
    await expect(homePage.balance).toHaveText(rupiah(customer.balance - 150_000 - RULES.fee));
    await expect(homePage.history).toHaveCount(1);
    await expect(homePage.history).toContainText('Lunch');
  });

  test('UI-TRF-02 pending transfer updates to successful without a reload', async ({ homePage }) => {
    await homePage.reviewTransfer({ accountNumber: BENEFICIARY.pendingThenSettles, amount: '50000' });
    await homePage.confirm.click();
    await expect(homePage.receipt).toContainText('Transfer is being processed');
    await expect(homePage.receipt).toContainText('Transfer successful');
    await expect(homePage.history).toContainText('SETTLED');
  });

  test('UI-TRF-03 rejected transfer tells the customer the money was returned', async ({ homePage, customer }) => {
    await homePage.reviewTransfer({ accountNumber: BENEFICIARY.rejected, amount: '50000' });
    await homePage.confirm.click();
    await expect(homePage.receipt).toContainText('Transfer rejected. Your money was returned.');
    await expect(homePage.balance).toHaveText(rupiah(customer.balance));
  });

  const invalid = [
    { name: 'unknown beneficiary', form: { accountNumber: BENEFICIARY.unknown, amount: '50000' }, message: 'Beneficiary account not found.' },
    { name: 'short account number', form: { accountNumber: '123', amount: '50000' }, message: 'Account number must be 10 to 16 digits.' },
    { name: 'text as amount', form: { accountNumber: BENEFICIARY.settles, amount: 'abc' }, message: 'Enter the amount in numbers only.' },
  ];
  for (const { name, form, message } of invalid) {
    test(`UI-TRF-04 ${name} shows a clear message`, async ({ homePage }) => {
      await homePage.reviewTransfer(form);
      await expect(homePage.formError).toHaveText(message);
      await expect(homePage.review).toBeHidden();
    });
  }

  test('UI-TRF-05 markup in a note is shown as text, not rendered', async ({ homePage }) => {
    const note = '<img src=x alt=injected>';
    await homePage.reviewTransfer({ accountNumber: BENEFICIARY.settles, amount: '50000', note });
    await homePage.confirm.click();
    await expect(homePage.history).toContainText(note);
    await expect(homePage.history.getByRole('img')).toHaveCount(0);
  });
});
