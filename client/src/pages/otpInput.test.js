import test from 'node:test';
import assert from 'node:assert/strict';
import { readCode } from './otpInput.js';

test('a single six-digit code can be typed, pasted or autofilled without losing zeroes', () => {
    for (const text of ['012345', ' 012345\n', '012 345', '0\u00a01 2 3 4 5', '012-345']) {
        assert.equal(readCode(text), '012345');
    }
    assert.equal(readCode(''), '');
    assert.equal(readCode('01'), '01');
});

test('do not clip longer codes or guess from surrounding text', () => {
    for (const text of ['0123456', '012345 765432', 'otp 012345', '012345!', '12-34-56', '12\n3456']) {
        assert.equal(readCode(text), null);
    }
});
