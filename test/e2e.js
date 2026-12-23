// End-to-end API test. Start the server first. Creates two throwaway accounts.
const assert = require('assert');
const BASE = process.env.BASE_URL || 'http://localhost:3000';

function client() {
  let cookie = '';
  return async (method, path, body, expected = 200) => {
    const res = await fetch(BASE + path, { method, redirect: 'manual',
      headers: { cookie, ...(body && { 'Content-Type': 'application/json' }) }, body: body && JSON.stringify(body) });
    cookie = res.headers.get('set-cookie')?.split(';')[0] || cookie;
    assert.strictEqual(res.status, expected, `${method} ${path} gave ${res.status}`);
    return res.headers.get('content-type')?.includes('json') ? res.json() : null;
  };
}

(async () => {
  const tenant = client(), owner = client(), anon = client();
  const tag = Date.now().toString(36), password = 'Chai-na-mandazi-7';
  await anon('GET', '/app.html', null, 302);
  await anon('GET', '/api/me', null, 401);
  for (const [c, username, role] of [[tenant, `njeri_${tag}`, 'tenant'], [owner, `otieno_${tag}`, 'landlord']]) {
    await c('POST', '/register', { username, password, role }, 201);
    await c('POST', '/login', { username, password });
    assert.strictEqual((await c('GET', '/api/me')).role, role);
  }
  await tenant('GET', '/app.html');
  const home = { title: 'Test one-bed', neighbourhood: 'South C', rent: 25000, bedrooms: 1, description: 'e2e' };
  await tenant('POST', '/api/listings', home, 403);
  await owner('POST', '/api/listings', { ...home, rent: -1 }, 400);
  const { id } = await owner('POST', '/api/listings', home, 201);
  await owner('POST', '/api/messages', { listingId: id, recipientId: 1, body: 'spam' }, 403);
  await tenant('POST', '/api/messages', { listingId: id, body: 'Is it still available?' }, 201);
  const [first] = await owner('GET', '/api/messages');
  await owner('POST', '/api/messages', { listingId: id, recipientId: first.sender_id, body: 'Yes, karibu.' }, 201);
  assert.strictEqual((await tenant('GET', '/api/messages')).length, 2);
  const lease = { listingId: id, startDate: '2099-01-01', months: 12, signature: 'Njeri Wairimu' };
  await tenant('POST', '/api/leases', { ...lease, startDate: '2000-01-01' }, 400);
  const { id: leaseId } = await tenant('POST', '/api/leases', lease, 201);
  await tenant('POST', `/api/leases/${leaseId}/decision`, { accept: true, signature: 'Njeri' }, 403);
  await owner('POST', `/api/leases/${leaseId}/decision`, { accept: true, signature: 'Otieno Ouma' });
  await owner('POST', `/api/leases/${leaseId}/decision`, { accept: false }, 409);
  assert.strictEqual((await tenant('GET', '/api/leases'))[0].status, 'active');
  await owner('DELETE', `/api/listings/${id}`, null, 404);
  await tenant('POST', '/logout');
  await tenant('GET', '/api/me', null, 401);
  console.log('All end-to-end checks passed.');
})().catch((e) => { console.error(e.message); process.exit(1); });
