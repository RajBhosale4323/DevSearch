import React from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/useAuth';

export default function Navbar() {
    const { user, logout } = useAuth();
    const navigate = useNavigate();

    const handleLogout = async (e) => {
        e.preventDefault();
        await logout();
        navigate('/login');
    };

    return (
        <nav className="book-nav" aria-label="Main">
            <Link className="book-mark" to="/"><span aria-hidden="true">&lt;/&gt;</span> DevSearch</Link>
            {user ? <>
                <NavLink to="/languages">Topics</NavLink>
                <NavLink to="/tools">AI/ML tools</NavLink>
                <NavLink to="/settings">Settings</NavLink>
                <NavLink className="profile-link" to="/profile">{user}</NavLink>
                <button onClick={handleLogout}>Log out</button>
            </> : <><NavLink to="/login">Login</NavLink><NavLink to="/register">Register</NavLink></>}
        </nav>
    );
}
