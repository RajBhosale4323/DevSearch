const crypto = require('node:crypto');
const express = require('express');
const cookieSession = require('cookie-session');
const rateLimit = require('express-rate-limit');
const { passwordOperation, getLoginAccount, getUser, getEmail, createUser } = require('./utils/supabase');
const { verifyPassword, hashPassword } = require('./utils/auth');
const { sendEmailAsync } = require('./utils/email');
const registrationCodec = require('./utils/registration');
const { codeEmail, passwordChangedEmail } = require('./utils/mailTemplates');

const router = express.Router();
const production = process.env.NODE_ENV === 'production';
const secret = process.env.SECRET_KEY;
if (production && (!secret || Buffer.byteLength(secret.trim()) < 32)) {
    throw new Error('Set SECRET_KEY to a random secret of at least 32 bytes in production.');
}
const sessionKey = secret || crypto.randomBytes(32).toString('hex');
const registration = registrationCodec(sessionKey);
const sessionLifetime = 7 * 24 * 60 * 60 * 1000;

router.use(express.json({ limit: '16kb' }));
router.use(express.urlencoded({ extended: false, limit: '16kb' }));
router.use(cookieSession({
    name: 'session',
    keys: [sessionKey],
    maxAge: sessionLifetime,
    httpOnly: true,
    secure: production,
    sameSite: 'lax'
}));

function binding(purpose, ...values) {
    return crypto.createHmac('sha256', sessionKey).update(JSON.stringify([purpose, ...values])).digest('hex');
}

function signIn(req, res, username, passwordHash) {
    req.session = { user: username, expiresAt: Date.now() + sessionLifetime,
        revision: binding('session', username, passwordHash) };
    return res.json({ success: true, user: username });
}

// Browser cookie expiry alone does not enforce session lifetime on the server.
router.use((req, res, next) => {
    if (req.session.user && !(req.session.expiresAt > Date.now())) req.session = {};
    next();
});

function requireAuth(req, res, next) {
    if (!req.session || !req.session.user) {
        return res.status(401).json({ error: 'Unauthorized', authenticated: false });
    }
    next();
}

function attempts(limit, action) {
    return rateLimit({
        windowMs: 15 * 60 * 1000,
        limit,
        standardHeaders: 'draft-8',
        legacyHeaders: false,
        message: { error: `Too many ${action} attempts. Please try again after 15 minutes.` }
    });
}

const authLimiter = attempts(20, 'login or registration');
const otpVerifyLimiter = attempts(10, 'verification');
const otpResendLimiter = attempts(5, 'resend');

// A changed password invalidates every old signed cookie, not just this browser.
async function currentSession(req, res, next) {
    if (req.session.user) {
        const account = await getLoginAccount(req.session.user);
        if (!account || account.username !== req.session.user ||
            req.session.revision !== binding('session', account.username, account.password_hash)) {
            req.session = null;
        } else res.locals.account = account;
    }
    next();
}

router.get('/auth/me', currentSession, (req, res) => {
    const user = req.session?.user || null;
    return res.json({ authenticated: Boolean(user), user });
});

router.post('/auth/login', authLimiter, async (req, res) => {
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

    if (cleanIdentifier.length > 254) {
        return res.status(400).json({ error: 'Invalid username or email.' });
    }
    const user = await getLoginAccount(cleanIdentifier);
    if (!user || !(await verifyPassword(password, user.password_hash))) {
        return res.status(401).json({ error: 'Invalid username, email or password.' });
    }
    return signIn(req, res, user.username, user.password_hash);
});

async function sendCode(req, res, account) {
    const otp = crypto.randomInt(100000, 1000000).toString();
    const sent = await deliver(account.email, codeEmail('register', otp));
    if (!sent) return res.status(503).json({ error: 'Could not send verification email. Please try again.' });
    req.session = { pending: registration.seal({
        ...account, otp, attempts: 0, expiresAt: Date.now() + 10 * 60 * 1000
    }) };
    return res.json({ success: true, message: 'Verification code sent to your email.' });
}

