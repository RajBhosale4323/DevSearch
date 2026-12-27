const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { once } = require('node:events');
const { readFile } = require('node:fs/promises');
const path = require('node:path');
const { hashPassword, verifyPassword } = require('../utils/auth');

// No dotenv, real SMTP or Supabase. Exercise the actual account adapter against
// a local fixture, and use node:http for requests to our ephemeral test server.
process.env.NODE_ENV = 'test';
process.env.SECRET_KEY = 'test-only-session-key';
process.env.AUTH_SUPABASE_URL = 'https://accounts.invalid';
process.env.AUTH_SUPABASE_KEY = 'fixture';
process.env.SMTP_HOST = '';
let code;
require('../utils/email').sendEmailAsync = async (to, subject, text) => {
    code = text.match(/\d{6}/)[0];
    return to === 'new@example.invalid';
};
const password = 'fixture-password';
const account = { username: 'Alice', email: 'alice@example.invalid', password_hash: null };
const calls = [];
const originalFetch = global.fetch;
global.fetch = async (url, options) => {
    const { origin, pathname, searchParams } = new URL(url);
    const select = searchParams.get('select');
    calls.push({ origin, pathname, options, select });
    if (options.method === 'POST') return new Response(null, { status: 201 });
    // The account table has no created_at column. Reject unsupported projections.
    if (!['username,email,password_hash', 'username,email'].includes(select)) {
        return new Response(null, { status: 400 });
    }
    const identifier = searchParams.get('username') || searchParams.get('email');
    if (identifier === 'ilike.offline') return new Response(null, { status: 503 });
    const found = ['ilike.alice', 'ilike.alice@example.invalid'].includes(identifier.toLowerCase());
    const projected = Object.fromEntries(select.split(',').map(key => [key, account[key]]));
    return Response.json(found ? [projected] : []);
};

let server;
before(async () => {
    account.password_hash = await hashPassword(password);
    server = require('../server').listen(0, '127.0.0.1');
    await once(server, 'listening');
});
after(() => {
    global.fetch = originalFetch;
    server?.close();
    for (const { origin, pathname } of calls) {
        assert.equal(origin, 'https://accounts.invalid');
        assert.equal(pathname, '/rest/v1/users');
    }
});

function request(route, body, cookie = '', headers = {}) {
    return new Promise((resolve, reject) => {
        const req = http.request({
            host: '127.0.0.1', port: server.address().port, path: route,
            method: body ? 'POST' : 'GET',
            headers: { 'Content-Type': 'application/json', Cookie: cookie, ...headers }
        }, async res => {
            let text = '';
            res.setEncoding('utf8');
            for await (const chunk of res) text += chunk;
            const cookies = res.headers['set-cookie'] || [];
            resolve({ status: res.statusCode, headers: res.headers, text,
                cookie: cookies.map(value => value.split(';')[0]).join('; ') });
        });
        req.on('error', reject);
        req.end(body && JSON.stringify(body));
    });
}

test('manifest and documents are public, revalidatable and independent of accounts', async () => {
    const count = calls.length;
    const manifest = await request('/data/index.json');
    const files = ['index.json', ...JSON.parse(manifest.text).languages.map(item => `languages/${item.id}.json`)];
    for (const file of files) {
        const url = `/data/${file}`;
        const response = await request(url);
        assert.equal(response.status, 200);
        assert.equal(response.text, await readFile(path.resolve(__dirname, '../../client/public/data', file), 'utf8'));
        assert.match(response.headers['content-type'], /application\/json/);
        assert.equal(response.headers['cache-control'], 'public, no-cache');
        assert.equal(response.cookie, '');
        assert.equal((await request(url, null, '', { 'If-None-Match': response.headers.etag })).status, 304);
    }
    assert.equal(calls.length, count);
});

test('unpublished files and retired APIs never fall through to the SPA or database', async () => {
    const count = calls.length;
    for (const route of ['/data/', '/data/private.json', '/data/languages/private.json', '/data/../package.json',
        '/data/languages/%2e%2e%2findex.json', '/api/languages', '/api/languages/python',
        '/api/python/search', '/api/admin/pending']) {
        const response = await request(route);
        assert.equal(response.status, 404, route);
        assert.deepEqual(JSON.parse(response.text), { error: 'Not found' });
    }
    for (const route of ['/api/admin/review', '/api/syntax/add', '/api/languages/select', '/data/index.json']) {
        assert.equal((await request(route, {})).status, 404);
    }
    assert.equal(calls.length, count);
});

test('profile requires a signed session, excludes credentials and cannot be cached', async () => {
    const count = calls.length;
    assert.equal((await request('/api/user/profile')).status, 401);
    assert.equal(calls.length, count);
    const login = await request('/api/auth/login', { username: account.email, password });
    assert.equal(login.status, 200);
    assert.match(login.headers['set-cookie'][0], /httponly/i);
    assert.match(login.headers['set-cookie'][0], /samesite=lax/i);
    const me = await request('/api/auth/me', null, login.cookie);
    assert.deepEqual(JSON.parse(me.text), { authenticated: true, user: 'Alice' });
    const profile = await request('/api/user/profile', null, login.cookie);
    assert.equal(calls.at(-1).select, 'username,email');
    assert.equal(profile.headers['cache-control'], 'private, no-store');
    assert.deepEqual(JSON.parse(profile.text), { username: 'Alice', email: account.email, created_at: null });
    const logout = await request('/api/auth/logout', {}, login.cookie);
    assert.match(logout.cookie, /^session=;/);
});

