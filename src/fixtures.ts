import { test as base, expect, type APIResponse } from '@playwright/test';
import { DemoPayClient, type Customer } from './demopay-client';
import { HomePage } from './pages/home-page';
import { LoginPage } from './pages/login-page';
import { ErrorBody } from './schemas';

type Fixtures = {
  /** Override with `test.use({ openingBalance: ... })`. */
  openingBalance: number;
  /** A new customer for every test, so tests never share a balance. */
  customer: Customer;
  /** API client signed in as `customer`. */
  api: DemoPayClient;
  loginPage: LoginPage;
  /** The home page, already signed in as `customer` without going through the login form. */
  homePage: HomePage;
};

export const test = base.extend<Fixtures>({
  openingBalance: [1_000_000, { option: true }],
  customer: async ({ request, openingBalance }, use) => {
    await use(await DemoPayClient.createCustomer(request, openingBalance));
  },
  api: async ({ request, customer }, use) => {
    await use(await DemoPayClient.signIn(request, customer));
  },
  loginPage: async ({ page }, use) => {
    await use(new LoginPage(page));
  },
  homePage: async ({ page, api }, use) => {
    await page.addInitScript((token) => sessionStorage.setItem('token', token), api.token);
    const home = new HomePage(page);
    await home.goto();
    await use(home);
  },
});

/** Checks status, error code and the error contract in one step. */
export async function expectError(response: APIResponse, status: number, code: string) {
  expect(response.status()).toBe(status);
  expect(ErrorBody.parse(await response.json()).error.code).toBe(code);
}

export { expect };
