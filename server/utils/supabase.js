const AUTH_URL = (process.env.AUTH_SUPABASE_URL || '').replace(/\/$/, '');
const AUTH_KEY = process.env.AUTH_SUPABASE_KEY || '';

function supabaseAuthHeaders() {
    return {
        'apikey': AUTH_KEY,
        'Authorization': `Bearer ${AUTH_KEY}`,
        'Content-Type': 'application/json'
    };
}

const usersUrl = `${AUTH_URL}/rest/v1/users`;

async function findAccount(field, value) {
    if (!AUTH_URL || !AUTH_KEY) throw new Error('Account storage is not configured');
    const clean = value.trim();
    const filter = clean.replace(/[\\%_*]/g, '\\$&');
    const query = new URLSearchParams({
        [field]: `ilike.${filter}`,
        select: 'username,email,password_hash,created_at',
        limit: '1'
    });
    const response = await fetch(`${usersUrl}?${query}`, {
        headers: supabaseAuthHeaders(),
        signal: AbortSignal.timeout(10000)
    });
    if (!response.ok) throw new Error('Account lookup failed');
    const [account] = await response.json();
    // Never accept a pattern match as an account identity.
    return account?.[field]?.toLowerCase() === clean.toLowerCase() ? account : null;
}

const getUser = username => findAccount('username', username);
const getEmail = email => findAccount('email', email);

async function createUser(username, email, passwordHash) {
    if (!AUTH_URL || !AUTH_KEY) return false;
    try {
        const headers = supabaseAuthHeaders();
        headers['Prefer'] = 'return=minimal';
        const res = await fetch(usersUrl, {
            method: 'POST',
            headers,
            body: JSON.stringify({
                username: username.trim(),
                email: email.trim().toLowerCase(),
                password_hash: passwordHash,
                email_verified: true
            }),
            signal: AbortSignal.timeout(10000)
        });
        return res.status === 200 || res.status === 201;
    } catch (err) {
        console.error('Error creating user:', err.message);
        return false;
    }
}

module.exports = { getUser, getEmail, createUser };
