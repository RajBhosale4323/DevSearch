const cors = require('cors');

const production = process.env.NODE_ENV === 'production';
const allowedOrigins = new Set(
    (process.env.ALLOWED_ORIGIN || '').split(',').map(origin => origin.trim()).filter(Boolean)
);
if (!production) {
    for (const host of ['localhost', '127.0.0.1']) {
        allowedOrigins.add(`http://${host}:5173`);
        allowedOrigins.add(`http://${host}:5000`);
    }
}

// Only count proxies that the hosting environment guarantees are on every path.
const proxyHops = Number(process.env.TRUST_PROXY_HOPS ?? (process.env.VERCEL === '1' ? 1 : 0));
if (!Number.isSafeInteger(proxyHops) || proxyHops < 0) {
    throw new Error('TRUST_PROXY_HOPS must be a nonnegative integer.');
}

const headers = {
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'SAMEORIGIN',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    'Content-Security-Policy': [
        "default-src 'self'", "script-src 'self'", "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data:", "font-src 'self' data:", "connect-src 'self'",
        "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'self'"
    ].join('; ')
};

function browserHeaders(req, res, next) {
    res.set(headers);
    next();
}

// CORS controls who can read a response. Reject untrusted browser writes before
// parsing a body, touching the session, looking up an account or sending email.
function protectApi(req, res, next) {
    res.set('Cache-Control', 'private, no-store');
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
    const origin = req.get('Origin');
    const self = `${req.protocol}://${req.get('Host')}`;
    const trusted = origin ? origin === self || allowedOrigins.has(origin)
        : req.get('Sec-Fetch-Site') !== 'cross-site';
    if (!trusted) return res.status(403).json({ error: 'Request origin not allowed.' });
    next();
}

const apiCors = cors({ origin: [...allowedOrigins], credentials: true });
module.exports = { browserHeaders, protectApi, apiCors, proxyHops, headers };
