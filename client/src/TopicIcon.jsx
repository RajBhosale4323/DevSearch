const icons = import.meta.glob('./icons/*.svg', { eager: true, import: 'default' });
// Keep the expanded icon collection out of the JS bundle. Closed folders don't
// need to download every image in the catalogue.
const starters = import.meta.glob('./icons/starters/*.svg', {
    eager: true, import: 'default', query: '?no-inline',
});

export default function TopicIcon({ id, size = 44 }) {
    const src = icons[`./icons/${id}.svg`] ?? starters[`./icons/starters/${id}.svg`];
    if (src) return <img className="topic-icon" alt="" width={size} height={size} src={src} loading="lazy" />;
    const parts = id.split('-');
    const label = (parts.length > 1 ? parts.map(word => word[0]).join('') : id).slice(0, 2);
    return (
        <svg className="topic-icon" aria-hidden="true" width={size} height={size} viewBox="0 0 44 44">
            <rect x="2" y="2" width="40" height="40" rx="9" fill="#ecf1ff" stroke="var(--ink-blue)" />
            <text x="22" y="28" textAnchor="middle" fontFamily="monospace" fontWeight="bold" fontSize="17"
                fill="var(--ink-blue)">{label.toUpperCase()}</text>
        </svg>
    );
}
