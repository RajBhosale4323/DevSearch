import React, { useMemo, useState } from 'react';
import { parseCsv, readCsv, spreadsheetCsv } from './mlTools.js';
import { globalSteps, operations, prepare, profile, pythonRecipe } from './dataPrep.js';
import DataCharts from './DataCharts';
import ModelLab from './ModelLab';
import './MLTools.css';

const sample = `Visits,Minutes,Plan,Renewed
3,12,Basic,No
7,35, Plus ,Yes
4,,Basic,No
7,35,Plus,Yes
12,43,Plus,Yes
2,8,Basic,No`;

function download(name, content, type) {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([content], { type }));
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}

function Preview({ data: { headers, rows }, label }) {
    return <div className="table-responsive ml-table" tabIndex={0} role="region" aria-label={label}>
        <table className="table table-bordered mb-0">
            <caption className="caption-top">{label} · first {Math.min(rows.length, 10)} of {rows.length} rows. A dash marks a blank.</caption>
            <thead><tr>{headers.map(name => <th key={name} scope="col">{name}</th>)}</tr></thead>
            <tbody>{rows.slice(0, 10).map((row, i) => <tr key={i}>{row.map((value, j) =>
                <td key={j}>{value.trim() ? value : <span aria-label="blank">—</span>}</td>)}</tr>)}</tbody>
        </table>
    </div>;
}

const format = n => Number(n.toPrecision(6)).toString();
function Profile({ data, target, task }) {
    const { columns, missing, duplicates, empty } = useMemo(() => profile(data), [data]);
    const outcome = columns.find(c => c.name === target);
    const warnings = [];
    if (duplicates) warnings.push(`${duplicates} repeated rows. Check for overlap before splitting.`);
    if (empty) warnings.push(`${empty} entirely blank rows.`);
    if (data.rows.length < 50) warnings.push('Small sample. Model estimates may be unstable.');
    if (task !== 'clustering') {
        if (outcome.missing) warnings.push(`${outcome.missing} missing targets. Avoid inventing labels.`);
        if (outcome.unique < 2) warnings.push('The target needs at least two distinct values.');
        if (['regression', 'time-series'].includes(task) && outcome.type !== 'Number') warnings.push('Select a numeric target for this goal.');
        if (['classification', 'text'].includes(task) && outcome.unique > 1 && outcome.frequency >= .8 * (data.rows.length - outcome.missing)) warnings.push('One class accounts for at least 80% of known targets. Check recall per class.');
    }
    return <section className="card ml-panel" id="ml-profile">
        <h2 className="h4 fw-bold">Source profile</h2>
        <div className="ml-metrics">{Object.entries({ Rows: data.rows.length, Columns: columns.length, 'Blank cells': missing, 'Duplicate rows': duplicates }).map(([name, count]) =>
            <div key={name}><strong>{count.toLocaleString()}</strong>{name}</div>)}</div>
        {warnings.length > 0 && <ul className="ml-note">{warnings.map(text => <li key={text}>{text}</li>)}</ul>}
        <Preview data={data} label="CSV preview" />
        <div className="table-responsive ml-table" tabIndex={0} role="region" aria-label="Column statistics">
            <table className="table table-bordered mb-0">
                <caption className="caption-top">Column statistics · ignores spaces around values and excludes blanks. Outliers use 1.5 × IQR.</caption>
                <thead><tr>{['Column', 'Type', 'Missing', 'Distinct', 'Distribution', 'Warnings'].map(key => <th key={key} scope="col">{key}</th>)}</tr></thead>
                <tbody>{columns.map(c => <tr key={c.name}>
                    <td>{c.name}{c.name === target && task !== 'clustering' && <strong> · target</strong>}</td><td>{c.type}</td>
                    <td>{c.missing} ({(100 * c.missing / data.rows.length).toFixed(1)}%)</td><td>{c.unique}</td>
                    <td>{c.type === 'Number' ? `Min ${format(c.min)} · Max ${format(c.max)}\nMean ${format(c.mean)} · Median ${format(c.median)}` : c.mode ? `Top: ${c.mode.slice(0, 100)} (${c.frequency})` : '—'}</td>
                    <td>{c.warnings.join(' · ') || '—'}</td>
                </tr>)}</tbody>
            </table>
        </div>
    </section>;
}

