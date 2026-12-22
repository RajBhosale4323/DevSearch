const cards = Array.from({ length: 12 }, (_, i) => i);

export default function PageSkeleton({ variant = 'page', message = 'Loading page…' }) {
    const grid = variant === 'topics';
    return (
        <div className="desk page-skeleton" role="status">
            <span className="visually-hidden">{message}</span>
            <div aria-hidden="true">
                <div className="skeleton-bar skeleton-title" />
                <div className="skeleton-bar skeleton-field" />
                <div className={grid ? 'topic-grid' : 'd-grid gap-3'}>
                    {cards.slice(0, grid ? cards.length : 3).map(id => (
                        <div key={id} className="skeleton-card">
                            {grid && <div className="skeleton-bar skeleton-icon" />}
                            <div className="flex-grow-1">
                                <div className="skeleton-bar w-50 mb-2" />
                                <div className="skeleton-bar w-75" />
                                {variant === 'reference' && <div className="skeleton-bar skeleton-field mb-0" />}
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}
