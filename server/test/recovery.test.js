const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { hashPassword } = require('../utils/auth');

// No outbound network: the HTTP client below uses loopback, and the account adapter
// can call only our in-memory PostgREST fixture. The SQL is tested separately.
test('password recovery and signed-in changes invalidate old sessions', async t => {
    Object.assign(process.env, {
        NODE_ENV: 'test', SECRET_KEY: 'only-for-the-reset-test', SMTP_HOST: '',
        AUTH_SUPABASE_URL: 'https://accounts.invalid', AUTH_SUPABASE_KEY: 'fixture'
    });
    const send = global.fetch;
    const inbox = [];
    t.mock.method(require('../utils/email'), 'sendEmailAsync', async (to, subject, text, html) => {
        inbox.push({ to, subject, text, html });
        return true;
    });
    const email = 'test@example.invalid';
    const password = 'initial fixture';
    const user = { username: 'Member', email, password_hash: await hashPassword(password) };
    let active;
    t.mock.method(global, 'fetch', async (url, options) => {
        const { origin, pathname } = new URL(url);
        assert.equal(origin, 'https://accounts.invalid');
        if (pathname === '/rest/v1/users') return Response.json([user]);
        assert.equal(pathname, '/rest/v1/rpc/devsearch_password');
        const { action_name: action, account_email: address, proof_value: proof, replacement } = JSON.parse(options.body);
        if (email !== address) return Response.json(false);
        if (action === 'issue') {
            assert.match(proof, /^[a-f0-9]{64}$/);
            active = proof;
            return Response.json(true);
        }
        if (action === 'reset' ? proof !== active : action !== 'change' || proof !== user.password_hash) return Response.json(false);
        assert.match(replacement, /^scrypt:/);
        user.password_hash = replacement;
        active = null;
        return Response.json(true);
    });
    const app = require('../server').listen(0, '127.0.0.1');
    await once(app, 'listening');
    t.after(() => app.close());
    async function api(route, body, cookie = '') {
        const res = await send(`http://127.0.0.1:${app.address().port}/api/auth/${route}`, {
            method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', cookie },
            body: JSON.stringify(body)
        });
        const value = await res.json();
        return { status: res.status, value, cookie: res.headers.getSetCookie().map(s => s.split(';')[0]).join('; ') };
    }
    const login = pass => api('login', { username: user.username, password: pass });
    const first = await login(password);
    assert.equal(first.status, 200);
    const unknown = await api('forgot-password', { email: 'missing@example.invalid' });
    assert.equal(inbox.length, 0);
    const request = await api('forgot-password', { email: email.toUpperCase() });
    assert.equal(request.status, 200);
    assert.deepEqual(request, unknown);
    assert.equal(inbox.length, 1);
    assert.equal(inbox[0].to, email);
    const otp = inbox[0].text.match(/\b\d{6}\b/)[0];
    assert.ok(inbox[0].html.includes(otp));
    assert.ok(!JSON.stringify(request).includes(otp));
    const reset = { email, otp, newPassword: 'second fixture' };
    assert.equal((await api('reset-password', { ...reset, otp: '000000' })).status, 400);
    assert.equal((await api('reset-password', { ...reset, newPassword: 'short' })).status, 400);
    assert.equal((await api('reset-password', reset)).status, 200);
    assert.equal((await api('reset-password', reset)).status, 400);
    assert.equal((await api('me', undefined, first.cookie)).value.authenticated, false);
    assert.equal((await login(password)).status, 401);
    const second = await login(reset.newPassword);
    assert.equal(second.status, 200);
    const change = { currentPassword: reset.newPassword, newPassword: 'third fixture' };
    assert.equal((await api('change-password', change)).status, 401);
    assert.equal((await api('change-password', { ...change, currentPassword: 'wrong' }, second.cookie)).status, 400);
    assert.equal((await api('change-password', change, second.cookie)).status, 200);
    assert.equal((await api('me', undefined, second.cookie)).value.authenticated, false);
    assert.equal((await login(change.newPassword)).status, 200);
    assert.equal(inbox.length, 3);
});
