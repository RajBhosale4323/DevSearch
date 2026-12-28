import { accountMessage, accountRequest } from '../accountApi';
import { useState } from 'react';
import { Link, useNavigate, Navigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import LoadingOverlay from '../components/LoadingOverlay';

export default function Login() {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const { user, login } = useAuth();
    const navigate = useNavigate();
    const [params] = useSearchParams();

    if (user) {
        return <Navigate to="/languages" replace />;
    }

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');

        if (!username.trim()) {
            setPassword('');
            setError('Please provide username.');
            return;
        }
        if (!password) {
            setPassword('');
            setError('Please provide password.');
            return;
        }

        setLoading(true);
        try {
            const data = await accountRequest('auth/login', { body: { username, password } });
            login(data.user, data.isAdmin);
            navigate('/languages');
        } catch (error) {
            setPassword('');
            setError(accountMessage(error));
        } finally {
            setLoading(false);
        }
    };

    return (
        <>
            <LoadingOverlay show={loading} message="Logging in to DevSearch..." />
            <div className="row justify-content-center mt-5">
                <div className="col-md-6 col-lg-5">
                    <div className="card p-4 shadow-lg border-secondary">
                        <div className="text-center mb-4">
                            <h1 className="h3 fw-bold text-dark">Welcome to DevSearch</h1>
                            <p className="text-secondary small">Enter your credentials to start your session</p>
                        </div>

                        {params.get('password') === 'updated' && !error && (
                            <div role="status" className="alert alert-success py-2 small">
                                Password updated. Sign in with your new password.
                            </div>
                        )}
                        {error && (
                            <div className="alert alert-danger py-2 small" role="alert">
                                {error}
                            </div>
                        )}

                        <form id="sign-in" name="sign-in" onSubmit={handleSubmit}>
                            <div className="mb-3">
                                <label htmlFor="login-username" className="form-label text-muted small text-uppercase fw-bold">Username or Email</label>
                                <input
                                    type="text"
                                    id="login-username"
                                    name="username"
                                    maxLength={254}
                                    value={username}
                                    onChange={(e) => setUsername(e.target.value)}
                                    required
                                    placeholder="Enter your username or email"
                                    className="form-control py-2"
                                    autoFocus
                                    autoComplete="username"
                                />
                            </div>
                            <div className="mb-3">
                                <label htmlFor="login-password" className="form-label text-muted small text-uppercase fw-bold">Password</label>
                                <input
                                    type="password"
                                    id="login-password"
                                    name="password"
                                    maxLength={128}
                                    autoComplete="current-password"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    required
                                    placeholder="••••••••"
                                    className="form-control py-2"
                                />
                            </div>
                            <div className="text-end mb-3">
                                <Link to="/forgot-password" className="text-success small fw-bold">Forgot password?</Link>
                            </div>
                            <button
                                type="submit"
                                className="btn btn-success w-100 py-2 mb-3"
                                disabled={loading}
                            >
                                {loading ? 'Logging in...' : 'Login →'}
                            </button>
                            <div className="text-center">
                                <span className="text-muted small">Don't have an account? </span>
                                <Link to="/register" className="text-success text-decoration-none small fw-bold">
                                    Register here
                                </Link>
                            </div>
                        </form>
                    </div>
                </div>
            </div>
        </>
    );
}
