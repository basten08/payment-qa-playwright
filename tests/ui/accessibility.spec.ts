import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, test } from '../../src/fixtures';
import { BENEFICIARY } from '../../src/test-data';

const violations = async (page: Page) =>
  (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()).violations;

test.describe('Accessibility', () => {
  test('UI-A11Y-01 login page has no automatically detectable WCAG A/AA issues', async ({ page, loginPage }) => {
    await loginPage.goto();
    await expect(loginPage.submit).toBeVisible();
    expect(await violations(page)).toEqual([]);
  });

  test('UI-A11Y-02 home, review and receipt have no automatically detectable WCAG A/AA issues', async ({ page, homePage }) => {
    expect(await violations(page), 'home').toEqual([]);
    await homePage.reviewTransfer({ accountNumber: BENEFICIARY.settles, amount: '50000' });
    await expect(homePage.review).toBeVisible();
    expect(await violations(page), 'review').toEqual([]);
    await homePage.confirm.click();
    await expect(homePage.history).toHaveCount(1);
    expect(await violations(page), 'receipt').toEqual([]);
  });
});
