const { test } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const { hashPassword, verifyPassword } = require('../utils/auth');

const password = 'local fixture only';

test('password work yields to the event loop and preserves the stored scrypt format', async () => {
    let yielded = false;
    setImmediate(() => { yielded = true; });
    const hash = await hashPassword(password);
    assert.equal(yielded, true);
    assert.match(hash, /^scrypt:32768:8:1\$[a-f0-9]+\$[a-f0-9]{128}$/);
    assert.equal(await verifyPassword(password, hash), true);
    assert.equal(await verifyPassword('not the password', hash), false);
    assert.equal(await verifyPassword(password, 'scrypt:invalid'), false);
});

test('existing bcrypt accounts still work asynchronously', async () => {
    const hash = await bcrypt.hash(password, 4);
    const result = verifyPassword(password, hash);
    assert.ok(result instanceof Promise);
    assert.equal(await result, true);
    assert.equal(await verifyPassword('not the password', hash), false);
});
