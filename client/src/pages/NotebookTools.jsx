import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { hasExperiment, suggestIntent } from './intentLab';
import { useList } from './useNotebook';

export default function NotebookTools({ topic, scope, bookmarks, query, onSearch }) {
    const [recent, saveRecent, temporary] = useList(`${scope}:recent`);
    const [record, setRecord] = useState(false);
    const [experiment, enable] = useState(false);
    const prediction = experiment && suggestIntent(topic, query);
    const { onlySaved, setOnlySaved } = bookmarks;
    useEffect(() => {
        const text = query.trim();
        if (!record || !text || recent[0] === text) return;
        const timer = setTimeout(() => saveRecent([text, ...recent.filter(q => q !== text)].slice(0, 6)), 1200);
        return () => clearTimeout(timer);
    }, [query, recent, record, saveRecent]);

    return (
        <div className="mt-3 small">
            <div className="d-flex flex-wrap gap-2 align-items-center">
                <button type="button" className={`btn btn-sm ${onlySaved ? 'btn-success' : 'btn-outline-success'}`}
                    aria-pressed={onlySaved} onClick={() => setOnlySaved(!onlySaved)}>
                    ★ Saved only ({bookmarks.ids.length})
                </button>
                <Link className="btn btn-sm btn-outline-secondary" to="/study">Compare &amp; debug</Link>
                {hasExperiment(topic) && <label><input type="checkbox" checked={experiment}
                    onChange={e => enable(e.target.checked)} /> Local intent lab (beta)</label>}
            </div>
            {experiment && <div className="mt-2" role="status">
                {prediction ? <>Try searching <button type="button" className="btn btn-sm btn-outline-success"
                    onClick={() => onSearch(prediction)}>{prediction}</button></> : 'Type a task for an optional on-device suggestion.'}
            </div>}
            <details className="mt-2">
                <summary>Recent searches · {recent.length}</summary>
                <label className="my-2"><input type="checkbox" checked={record} onChange={e => setRecord(e.target.checked)} /> Remember searches on this page after a pause</label>
                <p className="text-secondary mb-2">Stored in this browser, like bookmarks. Avoid private text on shared devices.</p>
                <div className="d-flex flex-wrap gap-2">
                    {recent.map(text => <button type="button" key={text} className="btn btn-sm btn-outline-secondary text-break mw-100"
                        onClick={() => onSearch(text)}>{text}</button>)}
                    {recent.length > 0 && <button type="button" className="btn btn-sm btn-link" onClick={() => {
                        setRecord(false);
                        saveRecent([]);
                    }}>Clear history</button>}
                </div>
            </details>
            {(temporary || bookmarks.temporary) && <span role="status">Storage unavailable. Changes last only on this page.</span>}
        </div>
    );
}