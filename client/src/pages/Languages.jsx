import { groupTopics, filterTopics, sections } from './topicFolders';
import './topicFolders.css';
import TopicIcon from '../TopicIcon';
import { preferences } from '../preferences';
import { loadIndex, loadTopic, savedLanguages } from './catalogue';
import { useSearchShortcuts } from './useSearchShortcuts';
import { useState, useEffect } from 'react';
import { findTasks, taskIndex } from './taskSearch';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import PageSkeleton from '../components/PageSkeleton';

export default function Languages() {
    const [languages, setLanguages] = useState(savedLanguages);
    const [tasks, setTasks] = useState([]);
    const [section, setSection] = useState('All topics');
    const [folders, setFolders] = useState(true);
    const { order } = preferences();
    const [filterQuery, setFilterQuery] = useState('');
    const [loading, setLoading] = useState(languages.length === 0);
    const [attempt, retry] = useState(0);
    const [error, setError] = useState('');
    const searchInputRef = useSearchShortcuts(setFilterQuery);
    const { setCurrentLanguage } = useAuth();
    const navigate = useNavigate();

    useEffect(() => {
        let isMounted = true;
        loadIndex()
            .then(index => {
                if (!isMounted) return;
                setLanguages(index.languages);
                setTasks(taskIndex(index.languages, index.tasks));
            })
            .catch(error => { if (isMounted) setError(error.message); })
            .finally(() => { if (isMounted) setLoading(false); });
        return () => { isMounted = false; };
    }, [attempt]);

    const handleLanguageClick = (lang, taskTitle) => {
        // Fetch code and data in parallel without waiting for the page turn.
        void loadTopic(lang.id).catch(() => {});
        void import('./LanguageSearch').catch(() => {});
        setCurrentLanguage(lang.id);
        // Route with a known public title, not the text somebody typed.
        navigate(`/${lang.id}`, { state: taskTitle ? { taskTitle } : null });
    };

    function retryIndex() {
        setError('');
        setLoading(languages.length === 0);
        retry(n => n + 1);
    }

    function clearFilters() {
        setFilterQuery('');
        setSection('All topics');
        searchInputRef.current?.focus();
    }

    function renderTopics(items) {
        return (
            <div className="topic-grid">
                {items.map(lang => (
                    <button key={lang.id} type="button" className="topic-slip"
                        onClick={() => handleLanguageClick(lang)}>
                        <TopicIcon id={lang.id} />
                        <span className="slip-body">
                            <strong>{lang.id === 'web-scraping' ? 'Web Scraping · Beautiful Soup' : lang.name}</strong>
                            <small>{(lang.count - (lang.directory_count ?? 0)).toLocaleString('en-US')} {lang.coverage_status === 'selected-recipes' ? 'examples' : 'cards'}{lang.directory_count > 0 && ` · ${lang.directory_count.toLocaleString('en-US')} docs`}</small>
                        </span>
                        <span className="turn-arrow" aria-hidden="true">↗</span>
                    </button>
                ))}
            </div>
        );
    }

    const query = filterQuery.trim().toLowerCase();
    const filteredLanguages = filterTopics(languages, section, query, order);
    const namedTopic = filteredLanguages.some(topic => topic.id === query || topic.name.toLowerCase() === query);
    const hits = namedTopic ? [] : findTasks(tasks, query, section);
    if (loading) return <PageSkeleton variant="topics" message="Loading topics…" />;

    if (error && languages.length === 0) {
        return (
            <div className="alert alert-danger my-5 text-center" role="alert">
                {error}
                <button className="btn btn-outline-dark ms-2" onClick={retryIndex}>Retry</button>
            </div>
        );
    }

    return (
        <section className="desk topic-index">
            <header className="desk-head">
                <div><span className="folio">DevSearch / Index</span><h1>My code notebook</h1>
                    <Link to="/developer-tools" className="btn btn-sm btn-success me-2">Fix my error · Transform →</Link>
                    <Link to="/study" className="btn btn-sm btn-outline-success">Compare syntax &amp; understand errors →</Link>
                </div>
                <label className="topic-finder">
                    <span className="visually-hidden">Find a topic, task or error</span>
                    <input type="search" ref={searchInputRef} placeholder="Topic, task or error…" maxLength={160}
                        value={filterQuery} onChange={event => setFilterQuery(event.target.value)} />
                    <kbd>/</kbd>
                </label>
            </header>
            <div className="topic-tabs" role="group" aria-label="Filter topics">
                {sections.map(name => (
                    <button type="button" key={name} aria-pressed={name === section} onClick={() => setSection(name)}>
                        {name}
                    </button>
                ))}
                <button type="button" aria-pressed={folders} onClick={() => setFolders(value => !value)}>Folders</button>
                <small aria-live="polite">
                    {hits.length > 0 && `${hits.length} quick ${hits.length === 1 ? 'match' : 'matches'}`}
                    {hits.length > 0 && filteredLanguages.length > 0 && ' · '}
                    {(filteredLanguages.length > 0 || !hits.length) && `${filteredLanguages.length} of ${languages.length} topics`}
                </small>
            </div>
            {hits.length > 0 && (
                <section className="task-hits" aria-label="Matching tasks">
                    <h2>Jump to a result</h2>
                    {hits.map(({ topic, title }) => (
                        <button type="button" key={`${topic.id}:${title}`} onClick={() => handleLanguageClick(topic, title)}>
                            <span>{topic.name}</span><strong>{title}</strong><span aria-hidden="true">↗</span>
                        </button>
                    ))}
                </section>
            )}
            {error && <p role="alert">Using saved topics. {error}
                <button className="btn btn-outline-dark ms-2" onClick={retryIndex}>Retry</button>
            </p>}
            {folders ? groupTopics(filteredLanguages, Boolean(query)).map(([name, items]) => (
                <details className="topic-folder" key={`${name}-${Boolean(query)}-${section}`} open={Boolean(query) || section !== 'All topics'}>
                    <summary>
                        <svg width="27" height="22" viewBox="0 0 27 22" aria-hidden="true">
                            <path d="M1 20V2h9l3 3h13v15Z" fill="#ffdf8c" stroke="currentColor" />
                            <path d="M1 8h25" stroke="currentColor" />
                        </svg>
                        <strong>{name}</strong><span>{items.length} {items.length === 1 ? 'topic' : 'topics'}</span>
                    </summary>
                    {renderTopics(items)}
                </details>
            )) : renderTopics(filteredLanguages)}
            {!filteredLanguages.length && !hits.length && (
                <p className="my-4">
                    No matching topics or tasks. <button className="paper-btn" onClick={clearFilters}>Clear filters</button>
                </p>
            )}
        </section>
    );
}