test('expired sessions are rejected before looking up a profile', async t => {
    const login = await request('/api/auth/login', { username: account.username, password });
    assert.equal(login.status, 200);
    const count = calls.length;
    const future = Date.now() + 8 * 24 * 60 * 60 * 1000;
    t.mock.method(Date, 'now', () => future);
    const response = await request('/api/user/profile', null, login.cookie);
    assert.equal(response.status, 401);
    assert.equal(calls.length, count);
});

test('invalid input and unavailable storage do not start sessions', async () => {
    for (const [username, status] of [[[], 400], ['Alice', 401], ['offline', 503]]) {
        const result = await request('/api/auth/login', { username, password: 'incorrect' });
        assert.equal(result.status, status);
        assert.equal(result.cookie, '');
    }
    assert.equal(await verifyPassword(password, password), false);
});

test('invalid email addresses never reach account storage or start a session', async () => {
    const start = calls.length;
    for (const email of ['a,b@example.invalid', 'a@b.invalid\r\n', 'a\u0000b@example.invalid', 'a@example.invalid;']) {
        for (const route of ['/api/auth/register', '/api/auth/forgot-password']) {
            const result = await request(route, { username: 'Guest', email, password });
            assert.equal(result.status, 400);
            assert.equal(result.cookie, '');
        }
    }
    assert.equal(calls.length, start);
});

test('registration keeps verification data opaque and only creates an account after verification', async () => {
    const body = { username: 'New', email: 'new@example.invalid', password };
    const start = calls.length;
    const registration = await request('/api/auth/register', body);
    assert.equal(registration.status, 200);
    assert.deepEqual(calls.slice(start).map(call => call.select), ['username,email', 'username,email']);
    const payload = Buffer.from(registration.cookie.split(';')[0].slice('session='.length), 'base64').toString();
    assert.deepEqual(Object.keys(JSON.parse(payload)), ['pending']);
    assert.doesNotMatch(payload, /@|password_hash|scrypt:|otp"/);
    assert.equal((await request('/api/user/profile', null, registration.cookie)).status, 401);
    const wrong = await request('/api/auth/verify_otp', { otp: '000000' }, registration.cookie);
    assert.equal(wrong.status, 400);
    const resent = await request('/api/auth/resend_otp', {}, wrong.cookie);
    assert.equal(resent.status, 200);
    assert.equal(calls.filter(call => call.options.method === 'POST').length, 0);
    const verified = await request('/api/auth/verify_otp', { otp: code }, resent.cookie);
    assert.deepEqual(JSON.parse(verified.text), { success: true, user: 'New' });
    const created = JSON.parse(calls.at(-1).options.body);
    assert.equal(created.email_verified, true);
    assert.equal(created.email, body.email);
    assert.ok(await verifyPassword(password, created.password_hash));
});

test('only matching topic revisions get a long cache lifetime', async () => {
    const index = await request('/data/index.json');
    const { id, sha256 } = JSON.parse(index.text).languages[0];
    const url = `/data/languages/${id}.json`;
    const versioned = await request(`${url}?v=${sha256}`);
    assert.equal(versioned.status, 200);
    assert.match(versioned.headers['cache-control'], /max-age=31536000, immutable/);
    assert.equal((await request(`${url}?v=old`)).headers['cache-control'], 'public, no-cache');
    assert.equal(index.headers['cache-control'], 'public, no-cache');
});

test('public data supports gzip and revalidation, unlike private API responses', async () => {
    const headers = { 'Accept-Encoding': 'gzip' };
    const route = '/data/languages/python.json';
    const result = await request(route, null, '', headers);
    assert.equal(result.headers['content-encoding'], 'gzip');
    assert.match(result.headers.vary, /Accept-Encoding/);
    const conditional = await request(route, null, '', { ...headers, 'If-None-Match': result.headers.etag });
    assert.equal(conditional.status, 304);
    assert.equal(conditional.text, '');
    const me = await request('/api/auth/me', null, '', headers);
    assert.equal(me.headers['content-encoding'], undefined);
    assert.equal(me.headers['cache-control'], 'private, no-store');
});

test('browser writes require a trusted origin, but same-origin and local clients still work', async () => {
    const post = headers => request('/api/auth/logout', {}, '', headers);
    const blocked = await post({ Origin: 'https://untrusted.invalid' });
    assert.equal(blocked.status, 403);
    assert.equal(blocked.cookie, '');
    assert.equal(blocked.headers['cache-control'], 'private, no-store');
    assert.equal((await post({ 'Sec-Fetch-Site': 'cross-site' })).status, 403);
    assert.equal((await post({ Origin: `http://127.0.0.1:${server.address().port}` })).status, 200);
    const allowed = await post({ Origin: 'http://localhost:5173' });
    assert.equal(allowed.status, 200);
    assert.equal(allowed.headers['access-control-allow-origin'], 'http://localhost:5173');
    assert.equal((await post({})).status, 200);
});

test('browser protections cover the API and the static catalogue', async () => {
    for (const url of ['/api/auth/me', '/data/index.json']) {
        const { headers } = await request(url);
        assert.equal(headers['x-powered-by'], undefined);
        assert.match(headers['content-security-policy'], /script-src 'self'/);
        assert.equal(headers['x-content-type-options'], 'nosniff');
    }
});
