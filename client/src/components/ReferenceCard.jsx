import { memo } from 'react';
import CodeBlock from './CodeBlock';
import { isSourceLink } from '../pages/catalogue';

const tagLimit = 6;
const difficultyColors = { beginner: 'success', intermediate: 'warning', advanced: 'danger' };

function ReferenceCard({ item, saved, toggleSaved, match, activeTag, setActiveTag, expanded, setExpandedTags }) {
    const color = difficultyColors[item.difficulty] || 'danger';
    const source = item.doc_link || item.docs_url;
    const visibleTags = item.tags.slice(0, tagLimit);
    if (item.tags.includes(match) && !visibleTags.includes(match)) {
        visibleTags.unshift(match);
    }
    // Newly revealed buttons follow the disclosure in the tab order.
    const moreTags = item.tags.slice(tagLimit).filter(tag => !visibleTags.includes(tag));
    const tagButton = tag => (
        <button type="button"
            key={tag}
            aria-pressed={activeTag === tag}
            className={`badge tag-pill font-monospace px-2 py-1 ${activeTag === tag ? 'active' : ''}`}
            onClick={() => setActiveTag(activeTag === tag ? '' : tag)}
        >
            #{tag}
        </button>
    );

    return (
        <div
            className="card syntax-card p-4 shadow-sm"
        >
            <div className="reference-heading d-flex justify-content-between align-items-start mb-3">
                <div>
                    <div className="d-flex align-items-center gap-2 mb-1 flex-wrap">
                        <h3 className="h5 fw-bold text-success font-monospace m-0">{item.title}</h3>
                        {item.difficulty && (
                            <span className={`badge bg-${color} bg-opacity-25 text-${color} border border-${color}`}>
                                {item.difficulty}
                            </span>
                        )}
                    </div>
                    {item.matchedTerms && (
                        <p className="small text-secondary mb-2">
                            {item.matchedTerms.length < item.termCount ? 'Partial match' : 'Matched'}: {item.matchedTerms.join(' · ')}
                        </p>
                    )}
                    {item.description && (
                        <p className="text-secondary small m-0">{item.description}</p>
                    )}
                    {item.dialect && <span className="badge bg-info-subtle text-dark mt-2">Dialect: {item.dialect}</span>}
                    {item.record_type && <span className="badge bg-light text-secondary mt-2 ms-1">{item.record_type}</span>}
                    {item.version_notes?.length > 0 && (
                        <div
                            className={`alert ${item.version_notes.some((note) => /deprecated|planned to raise an error/i.test(note)) ? 'alert-warning' : 'alert-info'} py-2 small mt-2 mb-0`}
                            role="note"
                        >
                            <strong>Version note:</strong> {item.version_notes.join(' ')}
                        </div>
                    )}
                </div>
                {isSourceLink(source) && (
                    <a
                        href={source}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`${item.record_type === 'documentation' ? 'Open docs' : 'Optional source'} for ${item.title} (opens in a new tab)`}
                        className="btn btn-outline-secondary btn-sm flex-shrink-0"
                    >
                        {item.record_type === 'documentation' ? 'Open docs ↗' : 'Optional source ↗'}
                    </a>
                )}
            </div>

            <button type="button" className="btn btn-sm btn-outline-success align-self-start mb-3"
                aria-pressed={saved} aria-label={`${saved ? 'Saved' : 'Save'} bookmark: ${item.title}`} onClick={() => toggleSaved(item.id)}>
                {saved ? '★ Saved' : '☆ Save'}
            </button>

            {/* Syntax */}
            {item.syntax && (
                <div className="mb-3">
                    <span className="text-secondary small fw-bold text-uppercase d-block mb-1">
                        Syntax
                    </span>
                    <CodeBlock text={item.syntax} label={`syntax for ${item.title}`} />
                </div>
            )}

            {/* Example & Output */}
            {item.example && (
                <div className="row g-3 mb-3">
                    <div className="col-md-6 d-flex flex-column">
                        <span className="text-secondary small fw-bold text-uppercase d-block mb-1">
                            Example
                        </span>
                        <CodeBlock text={item.example} label={`example for ${item.title}`} example />
                    </div>
                    {item.output && (
                        <div className="col-md-6 d-flex flex-column">
                            <span className="text-secondary small fw-bold text-uppercase d-block mb-1">
                                Output / Returns
                            </span>
                            <div className="output-box flex-grow-1 font-monospace small m-0 d-flex flex-column justify-content-center">
                                <div>
                                    <span className="return-out">Out:</span>{' '}
                                    <span className="text-info">{item.output}</span>
                                </div>
                                {item.returns && (
                                    <div className="mt-1">
                                        <span className="return-out">Returns:</span>{' '}
                                        <span className="text-warning">{item.returns}</span>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            )}

            {item.practice_prompt && (
                <p className="small text-secondary mb-2"><strong>Try it:</strong> {item.practice_prompt}</p>
            )}

            {/* Tags */}
            {item.tags && item.tags.length > 0 && (
                <div className="d-flex flex-wrap gap-1 pt-2 border-top border-secondary border-opacity-10 align-items-center">
                    <span className="small text-muted me-1 font-monospace" style={{ fontSize: '0.75rem' }}>
                        Tags:
                    </span>
                    {visibleTags.map(tagButton)}
                    {moreTags.length > 0 && (
                        <button type="button" className="btn btn-link btn-sm p-1" aria-expanded={expanded}
                            onClick={() => setExpandedTags(expanded ? null : item.id)}>
                            {expanded ? 'Fewer tags' : `All ${item.tags.length} tags`}
                        </button>
                    )}
                    {expanded && moreTags.map(tagButton)}
                </div>
            )}
        </div>
    );
}

export default memo(ReferenceCard);
