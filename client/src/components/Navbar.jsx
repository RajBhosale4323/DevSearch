import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/useAuth';

export default function Navbar() {
    const { user, currentLanguage, logout } = useAuth();
    const navigate = useNavigate();

    const handleLogout = async (e) => {
        e.preventDefault();
        await logout();
        navigate('/login');
    };

    return (
        <nav className="navbar navbar-expand-lg navbar-dark px-4 py-3 shadow-sm">
            <div className="container-fluid">
                <Link className="navbar-brand fw-bold text-success" to="/">
                    ⚡ DevSearch
                </Link>
                <div className="d-flex flex-wrap align-items-center gap-2">
                    {user ? (
                        <>
                            <Link to="/profile" className="text-decoration-none text-white-50 small">
                                👤 <strong className="text-white">{user}</strong>
                            </Link>

                            <Link to="/settings" className="btn btn-outline-light btn-sm" aria-label="Settings">Settings</Link>

                            <Link to="/languages" className="btn btn-outline-light btn-sm">Topics</Link>
                            <Link to="/tools" className="btn btn-outline-success btn-sm">AI/ML tools</Link>

                            {currentLanguage && (
                                <>
                                    <Link
                                        to={`/${currentLanguage}`}
                                        className="badge bg-success bg-opacity-25 text-success border border-success text-decoration-none p-2"
                                    >
                                        Topic: {currentLanguage.charAt(0).toUpperCase() + currentLanguage.slice(1)}
                                    </Link>
                                    <Link to="/languages" className="small text-info text-decoration-underline">
                                        Change
                                    </Link>
                                </>
                            )}

                            <button onClick={handleLogout} className="btn btn-outline-danger btn-sm">
                                Logout
                            </button>
                        </>
                    ) : (
                        <>
                            <Link to="/login" className="btn btn-outline-success btn-sm">
                                Login
                            </Link>
                            <Link to="/register" className="btn btn-success btn-sm">
                                Register
                            </Link>
                        </>
                    )}
                </div>
            </div>
        </nav>
    );
}