const AUTH_URL = (process.env.AUTH_SUPABASE_URL || '').replace(/\/$/, '');
const AUTH_KEY = process.env.AUTH_SUPABASE_KEY || '';

// All account requests carry a service credential. Never follow a redirect.
function accountRequest(path, body, { minimal = false } = {}) {
    if (!AUTH_URL || !AUTH_KEY) throw new Error('Account storage is not configured');
    const headers = {
        'apikey': AUTH_KEY,
        'Authorization': `Bearer ${AUTH_KEY}`,
        'Content-Type': 'application/json'
    };
    if (minimal) headers.Prefer = 'return=minimal';
    return fetch(`${AUTH_URL}/rest/v1/${path}`, {
        method: body === undefined ? 'GET' : 'POST',
        headers,
        body: JSON.stringify(body),
        redirect: 'error',
        signal: AbortSignal.timeout(10000)
    });
}

async function findAccount(field, value, select = 'username,email') {
    const clean = value.trim();
    const filter = clean.replace(/[\\%_*]/g, '\\$&');
    const query = new URLSearchParams({
        [field]: `ilike.${filter}`,
        select,
        limit: '1'
    });
    const response = await accountRequest(`users?${query}`);
    if (!response.ok) throw new Error('Account lookup failed');
    const [account] = await response.json();
    // Never accept a pattern match as an account identity.
    return account?.[field]?.toLowerCase() === clean.toLowerCase() ? account : null;
}

// Keep the service credential and RPC arguments on the server.
async function passwordOperation(action, email, proof, replacement = null) {
    const response = await accountRequest('rpc/devsearch_password', {
        action_name: action, account_email: email, proof_value: proof, replacement
    });
    if (!response.ok) throw new Error('Password service unavailable');
    return await response.json() === true;
}

// Preserve username-first lookup for legacy accounts.
async function getLoginAccount(identifier) {
    const fields = 'username,email,password_hash';
    const account = await findAccount('username', identifier, fields);
    if (account || !identifier.includes('@')) return account;
    return findAccount('email', identifier, fields);
}

const getUser = username => findAccount('username', username);
const getEmail = email => findAccount('email', email);

async function createUser(username, email, passwordHash) {
    try {
        const res = await accountRequest('users', {
            username: username.trim(),
            email: email.trim().toLowerCase(),
            password_hash: passwordHash,
            email_verified: true
        }, { minimal: true });
        return res.status === 200 || res.status === 201;
    } catch {
        console.error('Account creation failed.');
        return false;
    }
}

module.exports = { passwordOperation, getLoginAccount, getUser, getEmail, createUser };
