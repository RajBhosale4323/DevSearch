import { groupTopics } from './topicFolders';
import './topicFolders.css';
import TopicIcon from '../TopicIcon';
import { preferences } from '../preferences';
import { loadIndex, loadTopic, savedLanguages } from './catalogue';
import { useSearchShortcuts } from './useSearchShortcuts';
import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import PageSkeleton from '../components/PageSkeleton';

const sections = {
    'All topics': [],
    'Data & ML': ['python', 'numpy', 'pandas', 'web-scraping', 'matplotlib', 'seaborn', 'sql'],
    'Web': ['html', 'css', 'javascript', 'typescript', 'react', 'nodejs', 'expressjs', 'php', 'web-scraping'],
    'Languages': ['python', 'javascript', 'typescript', 'c', 'cpp', 'csharp', 'go', 'java', 'kotlin', 'swift', 'rust', 'ruby', 'php', 'sql'],
};

export default function Languages() {
    const [languages, setLanguages] = useState(savedLanguages);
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
            .then(index => { if (isMounted) setLanguages(index.languages); })
            .catch(error => { if (isMounted) setError(error.message); })
            .finally(() => { if (isMounted) setLoading(false); });
        return () => { isMounted = false; };
    }, [attempt]);

    const handleLanguageClick = (lang) => {
        // Fetch code and data in parallel without waiting for the page turn.
        void loadTopic(lang.id).catch(() => {});
        void import('./LanguageSearch').catch(() => {});
        setCurrentLanguage(lang.id);
        navigate(`/${lang.id}`);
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
                {items.map((lang, index) => (
                    <button key={lang.id} type="button" className="topic-slip" style={{ '--i': Math.min(index, 10) }}
                        onClick={() => handleLanguageClick(lang)}>
                        <TopicIcon id={lang.id} />
                        <span className="slip-body">
                            <strong>{lang.id === 'web-scraping' ? 'Web Scraping · Beautiful Soup' : lang.name}</strong>
                            <small>{(lang.count - (lang.directory_count ?? 0)).toLocaleString('en-US')} cards{lang.directory_count > 0 && ` · ${lang.directory_count.toLocaleString('en-US')} docs`}</small>
                        </span>
                        <span className="turn-arrow" aria-hidden="true">↗</span>
                    </button>
                ))}
            </div>
        );
    }

    const query = filterQuery.trim().toLowerCase();
    const category = sections[section];
    const filteredLanguages = languages.filter(topic => {
        if (category.length && !category.includes(topic.id)) return false;
        if (!query) return true;
        const fields = [topic.name, topic.id, topic.aliases?.join(' '), topic.scope_note];
        return fields.some(field => field?.toLowerCase().includes(query));
    });

    if (order === 'A–Z') filteredLanguages.sort((a, b) => a.name.localeCompare(b.name));
    if (order === 'Most entries') filteredLanguages.sort((a, b) => b.count - a.count);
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
                    <Link to="/developer-tools" className="btn btn-sm btn-success me-2">Fix · Explain · Build · Optimize →</Link>
                    <Link to="/study" className="btn btn-sm btn-outline-success">Compare syntax &amp; understand errors →</Link>
                </div>
                <label className="topic-finder">
                    <span className="visually-hidden">Find a topic</span>
                    <input type="search" ref={searchInputRef} placeholder="Find a topic or library…"
                        value={filterQuery} onChange={event => setFilterQuery(event.target.value)} />
                    <kbd>/</kbd>
                </label>
            </header>
            <div className="topic-tabs" role="group" aria-label="Filter topics">
                {Object.keys(sections).map(name => (
                    <button type="button" key={name} aria-pressed={name === section} onClick={() => setSection(name)}>
                        {name}
                    </button>
                ))}
                <button type="button" aria-pressed={folders} onClick={() => setFolders(value => !value)}>Folders</button>
                <small aria-live="polite">{filteredLanguages.length} of {languages.length} topics</small>
            </div>
            {error && <p role="alert">Using saved topics. {error}
                <button className="btn btn-outline-dark ms-2" onClick={retryIndex}>Retry</button>
            </p>}
            {folders ? groupTopics(filteredLanguages).map(([name, items]) => (
                <details className="topic-folder" key={`${name}-${Boolean(query)}-${section}`} open={Boolean(query) || section !== 'All topics'}>
                    <summary>
                        <svg width="27" height="22" viewBox="0 0 27 22" aria-hidden="true">
                            <path d="M1 20V2h9l3 3h13v15Z" fill="#ffdf8c" stroke="currentColor" />
                            <path d="M1 8h25" stroke="currentColor" />
                        </svg>
                        <strong>{name}</strong><span>{items.length} topics</span>
                    </summary>
                    {renderTopics(items)}
                </details>
            )) : renderTopics(filteredLanguages)}
            {!filteredLanguages.length && (
                <p className="my-4">
                    No topic matches. <button className="paper-btn" onClick={clearFilters}>Clear filters</button>
                </p>
            )}
        </section>
    );
}
