import React, { useMemo, useState } from 'react';
import { describeLab, install, notebookFor, optimize, pythonFor, suggestInputs } from './modelLab.js';

function download(source, notebook) {
    const file = new Blob([notebook ? notebookFor(source) : source], {
        type: notebook ? 'application/x-ipynb+json' : 'text/x-python;charset=utf-8',
    });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = notebook ? 'train.ipynb' : 'train.py';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}

function ScoreCheck({ task, metric }) {
    const [train, setTrain] = useState('');
    const [validation, setValidation] = useState('');
    return <div className="mt-4">
        <h3 className="h5 fw-bold">Optimize from your scores</h3>
        <p className="small">Rule of thumb only. {task === 'clustering' ? 'Compare the same configuration on separate samples, not in-sample results alone.' : 'Use fold averages for one candidate. Keep the test set out of tuning.'}</p>
        <div className="row g-2">
            <label className="col-sm-6">Training {metric}
                <input type="number" step="any" className="form-control" value={train} onChange={e => setTrain(e.target.value)} />
            </label>
            <label className="col-sm-6">Validation {metric}
                <input type="number" step="any" className="form-control" value={validation} onChange={e => setValidation(e.target.value)} />
            </label>
        </div>
        <p className="mt-2 mb-0" role="status">{optimize(task, train, validation)}</p>
    </div>;
}

export default function ModelLab({ headers, rows, target, task, filename }) {
    const defaults = useMemo(() => suggestInputs(headers, rows, target), [headers, rows, target]);
    const [selection, setSelection] = useState({});
    const features = headers.filter(h => h !== target);
    const series = task === 'time-series';
    const selected = selection.task === task && features.includes(selection.value) ? selection.value : undefined;
    const text = selected ?? defaults.text;
    const time = series && selection.task === task && selection.value === '' ? '' : selected ?? defaults.time;
    const config = { headers, rows, target, task, filename, text, time };
    const guide = describeLab(config);
    const python = guide.error ? '' : pythonFor(config);
    return <section className="card p-4">
        <h2 className="h4 fw-bold">Select, train & evaluate</h2>
        <p>Suggestions are starting points, not measured results. Training runs outside this app.</p>
        {(series || task === 'text') && <label className="mb-3">{series ? 'Time column' : 'Text feature'}
            <select className="form-select" value={(series ? time : text) || ''} onChange={e => setSelection({ task, value: e.target.value })}>
                {series && <option value="">CSV order · oldest first</option>}
                {features.map(name => <option value={name} key={name}>{name}</option>)}
            </select>
        </label>}
        {guide.error ? <p role="status" className="ml-note mb-0">{guide.error}</p> : <>
            <div className="ml-note" role="status">
                <h3 className="h5 fw-bold">Start with {guide.start}</h3>
                <p className="mb-1">{guide.reason}</p>
                <p className="mb-0"><strong>Alternative:</strong> {guide.alternative}</p>
                {guide.warning && <p className="mb-0 mt-2 fw-bold">{guide.warning}</p>}
            </div>
            <h3 className="h5 fw-bold mt-4">Compare & save</h3>
            <p>{guide.evaluation}</p>
            <p className="small">Place the download beside <strong>{filename || 'data.csv'}</strong> (original CSV, not preview edits). Remove identifiers and leaking features before export. Install dependencies, then run <code>python train.py</code> or run the notebook. This replaces <code>model.joblib</code>.</p>
            <code className="mb-3">{install}</code>
            <div className="d-flex flex-wrap gap-2">
                <button type="button" className="btn btn-primary" onClick={() => download(python, false)}>Download Python (.py)</button>
                <button type="button" className="btn btn-outline-primary" onClick={() => download(python, true)}>Download notebook (.ipynb)</button>
            </div>
            <details className="mt-3">
                <summary>Review training code</summary>
                <pre className="p-3 border rounded mt-2" style={{ maxHeight: '25rem', overflow: 'auto' }}><code>{python}</code></pre>
            </details>
            <ScoreCheck key={JSON.stringify([task, target, filename, selected])} task={task} metric={guide.metric} />
        </>}
    </section>;
}
