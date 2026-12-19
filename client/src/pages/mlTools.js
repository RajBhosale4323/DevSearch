export const limits = { bytes: 2 * 1024 * 1024, rows: 10000, columns: 100, cells: 200000, field: 8192 };

function checkSize(bytes) {
    if (bytes > limits.bytes) throw new Error('Choose a CSV of 2 MiB or less.');
}

export async function readCsv(file) {
    checkSize(file.size);
    const buffer = await file.arrayBuffer();
    let text;
    try {
        text = new TextDecoder('utf-8', { fatal: true }).decode(buffer);
    } catch {
        throw new Error('Save the file as UTF-8 CSV and try again.');
    }
    return parseCsv(text);
}

export function parseCsv(text) {
    checkSize(text.length);
    checkSize(new TextEncoder().encode(text).length);
    if (text.includes('\0')) throw new Error('Expected a text CSV, not binary data.');
    const rows = [];
    let headers;
    let row = [];
    let field = '';
    let quoted = false;
    let closed = false;
    let record = 1;

    function finishField() {
        if (row.length >= limits.columns) throw new Error('Maximum 100 columns.');
        row.push(field);
        field = '';
        closed = false;
    }

    function finishRow() {
        if (!row.length && !field && !closed) return; // Ignore empty physical lines only.
        finishField();
        if (!headers) {
            const names = row.map(value => value.trim());
            if (names.includes('') || new Set(names).size !== names.length) {
                throw new Error('Give every column a unique, nonempty header.');
            }
            headers = row;
        } else {
            if (row.length !== headers.length) {
                throw new Error(`Record ${record}: expected ${headers.length} fields, found ${row.length}.`);
            }
            if (rows.length >= limits.rows || (rows.length + 1) * row.length > limits.cells) {
                throw new Error('Maximum 10,000 data rows and 200,000 data cells.');
            }
            rows.push(row);
        }
        row = [];
        record++;
    }

    for (let i = text.startsWith('\uFEFF') ? 1 : 0; i < text.length; i++) {
        const char = text[i];
        if (quoted) {
            if (char !== '"') field += char;
            else if (text[i + 1] === '"') {
                field += '"';
                i++;
            } else {
                quoted = false;
                closed = true;
            }
        } else if (char === ',') finishField();
        else if (char === '\r' || char === '\n') {
            finishRow();
            if (char === '\r' && text[i + 1] === '\n') i++;
        } else if (closed || (char === '"' && field)) {
            throw new Error(`Record ${record}: unexpected character near a quote.`);
        } else if (char === '"') quoted = true;
        else field += char;
        if (field.length > limits.field) throw new Error(`Record ${record}: field exceeds 8,192 characters.`);
    }
    if (quoted) throw new Error(`Record ${record}: missing closing quote.`);
    finishRow();
    if (!rows.length) throw new Error('Include a header and at least one data row.');
    return { headers, rows };
}

const blank = value => !value.trim();
const numeric = value => /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(value) && Number.isFinite(Number(value));

export function cleanRows(rows, options) {
    const seen = new Set();
    const result = [];
    let missing = 0;
    for (const source of rows) {
        const row = options.trim ? source.map(value => value.trim()) : source;
        let blanks = 0;
        for (const cell of row) if (blank(cell)) blanks++;
        if (options.dropMissing && blanks) continue;
        if (options.dropEmpty && blanks === row.length) continue;
        if (options.dedupe) {
            const key = JSON.stringify(row);
            if (seen.has(key)) continue;
            seen.add(key);
        }
        result.push(row);
        missing += blanks;
    }
    return { rows: result, missing };
}

function spreadsheetCell(value) {
    // Protect headers too. Preserve strict signed decimals, not expressions like -1+2.
    const risky = /^[\p{Z}\p{Cf}\p{Cc}]*[=+@＝＋＠－\t\r\n-]/u.test(value);
    const prefix = risky && !numeric(value) ? "'" : '';
    return `"${prefix}${value.replaceAll('"', '""')}"`;
}

