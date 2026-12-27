const test = require('node:test');
const assert = require('node:assert/strict');
const { codeEmail, passwordChangedEmail } = require('../utils/mailTemplates');

for (const [purpose, heading] of [['register', 'Verify your email'], ['reset', 'Reset your password']]) {
    test(`${purpose} includes a copyable code and safety guidance in both formats`, () => {
        const { subject, text, html } = codeEmail(purpose, '012345');
        assert.match(subject, /DevSearch/);
        assert.doesNotMatch(subject, /\d/);
        for (const body of [text, html]) {
            assert.match(body, /DevSearch/);
            assert.ok(body.includes(heading));
            assert.equal(body.split('012345').length, 2);
            assert.match(body, /expires in 10 minutes/i);
            assert.match(body, /do not share/i);
            assert.match(body, /ignore this email/i);
        }
        assert.match(text, /Your DevSearch (?:verification|password reset) code is:\n012345\n/);
        assert.match(html, /Your DevSearch (?:verification|password reset) code is:/);
        assert.match(html, /<span[^>]*dir="ltr"[^>]*>012345<\/span>/);
        assert.doesNotMatch(html, /<script|onclick|<button/i);
        assert.doesNotMatch(text, /<[^>]+>/);
        assert.doesNotMatch(html, /https?:|<img|url\(/i);
        assert.match(html, /name="viewport"/);
    });
}

test('accepts numeric codes but rejects invalid codes and purposes', () => {
    assert.match(codeEmail('reset', 123456).text, /123456/);
    for (const otp of ['12345', '1234567', '123456<b>', ['123456'], null]) {
        assert.throws(() => codeEmail('register', otp), TypeError);
    }
    assert.throws(() => codeEmail('login', '123456'), TypeError);
});

test('password change alert gives recovery advice instead of a code', () => {
    const { subject, text, html } = passwordChangedEmail();
    assert.match(subject, /DevSearch password was changed/);
    const visibleText = html.split('</head>')[1].replace(/<[^>]+>/g, '');
    for (const body of [text, visibleText]) {
        assert.match(body, /password was changed/i);
        assert.match(body, /reset your password immediately/i);
        assert.doesNotMatch(body, /\d{6}|\bcode\b|ignore this email/i);
    }
});