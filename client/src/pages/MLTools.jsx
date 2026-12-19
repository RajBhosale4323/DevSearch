import React, { useMemo, useState } from 'react';
import { cleanRows, parseCsv, readCsv, spreadsheetCsv, suggestModel } from './mlTools.js';
import './MLTools.css';

const sample = `Visits,Minutes,Plan,Renewed
3,12,Basic,No
7,35, Plus ,Yes
4,,Basic,No
7,35,Plus,Yes
12,43,Plus,Yes
2,8,Basic,No`;

const cleaningOptions = {
    trim: 'Trim spaces around values',
    dropEmpty: 'Remove entirely blank rows',
    dropMissing: 'Remove rows with any blank cell',
    dedupe: 'Keep only the first copy of each row',
};

function download(headers, rows) {
    const file = new Blob(['\uFEFF', spreadsheetCsv(headers, rows)], { type: 'text/csv;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = 'cleaned.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}

function ModelGuide({ headers, rows }) {
    const [task, setTask] = useState('classification');
    const [target, setTarget] = useState(headers.length - 1);
    const guide = useMemo(() => suggestModel(rows, task, target), [rows, task, target]);
    return (
        <section className="card p-4">
            <h2 className="h4 fw-bold">3. Pick a starting model</h2>
            <p>Rule-based suggestions use the cleaned rows, not measured accuracy.</p>
            <div className="row g-3 mb-3">
                <label className="col-md-6">Task
                    <select className="form-select" value={task} onChange={event => setTask(event.target.value)}>
                        <option value="classification">Classification · predict a category</option>
                        <option value="regression">Regression · predict a number</option>
                        <option value="clustering">Clustering · find groups</option>
                    </select>
                </label>
                {task !== 'clustering' && (
                    <label className="col-md-6">Target column
                        <select className="form-select" value={target} onChange={event => setTarget(Number(event.target.value))}>
                            {headers.map((name, i) => <option key={i} value={i}>{name}</option>)}
                        </select>
                    </label>
                )}
            </div>
            <div className="ml-note" role="status">
                {guide.error || <>
                    <h3 className="h5 fw-bold">{guide.model}</h3>
                    <p className="small mb-1">{guide.profile}</p>
                    <p className="mb-1">{guide.reason}</p>
                    <ul className="mb-0">{guide.notes.map(note => <li key={note}>{note}</li>)}</ul>
                </>}
            </div>
        </section>
    );
}

function Worksheet({ dataset }) {
    const [options, setOptions] = useState({});
    const { headers } = dataset;
    const { rows, missing } = useMemo(() => cleanRows(dataset.rows, options), [dataset, options]);
    return <>
        <section className="card p-4">
            <div className="d-flex flex-wrap justify-content-between align-items-center mb-2">
                <h2 className="h4 fw-bold mb-0">2. Clean & preview</h2>
                <button type="button" className="btn btn-link" onClick={() => setOptions({})}>Reset cleaning</button>
            </div>
            <div className="row g-2 mb-3">
                {Object.entries(cleaningOptions).map(([key, label]) => (
                    <label key={key} className="col-md-6">
                        <input className="form-check-input me-2" type="checkbox" checked={!!options[key]}
                            onChange={event => setOptions({ ...options, [key]: event.target.checked })} />
                        {label}
                    </label>
                ))}
            </div>
            <p role="status" className="ml-summary">
                {rows.length} of {dataset.rows.length} rows · {headers.length} columns · {missing} blank cells
            </p>
            {rows.length > 0 && (
                <div className="table-responsive mb-3" tabIndex={0} role="region" aria-label="CSV preview">
                    <table className="table table-bordered mb-0">
                        <caption className="caption-top">Showing the first {Math.min(rows.length, 10)} rows. A dash marks a blank cell.</caption>
                        <thead><tr>{headers.map((name, i) => <th scope="col" key={i}>{name}</th>)}</tr></thead>
                        <tbody>{rows.slice(0, 10).map((row, i) => (
                            <tr key={i}>{row.map((value, j) => <td key={j}>{value.trim() ? value : <span aria-label="blank">—</span>}</td>)}</tr>
                        ))}</tbody>
                    </table>
                </div>
            )}
            <div>
                <button type="button" className="btn btn-primary" disabled={!rows.length} onClick={() => download(headers, rows)}>
                    Download cleaned CSV
                </button>
                <p className="small text-secondary mt-2 mb-0">Formula-like cells get a leading apostrophe on export. Import untrusted CSV as text in your spreadsheet.</p>
            </div>
        </section>
        <ModelGuide headers={headers} rows={rows} />
    </>;
}

export default function MLTools() {
    const [dataset, setDataset] = useState(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    async function load(file) {
        setError('');
        setDataset(null);
        setBusy(true);
        try {
            const csv = file ? await readCsv(file) : parseCsv(sample);
            setDataset({ ...csv, name: file ? file.name : 'Sample · plan renewals' });
        } catch (err) {
            setError(err instanceof DOMException ? 'Could not read this file. Try another CSV.' : err.message);
        } finally {
            setBusy(false);
        }
    }

    return (
        <section className="ml-tools my-4">
            <h1 className="display-5 fw-bold text-dark mb-2">AI / ML tools</h1>
            <p>Explore a CSV in your browser. Nothing is uploaded and no model is trained.</p>
            <section className="card p-4">
                <h2 className="h4 fw-bold"><label htmlFor="ml-file">1. Choose a CSV</label></h2>
                <p id="ml-limits" className="small text-secondary">UTF-8, comma-separated, with unique headers. Up to 2 MiB, 10,000 rows, 100 columns and 200,000 cells. Empty lines are skipped.</p>
                <div className="d-flex flex-wrap gap-2">
                    <input type="file" className="form-control" id="ml-file" aria-describedby="ml-limits" accept=".csv,text/csv"
                        disabled={busy} onChange={event => {
                            const file = event.target.files[0];
                            event.target.value = '';
                            if (file) load(file);
                        }} />
                    {dataset ? <button className="btn btn-outline-secondary" type="button" onClick={() => setDataset(null)}>Clear data</button>
                        : <button className="btn btn-outline-primary" type="button" disabled={busy} onClick={() => load(null)}>Try sample data</button>}
                </div>
                {busy && <span role="status">Reading CSV…</span>}
                {error && <p className="text-danger mt-2 mb-0" role="alert">{error}</p>}
                {dataset && <p role="status" className="mt-2 mb-0">Working on: <strong>{dataset.name}</strong></p>}
            </section>
            {dataset && <Worksheet dataset={dataset} />}
        </section>
    );
}