function Cleaner({ data, target, onApply }) {
    const [history, setHistory] = useState([]);
    const [draft, setDraft] = useState({ kind: 'auto', name: data.headers[0], value: '', find: '' });
    const [pending, setPending] = useState(null);
    const [error, setError] = useState('');
    const current = history.at(-1)?.data || data;
    const { kind, find, value } = draft;
    const name = current.headers.includes(draft.name) ? draft.name : current.headers[0];
    const shown = pending?.data || current;
    const before = useMemo(() => profile(current), [current]);
    const after = useMemo(() => shown === current ? before : profile(shown), [shown, current, before]);
    const code = useMemo(() => pythonRecipe(data.filename, history.map(item => item.step)), [data.filename, history]);
    function clearPreview() {
        setPending(null);
        setError('');
    }
    function update(event) {
        clearPreview();
        setDraft({ ...draft, [event.target.name]: event.target.value });
    }
    function preview() {
        clearPreview();
        const step = { kind };
        if (!globalSteps.includes(kind)) step.name = name;
        if (kind === 'replace') step.find = find;
        if (['replace', 'fill'].includes(kind)) step.value = value;
        try {
            const result = prepare(current, step, target);
            if (!result.rows.length) throw new Error('This removes every row. Choose another operation.');
            const removed = current.rows.length - result.rows.length;
            const dropped = current.headers.length - result.headers.length;
            const changed = !removed && !dropped && result.rows.reduce((sum, row, i) => sum + row.filter((v, j) => v !== current.rows[i][j]).length, 0);
            if (!removed && !dropped && !changed) throw new Error('No changes needed for this operation.');
            const effect = removed ? `${removed} row${removed === 1 ? '' : 's'} removed` : dropped ? '1 column removed' : `${changed} cell${changed === 1 ? '' : 's'} changed`;
            setPending({ step, data: result, label: `${operations[kind]}${step.name ? ` · ${name}` : ''} — ${effect}` });
        } catch (err) {
            setError(err.message);
        }
    }
    function commit(next) {
        clearPreview();
        setHistory(next);
        onApply(next.at(-1)?.data || data);
    }
    return <section className="card ml-panel" id="ml-clean">
        <h2 className="h4 fw-bold">Clean &amp; export</h2>
        <p>Work on a copy. Charts can compare applied edits with the original. Training exports start from the original CSV. For evaluation, fit cleaning statistics on training data only.</p>
        <div className="ml-fields">
            <label>Operation<select className="form-select" name="kind" value={kind} onChange={update}>
                {Object.entries(operations).map(([key, text]) => <option key={key} value={key}>{text}</option>)}
            </select></label>
            {!globalSteps.includes(kind) && <label>Column<select className="form-select" name="name" value={name} onChange={update}>
                {current.headers.map(h => <option key={h} value={h}>{h}</option>)}
            </select></label>}
            {kind === 'replace' && <label>Find<input className="form-control" name="find" maxLength={512} value={find} onChange={update} /></label>}
            {['replace', 'fill'].includes(kind) && <label>New value<input className="form-control" name="value" maxLength={512} value={value} onChange={update} /></label>}
        </div>
        {kind === 'auto' && <p className="small">Trim spaces, remove fully blank rows, then keep the first copy of each row. No missing values are guessed.</p>}
        {['cap', 'remove'].includes(kind) && <p className="small">Use the range Q1 − 1.5 × IQR to Q3 + 1.5 × IQR. Blanks are preserved.</p>}
        <div className="d-flex flex-wrap gap-2">
            <button className="btn btn-primary" disabled={history.length >= 20} onClick={preview}>Preview changes</button>
            <button className="btn btn-outline-secondary" disabled={!history.length} onClick={() => commit(history.slice(0, -1))}>Undo</button>
            <button className="btn btn-outline-secondary" disabled={!history.length} onClick={() => commit([])}>Reset cleaning</button>
        </div>
        {history.length >= 20 && <p role="status">20 steps applied. Undo or reset to make more changes.</p>}
        {error && <p className="text-danger mt-2" role="alert">{error}</p>}
        {pending && <p role="status" className="ml-note">{pending.label} · Blanks {before.missing} → {after.missing} · Duplicates {before.duplicates} → {after.duplicates}</p>}
        {(pending || history.length > 0) && <Preview data={shown} label={pending ? 'Proposed result' : 'Export preview'} />}
        {pending && <div className="d-flex gap-2 flex-wrap my-2">
            <button className="btn btn-success" onClick={() => commit([...history, pending])}>Apply changes</button>
            <button className="btn btn-outline-secondary" onClick={clearPreview}>Discard preview</button>
        </div>}
        <p className="ml-summary mt-3" role="status">Applied history ({history.length}) · {current.rows.length} rows · {current.headers.length} columns · {before.missing} blank cells</p>
        {!!history.length && <ol>{history.map((entry, i) => <li key={i}>{entry.label}</li>)}</ol>}
        <div className="d-flex gap-2 flex-wrap mt-2">
            <button className="btn btn-primary" disabled={!!pending} onClick={() => download('cleaned.csv', '\uFEFF' + spreadsheetCsv(current.headers, current.rows), 'text/csv;charset=utf-8')}>Download cleaned CSV</button>
            <button className="btn btn-outline-primary" disabled={!!pending} onClick={() => download('clean.py', code, 'text/plain;charset=utf-8')}>Download Python code</button>
        </div>
        <p className="small mt-2">Formula-like cells get a leading apostrophe on export. Import untrusted CSV as text in your spreadsheet.</p>
        <details><summary>Python recipe · applied steps only</summary><pre tabIndex={0}>{code}</pre></details>
    </section>;
}

