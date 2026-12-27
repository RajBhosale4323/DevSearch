import PageSkeleton from '../components/PageSkeleton';
import { getLaunchDuration, readLaunchSpeed } from './languageLaunchSettings';
import { useTransition, useMemo, useState, useEffect } from 'react';
import { useLocation, useParams, Link } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import CodeBlock from '../components/CodeBlock';
import ReferenceCard from '../components/ReferenceCard';
import ReferenceReader from '../components/ReferenceReader';
import { isSourceLink, loadTopic, suggestTags } from './catalogue';
import { useSearchShortcuts } from './useSearchShortcuts';
import { prepare, search } from './referenceSearch';
import { quickAnswer } from './quickAnswer';
import { preferences } from '../preferences';
import NotebookTools from './NotebookTools';
import { useBookmarks } from './useNotebook';
import TopicIcon from '../TopicIcon';

const difficulties = [
    { label: 'All', color: 'dark' },
    { label: 'Beginner', color: 'success', text: 'text-white' },
    { label: 'Intermediate', color: 'warning', text: 'text-dark' },
    { label: 'Advanced', color: 'danger', text: 'text-white' },
];

export default function LanguageSearch() {
    const { language } = useParams();
    const langKey = language.toLowerCase();
    const { user, setCurrentLanguage } = useAuth();
    const [topic, setTopic] = useState(null);
    const [failure, setFailure] = useState(null);
    const [attempt, retry] = useState(0);
    const error = failure?.id === langKey ? failure : null;

    useEffect(() => {
        const controller = new AbortController();
        const { signal } = controller;
        loadTopic(langKey, signal)
            .then(result => {
                if (signal.aborted) return;
                setCurrentLanguage(langKey);
                setFailure(null);
                setTopic(result);
            })
            .catch(err => {
                if (!signal.aborted) setFailure({ id: langKey, message: err.message, kind: err.kind });
            });
        return () => controller.abort();
    }, [langKey, setCurrentLanguage, attempt]);

    if (!error && topic?.meta.id !== langKey) {
        return <PageSkeleton variant="reference" message={`Loading ${language} reference…`} />;
    }

    if (error) {
        return (
            <div className="row justify-content-center my-5">
                <div className="col-md-7 text-center">
                    <div className="card p-5 shadow-sm">
                        <h1 className="h3 fw-bold text-dark mb-2">
                            {error.kind === 'missing' ? '404 · Topic not found' : 'Could not open this topic'}
                        </h1>
                        <p role="alert" className="text-secondary mb-4">{error.message}</p>
                        {error.kind !== 'missing' && (
                            <button className="btn btn-success align-self-center mb-3" onClick={() => {
                                setFailure(null);
                                retry(n => n + 1);
                            }}>Retry</button>
                        )}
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

    const scope = `devsearch:notes:${encodeURIComponent(user)}:${langKey}`;
    return <TopicSearch key={scope} scope={scope} languageMeta={topic.meta} entries={topic.entries} guide={topic.guide} />;
}

const preparedTopics = new WeakMap();

function topicIndex(entries, langKey) {
    if (!preparedTopics.has(entries)) {
        const rows = prepare(entries, langKey);
        const tags = [...new Set(rows.flatMap(row => row.tags))].sort();
        preparedTopics.set(entries, { rows, tags });
    }
    return preparedTopics.get(entries);
}

function TopicSearch({ scope, languageMeta, entries, guide }) {
    const [reader, showReader] = useState(null);
    function overview(event, tab) {
        showReader({ item: null, tab, opener: event.currentTarget });
    }
    const [launchDuration] = useState(() => getLaunchDuration(readLaunchSpeed()));
    const bookmarks = useBookmarks(scope);
    const { name: langName, id: langKey } = languageMeta;
    const pageSize = Number(preferences().batch);
    const { state } = useLocation();
    const [searchQuery, setSearchQuery] = useState(() => {
        const title = state?.taskTitle;
        return title && entries.some(entry => entry.title === title) ? title : '';
    });
    const [pending, startTransition] = useTransition();
    const [difficulty, setDifficulty] = useState('all');
    const [expandedTags, setExpandedTags] = useState(null);
    const [tagText, setActiveTag] = useState('');
    const [pythonSyntaxOnly, setPythonSyntaxOnly] = useState(false);

    const searchInputRef = useSearchShortcuts(setSearchQuery);
    function updateField(text) {
        if (searchInputRef.current) searchInputRef.current.value = text;
        setSearchQuery(text);
    }

    const resetAllFilters = () => {
        updateField('');
        bookmarks.setOnlySaved(false);
        setDifficulty('all');
        setActiveTag('');
        setPythonSyntaxOnly(false);
        searchInputRef.current?.focus();
    };

    const { rows, tags } = topicIndex(entries, langKey);
    const filters = useMemo(() => {
        const levels = new Set(entries.map(item => item.difficulty?.toLowerCase()));
        return difficulties.filter(({ label }) => label === 'All' || levels.has(label.toLowerCase()));
    }, [entries]);
    const examples = useMemo(() => {
        const recipeQueries = entries.filter(entry => entry.id.startsWith(`${langKey}:recipe:`)
            && entry.search_phrases?.[0]).map(entry => entry.search_phrases[0]);
        // Keep the code-state example discoverable even when the CSS inventory starts with at-rules.
        if (langKey === 'css') recipeQueries.unshift(':hover');
        return recipeQueries.slice(0, 3);
    }, [entries, langKey]);
    const typedTag = tagText.trim().toLowerCase().replace(/^#(?=\w)/, '');
    const activeTag = tags.includes(typedTag) ? typedTag : '';
    const suggestedTags = useMemo(() => suggestTags(tags, typedTag), [tags, typedTag]);
    const candidates = useMemo(() => {
        if (!bookmarks.onlySaved) return rows;
        const saved = new Set(bookmarks.ids);
        return rows.filter(row => saved.has(row.item.id));
    }, [rows, bookmarks.onlySaved, bookmarks.ids]);
    const filteredEntries = useMemo(() => search(candidates, searchQuery, difficulty, activeTag,
        pythonSyntaxOnly && langKey === 'python'), [candidates, searchQuery, difficulty, activeTag, pythonSyntaxOnly, langKey]);
    const answer = quickAnswer(filteredEntries[0], searchQuery);
    const [page, setPage] = useState({});
    const limit = page.results === filteredEntries ? page.limit : pageSize;
    const pythonSyntaxCount = useMemo(() => langKey !== 'python' ? 0 : entries.filter(item =>
        ['grammar_production', 'operator_reference'].includes(item.record_type)
    ).length, [entries, langKey]);

    const match = activeTag || searchQuery.trim().toLowerCase();

    return (
        <div className="desk d-flex flex-column gap-4 my-2">
            {/* Header */}
            <div className="text-center topic-heading" style={{ '--launch-duration': `${launchDuration}ms` }}>
                <h1 className="h3 fw-bold text-dark mb-1">
                    <TopicIcon id={langKey} /> {langName} notes
                </h1>
                <p className="text-secondary small mb-3">
                    Search syntax, examples, outputs and tags in this topic
                    {languageMeta.directory_count > 0 && <> · {languageMeta.directory_count.toLocaleString('en-US')} documentation links (separate from worked cards)</>}
                </p>
            </div>
            {guide && <div className="topic-intro">
                <p>{guide.intro}</p>
                <div className="study-actions">
                    <button type="button" className="reader-primary" aria-haspopup="dialog" onClick={event => overview(event, 'Basics')}>Basics</button>
                    <button type="button" aria-haspopup="dialog" onClick={event => overview(event, 'Example')}>First example</button>
                    <button type="button" aria-haspopup="dialog" onClick={event => overview(event, 'Advanced')}>Advanced</button>
                    <button type="button" aria-haspopup="dialog" onClick={event => overview(event, 'Resources')}>Resources</button>
                </div>
            </div>}
            <details className="topic-scope">
                <summary>{languageMeta.version_label} · Coverage &amp; limits</summary>
                <p>{languageMeta.coverage_note || languageMeta.scope_note}</p>
            </details>
            {reader && <ReferenceReader initial={reader} meta={languageMeta} entries={entries} guide={guide} onDismiss={showReader} />}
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
                    {!activeTag && !bookmarks.onlySaved && difficulty === 'all' && !pythonSyntaxOnly && examples.length > 0 && (
                        <div className="task-examples" role="group" aria-label="Try a search">
                            <span>Try</span>
                            {examples.map(text => <button type="button" key={text} onClick={() => {
                                updateField(text);
                                searchInputRef.current?.focus();
                            }}>{text}</button>)}
                        </div>
                    )}
                    <NotebookTools topic={langKey} scope={scope} bookmarks={bookmarks}
                        query={searchQuery} onSearch={updateField} />
                    {answer && !pending && (
                        <section className="quick-answer card p-3 mt-2" aria-label="Quick answer">
                            <span className="folio">{answer.label}</span>
                            <p className="my-2">{answer.explanation}</p>
                            <CodeBlock key={answer.code} text={answer.code} compact />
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
                            {filters.map(({ label, color, text = '' }) => {
                                const value = label.toLowerCase();
                                const selected = difficulty === value;
                                const style = selected ? `btn-${color} active ${text}` : `btn-outline-${color}`;
                                return (
                                    <button key={value} type="button" className={`btn btn-sm diff-btn ${style}`}
                                        aria-pressed={selected} onClick={() => setDifficulty(value)}>
                                        {label}
                                    </button>
                                );
                            })}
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
                                <button type="button" aria-label="Remove tag filter" title="Remove tag filter"
                                    className="text-white ms-1 fw-bold border-0 bg-transparent p-0"
                                    onClick={() => setActiveTag('')}>
                                    &times;
                                </button>
                            </span>
                        </div>
                    )}
                </div>
            </div>

            {/* Search Results / Cheatsheet Cards */}
            <div className="d-flex flex-column gap-4" id="cards-container" aria-busy={pending}>
                <h2 className="visually-hidden">Reference results</h2>
                {filteredEntries.slice(0, limit).map(item => (
                    <ReferenceCard key={item.id} item={item} match={match} showReader={showReader} guide={guide}
                        saved={bookmarks.ids.includes(item.id)} toggleSaved={bookmarks.toggle}
                        activeTag={activeTag} setActiveTag={setActiveTag}
                        expanded={expandedTags === item.id} setExpandedTags={setExpandedTags} />
                ))}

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
                        {languageMeta.scope_note && <p className="text-secondary small">{languageMeta.scope_note}</p>}
                        {langKey === 'web-scraping' && (
                            <p className="text-secondary small">
                                Only access pages you are authorized to read. Respect site terms and robots guidance;
                                do not bypass authentication, CAPTCHAs, rate limits or other access controls.
                            </p>
                        )}
                        {isSourceLink(languageMeta?.docs_url) && (
                            <a href={languageMeta.docs_url} target="_blank" rel="noopener noreferrer" className="btn btn-outline-success btn-sm align-self-center">
                                Open official documentation ↗
                            </a>
                        )}
                    </div>
                ) : filteredEntries.length === 0 ? (
                    <div className="card p-5 text-center shadow-sm">
                        <p className="h5 text-dark mb-2">No matching syntax entries</p>
                        <p className="text-secondary small mb-3">
                            {bookmarks.onlySaved ? 'Turn off Saved only to see all cards. Use Save on any card to bookmark it.' : 'Try adjusting your search terms or resetting the difficulty/tag filters.'}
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
