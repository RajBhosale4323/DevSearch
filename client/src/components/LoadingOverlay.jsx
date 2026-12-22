import { createPortal } from 'react-dom';

export default function LoadingOverlay({ show, message = 'Loading…' }) {
    if (!show) return null;

    // Keep the fixed sheet outside route animations and card stacking contexts.
    return createPortal(
        <div id="loading-overlay" role="status">
            <div className="loading-note">
                {message}
                <div className="skeleton-bar mt-3" aria-hidden="true" />
            </div>
        </div>,
        document.body,
    );
}