function Worksheet({ dataset }) {
    const { headers, rows, filename } = dataset;
    const [target, setTarget] = useState(headers.at(-1));
    const [cleaned, setCleaned] = useState(dataset);
    const [original, setOriginal] = useState(false);
    const view = original ? dataset : cleaned;
    const [task, setTask] = useState('classification');
    return <>
        <section className="card ml-panel">
            <h2 className="h4 fw-bold">Set your goal</h2>
            <div className="ml-fields">
                <label>Goal<select className="form-select" value={task} onChange={event => setTask(event.target.value)}>
                    <option value="classification">Classification · predict a category</option>
                    <option value="regression">Regression · predict a number</option>
                    <option value="clustering">Clustering · find groups</option>
                    <option value="time-series">Time series · forecast values</option>
                    <option value="text">Text · classify documents</option>
                </select></label>
                <label>Target column{task === 'clustering' && ' (not required)'}<select className="form-select" disabled={task === 'clustering'} value={target} onChange={event => setTarget(event.target.value)}>
                    {headers.map(name => <option key={name} value={name}>{name}</option>)}
                </select></label>
            </div>
            <nav className="d-flex flex-wrap gap-3" aria-label="Workspace sections">
                <a href="#ml-profile">Profile</a><a href="#ml-clean">Clean &amp; export</a><a href="#ml-charts">Charts</a><a href="#ml-models">Models</a>
            </nav>
        </section>
        <Profile data={dataset} task={task} target={target} />
        <Cleaner data={dataset} target={target} onApply={setCleaned} />
        <div id="ml-charts">
            {cleaned !== dataset && <label className="mb-2"><input type="checkbox" checked={original}
                onChange={event => setOriginal(event.target.checked)} /> Show original data instead of cleaned rows</label>}
            <DataCharts headers={view.headers} rows={view.rows} target={task === 'clustering' ? '' : target}
                filename={view === dataset ? filename : 'cleaned.csv'} />
        </div>
        <div id="ml-models"><ModelLab headers={headers} rows={rows} target={target} task={task} filename={filename} /></div>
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
            setDataset({ ...csv, filename: file ? file.name : 'plan-renewals.csv', isSample: !file });
        } catch (err) {
            setError(err instanceof DOMException ? 'Could not read this file. Try another CSV.' : err.message);
        } finally {
            setBusy(false);
        }
    }

    return (
        <section className="ml-tools my-4">
            <h1 className="display-5 fw-bold text-dark mb-2">AI / ML tools</h1>
            <p>Profile, clean and explore your data locally. Your CSV stays in this browser.</p>
            <section className="card ml-panel">
                <h2 className="h4 fw-bold"><label htmlFor="ml-file">Choose a CSV</label></h2>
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
                {dataset && <p role="status" className="mt-2 mb-0">Source: <strong>{dataset.filename}</strong></p>}
                {dataset?.isSample && <div><button type="button" className="btn btn-link px-0" onClick={() => download(dataset.filename, sample, 'text/csv;charset=utf-8')}>Download sample for Python</button></div>}
            </section>
            {dataset && <Worksheet dataset={dataset} />}
        </section>
    );
}
