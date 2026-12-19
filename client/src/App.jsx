import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import ProtectedRoute, { PageSpinner } from './components/ProtectedRoute';

import Login from './pages/Login';
import NotFound from './pages/NotFound';

const Register = lazy(() => import('./pages/Register'));
const VerifyOtp = lazy(() => import('./pages/VerifyOtp'));
const Languages = lazy(() => import('./pages/Languages'));
const LanguageSearch = lazy(() => import('./pages/LanguageSearch'));
const Profile = lazy(() => import('./pages/Profile'));
const Settings = lazy(() => import('./pages/Settings'));
const Study = lazy(() => import('./pages/Study'));
const MLTools = lazy(() => import('./pages/MLTools'));

export default function App() {
    return (
        <AuthProvider>
            <BrowserRouter>
                <div className="d-flex flex-column min-vh-100">
                    <Navbar />
                    <main className="container my-4 flex-grow-1" style={{ maxWidth: '1080px' }}>
                        <Suspense fallback={<PageSpinner />}>
                            <Routes>
                                <Route path="/login" element={<Login />} />
                                <Route path="/register" element={<Register />} />
                                <Route path="/verify_otp" element={<VerifyOtp />} />
                                <Route element={<ProtectedRoute />}>
                                    <Route path="/" element={<Navigate to="/languages" replace />} />
                                    <Route path="/languages" element={<Languages />} />
                                    <Route path="/profile" element={<Profile />} />
                                    <Route path="/settings" element={<Settings />} />
                                    <Route path="/study" element={<Study />} />
                                    <Route path="/tools" element={<MLTools />} />
                                    <Route path="/:language" element={<LanguageSearch />} />
                                </Route>
                                <Route path="*" element={<NotFound />} />
                            </Routes>
                        </Suspense>
                    </main>
                    <Footer />
                </div>
            </BrowserRouter>
        </AuthProvider>
    );
}
