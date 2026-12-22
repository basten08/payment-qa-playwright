import { expect, type Locator, type Page } from '@playwright/test';

export type TransferForm = { bank?: string; accountNumber: string; amount: string; note?: string };

export class HomePage {
  readonly balance: Locator;
  readonly form: Locator;
  readonly formError: Locator;
  readonly review: Locator;
  readonly confirm: Locator;
  readonly receipt: Locator;
  readonly history: Locator;

  constructor(readonly page: Page) {
    this.balance = page.getByTestId('balance');
    this.form = page.getByRole('region', { name: 'New transfer' });
    this.formError = this.form.getByRole('alert');
    this.review = page.getByRole('group', { name: 'Review transfer' });
    this.confirm = this.review.getByRole('button', { name: 'Confirm transfer' });
    this.receipt = page.getByRole('status', { name: 'Transfer receipt' });
    this.history = page.getByRole('list', { name: 'History' }).getByRole('listitem');
  }

  async goto() {
    await this.page.goto('/');
    await expect(this.balance).toBeVisible();
  }

  async fillTransfer({ bank = 'Bank Samudra Demo', accountNumber, amount, note = '' }: TransferForm) {
    await this.form.getByLabel('Bank').selectOption(bank);
    await this.form.getByLabel('Account number').fill(accountNumber);
    await this.form.getByLabel('Amount').fill(amount);
    await this.form.getByLabel('Note').fill(note);
  }

  async reviewTransfer(transfer: TransferForm) {
    await this.fillTransfer(transfer);
    await this.form.getByRole('button', { name: 'Review transfer' }).click();
  }
}
