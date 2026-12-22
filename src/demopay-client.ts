import { randomUUID } from 'node:crypto';
import { expect, type APIRequestContext } from '@playwright/test';
import { Account, Transfer } from './schemas';
import type { TransferRequest } from './test-data';

export type Customer = { username: string; password: string; name: string; balance: number };

/**
 * Thin client for the DemoPay API. Methods named after an endpoint return the raw response,
 * so negative tests can assert on it. `balance()` is a checked shortcut.
 */
export class DemoPayClient {
  constructor(private readonly request: APIRequestContext, readonly token = '') {}

  static async createCustomer(request: APIRequestContext, balance: number): Promise<Customer> {
    const response = await request.post('/api/test/users', { data: { balance } });
    expect(response.status(), 'seed a customer').toBe(201);
    return response.json();
  }

  static async signIn(request: APIRequestContext, customer: Customer): Promise<DemoPayClient> {
    const response = await new DemoPayClient(request).login(customer.username, customer.password);
    expect(response.status(), 'sign in').toBe(200);
    return new DemoPayClient(request, (await response.json()).token);
  }

  private get headers() {
    return { authorization: `Bearer ${this.token}` };
  }

  login(username: string, password: string) {
    return this.request.post('/api/auth/login', { data: { username, password } });
  }

  account() {
    return this.request.get('/api/account', { headers: this.headers });
  }

  inquire(data: { bankCode: string; accountNumber: string }) {
    return this.request.post('/api/inquiries', { headers: this.headers, data });
  }

  /** Pass `key: null` to leave the Idempotency-Key header out. */
  transfer(data: TransferRequest | Record<string, unknown>, key: string | null = randomUUID()) {
    return this.request.post('/api/transfers', {
      headers: { ...this.headers, ...(key !== null && { 'idempotency-key': key }) },
      data,
    });
  }

  getTransfer(id: string) {
    return this.request.get(`/api/transfers/${id}`, { headers: this.headers });
  }

  listTransfers() {
    return this.request.get('/api/transfers', { headers: this.headers });
  }

  async balance(): Promise<number> {
    return Account.parse(await (await this.account()).json()).balance;
  }

  async transfers() {
    return Transfer.array().parse(await (await this.listTransfers()).json());
  }
}
