const nodemailer = require('nodemailer');

const SMTP_HOST = process.env.SMTP_HOST;
const SMTP_PORT = parseInt(process.env.SMTP_PORT || '587', 10);
const SMTP_USER = process.env.SMTP_USER;
const SMTP_PASSWORD = process.env.SMTP_PASSWORD;
const MAIL_FROM = process.env.MAIL_FROM || process.env.SMTP_USER;

let transporter = null;
if (SMTP_HOST && SMTP_USER && SMTP_PASSWORD) {
    transporter = nodemailer.createTransport({
        host: SMTP_HOST,
        port: SMTP_PORT,
        secure: SMTP_PORT === 465,
        requireTLS: process.env.NODE_ENV === 'production' && SMTP_PORT !== 465,
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 20000,
        disableFileAccess: true,
        disableUrlAccess: true,
        auth: {
            user: SMTP_USER,
            pass: SMTP_PASSWORD
        }
    });
}

async function sendEmailAsync(to, subject, text, html) {
    if (!transporter) {
        console.warn('Verification email is not configured.');
        return false;
    }

    try {
        await transporter.sendMail({
            from: MAIL_FROM,
            to,
            subject,
            text,
            html
        });
        return true;
    } catch {
        console.error('Verification email could not be sent.');
        return false;
    }
}

module.exports = {
    sendEmailAsync
};
