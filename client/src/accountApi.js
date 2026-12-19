// Account requests always use the same origin and the HTTP-only session cookie.
export async function accountRequest(path, { body, signal } = {}) {
    const options = { credentials: 'same-origin', signal };
    if (body !== undefined) {
        options.method = 'POST';
        options.headers = { 'Content-Type': 'application/json' };
        options.body = JSON.stringify(body);
    }
    const response = await fetch(`/api/${path}`, options);
    const data = await response.json();
    if (!response.ok || (body !== undefined && data.success !== true)) {
        throw new AccountError(data.error || 'Account request failed. Please try again.');
    }
    return data;
}

class AccountError extends Error {}

export function accountMessage(error) {
    return error instanceof AccountError ? error.message : 'Unable to connect to the server. Please try again.';
}
