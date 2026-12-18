const path = require('node:path');
const fs = require('node:fs/promises');
const crypto = require('node:crypto');

if (process.env.NODE_ENV !== 'test') {
    const dotenv = require('dotenv');
    dotenv.config({ path: path.resolve(__dirname, '../.env') });
    dotenv.config();
}

const express = require('express');
const cookieSession = require('cookie-session');
const cors = require('cors');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');

const { getUser, getEmail, createUser } = require('./utils/supabase');
const { verifyPassword, hashPassword } = require('./utils/auth');
const { sendEmailAsync } = require('./utils/email');

const app = express();
app.set('trust proxy', 1);
const PORT = process.env.PORT || 5000;
const SECRET_KEY = process.env.SECRET_KEY;
if (process.env.NODE_ENV === 'production' && !SECRET_KEY) {
    throw new Error('SECRET_KEY is required in production.');
}

const sessionKey = SECRET_KEY || crypto.randomBytes(32).toString('hex');
const registration = require('./utils/registration')(sessionKey);
const sessionLifetime = 7 * 24 * 60 * 60 * 1000;

app.use(morgan('dev'));

// Security headers middleware
app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    next();
});

function notFound(req, res) {
    return res.status(404).json({ error: 'Not found' });
}

// Read only the published manifest and listed documents, never the repository
// data directory or a stale copy in dist. Stable URLs require revalidation.
const dataRoot = path.resolve(__dirname, '../client/public/data');
app.use('/data', async (req, res) => {
    if (!['GET', 'HEAD'].includes(req.method)) return notFound(req, res);
    const match = /^\/languages\/([a-z0-9_-]+)\.json$/.exec(req.path);
    if (!match && req.path !== '/index.json') return notFound(req, res);
    try {
        const index = path.join(dataRoot, 'index.json');
        if (await fs.realpath(index) !== index) return notFound(req, res);
        let file = index;
        if (match) {
            const manifest = JSON.parse(await fs.readFile(index, 'utf8'));
            if (!manifest.languages.some(item => item.id === match[1])) return notFound(req, res);
            file = path.join(dataRoot, 'languages', `${match[1]}.json`);
            if (await fs.realpath(file) !== file) return notFound(req, res);
        }
        return res.sendFile(file, { headers: { 'Cache-Control': 'public, no-cache' } });
    } catch {
        return notFound(req, res);
    }
});

app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'private, no-store');
    next();
});
// CORS configuration for React dev server
const allowedOrigins = [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:5000',
    'http://127.0.0.1:5000'
];

const configuredOrigins = (process.env.ALLOWED_ORIGIN || '').split(',').map(s => s.trim());
app.use('/api', cors({
    origin: process.env.NODE_ENV === 'production' ? configuredOrigins : [...allowedOrigins, ...configuredOrigins],
    credentials: true
}));
app.use('/api', express.json({ limit: '16kb' }));
app.use('/api', express.urlencoded({ extended: false, limit: '16kb' }));
app.use('/api', cookieSession({
    name: 'session',
    keys: [sessionKey],
    maxAge: sessionLifetime,
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax'
}));

function signIn(req, res, username) {
    req.session = { user: username, expiresAt: Date.now() + sessionLifetime };
    return res.json({ success: true, user: username });
}

// Browser cookie expiry alone does not enforce session lifetime on the server.
app.use('/api', (req, res, next) => {
    if (req.session.user && !(req.session.expiresAt > Date.now())) req.session = {};
    next();
});

// Authentication middleware
function requireAuth(req, res, next) {
    if (!req.session || !req.session.user) {
        return res.status(401).json({ error: 'Unauthorized', authenticated: false });
    }
    next();
}

// Auth rate limiters
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Too many login or registration attempts. Please try again after 15 minutes.' }
});

const otpVerifyLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Too many verification attempts. Please try again after 15 minutes.' }
});

const otpResendLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Too many resend attempts. Please try again after 15 minutes.' }
});

// --- AUTH ROUTES ---

app.get('/api/auth/me', (req, res) => {
    const user = req.session.user || null;
    return res.json({ authenticated: Boolean(user), user });
});

// Login
app.post('/api/auth/login', authLimiter, async (req, res) => {
    const { username, password } = req.body || {};
    const cleanIdentifier = typeof username === 'string' ? username.trim() : '';

    if (!cleanIdentifier) {
        return res.status(400).json({ error: 'Please provide your username or email.' });
    }
    if (typeof password !== 'string' || !password) {
        return res.status(400).json({ error: 'Please provide password.' });
    }
    if (password.length > 128) {
        return res.status(400).json({ error: 'Password cannot exceed 128 characters.' });
    }

    const user = await getUser(cleanIdentifier) || await getEmail(cleanIdentifier);
    if (!user || !verifyPassword(password, user.password_hash)) {
        return res.status(401).json({ error: 'Invalid username, email or password.' });
    }
    return signIn(req, res, user.username);
});

