const crypto = require('node:crypto');

// cookie-session signs but does not encrypt. Keep the OTP and password hash
// confidential even on stateless deployments without a shared session store.
module.exports = function registrationCodec(secret) {
    const key = crypto.createHmac('sha256', secret).update('registration-v1').digest();

    function seal(record) {
        const iv = crypto.randomBytes(12);
        const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
        const data = Buffer.concat([cipher.update(JSON.stringify(record)), cipher.final()]);
        return Buffer.concat([iv, cipher.getAuthTag(), data]).toString('base64url');
    }

    function open(token) {
        if (typeof token !== 'string') return null;
        try {
            const bytes = Buffer.from(token, 'base64url');
            const cipher = crypto.createDecipheriv('aes-256-gcm', key, bytes.subarray(0, 12));
            cipher.setAuthTag(bytes.subarray(12, 28));
            const data = Buffer.concat([cipher.update(bytes.subarray(28)), cipher.final()]);
            return JSON.parse(data.toString());
        } catch {
            return null;
        }
    }
    return { seal, open };
};
