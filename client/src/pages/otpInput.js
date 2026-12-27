// Keep leading zeroes. Only normalize a complete grouped code, never a
// substring of a longer number, an email or a second pasted code.
export function readCode(value) {
    const text = value.trim();
    if (/^[0-9]{0,6}$/.test(text)) return text;
    if (/^[0-9]{3}-[0-9]{3}$/.test(text)) return text.replace('-', '');
    const compact = text.replace(/[ \t\u00a0\u202f]/g, '');
    return /^[0-9]{6}$/.test(compact) ? compact : null;
}

// Handle paste before the browser applies maxLength. Never request clipboard access.
export function pasteCode(event, update, invalid) {
    event.preventDefault();
    const code = readCode(event.clipboardData.getData('text/plain'));
    if (code === null) invalid('Paste only the 6-digit code.');
    else if (code) update(code);
}
