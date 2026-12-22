import { useState } from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/useAuth';

export default function Navbar() {
    const { user, logout } = useAuth();
    const navigate = useNavigate();

    const [loggingOut, setLoggingOut] = useState(false);
    const [logoutFailed, setLogoutFailed] = useState(false);

    function skipNavigation() {
        const main = document.querySelector('main');
        if (!main) return;
        main.tabIndex = -1;
        main.focus();
        main.scrollIntoView({ block: 'start' });
    }

    async function handleLogout() {
        setLoggingOut(true);
        setLogoutFailed(false);
        try {
            await logout();
            navigate('/login', { replace: true });
        } catch {
            // Don't claim a successful logout while the server cookie is still valid.
            setLogoutFailed(true);
        } finally {
            setLoggingOut(false);
        }
    }

    return (
        <nav className="book-nav" aria-label="Main">
            <button type="button" className="skip-nav visually-hidden-focusable" onClick={skipNavigation}>
                Skip to main content
            </button>
            <Link className="book-mark" to="/"><span aria-hidden="true">&lt;/&gt;</span> DevSearch</Link>
            {user ? <>
                <NavLink to="/languages">Topics</NavLink>
                <NavLink to="/developer-tools">Dev tools</NavLink>
                <NavLink to="/tools">AI/ML tools</NavLink>
                <NavLink to="/settings">Settings</NavLink>
                <NavLink className="profile-link" to="/profile">{user}</NavLink>
                <button onClick={handleLogout} disabled={loggingOut}>Log out</button>
                {logoutFailed && <span role="alert">Still signed in. Try logging out again.</span>}
            </> : <><NavLink to="/login">Login</NavLink><NavLink to="/register">Register</NavLink></>}
        </nav>
    );
}
