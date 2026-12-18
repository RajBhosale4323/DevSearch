import TopicIcon from '../TopicIcon';
import { preferences } from '../preferences';
import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import { DEFAULT_LAUNCH_SPEED, getLaunchDuration, LAUNCH_EXIT_DURATION, readLaunchSpeed, shouldSkipLaunchAnimation } from './languageLaunchSettings.js';

const sections = {
    'All topics': [],
    'Data & ML': ['python', 'numpy', 'pandas', 'web-scraping', 'matplotlib', 'seaborn', 'sql'],
    'Web': ['html', 'css', 'javascript', 'typescript', 'react', 'nodejs', 'expressjs', 'php', 'web-scraping'],
    'Languages': ['python', 'javascript', 'typescript', 'c', 'cpp', 'csharp', 'go', 'java', 'kotlin', 'swift', 'rust', 'ruby', 'php', 'sql'],
};
const LANGUAGE_CACHE_KEY = 'devsearch_languages_v2';
const isValidLanguageList = (value) => Array.isArray(value) && value.every(
    (language) => language && typeof language.id === 'string' && typeof language.name === 'string'
);

export default function Languages() {
    const [languages, setLanguages] = useState(() => {
        try {
            const cached = JSON.parse(localStorage.getItem(LANGUAGE_CACHE_KEY) || 'null');
            return cached?.schema === 2 && isValidLanguageList(cached.languages) ? cached.languages : [];
        } catch {
            return [];
        }
    });
    const [section, setSection] = useState('All topics');
    const { order, motion } = preferences();
    const [filterQuery, setFilterQuery] = useState('');
    const [loading, setLoading] = useState(() => {
        try {
            const cached = JSON.parse(localStorage.getItem(LANGUAGE_CACHE_KEY) || 'null');
            return !(cached?.schema === 2 && isValidLanguageList(cached.languages));
        } catch {
            return true;
        }
    });
    const [error, setError] = useState('');
    const [launchingLanguage, setLaunchingLanguage] = useState(null);
    const [launchExpanded, setLaunchExpanded] = useState(false);
    const [launchExiting, setLaunchExiting] = useState(false);
    const [launchDuration, setLaunchDuration] = useState(DEFAULT_LAUNCH_SPEED);
    const launchTimerRef = useRef(null);
    const launchFrameRef = useRef(null);
    const launchingRef = useRef(false);

    const searchInputRef = useRef(null);
    const { setCurrentLanguage } = useAuth();
    const navigate = useNavigate();

    useEffect(() => {
        let isMounted = true;
        fetch('/data/index.json')
            .then((res) => {
                if (!res.ok) throw new Error('Failed to load topics.');
                return res.json();
            })
            .then((data) => {
                if (!data || typeof data.version !== 'string' || !isValidLanguageList(data.languages)) {
                    throw new Error('The static language index has an invalid format.');
                }
                if (!isMounted) return;
                setLanguages(data.languages);
                try {
                    localStorage.setItem(LANGUAGE_CACHE_KEY, JSON.stringify({ schema: 2, version: data.version, languages: data.languages }));
                } catch { /* Storage can be unavailable or full; keep the in-memory list. */ }
            })
            .catch((err) => {
                console.error('Error fetching static language index:', err);
                if (isMounted) setError(err.message || 'Failed to load topics.');
            })
            .finally(() => {
                if (isMounted) setLoading(false);
            });
        return () => { isMounted = false; };
    }, []);

    // Keyboard shortcuts: / or Ctrl+K to focus search, Escape to clear
    useEffect(() => {
        const handleKeyDown = (e) => {
            if ((e.key === '/' || (e.ctrlKey && e.key === 'k')) && document.activeElement !== searchInputRef.current) {
                e.preventDefault();
                searchInputRef.current?.focus();
            } else if (e.key === 'Escape' && document.activeElement === searchInputRef.current) {
                setFilterQuery('');
                searchInputRef.current?.blur();
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, []);

    useEffect(() => () => {
        window.clearTimeout(launchTimerRef.current);
        window.cancelAnimationFrame(launchFrameRef.current);
    }, []);

    const handleLanguageClick = (lang) => {
        if (launchingRef.current) return;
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
        launchFrameRef.current = window.requestAnimationFrame(() => setLaunchExpanded(true));
        setLaunchDuration(duration);
        launchTimerRef.current = window.setTimeout(() => {
            setLaunchExiting(true);
            launchTimerRef.current = window.setTimeout(() => navigate(`/${lang.id}`), LAUNCH_EXIT_DURATION);
        }, duration);
    };

    const query = filterQuery.trim().toLowerCase();
    const filteredLanguages = languages.filter((lang) => {
        if (sections[section].length && !sections[section].includes(lang.id)) return false;
        if (!query) return true;
        const name = (lang.name || '').toLowerCase();
        const id = (lang.id || '').toLowerCase();
        const aliases = (lang.aliases || []).join(' ').toLowerCase();
        const scope = (lang.scope_note || '').toLowerCase();
        return name.includes(query) || id.includes(query) || aliases.includes(query) || scope.includes(query);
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
            </div>
        );
    }

    return (
        <section className="desk topic-index">
            <header className="desk-head">
                <div><span className="folio">DevSearch / Index</span><h1>My code notebook</h1></div>
                <label className="topic-finder">
                    <span className="visually-hidden">Find a topic</span>
                    <input type="search" ref={searchInputRef} placeholder="Find a topic or library…" value={filterQuery} onChange={e => setFilterQuery(e.target.value)} />
                    <kbd>/</kbd>
                </label>
            </header>
            <div className="topic-tabs" role="group" aria-label="Filter topics">
                {Object.keys(sections).map(name => <button type="button" key={name} aria-pressed={name === section} onClick={() => setSection(name)}>{name}</button>)}
                <small aria-live="polite">{filteredLanguages.length} of {languages.length} topics</small>
            </div>
            {error && <p role="alert">Using saved topics. {error}</p>}
            <div className="topic-grid">
                {filteredLanguages.map((lang, i) => <button key={lang.id} type="button" className="topic-slip" style={{ '--i': Math.min(i, 10) }}
                    disabled={Boolean(launchingLanguage)} onClick={() => handleLanguageClick(lang)} aria-label={`Open ${lang.name} reference`}>
                    <TopicIcon id={lang.id} />
                    <span className="slip-body"><strong>{lang.name}</strong><small>{lang.count.toLocaleString('en-US')} entries</small></span>
                    <span className="turn-arrow" aria-hidden="true">↗</span>
                </button>)}
            </div>
            {!filteredLanguages.length && <p className="my-4">No topic matches. <button className="paper-btn" onClick={() => { setFilterQuery(''); setSection('All topics'); searchInputRef.current.focus(); }}>Clear filters</button></p>}
            {launchingLanguage && <div className={`language-launch-overlay${launchExpanded ? ' is-expanded' : ''}${launchExiting ? ' is-exiting' : ''}`} style={{ '--launch-duration': `${launchDuration}ms` }} role="status">
                <TopicIcon id={launchingLanguage.id} size={84} /><h2 className="mt-3">Opening {launchingLanguage.name}…</h2>
            </div>}
        </section>
    );
}
