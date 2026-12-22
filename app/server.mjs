// DemoPay: a small, fictional instant-payment app that exists only to be tested.
// No dependencies, in-memory data. Not based on any real bank's or company's system.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';

const PORT = Number(process.env.PORT ?? 4173);
// Switches on one known bug, so the suite can prove it catches it (npm run defects).
const DEFECT = process.env.DEFECT ?? '';

const RULES = { minAmount: 10_000, maxAmount: 250_000_000, fee: 2_500, maxLoginAttempts: 5 };
const SETTLE_DELAY_MS = 1_000;
const BANKS = [
  { code: '901', name: 'Bank Samudra Demo' },
  { code: '902', name: 'Bank Rimba Demo' },
  { code: '903', name: 'Bank Cakrawala Demo' },
];

const users = new Map(); // username -> user
const sessions = new Map(); // token -> username
const transfers = new Map(); // id -> transfer
const idempotency = new Map(); // username:key -> { fingerprint, id }

class ApiError extends Error {
  constructor(status, code, message, field) {
    super(message);
    Object.assign(this, { status, code, field });
  }
}

const isText = (v) => typeof v === 'string' && v.trim() !== '';

function currentUser(req) {
  const token = (req.headers.authorization ?? '').replace(/^Bearer /, '');
  const user = users.get(sessions.get(token));
  if (!user) throw new ApiError(401, 'UNAUTHENTICATED', 'Sign in to continue.');
  return user;
}

function login({ username, password }) {
  if (!isText(username) || !isText(password)) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Enter your username and password.');
  }
  const user = users.get(username);
  if (user && user.failedLogins >= RULES.maxLoginAttempts && DEFECT !== 'no-lockout') {
    throw new ApiError(423, 'ACCOUNT_LOCKED', 'Account locked after too many failed attempts.');
  }
  if (!user || user.password !== password) {
    if (user) user.failedLogins += 1;
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Username or password is incorrect.');
  }
  user.failedLogins = 0;
  const token = randomUUID();
  sessions.set(token, username);
  return { token };
}

// The last four digits of the beneficiary account choose the simulated outcome.
function inquire({ bankCode, accountNumber }) {
  const bank = BANKS.find((b) => b.code === bankCode);
  if (!bank) throw new ApiError(400, 'VALIDATION_ERROR', 'Choose a bank from the list.', 'bankCode');
  if (typeof accountNumber !== 'string' || !/^\d{10,16}$/.test(accountNumber)) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Account number must be 10 to 16 digits.', 'accountNumber');
  }
  if (accountNumber.endsWith('9999')) {
    throw new ApiError(404, 'BENEFICIARY_NOT_FOUND', 'Beneficiary account not found.', 'accountNumber');
  }
  return { bankCode, bankName: bank.name, accountNumber, beneficiaryName: `Demo Customer ${accountNumber.slice(-4)}` };
}

function createTransfer(user, key, body) {
  if (!isText(key)) throw new ApiError(400, 'IDEMPOTENCY_KEY_REQUIRED', 'Idempotency-Key header is required.');
  const { bankCode, accountNumber, amount, note = '' } = body;
  const scopedKey = `${user.username}:${key}`;
  const fingerprint = JSON.stringify([bankCode, accountNumber, amount, note]);
  const seen = idempotency.get(scopedKey);
  if (seen && DEFECT !== 'double-debit') {
    if (seen.fingerprint !== fingerprint) {
      throw new ApiError(409, 'IDEMPOTENCY_CONFLICT', 'This key was already used for a different transfer.');
    }
    return { status: 200, transfer: transfers.get(seen.id) };
  }

  const beneficiary = inquire({ bankCode, accountNumber });
  if (!Number.isInteger(amount)) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Amount must be a whole number of rupiah.', 'amount');
  }
  if (typeof note !== 'string' || note.length > 50) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Note can be up to 50 characters.', 'note');
  }
  const aboveMax = DEFECT === 'limit-off-by-one' ? amount >= RULES.maxAmount : amount > RULES.maxAmount;
  if (amount < RULES.minAmount || aboveMax) {
    throw new ApiError(422, 'AMOUNT_OUT_OF_RANGE', 'Amount must be between Rp10,000 and Rp250,000,000.', 'amount');
  }
  const total = amount + RULES.fee;
  if (user.balance < total) {
    throw new ApiError(422, 'INSUFFICIENT_FUNDS', 'Balance is not enough for the amount and fee.', 'amount');
  }

  user.balance -= DEFECT === 'fee-not-charged' ? amount : total;
  const transfer = {
    id: randomUUID(), owner: user.username, ...beneficiary,
    amount, fee: RULES.fee, total, note, status: 'SETTLED', createdAt: new Date().toISOString(),
  };
  if (accountNumber.endsWith('8888')) {
    transfer.status = 'PENDING';
    setTimeout(() => { transfer.status = 'SETTLED'; }, SETTLE_DELAY_MS);
  }
  if (accountNumber.endsWith('7777')) {
    transfer.status = 'REJECTED';
    if (DEFECT !== 'no-reversal') user.balance += total;
  }
  transfers.set(transfer.id, transfer);
  idempotency.set(scopedKey, { fingerprint, id: transfer.id });
  return { status: 201, transfer };
}

