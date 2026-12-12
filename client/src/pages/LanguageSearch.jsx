import React, { useState, useEffect, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useAuth } from '../context/useAuth';

// In-memory cache survives SPA navigation; index version invalidates stale entries.
const syntaxMemoryCache = new Map();

export default function LanguageSearch() {
    const { language } = useParams();
    const { setCurrentLanguage } = useAuth();

    const langKey = (language || '').toLowerCase();
    const [loadedRecord, setLoadedRecord] = useState(null);
    const [loadState, setLoadState] = useState({ language: null, loading: false, error: '' });
    let cachedRecord = syntaxMemoryCache.get(langKey);
    if (!cachedRecord) {
        try {
            cachedRecord = JSON.parse(localStorage.getItem(`syntax_cache_${langKey}`) || 'null');
            if (cachedRecord?.payload) syntaxMemoryCache.set(langKey, cachedRecord);
        } catch {
            cachedRecord = null;
        }
    }
    const record = loadedRecord?.language === language ? loadedRecord.record : cachedRecord;
    const langName = record?.payload?.langName || '';
    const entries = record?.payload?.entries || [];
    const languageMeta = record?.payload?.languageMeta || null;
    const loading = !record && !(loadState.language === language && loadState.error);
    const error = loadState.language === language ? loadState.error : '';

    const [searchQuery, setSearchQuery] = useState('');
    const [difficulty, setDifficulty] = useState('all');
    const [activeTag, setActiveTag] = useState('');
    const [copiedMap, setCopiedMap] = useState({});

    const searchInputRef = useRef(null);

    useEffect(() => {
        let isMounted = true;
        if (language) setCurrentLanguage(language);

        const loadReference = (version) => {
            fetch(`/data/languages/${encodeURIComponent(langKey)}.json`)
                .then((res) => {
                    if (res.status === 404) throw new Error(`Language '${language}' not found.`);
                    if (!res.ok) throw new Error('Failed to load the static language reference.');
                    return res.json();
                })
                .then((data) => {
                    if (!data.language || !Array.isArray(data.results)) throw new Error('The static language reference has an invalid format.');
                    const record = { payload: { langName: data.language.name, entries: data.results, languageMeta: data.language }, cachedAt: Date.now(), version };
                    syntaxMemoryCache.set(langKey, record);
                    try { localStorage.setItem(`syntax_cache_${langKey}`, JSON.stringify(record)); } catch {}
                    if (isMounted) {
                        setLoadedRecord({ language, record });
                        setLoadState({ language, loading: false, error: '' });
                    }
                })
                .catch((err) => { if (isMounted) setLoadState({ language, loading: false, error: err.message || 'Failed to load syntax references.' }); });
        };

        const cached = syntaxMemoryCache.get(langKey) || (() => {
            try {
                const stored = localStorage.getItem(`syntax_cache_${langKey}`);
                return stored ? JSON.parse(stored) : null;
            } catch {
                return null;
            }
        })();
        if (cached?.payload) {
            syntaxMemoryCache.set(langKey, cached);
            fetch('/data/index.json').then((res) => res.ok ? res.json() : null).then((index) => {
                const current = index?.version;
                if (isMounted && current && cached.version !== current) loadReference(current);
            }).catch(() => {});
            return () => { isMounted = false; };
        }
        if (cached) syntaxMemoryCache.delete(langKey);

        fetch('/data/index.json')
            .then((res) => res.ok ? res.json() : null)
            .then((index) => loadReference(index?.version))
            .catch((err) => {
                if (isMounted) setLoadState({ language, loading: false, error: err.message || 'Failed to load syntax references.' });
            });

        return () => { isMounted = false; };
    }, [language, langKey, setCurrentLanguage]);

    // Keyboard shortcuts: / or Ctrl+K to focus search input, Escape to clear
    useEffect(() => {
        const handleKeyDown = (e) => {
            if ((e.key === '/' || (e.ctrlKey && e.key === 'k')) && document.activeElement !== searchInputRef.current) {
                e.preventDefault();
                searchInputRef.current?.focus();
            } else if (e.key === 'Escape' && document.activeElement === searchInputRef.current) {
                setSearchQuery('');
                searchInputRef.current?.blur();
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, []);

    const handleCopy = (id, text) => {
        navigator.clipboard.writeText(text).then(() => {
            setCopiedMap((prev) => ({ ...prev, [id]: true }));
            setTimeout(() => {
                setCopiedMap((prev) => ({ ...prev, [id]: false }));
            }, 2000);
        }).catch((err) => {
            console.error('Copy failed:', err);
        });
    };

    const resetAllFilters = () => {
        setSearchQuery('');
        setDifficulty('all');
        setActiveTag('');
        searchInputRef.current?.focus();
    };

    // Filter logic
    const q = searchQuery.trim().toLowerCase();
    const searchScore = (item) => {
        if (!q) return 0;
        const title = (item.title || '').toLowerCase();
        const tags = (item.tags || []).map((tag) => tag.toLowerCase());
        const text = (item.search_text || '').toLowerCase();
        return q.split(/\s+/).filter(Boolean).reduce((score, token) => score
            + (title === token ? 20 : title.startsWith(token) ? 10 : title.includes(token) ? 5 : 0)
            + (tags.includes(token) ? 12 : tags.some((tag) => tag.includes(token)) ? 4 : 0)
            + (text.includes(token) ? 1 : 0), 0);
    };
    const filteredEntries = entries.filter((item) => {
        // Difficulty filter
        if (difficulty !== 'all') {
            if ((item.difficulty || '').toLowerCase() !== difficulty.toLowerCase()) {
                return false;
            }
        }

        // Tag filter
        if (activeTag) {
            const itemTags = (item.tags || []).map((t) => t.toLowerCase());
            if (!itemTags.includes(activeTag.toLowerCase())) {
                return false;
            }
        }

        // Query filter
        if (q) {
            const inTitle = (item.title || '').toLowerCase().includes(q);
            const inSyntax = (item.syntax || '').toLowerCase().includes(q);
            const inDesc = (item.description || '').toLowerCase().includes(q);
            const inExample = (item.example || '').toLowerCase().includes(q);
            const inTags = (item.tags || []).some((t) => t.toLowerCase().includes(q));

            const searchable = item.search_text || `${item.title || ''} ${item.syntax || ''} ${item.description || ''} ${item.example || ''} ${(item.tags || []).join(' ')}`.toLowerCase();
            const tokens = q.split(/\s+/).filter(Boolean);
            const allTokensMatch = tokens.length > 0 && tokens.every((token) => searchable.includes(token));

            if (!inTitle && !inSyntax && !inDesc && !inExample && !inTags && !allTokensMatch) {
                return false;
            }
        }

        return true;
    }).sort((a, b) => searchScore(b) - searchScore(a));

    if (loading) {
        return (
            <div className="text-center my-5 py-5">
                <div className="spinner-border text-success" role="status">
                    <span className="visually-hidden">Loading syntax references...</span>
                </div>
                <p className="text-secondary mt-3">Loading {language} documentation...</p>
            </div>
        );
    }

    if (error) {
        return (
            <div className="row justify-content-center my-5">
                <div className="col-md-7 text-center">
                    <div className="card p-5 shadow-sm">
                        <span className="display-1 text-danger mb-3 d-block">404</span>
                        <h1 className="h3 fw-bold text-dark mb-2">Language Not Found</h1>
                        <p className="text-secondary mb-4">{error}</p>
                        <div>
                            <Link to="/languages" className="btn btn-success px-4 py-2">
                                &larr; Return to Languages
                            </Link>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="d-flex flex-column gap-4 my-2">
            {/* Header */}
            <div className="text-center">
                <h1 className="h3 fw-bold text-dark mb-1">
                    🔍 {langName} Syntax & Reference
                </h1>
                <p className="text-secondary small mb-3">
                    Instant search across syntax, descriptions, live examples, returns, and tags
                </p>
            </div>
            {languageMeta?.coverage_status !== 'complete' && (
                <div className="alert alert-warning py-2 small mb-0" role="status">
                    Coverage is partial; this is not a complete language/API specification.{' '}
                    {languageMeta?.docs_url && <a href={languageMeta.docs_url} target="_blank" rel="noopener noreferrer">Check the official reference</a>}.
                </div>
            )}

            {/* Search Form */}
            <div className="row justify-content-center">
                <div className="col-lg-10">
                    <div id="search-form" className="row g-2 align-items-center">
                        <div className="col-12 position-relative">
                            <div className="input-group shadow-sm">
                                <span className="input-group-text bg-white border-end-0 text-muted">⚡</span>
                                <input
                                    ref={searchInputRef}
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder="Search syntax, functions, methods, tags (e.g. print, filter, SELECT)..."
                                    autoComplete="off"
                                    className="form-control border-start-0 py-2"
                                />
                                {searchQuery && (
                                    <button
                                        type="button"
                                        className="btn btn-outline-secondary border-start-0 bg-white"
                                        onClick={() => {
                                            setSearchQuery('');
                                            searchInputRef.current?.focus();
                                        }}
                                        title="Clear search"
                                    >
                                        ✕
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Dynamic Difficulty Filter Pills */}
                    <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mt-3 pt-2 border-top border-secondary border-opacity-10">
                        <div className="d-flex flex-wrap align-items-center gap-1" id="difficulty-filters">
                            <span className="small text-secondary me-1 fw-bold">Difficulty:</span>
                            <button
                                type="button"
                                className={`btn btn-sm diff-btn ${difficulty === 'all' ? 'btn-dark active' : 'btn-outline-dark'}`}
                                onClick={() => setDifficulty('all')}
                            >
                                All
                            </button>
                            <button
                                type="button"
                                className={`btn btn-sm diff-btn ${difficulty === 'beginner' ? 'btn-success active text-white' : 'btn-outline-success'}`}
                                onClick={() => setDifficulty('beginner')}
                            >
                                Beginner
                            </button>
                            <button
                                type="button"
                                className={`btn btn-sm diff-btn ${difficulty === 'intermediate' ? 'btn-warning active text-dark' : 'btn-outline-warning'}`}
                                onClick={() => setDifficulty('intermediate')}
                            >
                                Intermediate
                            </button>
                            <button
                                type="button"
                                className={`btn btn-sm diff-btn ${difficulty === 'advanced' ? 'btn-danger active text-white' : 'btn-outline-danger'}`}
                                onClick={() => setDifficulty('advanced')}
                            >
                                Advanced
                            </button>
                        </div>
                        <div className="small text-secondary">
                            <span>
                                Showing <strong className="text-dark">{filteredEntries.length}</strong> of {entries.length} entries
                            </span>
                        </div>
                    </div>

                    {/* Active Tag Badge Filter */}
                    {activeTag && (
                        <div className="mt-2">
                            <span className="small text-muted me-1">Filtered by tag:</span>
                            <span className="badge bg-primary text-white font-monospace px-2 py-1">
                                #{activeTag}
                                <span
                                    role="button"
                                    className="text-white text-decoration-none ms-1 fw-bold"
                                    onClick={() => setActiveTag('')}
                                    style={{ cursor: 'pointer' }}
                                    title="Remove tag filter"
                                >
                                    &times;
                                </span>
                            </span>
                        </div>
                    )}
                </div>
            </div>

            {/* Search Results / Cheatsheet Cards */}
            <div className="d-flex flex-column gap-4" id="cards-container">
                {filteredEntries.map((item, index) => {
                    const syntaxCopyKey = `syntax-${item.id}`;
                    const exampleCopyKey = `example-${item.id}`;

                    return (
                        <div
                            key={item.id}
                            className="card syntax-card p-4 shadow-sm"
                            style={{ animationDelay: `${Math.min(index * 25, 200)}ms` }}
                        >
                            <div className="d-flex justify-content-between align-items-start mb-3">
                                <div>
                                    <div className="d-flex align-items-center gap-2 mb-1 flex-wrap">
                                        <h3 className="h5 fw-bold text-success font-monospace m-0">{item.title}</h3>
                                        {item.difficulty && (
                                            <span
                                                className={`badge ${
                                                    item.difficulty === 'beginner'
                                                        ? 'bg-success bg-opacity-25 text-success border border-success'
                                                        : item.difficulty === 'intermediate'
                                                        ? 'bg-warning bg-opacity-25 text-warning border border-warning'
                                                        : 'bg-danger bg-opacity-25 text-danger border border-danger'
                                                }`}
                                            >
                                                {item.difficulty}
                                            </span>
                                        )}
                                    </div>
                                    {item.description && (
                                        <p className="text-secondary small m-0">{item.description}</p>
                                    )}
                                </div>
                                {item.doc_link && (
                                    <a
                                        href={item.doc_link}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="btn btn-outline-secondary btn-sm shrink-0"
                                    >
                                        Docs ↗
                                    </a>
                                )}
                            </div>

                            {/* Syntax */}
                            {item.syntax && (
                                <div className="mb-3">
                                    <span className="text-secondary small fw-bold text-uppercase d-block mb-1">
                                        Syntax
                                    </span>
                                    <div className="code-block-wrapper">
                                        <button
                                            type="button"
                                            className={`copy-code-btn ${copiedMap[syntaxCopyKey] ? 'copied' : ''}`}
                                            onClick={() => handleCopy(syntaxCopyKey, item.syntax)}
                                        >
                                            {copiedMap[syntaxCopyKey] ? '✓ Copied!' : '📋 Copy'}
                                        </button>
                                        <pre className="m-0">
                                            <code>{item.syntax}</code>
                                        </pre>
                                    </div>
                                </div>
                            )}

                            {/* Example & Output */}
                            {item.example && (
                                <div className="row g-3 mb-3">
                                    <div className="col-md-6">
                                        <span className="text-secondary small fw-bold text-uppercase d-block mb-1">
                                            Example
                                        </span>
                                        <div className="code-block-wrapper h-100">
                                            <button
                                                type="button"
                                                className={`copy-code-btn ${copiedMap[exampleCopyKey] ? 'copied' : ''}`}
                                                onClick={() => handleCopy(exampleCopyKey, item.example)}
                                            >
                                                {copiedMap[exampleCopyKey] ? '✓ Copied!' : '📋 Copy'}
                                            </button>
                                            <pre className="m-0 h-100">
                                                <code>{item.example}</code>
                                            </pre>
                                        </div>
                                    </div>
                                    {item.output && (
                                        <div className="col-md-6">
                                            <span className="text-secondary small fw-bold text-uppercase d-block mb-1">
                                                Output / Returns
                                            </span>
                                            <div className="output-box h-100 font-monospace small m-0 d-flex flex-column justify-content-center">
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

                            {/* Tags */}
                            {item.tags && item.tags.length > 0 && (
                                <div className="d-flex flex-wrap gap-1 pt-2 border-top border-secondary border-opacity-10 align-items-center">
                                    <span className="small text-muted me-1 font-monospace" style={{ fontSize: '0.75rem' }}>
                                        Tags:
                                    </span>
                                    {item.tags.map((tag, idx) => (
                                        <span
                                            key={idx}
                                            role="button"
                                            className={`badge tag-pill font-monospace px-2 py-1 ${activeTag.toLowerCase() === tag.toLowerCase() ? 'active' : ''}`}
                                            onClick={() => setActiveTag(tag.toLowerCase())}
                                        >
                                            #{tag}
                                        </span>
                                    ))}
                                </div>
                            )}
                        </div>
                    );
                })}

                {entries.length === 0 ? (
                    <div className="card p-5 text-center shadow-sm">
                        <p className="h5 text-dark mb-2">Reference data is not populated yet</p>
                        <p className="text-secondary small mb-3">
                            This dataset does not yet contain verified syntax entries for {langName}; it is not an exhaustive reference.
                        </p>
                        {languageMeta?.scope_note && <p className="text-secondary small">{languageMeta.scope_note}</p>}
                        {languageMeta?.docs_url && (
                            <a href={languageMeta.docs_url} target="_blank" rel="noopener noreferrer" className="btn btn-outline-success btn-sm align-self-center">
                                Open official documentation ↗
                            </a>
                        )}
                    </div>
                ) : filteredEntries.length === 0 ? (
                    <div className="card p-5 text-center shadow-sm">
                        <p className="h5 text-dark mb-2">No matching syntax entries</p>
                        <p className="text-secondary small mb-3">
                            Try adjusting your search terms or resetting the difficulty/tag filters.
                        </p>
                        <div>
                            <button
                                type="button"
                                className="btn btn-outline-success btn-sm px-3"
                                onClick={resetAllFilters}
                            >
                                Reset All Filters
                            </button>
                        </div>
                    </div>
                ) : null}
            </div>
        </div>
    );
}