async function sendCode(req, res, account) {
    const otp = crypto.randomInt(100000, 1000000).toString();
    const sent = await sendEmailAsync(account.email, 'DevSearch Verification Code', `Your verification code is: ${otp}`);
    if (!sent) return res.status(503).json({ error: 'Could not send verification email. Please try again.' });
    req.session = { pending: registration.seal({
        ...account, otp, attempts: 0, expiresAt: Date.now() + 10 * 60 * 1000
    }) };
    return res.json({ success: true, message: 'Verification code sent to your email.' });
}

// Register
app.post('/api/auth/register', authLimiter, async (req, res) => {
    const { username, email, password } = req.body || {};
    const cleanUsername = typeof username === 'string' ? username.trim() : '';
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (cleanUsername.length > 128 || cleanEmail.length > 254 || /[,;<>]/.test(cleanEmail)) {
        return res.status(400).json({ error: 'Invalid username or email.' });
    }

    if (!cleanUsername) {
        return res.status(400).json({ error: 'Username is required.' });
    }
    if (!cleanEmail) {
        return res.status(400).json({ error: 'Email is required.' });
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(cleanEmail)) {
        return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (typeof password !== 'string' || !password) {
        return res.status(400).json({ error: 'Password is required.' });
    }
    if (password.length < 8) {
        return res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    }
    if (password.length > 128) {
        return res.status(400).json({ error: 'Password cannot exceed 128 characters.' });
    }

    const existingUser = await getUser(cleanUsername);
    const existingEmail = await getEmail(cleanEmail);

    if (existingUser) {
        return res.status(400).json({ error: 'Username already exists. Choose another.' });
    }
    if (existingEmail) {
        return res.status(400).json({ error: 'Email already exists. Choose another or login.' });
    }

    return sendCode(req, res, {
        username: cleanUsername, email: cleanEmail, password_hash: hashPassword(password)
    });
});

function pendingRegistration(req, res, next) {
    const pending = registration.open(req.session.pending);
    if (!pending || pending.expiresAt <= Date.now()) {
        delete req.session.pending;
        return res.status(400).json({ error: 'No active verification code. Please register again.' });
    }
    res.locals.pending = pending;
    next();
}

app.post('/api/auth/resend_otp', otpResendLimiter, pendingRegistration, (req, res) => {
    return sendCode(req, res, res.locals.pending);
});

app.post('/api/auth/verify_otp', otpVerifyLimiter, pendingRegistration, async (req, res) => {
    const { otp } = req.body || {};
    const tempUser = res.locals.pending;
    if (typeof otp !== 'string' || otp.trim() !== tempUser.otp) {
        tempUser.attempts++;
        if (tempUser.attempts >= 5) {
            delete req.session.pending;
            return res.status(400).json({ error: 'Too many failed verification attempts. Please register again.' });
        }
        req.session.pending = registration.seal(tempUser);
        return res.status(400).json({ error: `Invalid verification code. ${5 - tempUser.attempts} attempts remaining.` });
    }

    const created = await createUser(tempUser.username, tempUser.email, tempUser.password_hash);
    if (!created) return res.status(500).json({ error: 'Registration failed. Please try again.' });
    return signIn(req, res, tempUser.username);
});

// Logout
app.post('/api/auth/logout', (req, res) => {
    req.session = null;
    return res.json({ success: true });
});

// User Profile
app.get('/api/user/profile', requireAuth, async (req, res) => {
    const user = await getUser(req.session.user);
    if (!user) {
        return res.status(404).json({ error: 'User not found' });
    }
    return res.json({
        username: user.username,
        email: user.email,
        created_at: user.created_at || null
    });
});

app.use('/api', notFound);
app.use('/api', (err, req, res, next) => {
    if (res.headersSent) return next(err);
    if (err.status === 400 || err.status === 413) {
        return res.status(err.status).json({ error: 'Invalid request body.' });
    }
    return res.status(503).json({ error: 'Account service unavailable. Please try again.' });
});

// Serve frontend static build in production
const clientBuildPath = path.resolve(__dirname, '../client/dist');
app.use('/assets', express.static(path.join(clientBuildPath, 'assets')), notFound);
app.get('/favicon.svg', (req, res) => res.sendFile(path.join(clientBuildPath, 'favicon.svg')));
app.use((req, res) => {
    if (!['GET', 'HEAD'].includes(req.method) || !req.accepts('html')) return notFound(req, res);
    const indexPath = path.join(clientBuildPath, 'index.html');
    res.sendFile(indexPath, (err) => {
        if (err) {
            res.status(404).json({ error: 'Not found' });
        }
    });
});

if (require.main === module) {
    app.listen(PORT, () => {
        console.log(`⚡ DevSearch Express server listening on http://127.0.0.1:${PORT}`);
    });
}

module.exports = app;
