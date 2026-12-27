const test = require('node:test');
const assert = require('node:assert/strict');

test('account lookups, recovery and registration reject redirects and use a timeout', async t => {
    process.env.AUTH_SUPABASE_URL = 'https://accounts.invalid';
    process.env.AUTH_SUPABASE_KEY = 'fixture';
    const { getUser, passwordOperation, createUser } = require('../utils/supabase');
    const requests = [];
    t.mock.method(global, 'fetch', async (url, options) => {
        requests.push({ url: new URL(url), options });
        if (options.method !== 'POST') return Response.json([]);
        return url.includes('/rpc/') ? Response.json(true) : new Response(null, { status: 201 });
    });
    assert.equal(await getUser('Example'), null);
    assert.equal(await passwordOperation('issue', 'user@example.invalid', 'fixture'), true);
    assert.equal(await createUser('Example', 'user@example.invalid', 'fixture'), true);
    assert.equal(requests.length, 3);
    for (const { url, options } of requests) {
        assert.equal(url.origin, 'https://accounts.invalid');
        assert.equal(options.headers.apikey, 'fixture');
        assert.equal(options.headers.Authorization, 'Bearer fixture');
        assert.equal(options.redirect, 'error');
        assert.ok(options.signal instanceof AbortSignal);
    }
    assert.equal(requests[2].options.headers.Prefer, 'return=minimal');
});