router.post('/auth/register', authLimiter, async (req, res) => {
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

    const [existingUser, existingEmail] = await Promise.all([
        getUser(cleanUsername),
        getEmail(cleanEmail)
    ]);

    if (existingUser) {
        return res.status(400).json({ error: 'Username already exists. Choose another.' });
    }
    if (existingEmail) {
        return res.status(400).json({ error: 'Email already exists. Choose another or login.' });
    }

    return sendCode(req, res, {
        username: cleanUsername, email: cleanEmail, password_hash: await hashPassword(password)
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

router.post('/auth/resend_otp', otpResendLimiter, pendingRegistration, (req, res) => {
    return sendCode(req, res, res.locals.pending);
});

router.post('/auth/verify_otp', otpVerifyLimiter, pendingRegistration, async (req, res) => {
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
    return signIn(req, res, tempUser.username, tempUser.password_hash);
});

async function deliver(email, message) {
    try { return await sendEmailAsync(email, message.subject, message.text, message.html); }
    catch { return false; }
}

function normalizeEmail(value) {
    if (typeof value !== 'string') return '';
    const email = value.trim().toLowerCase();
    return email.length <= 254 && /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email) ? email : '';
}

function validPassword(value) {
    return typeof value === 'string' && value.length >= 8 && value.length <= 128;
}

const forgotLimit = attempts(5, 'password recovery');
const resetLimit = attempts(10, 'password reset');
const changeLimit = attempts(5, 'password change');
router.post('/auth/forgot-password', forgotLimit, async (req, res) => {
    const email = normalizeEmail(req.body?.email);
    if (!email) return res.status(400).json({ error: 'Enter a valid email address.' });
    const start = Date.now();
    const code = crypto.randomInt(100000, 1000000).toString();
    const issued = await passwordOperation('issue', email, binding('reset', email, code));
    if (issued && !await deliver(email, codeEmail('reset', code))) {
        console.error('Recovery email delivery failed.');
    }
    // Mask short timing differences without depending on background work after a serverless response.
    await new Promise(resolve => setTimeout(resolve, Math.max(0, 1200 - (Date.now() - start))));
    return res.json({ success: true, message: 'If the email matches a verified account, check your inbox for a code.' });
});

async function passwordChanged(req, res, email) {
    req.session = null;
    if (!await deliver(email, passwordChangedEmail())) console.error('Password notification delivery failed.');
    return res.json({ success: true, message: 'Password updated. Sign in with your new password.' });
}

router.post('/auth/reset-password', resetLimit, async (req, res) => {
    const { email: raw, otp, newPassword } = req.body || {};
    const email = normalizeEmail(raw);
    if (!validPassword(newPassword)) return res.status(400).json({ error: 'Use 8 to 128 characters.' });
    if (!email || typeof otp !== 'string' || !/^\d{6}$/.test(otp) ||
        !await passwordOperation('reset', email, binding('reset', email, otp), await hashPassword(newPassword))) {
        return res.status(400).json({ error: 'Invalid or expired code. Check the latest email or request another code.' });
    }
    return passwordChanged(req, res, email);
});

router.post('/auth/change-password', changeLimit, currentSession, requireAuth, async (req, res) => {
    const { currentPassword, newPassword } = req.body || {};
    const account = res.locals.account;
    if (typeof currentPassword !== 'string' || currentPassword.length > 128 ||
        !await verifyPassword(currentPassword, account.password_hash)) {
        return res.status(400).json({ error: 'Current password is incorrect.' });
    }
    if (!validPassword(newPassword) || currentPassword === newPassword) {
        return res.status(400).json({ error: 'Choose a different password of 8 to 128 characters.' });
    }
    if (!await passwordOperation('change', account.email.toLowerCase(), account.password_hash, await hashPassword(newPassword))) {
        return res.status(409).json({ error: 'Account changed. Sign in again.' });
    }
    return passwordChanged(req, res, account.email);
});

router.post('/auth/logout', (req, res) => {
    req.session = null;
    return res.json({ success: true });
});

router.get('/user/profile', currentSession, requireAuth, async (req, res) => {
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

module.exports = router;
