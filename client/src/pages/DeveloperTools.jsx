import { useEffect, useMemo, useState } from 'react';
import { isSourceLink, loadIndex, loadTopic } from './catalogue';
import { prepare } from './referenceSearch';
import ProjectInspector from './ProjectInspector';
import { analyze, references } from './developerTools';

function ReferenceNotes({ topic, initialQuery }) {
    const [query, setQuery] = useState(initialQuery || '');
    const [term, setTerm] = useState(query);
    const matches = useMemo(() => references(topic.rows, term), [topic, term]);
    return (
        <section className="mt-4">
            <h2 className="h4">Related {topic.meta.name} references</h2>
            <p className="small">These are keyword matches, not verified solutions. {topic.meta.scope_note}</p>
            <label className="form-label" htmlFor="reference-term">Look up a different operation or error</label>
            <div className="d-flex gap-2 mb-3">
                <input className="form-control" id="reference-term" autoComplete="off" spellCheck={false}
                    maxLength={100} value={query} onChange={event => setQuery(event.target.value)}
                    onKeyDown={event => { if (event.key === 'Enter') setTerm(query); }} />
                <button className="btn btn-outline-dark" onClick={() => setTerm(query)}>Search</button>
            </div>
            <div aria-live="polite">
                {term.trim() && !matches.length && <p>No matches. Try a shorter term or switch topics.</p>}
                {matches.map((item, index) => (
                    <details key={`${term}-${item.id}`} className="border-top py-2 text-break" open={index === 0}>
                        <summary className="fw-bold">{item.title}</summary>
                        <p className="my-2">{item.description}</p>
                        {isSourceLink(item.doc_link) && <a href={item.doc_link} target="_blank" rel="noopener noreferrer">Open documentation ↗</a>}
                        {item.syntax && <pre className="p-2 bg-light">{item.syntax}</pre>}
                        {item.example && <pre className="p-2 bg-dark text-light rounded">{item.example}</pre>}
                    </details>
                ))}
            </div>
        </section>
    );
}

function Findings({ result, title }) {
    return (
        <details className="trace-section" open={title==='Review notes'}>
            <summary className="fw-bold">{title} · {result.notes.length}</summary>
            {result.notes.map(({ line, title, body, before, example }) => (
                <div key={`${line}-${title}`} className="border-top pt-3">
                    <h3 className="h5">{line && `Line ${line} · `}{title}</h3>
                    <p>{body}</p>
                    {before && <><strong>Example before</strong><pre className="p-2 bg-light">{before}</pre></>}
                    {example && <><strong>{before ? 'Example after' : 'Starting example'}</strong>
                        <pre className="p-2 bg-dark text-light rounded">{example}</pre></>}
                </div>
            ))}
            {result.check && <p className="mb-0"><strong>Next step: </strong>{result.check}</p>}
        </details>
    );
}

export default function DeveloperTools() {
    const [mode, setMode] = useState('fix');
    const [input, setInput] = useState('');
    const [result, setResult] = useState(null);
    const [languages, setLanguages] = useState([]);
    const [choice,setId] = useState('auto');
    const [detected,setDetected] = useState('');
    const id = choice==='auto' ? detected || 'python' : choice;
    const [topic, setTopic] = useState(null);
    const [failure, setFailure] = useState('');
    const [attempt, setAttempt] = useState(0);
    const modes = { fix: 'Fix my error', transform: 'Transform' };
    function review(data) {
        const rows = topic?.meta.id === data.typed ? topic.rows : [];
        const summary = analyze(mode === 'fix' ? 'fix' : 'explain', data.text, data.typed, rows) || data.summary;
        setResult({ ...data, summary });
    }

    // Only public catalogue identifiers cross the network boundary.
    useEffect(() => {
        const controller = new AbortController();
        const { signal } = controller;
        loadIndex().then(index => {
            signal.throwIfAborted();
            setLanguages(index.languages);
            return loadTopic(id, signal);
        }).then(({ entries, meta }) => {
            if (!signal.aborted) setTopic({ meta, rows: prepare(entries, id) });
        }).catch(error => {
            if (!signal.aborted) setFailure(error.message);
        });
        return () => controller.abort();
    }, [id, attempt]);

    function selectTopic(next) {
        if (next === choice) return;
        setId(next);setDetected('');
        setTopic(null);
        setFailure('');
        setResult(null);
    }

    function update(text) {
        setInput(text);
        setResult(null);
    }

    return (
        <div className="desk mx-auto">
            <h1>Developer tools</h1>
            <p>Analyze code locally without running it. Files stay in this tab. Remove secrets first. Changing topics clears file selections; browser AI is optional.</p>
            <div className="row g-2 mb-4" role="group" aria-label="Choose a tool">
                {Object.entries(modes).map(([key, name]) => (
                    <div key={key} className="col-6">
                        <button className={`btn w-100 h-100 ${mode === key ? 'btn-dark' : 'btn-outline-dark'}`}
                            aria-pressed={mode === key} onClick={() => { setMode(key); setResult(null); }}>{name}</button>
                    </div>
                ))}
            </div>
            <div className="card p-3">
                <div className="d-flex align-items-center gap-2 flex-wrap mb-3">
                    <label htmlFor="tool-topic" className="fw-bold">Topic</label>
                    <select className="form-select w-auto mw-100" id="tool-topic" value={choice} disabled={!languages.length}
                        onChange={event => selectTopic(event.target.value)}>
                        <option value="auto">Auto · detect language</option>
                        {languages.map(item => <option key={item.id} value={item.id}>{item.id === 'web-scraping' ? 'Web Scraping · Beautiful Soup' : item.name}</option>)}
                    </select>
                    {!topic && !failure && <small role="status">Loading references…</small>}
                </div>
                {failure && <p role="alert">References unavailable. {failure} Local checks still work.{' '}
                    <button className="btn btn-outline-dark btn-sm" onClick={() => { setFailure(''); setAttempt(n => n + 1); }}>Retry</button></p>}
                <ProjectInspector key={choice} auto={choice==='auto'} onLanguage={setDetected} mode={mode} topicId={id} input={input} onEdit={update} result={result}
                    onClear={() => setResult(null)} onReview={review}>
                    {(notes, performance) => <>
                        {notes && <Findings result={notes} title={mode === 'fix' ? 'Review notes' : 'How it works'} />}
                        {performance && <Findings result={performance} title="Optimization opportunities" />}
                    </>}
                </ProjectInspector>
            </div>
            {result && topic?.meta.id===id && <details className="trace-section"><summary>Related {topic.meta.name} references</summary><ReferenceNotes key={`${id}-${result.summary?.query}`} topic={topic} initialQuery={result.typed===id ? result.summary?.query : ''} /></details>}
        </div>
    );
}