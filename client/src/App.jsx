import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import PageSkeleton from './components/PageSkeleton';
import { useAuth } from './context/useAuth';
import ProtectedRoute from './components/ProtectedRoute';

import Login from './pages/Login';
import NotFound from './pages/NotFound';

const Password = lazy(() => import('./pages/Password'));
const Register = lazy(() => import('./pages/Register'));
const VerifyOtp = lazy(() => import('./pages/VerifyOtp'));
const Languages = lazy(() => import('./pages/Languages'));
const LanguageSearch = lazy(() => import('./pages/LanguageSearch'));
const Profile = lazy(() => import('./pages/Profile'));
const Settings = lazy(() => import('./pages/Settings'));
const Study = lazy(() => import('./pages/Study'));
const DeveloperTools = lazy(() => import('./pages/DeveloperTools'));
const MLTools = lazy(() => import('./pages/MLTools'));

export default function App() {
    return (
        <AuthProvider>
            <BrowserRouter>
                <div className="d-flex flex-column min-vh-100">
                    <Navbar />
                    <main className="container my-4 flex-grow-1" style={{ maxWidth: '1080px' }}>
                        <PageRoutes />
                    </main>
                    <Footer />
                </div>
            </BrowserRouter>
        </AuthProvider>
    );
}

function PageRoutes() {
    const { pathname } = useLocation();
    const { loading } = useAuth();
    const page = pathname.split('/')[1].toLowerCase();
    let fallback = <PageSkeleton />;
    if (!page || page === 'languages') fallback = <PageSkeleton variant="topics" message="Loading topics…" />;
    else if (!['login', 'register', 'verify_otp', 'forgot-password', 'reset-password', 'change-password', 'profile', 'settings', 'study', 'tools', 'developer-tools'].includes(page)) {
        fallback = <PageSkeleton variant="reference" message="Loading reference…" />;
    }

    return (
        <Suspense fallback={fallback}>
            <Routes>
                <Route path="/login" element={<Login />} />
                <Route path="/forgot-password" element={<Password key="forgot" mode="forgot" />} />
                <Route path="/reset-password" element={<Password key="reset" mode="reset" />} />
                <Route path="/register" element={<Register />} />
                <Route path="/verify_otp" element={<VerifyOtp />} />
                <Route element={loading ? fallback : <ProtectedRoute />}>
                    <Route path="/" element={<Navigate to="/languages" replace />} />
                    <Route path="/languages" element={<Languages />} />
                    <Route path="/change-password" element={<Password key="change" mode="change" />} />
                    <Route path="/profile" element={<Profile />} />
                    <Route path="/settings" element={<Settings />} />
                    <Route path="/study" element={<Study />} />
                    <Route path="/tools" element={<MLTools />} />
                    <Route path="/developer-tools" element={<DeveloperTools />} />
                    <Route path="/:language" element={<LanguageSearch />} />
                </Route>
                <Route path="*" element={<NotFound />} />
            </Routes>
        </Suspense>
    );
}
