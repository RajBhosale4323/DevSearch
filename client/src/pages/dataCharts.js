// Keep row positions intact: paired charts must drop blanks together, not per axis.
const number = s => /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(s) && Number.isFinite(+s);
const date = s => /^\d{4}-\d\d-\d\d$/.test(s) && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().startsWith(s);
export const format = n => String(Number(n.toPrecision(4)));
export const day = n => new Date(n).toISOString().slice(0, 10);

export function profileColumns(headers, rows) {
    return headers.map((name, index) => {
        const raw = rows.map(row => (row[index] ?? '').trim());
        const valid = raw.filter(Boolean);
        const type = !valid.length ? 'empty' : valid.every(number) ? 'number' : valid.every(date) ? 'date' : 'category';
        const convert = type === 'number' ? Number : type === 'date' ? Date.parse : String;
        const values = raw.map(s => s ? convert(s) : null);
        return { name, index, type, raw, values, missing: rows.length - valid.length, unique: new Set(valid.map(convert)).size };
    });
}

// Scale before subtracting if the range itself overflows.
export function fraction(x, min, max) {
    if (min === max) return 0.5;
    if (!Number.isFinite(max - min)) return (x / 2 - min / 2) / (max / 2 - min / 2);
    return (x - min) / (max - min);
}

function interpolate(a, b, t) {
    return a === b ? a : a * (1 - t) + b * t;
}

function pairs(a, b) {
    return a.values.flatMap((x, i) => x === null || b.values[i] === null ? [] : [[x, b.values[i]]]);
}

export function correlation(points) {
    if (points.length < 2) return null;
    const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    if (x0 === x1 || y0 === y1) return null;
    let mx = 0, my = 0, xx = 0, yy = 0, xy = 0;
    points.forEach(([a, b], i) => {
        const x = fraction(a, x0, x1), y = fraction(b, y0, y1);
        const dx = x - mx, dy = y - my;
        mx += dx / (i + 1);
        my += dy / (i + 1);
        xx += dx * (x - mx);
        yy += dy * (y - my);
        xy += dx * (y - my);
    });
    return Math.max(-1, Math.min(1, xy / Math.sqrt(xx * yy)));
}

// Use only integer positions in snippets, never interpolate CSV content into code.
const field = c => `df.iloc[:, ${c.index}]`;
const numeric = c => `pd.to_numeric(${field(c)})`;
const top = entries => entries.sort((a, b) => b[1] - a[1]).slice(0, 8);

function bars(c, target = false) {
    const counts = new Map();
    for (const s of c.raw) if (s) counts.set(s, (counts.get(s) || 0) + 1);
    const entries = top([...counts]);
    const [label, count] = entries[0];
    return {
        kind: target ? 'target' : 'bar', title: `${target ? 'Target distribution' : 'Category counts'} · ${c.name}`, entries,
        observation: `“${label}” appears in ${count} of ${c.raw.length - c.missing} nonblank rows.`,
        explanation: `Bar length counts rows per value. Showing ${entries.length} of ${counts.size} values, most frequent first.`,
        python: `${field(c)}.value_counts().head(8).sort_values().plot.barh()`,
    };
}

function distribution(c, target = false) {
    const sorted = c.values.filter(x => x !== null).sort((a, b) => a - b);
    const min = sorted[0], max = sorted.at(-1);
    const bins = min === max ? 1 : Math.min(20, Math.ceil(Math.sqrt(sorted.length)));
    const counts = Array(bins).fill(0);
    for (const x of sorted) counts[Math.min(bins - 1, Math.floor(fraction(x, min, max) * bins))]++;
    const edges = Array.from({ length: bins + 1 }, (_, i) => interpolate(min, max, i / bins));
    const stats = [0, .25, .5, .75, 1].map(q => {
        const i = q * (sorted.length - 1);
        return interpolate(sorted[Math.floor(i)], sorted[Math.ceil(i)], i % 1);
    });
    const histogram = {
        kind: target ? 'target' : 'histogram', title: `${target ? 'Target distribution' : 'Histogram'} · ${c.name}`, counts, edges,
        observation: `${sorted.length} observations range from ${format(min)} to ${format(max)}.`,
        explanation: 'Height counts rows in each equal-width interval. Only the final interval includes its right edge.',
        python: `plt.hist(${numeric(c)}.dropna(), bins=${bins})`,
    };
    const box = {
        kind: 'box', title: `Box plot · ${c.name}`, stats,
        observation: `Median ${format(stats[2])}. The middle 50% span ${format(stats[1])} to ${format(stats[3])}.`,
        explanation: 'The box marks the quartiles, the center stroke marks the median and the whiskers reach the minimum and maximum.',
        python: `plt.boxplot(${numeric(c)}.dropna(), whis=(0, 100), vert=False)`,
    };
    return [histogram, box];
}

