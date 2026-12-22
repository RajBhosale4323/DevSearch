import { Link } from 'react-router-dom';
import PageSkeleton from '../components/PageSkeleton';
import { accountRequest, accountMessage } from '../accountApi';
import { useEffect, useState } from 'react';
import { useAuth } from '../context/useAuth';

export default function Profile() {
    const { user } = useAuth();
    const [profile, setProfile] = useState(null);
    const [loading, setLoading] = useState(true);

    const [error, setError] = useState('');
    useEffect(() => {
        const controller = new AbortController();
        const { signal } = controller;
        accountRequest('user/profile', { signal })
            .then(data => { if (!signal.aborted) setProfile(data); })
            .catch(error => { if (!signal.aborted) setError(accountMessage(error)); })
            .finally(() => { if (!signal.aborted) setLoading(false); });
        return () => controller.abort();
    }, []);

    if (loading) return <PageSkeleton message="Loading profile…" />;

    return (
        <div className="row justify-content-center my-5">
            <div className="col-md-6">
                <div className="card p-4 shadow-sm">
                    <h1 className="h3 fw-bold mb-4 text-dark">Your Profile</h1>
                    <div className="mb-3">
                        <span className="text-secondary small text-uppercase fw-bold d-block">Username</span>
                        <span className="fs-5">{profile?.username || user}</span>
                    </div>
                    {error && <p role="alert">{error}</p>}
                    {profile?.email && (
                        <div className="mb-3">
                            <span className="text-secondary small text-uppercase fw-bold d-block">Email</span>
                            <span className="fs-6">{profile.email}</span>
                        </div>
                    )}
                    <Link to="/change-password" className="btn btn-outline-secondary align-self-start">
                        Change password
                    </Link>
                </div>
            </div>
        </div>
    );
}
