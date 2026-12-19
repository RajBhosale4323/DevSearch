import { useCallback, useEffect, useRef, useState } from 'react';
import { accountRequest } from '../accountApi';
import { AuthContext } from './useAuth';

export function AuthProvider({ children }) {
    const [account, setAccount] = useState(null);
    const [currentLanguage, setCurrentLanguage] = useState(null);
    const [loading, setLoading] = useState(true);
    const activeCheck = useRef(null);

    // A slow initial check must not overwrite a more recent login or logout.
    const checkAuth = useCallback(() => {
        activeCheck.current?.abort();
        const controller = new AbortController();
        activeCheck.current = controller;
        const { signal } = controller;
        return accountRequest('auth/me', { signal })
            .catch(() => null)
            .then(data => {
                if (signal.aborted) return;
                const session = data?.authenticated ? data : null;
                setAccount(session);
                setCurrentLanguage(session?.currentLanguage ?? null);
                setLoading(false);
            });
    }, []);

    useEffect(() => {
        checkAuth();
        return () => activeCheck.current?.abort();
    }, [checkAuth]);

    function login(user, isAdmin = false) {
        activeCheck.current?.abort();
        setAccount({ user, isAdmin });
        setLoading(false);
    }

    async function logout() {
        await accountRequest('auth/logout', { body: {} });
        activeCheck.current?.abort();
        setAccount(null);
        setCurrentLanguage(null);
        setLoading(false);
    }

    const user = account?.user ?? null;
    const isAdmin = Boolean(account?.isAdmin);
    return (
        <AuthContext.Provider value={{ user, isAdmin, currentLanguage, setCurrentLanguage, loading, login, logout, checkAuth }}>
            {children}
        </AuthContext.Provider>
    );
}
