import { expect, test } from '../../src/fixtures';
import { rupiah } from '../../src/test-data';

test.describe('Login', () => {
  test('UI-LGN-01 customer signs in, sees their balance and signs out @smoke', async ({ page, loginPage, customer }) => {
    await loginPage.goto();
    await loginPage.signIn(customer.username, customer.password);
    await expect(page.getByRole('heading', { name: `Hello, ${customer.name}` })).toBeVisible();
    await expect(page.getByTestId('balance')).toHaveText(rupiah(customer.balance));

    await page.getByRole('button', { name: 'Sign out' }).click();
    await page.reload();
    await expect(loginPage.submit).toBeVisible();
  });

  test('UI-LGN-02 wrong password shows an error and keeps the customer out', async ({ page, loginPage, customer }) => {
    await loginPage.goto();
    await loginPage.signIn(customer.username, 'wrong');
    await expect(loginPage.error).toHaveText('Username or password is incorrect.');
    await expect(page.getByTestId('balance')).toBeHidden();
  });

  test('UI-LGN-03 an expired session returns to the login form', async ({ page, loginPage }) => {
    await page.addInitScript(() => sessionStorage.setItem('token', 'expired'));
    await loginPage.goto();
    await expect(loginPage.submit).toBeVisible();
  });
});