const view = ({ owner, ...transfer }) => transfer;

// Test-support endpoint: every test gets its own customer, so tests can run in parallel.
function seedUser({ balance = 1_000_000 }) {
  const id = randomUUID().slice(0, 8);
  const user = { username: `qa_${id}`, password: `pw-${id}`, name: `QA ${id}`, balance, failedLogins: 0 };
  users.set(user.username, user);
  return { username: user.username, password: user.password, name: user.name, balance };
}

async function readBody(req) {
  let raw = '';
  for await (const chunk of req) raw += chunk;
  if (!raw) return {};
  try {
    const body = JSON.parse(raw);
    if (body && typeof body === 'object') return body;
  } catch { /* handled below */ }
  throw new ApiError(400, 'MALFORMED_JSON', 'Request body must be a JSON object.');
}

async function handleApi(req, path) {
  const route = `${req.method} ${path}`;
  if (route === 'POST /api/test/users') return [201, seedUser(await readBody(req))];
  if (route === 'POST /api/auth/login') return [200, login(await readBody(req))];

  const user = currentUser(req);
  if (route === 'GET /api/account') return [200, { username: user.username, name: user.name, balance: user.balance, currency: 'IDR' }];
  if (route === 'GET /api/banks') return [200, BANKS];
  if (route === 'POST /api/inquiries') return [200, inquire(await readBody(req))];
  if (route === 'POST /api/transfers') {
    const { status, transfer } = createTransfer(user, req.headers['idempotency-key'], await readBody(req));
    return [status, view(transfer)];
  }
  if (route === 'GET /api/transfers') {
    return [200, [...transfers.values()].filter((t) => t.owner === user.username).reverse().map(view)];
  }
  const id = /^GET \/api\/transfers\/([\w-]+)$/.exec(route)?.[1];
  if (id) {
    const transfer = transfers.get(id);
    if (!transfer || (transfer.owner !== user.username && DEFECT !== 'cross-customer-read')) {
      throw new ApiError(404, 'TRANSFER_NOT_FOUND', 'Transfer not found.');
    }
    return [200, view(transfer)];
  }
  throw new ApiError(404, 'NOT_FOUND', 'No such endpoint.');
}

const STATIC = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/app.js': ['app.js', 'text/javascript; charset=utf-8'],
  '/styles.css': ['styles.css', 'text/css; charset=utf-8'],
};

createServer(async (req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  const send = (status, type, body) => res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' }).end(body);
  const json = (status, body) => send(status, 'application/json', JSON.stringify(body));
  try {
    if (path === '/health') return json(200, { status: 'ok' });
    if (path.startsWith('/api/')) return json(...(await handleApi(req, path)));
    if (!STATIC[path]) return send(404, 'text/plain', 'Not found');
    const [file, type] = STATIC[path];
    const content = await readFile(new URL(`./public/${file}`, import.meta.url), 'utf8');
    return send(200, type, content.replace('{{DEFECT}}', DEFECT));
  } catch (error) {
    if (error instanceof ApiError) {
      const { status, code, message, field } = error;
      return json(status, { error: { code, message, ...(field && { field }) } });
    }
    console.error(error);
    return json(500, { error: { code: 'INTERNAL_ERROR', message: 'Something went wrong.' } });
  }
}).listen(PORT, '127.0.0.1', () => console.log(`DemoPay on http://127.0.0.1:${PORT}${DEFECT ? ` with defect "${DEFECT}"` : ''}`));

// A customer for trying the app by hand.
users.set('demo', { username: 'demo', password: 'demo1234', name: 'Demo Customer', balance: 5_000_000, failedLogins: 0 });
