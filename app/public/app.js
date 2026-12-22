const $ = (id) => document.getElementById(id);
const defect = document.body.dataset.defect;
const FEE = 2500;
const rupiah = (n) => `Rp${n.toLocaleString('en-US')}`;
const STATUS_TEXT = {
  SETTLED: 'Transfer successful',
  PENDING: 'Transfer is being processed',
  REJECTED: 'Transfer rejected. Your money was returned.',
};
let draft = null; // { body, key } for the transfer under review

async function api(method, path, body, headers = {}) {
  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: { 'content-type': 'application/json', authorization: `Bearer ${sessionStorage.getItem('token')}`, ...headers },
      body: body && JSON.stringify(body),
    });
  } catch {
    throw new Error('Connection lost. Try again, you will not be charged twice.');
  }
  const data = await response.json();
  if (!response.ok) throw new Error(data.error.message);
  return data;
}

function show(step) {
  $('transfer-form').hidden = step !== 'form';
  $('review').hidden = step !== 'review';
  $('receipt').hidden = step !== 'receipt';
}

async function refresh() {
  const [account, transfers] = await Promise.all([api('GET', '/account'), api('GET', '/transfers')]);
  $('greeting').textContent = `Hello, ${account.name}`;
  $('balance').textContent = rupiah(account.balance);
  $('history-empty').hidden = transfers.length > 0;
  $('history').replaceChildren(...transfers.map((t) => {
    const item = document.createElement('li');
    const part = (cls, text) => Object.assign(document.createElement('span'), { className: cls, textContent: text });
    const note = part('note', t.note);
    if (defect === 'unescaped-note') note.innerHTML = t.note;
    item.append(part('name', t.beneficiaryName), part('amount', rupiah(t.amount)), note, part(`status ${t.status}`, t.status));
    return item;
  }));
}

async function openHome() {
  try {
    await refresh();
  } catch {
    sessionStorage.removeItem('token');
    return openLogin();
  }
  const banks = await api('GET', '/banks');
  const select = $('transfer-form').elements.bankCode;
  select.replaceChildren(select.options[0], ...banks.map((b) => new Option(b.name, b.code)));
  $('login-view').hidden = true;
  $('home-view').hidden = false;
  $('logout').hidden = false;
  show('form');
}

function openLogin() {
  $('home-view').hidden = true;
  $('logout').hidden = true;
  $('login-view').hidden = false;
}

$('login-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  $('login-error').textContent = '';
  try {
    const { token } = await api('POST', '/auth/login', Object.fromEntries(new FormData(event.target)));
    sessionStorage.setItem('token', token);
    event.target.reset();
    await openHome();
  } catch (error) {
    $('login-error').textContent = error.message;
  }
});

$('logout').addEventListener('click', () => { sessionStorage.removeItem('token'); openLogin(); });

$('transfer-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  $('form-error').textContent = '';
  const { bankCode, accountNumber, amount, note } = Object.fromEntries(new FormData(event.target));
  try {
    if (!/^\d+$/.test(amount)) throw new Error('Enter the amount in numbers only.');
    const beneficiary = await api('POST', '/inquiries', { bankCode, accountNumber });
    const value = Number(amount);
    // One key per reviewed transfer: a retry sends the same key, so it cannot debit twice.
    draft = { body: { bankCode, accountNumber, amount: value, note }, key: crypto.randomUUID() };
    $('review-name').textContent = `${beneficiary.beneficiaryName}, ${beneficiary.bankName}`;
    $('review-amount').textContent = rupiah(value);
    $('review-fee').textContent = rupiah(FEE);
    $('review-total').textContent = rupiah(value + FEE);
    $('review-error').textContent = '';
    show('review');
  } catch (error) {
    $('form-error').textContent = error.message;
  }
});

$('edit').addEventListener('click', () => show('form'));
$('again').addEventListener('click', () => { $('transfer-form').reset(); show('form'); });

$('confirm').addEventListener('click', async () => {
  $('confirm').disabled = true;
  $('review-error').textContent = '';
  try {
    if (defect === 'new-key-on-retry') draft.key = crypto.randomUUID();
    let transfer = await api('POST', '/transfers', draft.body, { 'idempotency-key': draft.key });
    $('receipt-detail').textContent = `${rupiah(transfer.amount)} to ${transfer.beneficiaryName}`;
    $('receipt-status').textContent = STATUS_TEXT[transfer.status];
    show('receipt');
    await refresh();
    while (transfer.status === 'PENDING') {
      await new Promise((resolve) => setTimeout(resolve, 300));
      transfer = await api('GET', `/transfers/${transfer.id}`);
      if (transfer.status !== 'PENDING') {
        $('receipt-status').textContent = STATUS_TEXT[transfer.status];
        await refresh();
      }
    }
  } catch (error) {
    $('review-error').textContent = error.message;
  } finally {
    $('confirm').disabled = false;
  }
});

if (sessionStorage.getItem('token')) openHome(); else openLogin();
