import { useState, useRef, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { accountMessage, accountRequest } from '../accountApi';
import { useAuth } from '../context/useAuth';
import LoadingOverlay from '../components/LoadingOverlay';

const OTP_LENGTH = 6;
const RESEND_SECONDS = 30;
const INVALID_OTP_CODES = ['INVALID_OTP', 'EXPIRED_OTP', 'OTP_EXPIRED'];
const emptyOtp = () => Array(OTP_LENGTH).fill('');

export default function VerifyOtp() {
    const [otp, setOtp] = useState(emptyOtp);
    const [error, setError] = useState('');
    const [infoMsg, setInfoMsg] = useState('');
    const [loading, setLoading] = useState(false);
    const [resending, setResending] = useState(false);
    const [countdown, setCountdown] = useState(RESEND_SECONDS);

    const inputRefs = useRef([]);
    const requestLock = useRef(false);
    const focusAfterRequest = useRef(null);

    const { login } = useAuth();
    const navigate = useNavigate();
    const busy = loading || resending;

    // Resend countdown
    useEffect(() => {
        if (countdown <= 0) return;

        const timer = setTimeout(() => setCountdown((prev) => prev - 1), 1000);
        return () => clearTimeout(timer);
    }, [countdown]);

    // Restore focus once the inputs are enabled again
    useEffect(() => {
        if (!busy && focusAfterRequest.current !== null) {
            inputRefs.current[focusAfterRequest.current]?.focus();
            focusAfterRequest.current = null;
        }
    }, [busy]);

    const focusInput = (index) => inputRefs.current[index]?.focus();

    const submitOtp = async (code) => {
        if (requestLock.current) return;

        if (!/^\d{6}$/.test(code)) {
            setError('Please enter all 6 digits.');
            return;
        }

        requestLock.current = true;
        setError('');
        setInfoMsg('');
        setLoading(true);

        try {
            const data = await accountRequest('auth/verify_otp', {
                body: { otp: code },
            });

            login(data.user, false);
            navigate('/languages', { replace: true });
        } catch (err) {
            const errorCode =
                err?.code ?? err?.data?.code ?? err?.response?.data?.code;

            if (INVALID_OTP_CODES.includes(errorCode)) {
                // Wrong or expired code: start again from the first box
                setOtp(emptyOtp());
                focusAfterRequest.current = 0;
            } else {
                // Network or server error: keep the digits
                focusAfterRequest.current = OTP_LENGTH - 1;
            }

            setError(accountMessage(err));
        } finally {
            requestLock.current = false;
            setLoading(false);
        }
    };

    const handleChange = (index, value) => {
        if (requestLock.current || !/^\d*$/.test(value)) return;

        const newOtp = [...otp];
        newOtp[index] = value.slice(-1);
        setOtp(newOtp);

        if (value && index < OTP_LENGTH - 1) focusInput(index + 1);

        const code = newOtp.join('');
        if (code.length === OTP_LENGTH) submitOtp(code);
    };

    const handleKeyDown = (index, e) => {
        if (requestLock.current) return;

        if (e.key === 'Backspace' && !otp[index] && index > 0) {
            focusInput(index - 1);
        }
    };

    const handlePaste = (e) => {
        e.preventDefault();
        if (requestLock.current) return;

        // Drop spaces, dashes and other non-digits
        const digits = e.clipboardData
            .getData('text')
            .replace(/\D/g, '')
            .slice(0, OTP_LENGTH);

        if (!digits) return;

        setOtp(emptyOtp().map((_, i) => digits[i] ?? ''));

        if (digits.length === OTP_LENGTH) {
            submitOtp(digits);
        } else {
            focusInput(digits.length);
        }
    };

    const handleResend = async () => {
        if (countdown > 0 || requestLock.current) return;

        requestLock.current = true;
        setError('');
        setInfoMsg('');
        setResending(true);

        try {
            const data = await accountRequest('auth/resend_otp', { body: {} });

            setInfoMsg(data.message || 'A new code has been sent to your email.');
            setCountdown(RESEND_SECONDS);
            setOtp(emptyOtp());
            focusAfterRequest.current = 0;
        } catch (err) {
            setError(accountMessage(err));

            const firstEmpty = otp.indexOf('');
            focusAfterRequest.current =
                firstEmpty === -1 ? OTP_LENGTH - 1 : firstEmpty;
        } finally {
            requestLock.current = false;
            setResending(false);
        }
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        if (requestLock.current) return;

        const firstEmpty = otp.indexOf('');

        if (firstEmpty !== -1) {
            setError('Please enter all 6 digits.');
            focusInput(firstEmpty);
            return;
        }

        submitOtp(otp.join(''));
    };

    return (
        <>
            <LoadingOverlay
                show={loading}
                message="Verifying code & completing registration..."
            />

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

                        <form onSubmit={handleSubmit} noValidate>
                            <div
                                className="d-flex justify-content-center gap-2 mb-4"
                                onPaste={handlePaste}
                            >
                                {otp.map((digit, index) => (
                                    <input
                                        key={index}
                                        ref={(el) => {
                                            inputRefs.current[index] = el;
                                        }}
                                        type="text"
                                        inputMode="numeric"
                                        pattern="[0-9]*"
                                        maxLength={1}
                                        value={digit}
                                        onChange={(e) => handleChange(index, e.target.value)}
                                        onKeyDown={(e) => handleKeyDown(index, e)}
                                        onFocus={(e) => e.target.select()}
                                        aria-label={`Verification digit ${index + 1}`}
                                        className="form-control text-center fs-3 fw-bold otp-input"
                                        style={{
                                            width: '55px',
                                            height: '60px',
                                            border: '2px solid #1d4ed8',
                                        }}
                                        autoFocus={index === 0}
                                        disabled={busy}
                                    />
                                ))}
                            </div>

                            <button
                                type="submit"
                                className="btn btn-primary w-100 py-2 mb-3"
                                disabled={busy}
                            >
                                {loading ? 'Verifying...' : 'Verify & Join'}
                            </button>

                            <div className="text-center pt-2 border-top border-secondary border-opacity-10">
                                <span className="text-muted small me-2">
                                    Didn't receive the code?
                                </span>

                                {countdown > 0 ? (
                                    <span className="text-secondary small fst-italic">
                                        Resend code in {countdown}s
                                    </span>
                                ) : (
                                    <button
                                        type="button"
                                        className="btn btn-link text-primary p-0 small fw-bold text-decoration-none"
                                        onClick={handleResend}
                                        disabled={busy}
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