export function spreadsheetCsv(headers, rows) {
    return [headers, ...rows].map(row => row.map(spreadsheetCell).join(',')).join('\r\n');
}

// Only variation matters here. Avoid allocating a column and a set of all its values.
function describeFeature(rows, index) {
    let firstValue;
    let varies = false;
    let missing = false;
    let allNumeric = true;
    for (const row of rows) {
        const value = row[index];
        if (blank(value)) {
            missing = true;
            continue;
        }
        firstValue ??= value;
        if (value !== firstValue) varies = true;
        if (allNumeric && !numeric(value.trim())) allNumeric = false;
    }
    return { varies, missing, allNumeric };
}

export function suggestModel(rows, task, target) {
    const cluster = task === 'clustering';
    if (!rows.length) return { error: 'No rows left. Relax the cleaning options.' };
    if (!cluster && (!Number.isInteger(target) || target < 0 || target >= rows[0].length)) {
        return { error: 'Choose a target column to predict.' };
    }
    const data = cluster ? rows : rows.filter(row => !blank(row[target]));
    if (data.length < 2) return { error: 'Need at least two usable rows. Check for missing targets.' };
    const notes = [];
    if (data.length < rows.length) notes.push(`Ignored ${rows.length - data.length} rows without a target for this suggestion only.`);
    if (data.length < 50) notes.push('Small sample: collect more examples before judging model quality.');
    let outcome = 'No target';
    if (!cluster) {
        const labels = data.map(row => row[target]);
        const regression = task === 'regression';
        if (regression && !labels.every(value => numeric(value.trim()))) {
            return { error: 'Regression needs a numeric target. Choose another column or try classification.' };
        }
        const count = new Set(regression ? labels.map(Number) : labels).size;
        if (count < 2) return { error: 'The target must have at least two distinct values.' };
        if (!regression && count === data.length) return { error: 'Every label is unique. Check for an ID or consider regression for measurements.' };
        outcome = regression ? 'Numeric target' : `${count} classes`;
    }

    let numbers = 0;
    let text = 0;
    let gaps = false;
    data[0].forEach((_, index) => {
        if (!cluster && index === target) return;
        const feature = describeFeature(data, index);
        if (!feature.varies) return;
        if (feature.missing) gaps = true;
        if (feature.allNumeric) numbers++;
        else text++;
    });
    if (!numbers && !text) return { error: 'Add a feature that varies across usable rows.' };
    if (gaps) notes.push('Handle missing features before fitting. Learn any imputation from training data only.');
    if (text) notes.push('Exclude identifiers. One-hot encode categories or use TF-IDF for free text.');
    const profile = `${outcome} · ${data.length} usable rows · ${numbers} numeric and ${text} text features with variation`;
    if (!cluster && data.length >= 500 && numbers >= 2 && !text) {
        return {
            profile, notes,
            model: task === 'classification' ? 'Random forest classifier' : 'Random forest regressor',
            reason: 'With at least 500 rows and multiple numeric features, try trees to capture interactions. Compare against a linear baseline on held-out data.',
        };
    }
    if (numbers) notes.push('Scale numeric features so larger units do not dominate.');
    if (cluster) {
        return {
            profile, notes,
            model: data.length >= 5000 ? 'MiniBatch K-means' : 'K-means',
            reason: data.length >= 5000 ? 'Use batches to explore larger sets with fewer rows per update.' : 'Try grouping similar rows around centers. Compare several group counts.',
        };
    }
    const classify = task === 'classification';
    const wide = numbers + text >= data.length;
    return {
        profile, notes,
        model: classify ? 'Logistic regression' : 'Ridge regression',
        reason: [
            classify ? 'Estimate class probabilities with a linear baseline.' : 'Predict a quantity with a penalty on large coefficients.',
            wide ? 'With as many features as examples or more, use regularization to limit overfitting.' : '',
            classify ? 'Check per-class recall on held-out rows.' : 'Compare held-out mean absolute error against a median prediction.',
        ].filter(Boolean).join(' '),
    };
}
