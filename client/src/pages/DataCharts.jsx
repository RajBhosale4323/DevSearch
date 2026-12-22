import React, { useMemo, useRef, useState } from 'react';
import { buildCharts, day, format, fraction, profileColumns } from './dataCharts.js';
import './dataCharts.css';

const blue = '#38499d';
const teal = '#08786d';
const short = (s, limit) => Array.from(s).length <= limit ? s : `${Array.from(s).slice(0, limit - 1).join('')}…`;
const setup = filename => `import pandas as pd
import matplotlib.pyplot as plt

df = pd.read_csv(${JSON.stringify(filename)}, dtype=str, keep_default_na=False, skip_blank_lines=False)
df = df.apply(lambda col: col.str.strip()).replace('', pd.NA)
`;

function Bars({ entries }) {
    const height = Math.min(44, 248 / entries.length);
    return entries.map(([label, count], i) => <g key={i} transform={`translate(0 ${52 + i * height})`}>
        <title>{`${label}: ${count}`}</title>
        <text x="152" y="18" textAnchor="end">{short(label, 14)}</text>
        <rect x="162" width={260 * count / entries[0][1]} height="23" rx="3" fill={i ? blue : teal} />
        <text x={170 + 260 * count / entries[0][1]} y="18">{count}</text>
    </g>);
}

function Grid({ low, high }) {
    return [0, .5, 1].map(t => <g key={t} transform={`translate(0 ${254 - 190 * t})`}>
        <line x1="104" x2="458" stroke="#cbd5e1" />
        {(low !== high || t === .5) && <text x="96" y="5" textAnchor="end" fontSize="14">{format(low * (1 - t) + high * t)}</text>}
    </g>);
}

function Histogram({ counts, edges }) {
    const max = Math.max(...counts);
    const width = 354 / counts.length;
    return <>
        <Grid low={0} high={max} />
        {counts.map((n, i) => <rect key={i} x={104 + i * width} y={254 - 190 * n / max} width={width - 2} height={190 * n / max} fill={blue}>
            <title>{`${edges[i]} – ${edges[i + 1]}: ${n}`}</title>
        </rect>)}
        <text x="104" y="280">{format(edges[0])}</text>
        <text x="458" y="280" textAnchor="end">{format(edges.at(-1))}</text>
        <text x="16" y="45" fontSize="14">Rows</text>
    </>;
}

function Points({ chart }) {
    const line = chart.kind === 'line';
    const xs = chart.points.map(p => p[0]), ys = chart.points.map(p => p[1]);
    const left = Math.min(...xs), right = Math.max(...xs), low = Math.min(...ys), high = Math.max(...ys);
    const coords = chart.points.map(([x, y]) => [104 + 354 * fraction(x, left, right), 254 - 190 * fraction(y, low, high)]);
    const label = line ? day : format;
    return <>
        <Grid low={low} high={high} />
        {line && <polyline points={coords.map(p => p.join(',')).join(' ')} stroke={blue} strokeWidth="3" fill="none" />}
        {(!line || coords.length <= 100) && coords.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="4.5" fill={teal} opacity={line ? 1 : .65}>
            <title>{`${label(xs[i])}: ${ys[i]}`}</title>
        </circle>)}
        <text x="104" y="280">{label(left)}</text>
        <text x="458" y="280" textAnchor="end">{label(right)}</text>
        {!line && <text x="250" y="307" textAnchor="middle">X: {short(chart.x, 16)} · Y: {short(chart.y, 16)}</text>}
    </>;
}

function Heatmap({ labels, matrix }) {
    const size = 228 / labels.length;
    return labels.map((label, i) => <g key={i}>
        <text x="224" y={68 + size * (i + .5)} textAnchor="end">{i + 1}. {short(label, 17)}</text>
        <text x={236 + size * (i + .5)} y="55" textAnchor="middle">{i + 1}</text>
        {matrix[i].map((r, j) => <g key={j} transform={`translate(${236 + j * size} ${62 + i * size})`}>
            <title>{`${label} × ${labels[j]}: ${r ?? 'undefined'}`}</title>
            <rect width={size - 1} height={size - 1} fill={r < 0 ? '#9c370a' : blue} opacity={r === null ? .05 : .1 + .9 * Math.abs(r)} />
            <text x={size / 2} y={size / 2 + 5} fontSize="13" fill={Math.abs(r) > .6 ? 'white' : '#10182d'} textAnchor="middle">
                {r === null ? '–' : r.toFixed(2).replace(/^(-?)0\./, '$1.')}
            </text>
        </g>)}
    </g>);
}

