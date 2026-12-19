const crypto = require('node:crypto');
const express = require('express');
const cookieSession = require('cookie-session');
const rateLimit = require('express-rate-limit');
const { getLoginAccount, getUser, getEmail, createUser } = require('./utils/supabase');
const { verifyPassword, hashPassword } = require('./utils/auth');
const { sendEmailAsync } = require('./utils/email');
const registrationCodec = require('./utils/registration');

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

function signIn(req, res, username) {
    req.session = { user: username, expiresAt: Date.now() + sessionLifetime };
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

router.get('/auth/me', (req, res) => {
    const user = req.session.user || null;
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
    return signIn(req, res, tempUser.username);
});

router.post('/auth/logout', (req, res) => {
    req.session = null;
    return res.json({ success: true });
});

router.get('/user/profile', requireAuth, async (req, res) => {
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
