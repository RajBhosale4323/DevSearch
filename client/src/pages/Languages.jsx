import TopicIcon from '../TopicIcon';
import { preferences } from '../preferences';
import { loadIndex, loadTopic, savedLanguages } from './catalogue';
import { useSearchShortcuts } from './useSearchShortcuts';
import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import { DEFAULT_LAUNCH_SPEED, getLaunchDuration, LAUNCH_EXIT_DURATION, readLaunchSpeed, shouldSkipLaunchAnimation } from './languageLaunchSettings.js';

const sections = {
    'All topics': [],
    'Data & ML': ['python', 'numpy', 'pandas', 'web-scraping', 'matplotlib', 'seaborn', 'sql'],
    'Web': ['html', 'css', 'javascript', 'typescript', 'react', 'nodejs', 'expressjs', 'php', 'web-scraping'],
    'Languages': ['python', 'javascript', 'typescript', 'c', 'cpp', 'csharp', 'go', 'java', 'kotlin', 'swift', 'rust', 'ruby', 'php', 'sql'],
};

export default function Languages() {
    const [languages, setLanguages] = useState(savedLanguages);
    const [section, setSection] = useState('All topics');
    const { order, motion } = preferences();
    const [filterQuery, setFilterQuery] = useState('');
    const [loading, setLoading] = useState(languages.length === 0);
    const [attempt, retry] = useState(0);
    const [error, setError] = useState('');
    const [launchingLanguage, setLaunchingLanguage] = useState(null);
    const [launchPhase, setLaunchPhase] = useState('');
    const [launchDuration, setLaunchDuration] = useState(DEFAULT_LAUNCH_SPEED);
    const launchTimerRef = useRef(null);
    const launchFrameRef = useRef(null);
    const launchingRef = useRef(false);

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

    useEffect(() => () => {
        window.clearTimeout(launchTimerRef.current);
        window.cancelAnimationFrame(launchFrameRef.current);
    }, []);

    const handleLanguageClick = (lang) => {
        if (launchingRef.current) return;
        // Start both requests on selection, not after the launch animation.
        // The route owns the error UI and can retry a failed preload.
        void loadTopic(lang.id).catch(() => {});
        void import('./LanguageSearch').catch(() => {});
        setCurrentLanguage(lang.id);
        let reducedMotion = false;
        try { reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { /* Fall through to the configured animation. */ }
        const speed = readLaunchSpeed();
        const duration = getLaunchDuration(speed);
        if (motion === 'Off' || shouldSkipLaunchAnimation(speed, reducedMotion)) {
            navigate(`/${lang.id}`);
            return;
        }
        launchingRef.current = true;
        setLaunchingLanguage(lang);
        launchFrameRef.current = window.requestAnimationFrame(() => setLaunchPhase('is-expanded'));
        setLaunchDuration(duration);
        launchTimerRef.current = window.setTimeout(() => {
            setLaunchPhase('is-expanded is-exiting');
            launchTimerRef.current = window.setTimeout(() => navigate(`/${lang.id}`), LAUNCH_EXIT_DURATION);
        }, duration);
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
    if (loading) {
        return (
            <div className="text-center my-5 py-5">
                <div className="spinner-border text-success" role="status">
                    <span className="visually-hidden">Loading topics...</span>
                </div>
                <p className="text-secondary mt-3">Loading topics...</p>
            </div>
        );
    }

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
                <small aria-live="polite">{filteredLanguages.length} of {languages.length} topics</small>
            </div>
            {error && <p role="alert">Using saved topics. {error}
                <button className="btn btn-outline-dark ms-2" onClick={retryIndex}>Retry</button>
            </p>}
            <div className="topic-grid">
                {filteredLanguages.map((lang, index) => (
                    <button key={lang.id} type="button" className="topic-slip" style={{ '--i': Math.min(index, 10) }}
                        disabled={Boolean(launchingLanguage)} onClick={() => handleLanguageClick(lang)}
                        aria-label={`Open ${lang.name} reference`}>
                        <TopicIcon id={lang.id} />
                        <span className="slip-body">
                            <strong>{lang.name}</strong>
                            <small>{lang.count.toLocaleString('en-US')} entries</small>
                        </span>
                        <span className="turn-arrow" aria-hidden="true">↗</span>
                    </button>
                ))}
            </div>
            {!filteredLanguages.length && (
                <p className="my-4">
                    No topic matches. <button className="paper-btn" onClick={clearFilters}>Clear filters</button>
                </p>
            )}
            {launchingLanguage && (
                <div className={`language-launch-overlay ${launchPhase}`} role="status"
                    style={{ '--launch-duration': `${launchDuration}ms` }}>
                    <TopicIcon id={launchingLanguage.id} size={84} />
                    <h2 className="mt-3">Opening {launchingLanguage.name}…</h2>
                </div>
            )}
        </section>
    );
}