function Box({ stats }) {
    const [min, q1, median, q3, max] = stats.map(n => 40 + 420 * fraction(n, stats[0], stats[4]));
    return <>
        <path d={`M${min} 126v60m0 -30H${max}m0 -30v60`} stroke={blue} strokeWidth="3" />
        <rect x={q1} y="101" width={q3 - q1} height="110" stroke={blue} strokeWidth="3" fill="#dce5ff" />
        <line x1={median} x2={median} y1="101" y2="211" stroke={teal} strokeWidth="5" />
        <text x="250" y="74" textAnchor="middle">Median {format(stats[2])}</text>
        <text x="25" y="259">Min {format(stats[0])}</text>
        <text x="475" y="259" textAnchor="end">Max {format(stats[4])}</text>
        <text x="250" y="299" textAnchor="middle">Q1 {format(stats[1])} · Q3 {format(stats[3])}</text>
    </>;
}

async function rasterize(xml) {
    // img-src permits data: but not blob:. Only the download link needs a blob URL.
    const image = new Image();
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = 1500;
    canvas.height = 960;
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    return new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
}

function Chart({ chart, filename }) {
    const ref = useRef(null);
    const [error, setError] = useState(false);
    async function download(extension) {
        setError(false);
        try {
            // Strip characters forbidden by XML 1.0 before exporting CSV labels.
            // oxlint-disable-next-line no-control-regex
            const xml = new XMLSerializer().serializeToString(ref.current).replace(/[^\x09\x0A\x0D\x20-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '');
            const file = extension === 'png' ? await rasterize(xml) : new Blob([xml], { type: 'image/svg+xml' });
            const link = document.createElement('a');
            link.href = URL.createObjectURL(file);
            link.download = `${chart.kind}.` + extension;
            link.click();
            setTimeout(() => URL.revokeObjectURL(link.href), 30000);
        } catch {
            setError(true);
        }
    }
    return <article className="dc-figure">
        <h3 className="h5">{chart.title}</h3>
        <svg ref={ref} xmlns="http://www.w3.org/2000/svg" width="500" height="320" viewBox="0 0 500 320" role="img" aria-label={chart.title} fontFamily="sans-serif" fontSize="16" fill="#182744">
            <title>{chart.title}</title><desc>{chart.observation} {chart.explanation}</desc>
            <rect width="500" height="320" fill="white" />
            <text x="250" y="26" textAnchor="middle" fontWeight="bold">{short(chart.title, 40)}</text>
            {chart.entries && <Bars {...chart} />}
            {chart.counts && <Histogram {...chart} />}
            {chart.points && <Points chart={chart} />}
            {chart.matrix && <Heatmap {...chart} />}
            {chart.stats && <Box {...chart} />}
        </svg>
        <p><strong>Observation:</strong> {chart.observation}</p>
        <p>{chart.explanation}</p>
        <div className="dc-download">Download {['svg', 'png'].map(ext => <button className="paper-btn" key={ext} type="button" aria-label={`Download ${chart.title} as ${ext.toUpperCase()}`} onClick={() => download(ext)}>{ext.toUpperCase()}</button>)}</div>
        {error && <p role="alert">Image export failed. Try another format.</p>}
        <details><summary>Python code</summary>
            <p>Example for a CSV with the same rows and column order. Not run here.</p>
            <pre><code>{`${setup(filename)}${chart.python}\nplt.tight_layout()\nplt.show()`}</code></pre>
        </details>
    </article>;
}

const selectors = { x: 'Numeric / X', y: 'Compare / Y', category: 'Category', date: 'Date' };

export default function DataCharts({ headers, rows, target, filename = 'data.csv' }) {
    const [selected, setSelected] = useState({});
    const columns = useMemo(() => profileColumns(headers, rows), [headers, rows]);
    const { charts, selection } = useMemo(() => buildCharts(columns, target, selected), [columns, target, selected]);
    return <section className="data-charts card p-3">
        <h2 className="h4 fw-bold">Explore graphs</h2>
        <p>Generated in your browser. Plots skip blank values and recognize YYYY-MM-DD dates.</p>
        <div className="dc-controls">
            {Object.entries(selectors).map(([key, label]) => selection[key] && <label key={key}>{label}
                <select className="form-select" value={selection[key].name} onChange={event => setSelected({ ...selected, [key]: event.target.value })}>
                    {columns.filter(c => c.type === selection[key].type && (key !== 'y' || c !== selection.x)).map(c => <option key={c.index} value={c.name}>{c.name}</option>)}
                </select>
            </label>)}
        </div>
        {!charts.length && <p role="status">Add rows to generate graphs.</p>}
        <div className="dc-grid">{charts.map(chart => <Chart key={chart.kind} chart={chart} filename={filename} />)}</div>
    </section>;
}
