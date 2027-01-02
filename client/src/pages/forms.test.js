import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const page = name => readFileSync(new URL(`${name}.jsx`, import.meta.url), 'utf8');

test('account forms give password managers separate username and email signals', () => {
    const fields = page('Register').match(/<input[^>]*(?:=>[^>]+)?\/>/g) ?? [];
    const username = fields.findIndex(field => field.includes('autoComplete="username"'));
    const email = fields.findIndex(field => field.includes('autoComplete="email"'));
    const password = fields.findIndex(field => field.includes('autoComplete="new-password"'));
    assert.ok(username >= 0 && email >= 0 && username !== email && username + 1 === password);
    assert.match(fields[email], /type="email"/);
    assert.match(page('Login'), /autoComplete="current-password"/);
    assert.match(page('Password'), /autoComplete="one-time-code"/);
    assert.match(page('Password'), /name="otp"/);
});

test('signup keeps six individually labelled numeric inputs and paste handling', () => {
    const signup = page('VerifyOtp');
    assert.match(signup, /OTP_LENGTH = 6/);
    assert.match(signup, /otp\.map/);
    assert.match(signup, /inputMode="numeric"/);
    assert.match(signup, /maxLength=\{1\}/);
    assert.match(signup, /aria-label=\{`Verification digit/);
    assert.match(signup, /onPaste=/);
});
