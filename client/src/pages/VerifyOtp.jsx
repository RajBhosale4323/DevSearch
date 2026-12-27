import { accountMessage, accountRequest } from '../accountApi';
import { useState, useRef, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import LoadingOverlay from '../components/LoadingOverlay';
import { pasteCode, readCode } from './otpInput';

export default function VerifyOtp() {
    const [otp, setOtp] = useState('');
    const [error, setError] = useState('');
    const [infoMsg, setInfoMsg] = useState('');
    const [loading, setLoading] = useState(false);
    const [resending, setResending] = useState(false);
    const [countdown, setCountdown] = useState(30);

    const codeInput = useRef(null);
    const { login } = useAuth();
    const navigate = useNavigate();

    // Timer countdown for resending OTP
    useEffect(() => {
        let timer;
        if (countdown > 0) {
            timer = setTimeout(() => setCountdown(countdown - 1), 1000);
        }
        return () => clearTimeout(timer);
    }, [countdown]);

    const submitOtp = async (codeToSubmit) => {
        if (loading || resending) return;
        setError('');
        setInfoMsg('');
        setLoading(true);
        try {
            const data = await accountRequest('auth/verify_otp', { body: { otp: codeToSubmit } });
            login(data.user, false);
            navigate('/languages');
        } catch (error) {
            setOtp('');
            setError(accountMessage(error));
            codeInput.current?.focus();
        } finally {
            setLoading(false);
        }
    };

    const handleResend = async () => {
        if (countdown > 0 || resending || loading) return;

        setError('');
        setInfoMsg('');
        setResending(true);

        try {
            const data = await accountRequest('auth/resend_otp', { body: {} });
            setInfoMsg(data.message || 'A new code has been sent to your email.');
            setCountdown(30);
            setOtp('');
            codeInput.current?.focus();
        } catch (error) {
            setError(accountMessage(error));
        } finally {
            setResending(false);
        }
    };

    function updateCode(value) {
        const code = readCode(value);
        if (code === null) return setError('Enter only the 6 digits from your email.');
        setError('');
        setOtp(code);
        if (code.length === 6) submitOtp(code);
    }

    function handleSubmit(event) {
        event.preventDefault();
        if (otp.length !== 6) return setError('Please enter all 6 digits.');
        submitOtp(otp);
    }

    return (
        <>
            <LoadingOverlay show={loading} message="Verifying code & completing registration..." />
            <div className="row justify-content-center mt-5">
                <div className="col-md-8 col-lg-6">
                    <div className="card p-4 shadow-lg border-primary">
                        <div className="d-flex justify-content-between align-items-center mb-3">
                            <Link to="/register" className="btn btn-outline-secondary btn-sm">
                                &larr; Back to Register
                            </Link>
                            <span className="badge bg-primary bg-opacity-10 text-primary border border-primary border-opacity-25 px-2 py-1">
                                Step 2 of 2
                            </span>
                        </div>

                        <div className="text-center mb-4">
                            <h1 className="h3 fw-bold text-dark">Verify Email</h1>
                            <p className="text-secondary small">
                                Enter the 6-digit verification code sent to your email.
                            </p>
                        </div>

                        {error && (
                            <div className="alert alert-danger py-2 small" role="alert">
                                {error}
                            </div>
                        )}

                        {infoMsg && (
                            <div className="alert alert-success py-2 small" role="alert">
                                {infoMsg}
                            </div>
                        )}

                        <form onSubmit={handleSubmit}>
                            <label htmlFor="registration-otp" className="form-label">Verification code</label>
                            <input id="registration-otp" name="otp" ref={codeInput} type="text"
                                autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}"
                                maxLength={6} value={otp} readOnly={loading || resending}
                                onChange={event => updateCode(event.target.value)}
                                onPaste={event => pasteCode(event, updateCode, setError)}
                                className="form-control text-center fs-3 fw-bold mb-2"
                                style={{ letterSpacing: '0.28em', fontVariantNumeric: 'tabular-nums' }}
                                aria-describedby="otp-hint" autoFocus required />
                            <p className="form-text mb-4" id="otp-hint">Paste all 6 digits at once. The code verifies automatically.</p>

                            <button
                                type="submit"
                                className="btn btn-primary w-100 py-2 mb-3"
                                disabled={loading || resending}
                            >
                                {loading ? 'Verifying...' : 'Verify & Join'}
                            </button>

                            <div className="text-center pt-2 border-top border-secondary border-opacity-10">
                                <span className="text-muted small me-2">Didn't receive the code?</span>
                                {countdown > 0 ? (
                                    <span className="text-secondary small fst-italic">
                                        Resend code in {countdown}s
                                    </span>
                                ) : (
                                    <button
                                        type="button"
                                        className="btn btn-link text-primary p-0 small fw-bold text-decoration-none"
                                        onClick={handleResend}
                                        disabled={resending || loading}
                                    >
                                        {resending ? 'Sending...' : 'Resend Code'}
                                    </button>
                                )}
                            </div>
                        </form>
                    </div>
                </div>
            </div>
        </>
    );
}
