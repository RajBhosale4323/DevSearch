import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/useAuth';

export function PageSpinner() {
    return (
        <div className="d-flex justify-content-center align-items-center my-5 py-5">
            <div className="spinner-border text-success" role="status">
                <span className="visually-hidden">Loading...</span>
            </div>
        </div>
    );
}

export default function ProtectedRoute({ children, adminOnly = false }) {
    const { user, isAdmin, loading } = useAuth();

    if (loading) return <PageSpinner />;

    if (!user) {
        return <Navigate to="/login" replace />;
    }

    if (adminOnly && !isAdmin) {
        return <Navigate to="/languages" replace />;
    }

    return children ?? <Outlet />;
}
