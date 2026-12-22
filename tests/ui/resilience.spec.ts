import { expect, test } from '../../src/fixtures';
import { BENEFICIARY, RULES, rupiah } from '../../src/test-data';

test.describe('Network failures', () => {
  test('UI-NET-01 retry after a lost response debits only once @smoke', async ({ page, homePage, api, customer }) => {
    // The server processes the first request, but the answer never reaches the browser.
    let attempts = 0;
    await page.route('**/api/transfers', async (route) => {
      if (route.request().method() !== 'POST' || ++attempts > 1) return route.continue();
      await route.fetch();
      await route.abort('connectionreset');
    });

    await homePage.reviewTransfer({ accountNumber: BENEFICIARY.settles, amount: '200000' });
    await homePage.confirm.click();
    await expect(homePage.review.getByRole('alert')).toContainText('Connection lost');

    await homePage.confirm.click();
    await expect(homePage.receipt).toContainText('Transfer successful');
    expect(attempts).toBe(2);
    await expect(homePage.balance).toHaveText(rupiah(customer.balance - 200_000 - RULES.fee));
    expect(await api.transfers()).toHaveLength(1);
  });

  test('UI-NET-02 a server error keeps the transfer on screen for another try', async ({ page, homePage }) => {
    await page.route('**/api/transfers', (route) =>
      route.request().method() === 'POST'
        ? route.fulfill({ status: 500, json: { error: { code: 'INTERNAL_ERROR', message: 'Something went wrong.' } } })
        : route.continue(),
    );
    await homePage.reviewTransfer({ accountNumber: BENEFICIARY.settles, amount: '200000' });
    await homePage.confirm.click();
    await expect(homePage.review.getByRole('alert')).toHaveText('Something went wrong.');
    await expect(homePage.confirm).toBeEnabled();
  });
});
