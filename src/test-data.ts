export const RULES = { minAmount: 10_000, maxAmount: 250_000_000, fee: 2_500, maxLoginAttempts: 5 };

/** The demo app picks the outcome from the last four digits of the account number. */
export const BENEFICIARY = {
  settles: '1234567890',
  pendingThenSettles: '1234568888',
  rejected: '1234567777',
  unknown: '1234569999',
};

export type TransferRequest = { bankCode: string; accountNumber: string; amount: number; note?: string };

export const transferRequest = (overrides: Partial<TransferRequest> = {}): TransferRequest => ({
  bankCode: '901',
  accountNumber: BENEFICIARY.settles,
  amount: 100_000,
  ...overrides,
});

export const rupiah = (value: number) => `Rp${value.toLocaleString('en-US')}`;
