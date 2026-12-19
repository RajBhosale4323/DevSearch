import React, { useTransition, useMemo, useState, useEffect, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useAuth } from '../context/useAuth';

import { prepare, search } from './referenceSearch';

import { quickAnswer } from './quickAnswer';
import { preferences } from '../preferences';
import TopicIcon from '../TopicIcon';
const EMPTY = [];
const safeLink = url => typeof url === 'string' && url.startsWith('https://');

export default function LanguageSearch() {
    const pageSize = Number(preferences().batch);
    const { language } = useParams();
    const { setCurrentLanguage } = useAuth();

    const langKey = (language || '').toLowerCase();
    const [loadedRecord, setLoadedRecord] = useState(null);
    const [loadState, setLoadState] = useState({ language: null, loading: false, error: '' });
    const record = loadedRecord?.language === language ? loadedRecord.record : null;
    const langName = record?.payload?.langName || '';
    const entries = record?.payload?.entries || EMPTY;
    const languageMeta = record?.payload?.languageMeta || null;
    const loading = !record && !(loadState.language === language && loadState.error);
    const error = loadState.language === language ? loadState.error : '';

    const [searchQuery, setSearchQuery] = useState('');
    const [pending, startTransition] = useTransition();
    const [difficulty, setDifficulty] = useState('all');
    const [expandedTags, setExpandedTags] = useState(null);
    const [tagText, setActiveTag] = useState('');
    const [pythonSyntaxOnly, setPythonSyntaxOnly] = useState(false);
    const [copiedMap, setCopiedMap] = useState({});

    const searchInputRef = useRef(null);
    function updateField(text) {
        if (searchInputRef.current) searchInputRef.current.value = text;
        setSearchQuery(text);
    }

    useEffect(() => {
        const controller = new AbortController();
        const { signal } = controller;
        async function load() {
            const indexResponse = await fetch('/data/index.json', { signal });
            if (!indexResponse.ok) throw new Error('Could not load topic index.');
            const index = await indexResponse.json();
            const meta = index.languages.find(row => row.id === langKey);
            if (!meta) throw new Error('Topic not found.');
            const response = await fetch(`/data/languages/${encodeURIComponent(langKey)}.json?v=${encodeURIComponent(index.version)}`, { signal });
            if (!response.ok) throw new Error('Could not load reference.');
            const data = await response.json();
            if (data.language?.id !== langKey || !Array.isArray(data.results)) throw new Error('Invalid topic data.');
            if (signal.aborted) return;
            setCurrentLanguage(langKey);
            const payload = { langName: meta.name, entries: data.results, languageMeta: meta };
            setLoadedRecord({ language, record: { payload } });
            setLoadState({ language, error: '' });
        }
        load().catch(err => {
            if (!signal.aborted) setLoadState({ language, error: err.message });
        });
        return () => controller.abort();
    }, [language, langKey, setCurrentLanguage]);

    // Keyboard shortcuts: / or Ctrl+K to focus search input, Escape to clear
    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === '/' && e.target.matches?.('input, textarea, select')) return;
            if ((e.key === '/' || (e.ctrlKey && e.key === 'k')) && document.activeElement !== searchInputRef.current) {
                e.preventDefault();
                searchInputRef.current?.focus();
            } else if (e.key === 'Escape' && document.activeElement === searchInputRef.current) {
                updateField('');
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
        updateField('');
        setDifficulty('all');
        setActiveTag('');
        setPythonSyntaxOnly(false);
        searchInputRef.current?.focus();
    };

    const rows = useMemo(() => prepare(entries, langKey), [entries, langKey]);
    const tags = useMemo(() => [...new Set(rows.flatMap(row => row.tags))].sort(), [rows]);
    const typedTag = tagText.trim().toLowerCase().replace(/^#(?=\w)/, '');
    const activeTag = tags.includes(typedTag) ? typedTag : '';
    const suggestedTags = useMemo(() => {
        if (!typedTag) return tags.slice(0, 100);
        const matching = tags.filter(tag => tag.includes(typedTag));
        return [...matching.filter(tag => tag.startsWith(typedTag)),
            ...matching.filter(tag => !tag.startsWith(typedTag))].slice(0, 100);
    }, [tags, typedTag]);
    const filteredEntries = useMemo(() => search(rows, searchQuery, difficulty, activeTag,
        pythonSyntaxOnly && langKey === 'python'), [rows, searchQuery, difficulty, activeTag, pythonSyntaxOnly, langKey]);
    const answer = quickAnswer(filteredEntries[0], searchQuery);
    const [page, setPage] = useState({});
    const limit = page.results === filteredEntries ? page.limit : pageSize;
    const pythonSyntaxCount = useMemo(() => langKey !== 'python' ? 0 : entries.filter(item =>
        ['grammar_production', 'operator_reference'].includes(item.record_type)
    ).length, [entries, langKey]);

    if (loading) {
        return (
            <div className="text-center my-5 py-5">
                <div className="spinner-border text-success" role="status">
                    <span className="visually-hidden">Loading syntax references...</span>
                </div>
                <p className="text-secondary mt-3">Loading {langName || language} reference...</p>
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
                                &larr; Return to Topics
                            </Link>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="desk d-flex flex-column gap-4 my-2">
            {/* Header */}
            <div className="text-center">
                <h1 className="h3 fw-bold text-dark mb-1">
                    <TopicIcon id={langKey} /> {langName} notes
                </h1>
                <p className="text-secondary small mb-3">
                    Search syntax, examples, outputs and tags in this topic
                </p>
            </div>
            <div className="alert alert-info py-2 small mb-0" role="status">
                <strong>{languageMeta?.version_label}</strong> · {languageMeta?.coverage_note || languageMeta?.scope_note}
            </div>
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
                                    aria-label="Search this topic"
                                    maxLength={320}
                                    defaultValue={searchQuery}
                                    onChange={event => {
                                        // Let the browser display keystrokes before rendering the ranked cards.
                                        const text = event.currentTarget.value;
                                        startTransition(() => setSearchQuery(text));
                                    }}
                                    placeholder={langKey === 'python' ? 'How to find size for array/list/vector?' : 'Ask a question or search for syntax…'}
                                    autoComplete="off"
                                    className="form-control border-start-0 py-2"
                                />
                                {searchQuery && (
                                    <button
                                        type="button"
                                        className="btn btn-outline-secondary border-start-0 bg-white"
                                        onClick={() => {
                                            updateField('');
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

                    <p className="small text-secondary mt-2 mb-0">
                        Best matches first. Use a slash for alternatives, like <code>array/list/vector</code>.
                    </p>
                    {answer && !pending && (
                        <section className="quick-answer card p-3 mt-2" aria-label="Quick answer">
                            <span className="folio">{answer.label}</span>
                            <p className="my-2">{answer.explanation}</p>
                            <div className="code-block-wrapper">
                                <pre className="m-0"><code>{answer.code}</code></pre>
                                <button type="button" className="copy-code-btn"
                                    onClick={() => handleCopy(`answer-${answer.code}`, answer.code)}>
                                    {copiedMap[`answer-${answer.code}`] ? 'Copied!' : 'Copy'}
                                </button>
                            </div>
                        </section>
                    )}
                    {languageMeta?.id === 'python' && (
                        <div className="d-flex flex-wrap align-items-center gap-2 mt-3" role="group" aria-label="Python reference sections">
                            <span className="small text-secondary fw-bold">Browse:</span>
                            <button
                                type="button"
                                className={`btn btn-sm ${pythonSyntaxOnly ? 'btn-success active text-white' : 'btn-outline-success'}`}
                                aria-pressed={pythonSyntaxOnly}
                                onClick={() => setPythonSyntaxOnly((active) => !active)}
                            >
                                {pythonSyntaxOnly ? 'Showing' : 'Show'} all Python syntax ({pythonSyntaxCount})
                            </button>
                            <small className="text-secondary">Formal grammar rules and operator forms</small>
                        </div>
                    )}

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
                                Matched <strong className="text-dark">{filteredEntries.length}</strong> of {entries.length} entries
                            </span>
                        </div>
                    </div>

                    <label className="mt-2 small text-secondary">
                        Search by tag ({tags.length})
                        <input key={langKey} className="form-control form-control-sm" list="topic-tags"
                            placeholder="Choose a tag or press Enter to search" value={tagText} onChange={event => setActiveTag(event.target.value)}
                            onKeyDown={event => { if (event.key === 'Enter' && !activeTag) { updateField(typedTag); setActiveTag(''); } }} />
                        <datalist id="topic-tags">{suggestedTags.map(tag => <option key={tag} value={tag} />)}</datalist>
                    </label>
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
            <div className="d-flex flex-column gap-4" id="cards-container" aria-busy={pending}>
                {filteredEntries.slice(0, limit).map((item, index) => {
                    const expanded = expandedTags === item.id;
                    const match = activeTag || searchQuery.trim().toLowerCase();
                    const visibleTags = expanded ? item.tags : item.tags.slice(0, 6);
                    if (!expanded && item.tags.includes(match) && !visibleTags.includes(match)) visibleTags.unshift(match);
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
                                {safeLink(item.doc_link || item.docs_url) && (
                                    <a
                                        href={item.doc_link || item.docs_url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="btn btn-outline-secondary btn-sm shrink-0"
                                    >
                                        Optional source ↗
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

                            {item.practice_prompt && (
                                <p className="small text-secondary mb-2"><strong>Try it:</strong> {item.practice_prompt}</p>
                            )}

                            {/* Tags */}
                            {item.tags && item.tags.length > 0 && (
                                <div className="d-flex flex-wrap gap-1 pt-2 border-top border-secondary border-opacity-10 align-items-center">
                                    <span className="small text-muted me-1 font-monospace" style={{ fontSize: '0.75rem' }}>
                                        Tags:
                                    </span>
                                    {visibleTags.map((tag, idx) => (
                                        <button type="button"
                                            key={idx}
                                            aria-pressed={activeTag === tag}
                                            className={`badge tag-pill font-monospace px-2 py-1 ${activeTag.toLowerCase() === tag.toLowerCase() ? 'active' : ''}`}
                                            onClick={() => setActiveTag(activeTag === tag ? '' : tag)}
                                        >
                                            #{tag}
                                        </button>
                                    ))}
                                    {item.tags.length > 6 && (
                                        <button type="button" className="btn btn-link btn-sm p-1" aria-expanded={expanded}
                                            onClick={() => setExpandedTags(expanded ? null : item.id)}>
                                            {expanded ? 'Fewer tags' : `All ${item.tags.length} tags`}
                                        </button>
                                    )}
                                </div>
                            )}
                        </div>
                    );
                })}

                {filteredEntries.length > limit && (
                    <button type="button" className="btn btn-outline-success" onClick={() => setPage({ results: filteredEntries, limit: limit + pageSize })}>
                        Show more ({filteredEntries.length - limit} remaining)
                    </button>
                )}
                {entries.length === 0 ? (
                    <div className="card p-5 text-center shadow-sm">
                        <p className="h5 text-dark mb-2">Reference data is not populated yet</p>
                        <p className="text-secondary small mb-3">
                            This dataset does not yet contain verified syntax entries for {langName}; it is not an exhaustive reference.
                        </p>
                    {languageMeta?.scope_note && <p className="text-secondary small">{languageMeta.scope_note}</p>}
                    {languageMeta?.id === 'web-scraping' && <p className="text-secondary small">Only access pages you are authorized to read. Respect site terms and robots guidance; do not bypass authentication, CAPTCHAs, rate limits or other access controls.</p>}
                        {safeLink(languageMeta?.docs_url) && (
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