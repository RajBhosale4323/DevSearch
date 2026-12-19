const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const nodemailer = require('nodemailer');

function loadProduction(moduleName, env = {}) {
    // Import modules only: no dotenv, network, or listening sockets.
    return spawnSync(process.execPath, ['-e', `require('./${moduleName}')`], {
        cwd: __dirname + '/..',
        env: { NODE_ENV: 'production', ...env },
        encoding: 'utf8'
    });
}

test('production requires a long session secret and explicit valid proxy settings', () => {
    for (const secret of ['', 'too short']) {
        const result = loadProduction('accounts', { SECRET_KEY: secret });
        assert.notEqual(result.status, 0);
        assert.match(result.stderr, /SECRET_KEY/);
    }
    assert.equal(loadProduction('accounts', { SECRET_KEY: 'x'.repeat(32) }).status, 0);
    const invalid = loadProduction('security', { TRUST_PROXY_HOPS: 'true' });
    assert.notEqual(invalid.status, 0);
    assert.match(invalid.stderr, /TRUST_PROXY_HOPS/);
});

test('Vercel static responses carry the same browser protections as Express', () => {
    const { headers } = require('../security');
    const rule = require('../../vercel.json').headers?.find(rule => rule.source === '/(.*)');
    assert.ok(rule);
    const configured = Object.fromEntries(rule.headers.map(({ key, value }) => [key, value]));
    assert.deepEqual(configured, headers);
});

test('production email requires encryption and keeps recipient and provider details out of logs', async t => {
    Object.assign(process.env, {
        NODE_ENV: 'production', SMTP_PORT: '587', SMTP_HOST: 'smtp.invalid',
        SMTP_USER: 'fixture', SMTP_PASSWORD: 'fixture', MAIL_FROM: 'fixture@example.invalid'
    });
    let options;
    t.mock.method(nodemailer, 'createTransport', config => {
        options = config;
        return { async sendMail() { throw new Error('private provider details'); } };
    });
    const errors = [];
    t.mock.method(console, 'error', (...args) => errors.push(args.join(' ')));
    const { sendEmailAsync } = require('../utils/email');
    assert.equal(await sendEmailAsync('person@example.invalid', 'Subject', 'Body'), false);
    assert.equal(options.requireTLS, true);
    assert.ok(options.connectionTimeout > 0 && options.socketTimeout > 0);
    assert.doesNotMatch(errors.join(' '), /person|private provider details/);
});
