const crypto = require('node:crypto');
const { promisify } = require('node:util');
const bcrypt = require('bcryptjs');

// Async scrypt uses the worker pool. Don't block unrelated HTTP requests during login.
const scrypt = promisify(crypto.scrypt);
const maxmem = 128 * 1024 * 1024;
const params = { N: 32768, r: 8, p: 1 };

async function hashPassword(password) {
    const salt = crypto.randomBytes(16).toString('hex');
    const derived = await scrypt(password, salt, 64, { ...params, maxmem });
    const { N, r, p } = params;
    return `scrypt:${N}:${r}:${p}$${salt}$${derived.toString('hex')}`;
}

// Keep existing Werkzeug scrypt and bcrypt accounts usable without migrating them.
async function verifyPassword(password, storedHash) {
    if (!password || typeof storedHash !== 'string') return false;
    try {
        if (storedHash.startsWith('$2a$') || storedHash.startsWith('$2b$')) {
            return await bcrypt.compare(password, storedHash);
        }
        const parts = storedHash.split('$');
        if (parts.length !== 3 || !/^[a-f0-9]{128}$/i.test(parts[2])) return false;
        const [method, salt, digest] = parts;
        if (!/^scrypt:\d+:\d+:\d+$/.test(method) || !salt) return false;
        const [, N, r, p] = method.split(':').map(Number);
        const expected = Buffer.from(digest, 'hex');
        const actual = await scrypt(password, salt, expected.length, { N, r, p, maxmem });
        return crypto.timingSafeEqual(actual, expected);
    } catch {
        return false;
    }
}

module.exports = { verifyPassword, hashPassword };