function trend(d, x) {
    const groups = new Map();
    for (const [time, value] of pairs(d, x)) {
        const [mean, n] = groups.get(time) ?? [value, 0];
        groups.set(time, [interpolate(mean, value, 1 / (n + 1)), n + 1]);
    }
    if (groups.size < 2) return null;
    const points = [...groups].map(([time, [mean]]) => [time, mean]).sort((a, b) => a[0] - b[0]);
    return {
        kind: 'line', title: `Mean ${x.name} by ${d.name}`, points,
        observation: `${day(points[0][0])}: ${format(points[0][1])} · ${day(points.at(-1)[0])}: ${format(points.at(-1)[1])}.`,
        explanation: `Each of ${points.length} dates has one mean. Lines connect observed dates, including across gaps.`,
        python: `${numeric(x)}.groupby(pd.to_datetime(${field(d)})).mean().plot()`,
    };
}

export function buildCharts(columns, target, selected = {}) {
    const charts = [];
    const numbers = columns.filter(c => c.type === 'number');
    const pick = (choices, key) => choices.find(c => c.name === selected[key]) ?? choices[0];
    const x = pick(numbers, 'x');
    const y = pick(numbers.filter(c => c !== x), 'y');
    const category = pick(columns.filter(c => c.type === 'category'), 'category');
    const d = pick(columns.filter(c => c.type === 'date'), 'date');
    const t = columns.find(c => c.name === target && c.type !== 'empty');
    const missing = columns.filter(c => c.missing);
    if (missing.length) {
        const entries = top(missing.map(c => [c.name, c.missing]));
        charts.push({
            kind: 'missing', title: 'Missing values', entries,
            observation: `${entries[0][0]} has ${entries[0][1]} blank cells in ${columns[0].raw.length} rows.`,
            explanation: `Blank or whitespace-only cells count as missing. Showing ${entries.length} of ${missing.length} affected columns.`,
            python: 'counts = df.isna().sum()\ncounts[counts > 0].nlargest(8).sort_values().plot.barh()',
        });
    }
    if (t) charts.push(t.type === 'number' && t.unique > 8 ? distribution(t, true)[0] : bars(t, true));
    if (category && category !== t) charts.push(bars(category));
    if (x) {
        const [hist, box] = distribution(x);
        if (x !== t || x.unique <= 8) charts.push(hist);
        charts.push(box);
        if (d) {
            const line = trend(d, x);
            if (line) charts.push(line);
        }
    }
    if (y) {
        const all = pairs(x, y);
        const r = correlation(all);
        if (all.length >= 2) {
            const step = Math.ceil(all.length / 600);
            charts.push({
                kind: 'scatter', title: `${y.name} vs ${x.name}`, x: x.name, y: y.name,
                points: all.filter((_, i) => i % step === 0),
                observation: `Pearson r ${r === null ? 'is undefined (constant axis)' : `= ${r.toFixed(2)}`} across ${all.length} complete pairs.`,
                explanation: `Each dot pairs values from one row. Correlation describes linear association, not causation.${step > 1 ? ` Displaying one in every ${step} pairs.` : ''}`,
                python: `p = df.iloc[:, [${x.index}, ${y.index}]].apply(pd.to_numeric).dropna().iloc[::${step}]\nplt.scatter(p.iloc[:, 0], p.iloc[:, 1])`,
            });
        }
        const axes = [x, y, ...numbers.filter(c => c !== x && c !== y)].slice(0, 6);
        const matrix = axes.map(a => axes.map(b => correlation(pairs(a, b))));
        const valid = matrix.flatMap((row, i) => row.slice(i + 1)).filter(n => n !== null);
        if (valid.length) charts.push({
            kind: 'heatmap', title: 'Correlation heatmap', labels: axes.map(c => c.name), matrix,
            observation: `Largest absolute correlation between different columns: ${Math.max(...valid.map(Math.abs)).toFixed(2)}.`,
            explanation: `Showing ${axes.length} of ${numbers.length} numeric columns, selections first. Blue is positive, orange negative. A dash means insufficient pairs or no variation.`,
            python: `r = df.iloc[:, [${axes.map(c => c.index).join(', ')}]].apply(pd.to_numeric).corr()\nplt.imshow(r, vmin=-1, vmax=1, cmap='RdBu')\nplt.xticks(range(len(r)), r.columns, rotation=90)\nplt.yticks(range(len(r)), r.columns)\nplt.colorbar()`,
        });
    }
    if (d && !charts.some(c => c.kind === 'line') && d !== t) {
        charts.push({ ...bars(d), kind: 'date', title: `Date counts · ${d.name}` });
    }
    return { charts, selection: { x, y, category, date: d } };
}
