const expiry = 'This code expires in 10 minutes.';
const safety = 'Do not share this code with anyone, including DevSearch support.';

function message({ subject, heading, intro, code, codeLabel, notice }) {
    const text = [
        'DevSearch', heading, intro,
        ...(code ? [`${codeLabel}\n${code}`, expiry, safety] : []),
        notice
    ].join('\n\n');

    const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${subject}</title>
  <style>
    @media only screen and (max-width: 480px) {
      .card { padding: 24px 18px !important; }
      .code { font-size: 30px !important; letter-spacing: 5px !important; }
    }
  </style>
</head>
<body style="margin:0;background:#f4f6fa;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6fa;">
    <tr><td align="center" style="padding:32px 12px;">
      <!--[if mso]><table role="presentation" width="460" align="center"><tr><td><![endif]-->
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:460px;background:#ffffff;border:1px solid #dce2ed;border-radius:16px;">
        <tr><td class="card" align="left" style="padding:32px;font:16px/24px Arial,sans-serif;color:#344159;">
          <div style="font-size:20px;font-weight:bold;letter-spacing:-0.5px;color:#17213b;"><span style="color:#4940c5;">&lt;/&gt;</span> DevSearch</div>
          <h1 style="margin:28px 0 10px;font-size:24px;line-height:30px;color:#17213b;">${heading}</h1>
          <p style="margin:0;">${intro}</p>
          ${code ? `<p style="margin:22px 0 6px;text-align:center;font-weight:bold;">${codeLabel}</p>
          <div class="code" style="margin:0 0 12px;padding:16px 0;background:#f1f0ff;border:1px solid #dcd9ff;border-radius:10px;text-align:center;color:#3930ad;font:bold 36px/44px 'Courier New',monospace;letter-spacing:7px;"><span dir="ltr" style="display:inline-block;white-space:nowrap;-webkit-user-select:all;user-select:all;">${code}</span></div>
          <p style="margin:0;text-align:center;font-size:14px;">${expiry}</p>
          <p style="margin:22px 0 0;">${safety}</p>` : ''}
          <p style="margin:24px 0 0;padding-top:18px;border-top:1px solid #e1e6ee;color:#526078;font-size:14px;line-height:21px;">${notice}</p>
        </td></tr>
      </table>
      <!--[if mso]></td></tr></table><![endif]-->
    </td></tr>
  </table>
</body>
</html>`;
    return { subject, text, html };
}

function codeEmail(purpose, otp) {
    if (purpose !== 'register' && purpose !== 'reset') {
        throw new TypeError('Unknown email purpose');
    }
    if ((typeof otp !== 'string' && typeof otp !== 'number') || !/^\d{6}$/.test(otp)) {
        throw new TypeError('Expected a six-digit code');
    }
    const register = purpose === 'register';
    return message({
        subject: register ? 'Your DevSearch verification code' : 'Your DevSearch password reset code',
        codeLabel: register ? 'Your DevSearch verification code is:' : 'Your DevSearch password reset code is:',
        heading: register ? 'Verify your email' : 'Reset your password',
        intro: register ? 'Finish creating your account by entering this code in DevSearch.'
            : 'Enter this code in DevSearch to choose a new password.',
        code: String(otp),
        notice: register ? 'If you didn’t try to create an account, you can ignore this email.'
            : 'If you didn’t request a password reset, you can ignore this email. Your password hasn’t changed.'
    });
}

function passwordChangedEmail() {
    return message({
        subject: 'Your DevSearch password was changed',
        heading: 'Password changed',
        intro: 'Your DevSearch password was changed. If you made this change, no further action is needed.',
        notice: 'If you didn’t make this change, reset your password immediately and secure your email account.'
    });
}

module.exports = { codeEmail, passwordChangedEmail };
