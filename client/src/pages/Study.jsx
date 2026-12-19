import React, { useState } from 'react';
import { languages, lessons, program } from './StudyData.js';
import { findErrors } from './StudyErrors.js';
import './Study.css';

function Language({ label, value, onChange, allowAll = false }) {
    return <label>{label}
        <select className="form-select" value={value} onChange={event => onChange(event.target.value)}>
            {allowAll && <option value="">All languages</option>}
            {languages.map(name => <option key={name}>{name}</option>)}
        </select>
    </label>;
}

function Example({ language, lesson }) {
    const [code, hint] = lesson.examples[language];
    const full = program(language, code);
    const [expanded, setExpanded] = useState(false);
    const [feedback, setFeedback] = useState('');
    const visible = expanded ? full : code;

    async function copy() {
        try {
            await navigator.clipboard.writeText(visible);
            setFeedback('Copied');
        } catch {
            setFeedback('Select the code and copy it manually.');
        }
    }

    return <article className="study-note">
        <div className="desk-head">
            <h2>{language}</h2>
            <button type="button" className="paper-btn" aria-label={`Copy ${language} code`} onClick={copy}>Copy</button>
        </div>
        <span role="status">{feedback}</span>
        <pre tabIndex={0}><code>{visible}</code></pre>
        <p>{hint}</p>
        {full !== code && <button type="button" className="paper-btn" aria-expanded={expanded}
            onClick={() => { setExpanded(!expanded); setFeedback(''); }}>
            {expanded ? 'Show snippet' : language === 'Java' ? 'Show full Main.java' : 'Show full program'}
        </button>}
    </article>;
}

function Compare() {
    const [task, setTask] = useState(0);
    const [[left, right], setPair] = useState(languages.slice(0, 2));
    const lesson = lessons[task];
    const swap = () => setPair([right, left]);
    return <>
        <label className="study-task">What do you want to do?
            <select className="form-select" value={task} onChange={event => setTask(Number(event.target.value))}>
                {lessons.map(({ task }, index) => <option value={index} key={task}>{task}</option>)}
            </select>
        </label>
        <div className="study-controls">
            <Language label="First language" value={left} onChange={next => next === right ? swap() : setPair([next, right])} />
            <button type="button" className="paper-btn" onClick={swap} aria-label="Swap languages">⇄ Swap</button>
            <Language label="Second language" value={right} onChange={next => next === left ? swap() : setPair([left, next])} />
        </div>
        <div className="study-pair">
            {[left, right].map(language => <Example key={`${task}-${language}`} language={language} lesson={lesson} />)}
        </div>
        <div className="study-output" role="status"><strong>Both print</strong><samp>{lesson.output}</samp></div>
    </>;
}

function ErrorGuide() {
    const [query, setQuery] = useState('');
    const [language, setLanguage] = useState('');
    const results = findErrors(query, language);
    return <>
        <div className="study-controls">
            <label>Search an error or symptom
                <input className="form-control" type="search" placeholder="Try IndexError or missing semicolon"
                    value={query} onChange={event => setQuery(event.target.value)} />
            </label>
            <Language label="Language" allowAll value={language} onChange={setLanguage} />
            <button type="button" className="paper-btn" onClick={() => { setQuery(''); setLanguage(''); }}>Reset</button>
        </div>
        <p role="status">{results.length ? `${results.length} ${results.length === 1 ? 'explanation' : 'explanations'} · Best matches first`
            : 'No matches. Try just the error name or reset the language filter.'}</p>
        {results.map((item, index) => (
            <details className="study-note" key={`${item.title}-${index === 0}`} open={index === 0}>
                <summary><span>{item.language}</span> {item.title}</summary>
                <p><strong>What happened?</strong> {item.cause}</p>
                <p><strong>How to fix it:</strong> {item.fix}</p>
                <div className="study-pair">
                    <div><strong>Problem</strong><pre tabIndex={0}><code>{item.before}</code></pre></div>
                    <div><strong>Correction</strong><pre tabIndex={0}><code>{item.after}</code></pre></div>
                </div>
            </details>
        ))}
    </>;
}

export default function Study() {
    const [guide, setGuide] = useState(false);
    return <section className="desk study">
        <header>
            <span className="folio">Study desk · Beginner notes</span>
            <h1>Syntax & errors</h1>
        </header>
        <div className="topic-tabs" role="group" aria-label="Study mode">
            <button type="button" aria-pressed={!guide} onClick={() => setGuide(false)}>Compare syntax</button>
            <button type="button" aria-pressed={guide} onClick={() => setGuide(true)}>Explain errors</button>
        </div>
        <div hidden={guide}><Compare /></div>
        <div hidden={!guide}><ErrorGuide /></div>
    </section>;
}
