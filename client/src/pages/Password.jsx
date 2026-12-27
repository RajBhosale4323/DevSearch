import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { accountMessage, accountRequest } from '../accountApi';
import { pasteCode } from './otpInput';

const titles = { forgot: 'Forgot password?', reset: 'Reset password', change: 'Change password' };
const cooldown = 60_000;

function Field({ name, label, type = 'password', ...props }) {
    return (
        <div className="mb-3">
            <label htmlFor={name} className="form-label text-muted small fw-bold">{label}</label>
            <input id={name} name={name} type={type} required className="form-control py-2" {...props} />
        </div>
    );
}

export default function Password({ mode }) {
    const forgot = mode === 'forgot';
    const reset = mode === 'reset';
    const navigate = useNavigate();
    const { state } = useLocation();
    const emailInput = useRef(null);
    const otpInput = useRef(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [remaining, setRemaining] = useState(0);
    const resendAt = reset ? state?.resendAt : null;

    useEffect(() => {
        if (!resendAt) return;
        function tick() {
            const seconds = Math.max(0, Math.ceil((resendAt - Date.now()) / 1000));
            setRemaining(seconds);
            if (!seconds) clearInterval(timer);
        }
        const timer = setInterval(tick, 1000);
        tick();
        return () => clearInterval(timer);
    }, [resendAt]);

    async function sendCode() {
        if (busy || Date.now() < resendAt || !emailInput.current?.reportValidity()) return;
        const email = emailInput.current.value.trim();
        setError('');
        setBusy(true);
        try {
            await accountRequest('auth/forgot-password', { body: { email } });
            if (otpInput.current) otpInput.current.value = '';
            navigate('/reset-password', { replace: true, state: { email, resendAt: Date.now() + cooldown } });
        } catch {
            setError('Unable to request a code. Please try again later.');
        } finally {
            setBusy(false);
        }
    }

    async function submit(event) {
        event.preventDefault();
        if (busy) return;
        if (forgot) return sendCode();
        const { email, otp, currentPassword, newPassword, confirmPassword } = Object.fromEntries(new FormData(event.currentTarget));
        if (reset && !/^[0-9]{6}$/.test(otp)) return setError('Enter the 6-digit code.');
        if (newPassword.length < 8 || newPassword.length > 128) return setError('Use 8–128 characters.');
        if (newPassword !== confirmPassword) return setError('Passwords do not match.');

        setError('');
        setBusy(true);
        try {
            const body = reset ? { email: email.trim(), otp, newPassword } : { currentPassword, newPassword };
            await accountRequest(reset ? 'auth/reset-password' : 'auth/change-password', { body });
            // The server expires the HTTP-only session; discard the in-memory account too.
            window.location.replace('/login?password=updated');
        } catch (err) {
            setError(accountMessage(err));
            setBusy(false);
        }
    }

    return (
        <div className="row justify-content-center mt-5">
            <div className="col-md-6 col-lg-5">
                <div className="card p-4 shadow-lg border-secondary">
                    <h1 className="h3 fw-bold text-center mb-3">{titles[mode]}</h1>
                    {forgot && <p>Enter your account email to request a reset code.</p>}
                    {reset && (
                        <p role="status" className="small text-break">
                            {state?.email && <>If a verified account exists for <strong>{state.email}</strong>, check your inbox. <Link to="/forgot-password">Change email</Link><br /></>}
                            Enter the 6-digit code from your email. It expires in 10 minutes.
                        </p>
                    )}
                    {error && <div role="alert" className="alert alert-danger py-2 small">{error}</div>}
                    <form id={`${mode}-password`} name={`${mode}-password`} onSubmit={submit}>
                        <fieldset disabled={busy}>
                            {reset && state?.email ? (
                                <input type="hidden" name="email" ref={emailInput} value={state.email} />
                            ) : mode === 'change' ? (
                                <Field name="currentPassword" label="Current password" autoComplete="current-password" maxLength={128} />
                            ) : (
                                <Field name="email" label="Email" type="email" autoComplete="email" maxLength={254}
                                    ref={emailInput} defaultValue={state?.email || ''} />
                            )}
                            {reset && (
                                <Field name="otp" label="6-digit code" type="text" inputMode="numeric" pattern="[0-9]{6}"
                                    ref={otpInput} autoComplete="one-time-code" maxLength={6} autoFocus={!!state?.email}
                                    onPaste={event => pasteCode(event, code => {
                                        otpInput.current.value = code;
                                        setError('');
                                    }, setError)} />
                            )}
                            {!forgot && (
                                <>
                                    <Field name="newPassword" label="New password (8–128 characters)" autoComplete="new-password" minLength={8} maxLength={128} />
                                    <Field name="confirmPassword" label="Confirm new password" autoComplete="new-password" minLength={8} maxLength={128} />
                                    <p className="small text-secondary">You’ll need to sign in again with your new password.</p>
                                </>
                            )}
                            <button type="submit" className="btn btn-success w-100 py-2">
                                {busy ? 'Please wait…' : forgot ? 'Send reset code' : titles[mode]}
                            </button>
                            {reset && (
                                <button type="button" className="btn btn-link w-100 mt-2" disabled={remaining > 0} onClick={sendCode}>
                                    {remaining ? `Resend code in ${remaining}s` : 'Resend code'}
                                </button>
                            )}
                        </fieldset>
                    </form>
                    <div className="text-center mt-3 small">
                        {forgot && <div className="mb-2"><Link to="/reset-password">Already have a code?</Link></div>}
                        {mode === 'change' ? <Link to="/profile">Back to profile</Link> : <Link to="/login">Back to login</Link>}
                    </div>
                </div>
            </div>
        </div>
    );
}
