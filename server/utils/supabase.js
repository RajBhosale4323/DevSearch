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

async function findAccount(field, value, select = 'username,email') {
    if (!AUTH_URL || !AUTH_KEY) throw new Error('Account storage is not configured');
    const clean = value.trim();
    const filter = clean.replace(/[\\%_*]/g, '\\$&');
    const query = new URLSearchParams({
        [field]: `ilike.${filter}`,
        select,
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

// Keep the service credential and RPC arguments on the server.
async function passwordOperation(action, email, proof, replacement = null) {
    if (!AUTH_URL || !AUTH_KEY) throw new Error('Account storage is not configured');
    const response = await fetch(`${AUTH_URL}/rest/v1/rpc/devsearch_password`, {
        method: 'POST', headers: supabaseAuthHeaders(), signal: AbortSignal.timeout(10000),
        body: JSON.stringify({ action_name: action, account_email: email, proof_value: proof, replacement })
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
    } catch {
        console.error('Account creation failed.');
        return false;
    }
}

module.exports = { passwordOperation, getLoginAccount, getUser, getEmail, createUser };
