import { z } from 'zod';

// Response contracts. strictObject also fails on unexpected fields, such as leaked internal data.
export const Account = z.strictObject({
  username: z.string(),
  name: z.string(),
  balance: z.number().int().nonnegative(),
  currency: z.literal('IDR'),
});

export const Inquiry = z.strictObject({
  bankCode: z.string(),
  bankName: z.string(),
  accountNumber: z.string().regex(/^\d{10,16}$/),
  beneficiaryName: z.string().min(1),
});

export const Transfer = Inquiry.extend({
  id: z.uuid(),
  amount: z.number().int().positive(),
  fee: z.number().int().nonnegative(),
  total: z.number().int().positive(),
  note: z.string(),
  status: z.enum(['SETTLED', 'PENDING', 'REJECTED']),
  createdAt: z.iso.datetime(),
});

export const ErrorBody = z.strictObject({
  error: z.strictObject({ code: z.string(), message: z.string().min(1), field: z.string().optional() }),
});
