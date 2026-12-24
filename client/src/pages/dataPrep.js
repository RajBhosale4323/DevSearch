import { cleanRows } from './mlTools.js';

const numericPattern = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
const isNumber = value => numericPattern.test(value) && Number.isFinite(Number(value));
const isDate = value => /^\d{4}-\d\d-\d\d$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().startsWith(value);

function quantile(sorted, p) {
    const pos = (sorted.length - 1) * p;
    const weight = pos % 1;
    return sorted[Math.floor(pos)] * (1 - weight) + sorted[Math.ceil(pos)] * weight;
}

function describe(name, cells) {
    const values = cells.map(cell => cell.trim()).filter(Boolean);
    const counts = new Map();
    for (const value of values) counts.set(value, (counts.get(value) || 0) + 1);
    let mode;
    for (const [value, count] of counts) if (count > (counts.get(mode) || 0)) mode = value;
    const missing = cells.length - values.length;
    const unique = counts.size;
    const warnings = [];
    if (missing) warnings.push(`${missing} missing`);
    if (unique === 1) warnings.push('Constant');
    if (unique >= 10 && unique === values.length) warnings.push('All unique · check for IDs');
    if (cells.some(v => v !== v.trim())) warnings.push('Outer spaces');
    const column = { name, missing, unique, mode, frequency: counts.get(mode) || 0, warnings };
    if (!unique) return { ...column, type: 'Empty' };
    const numbers = values.filter(isNumber).map(Number);
    if (numbers.length !== values.length) {
        if (numbers.length) warnings.push('Mixed numeric and text');
        const type = values.every(isDate) ? 'Date' : values.every(v => /^(yes|no|true|false)$/i.test(v)) ? 'Boolean'
            : unique <= 20 && values.every(v => v.length < 60) ? 'Category' : 'Text';
        return { ...column, type };
    }
    numbers.sort((a, b) => a - b);
    const q1 = quantile(numbers, .25);
    const q3 = quantile(numbers, .75);
    const margin = (q3 - q1) * 1.5;
    const lower = q1 - margin, upper = q3 + margin;
    const outliers = numbers.filter(n => n < lower || n > upper).length;
    if (outliers) warnings.push(`${outliers} outside IQR fences`);
    const scale = Math.max(Math.abs(numbers[0]), Math.abs(numbers.at(-1))) || 1;
    const mean = numbers.reduce((sum, n) => sum + n / scale, 0) / numbers.length * scale;
    return { ...column, type: 'Number', min: numbers[0], max: numbers.at(-1), mean,
        median: quantile(numbers, .5), lower, upper, outliers };
}

export function profile({ headers, rows }) {
    const columns = headers.map((name, i) => describe(name, rows.map(row => row[i])));
    return { columns, missing: columns.reduce((sum, c) => sum + c.missing, 0),
        duplicates: rows.length - new Set(rows.map(row => JSON.stringify(row))).size,
        empty: rows.filter(row => row.every(value => !value.trim())).length };
}

export const operations = {
    auto: 'Auto clean', trim: 'Trim spaces', dropEmpty: 'Remove blank rows', dedupe: 'Remove duplicate rows',
    dropMissing: 'Remove rows with any blank', drop: 'Remove column', incomplete: 'Remove rows blank in column',
    mean: 'Fill blanks with mean', median: 'Fill blanks with median', mode: 'Fill blanks with most common value',
    fill: 'Fill blanks with custom value', lower: 'Convert to lowercase', upper: 'Convert to uppercase',
    replace: 'Replace exact value', cap: 'Cap outliers at IQR fences', remove: 'Remove outlier rows',
};
export const globalSteps = ['auto', 'trim', 'dropEmpty', 'dedupe', 'dropMissing'];

// Each step produces a separate export view. Never mutate the training source.
export function prepare(data, { kind, name, value = '', find = '' }, target = '') {
    const { headers, rows } = data;
    if (!Object.hasOwn(operations, kind)) throw new Error('Choose a cleaning operation.');
    if (globalSteps.includes(kind)) {
        const options = kind === 'auto' ? { trim: true, dropEmpty: true, dedupe: true } : { [kind]: true };
        return { headers, rows: cleanRows(rows, options).rows };
    }
    const i = headers.indexOf(name);
    if (i < 0) throw new Error('Choose a column.');
    if (kind === 'drop') {
        if (headers.length === 1 || name === target) throw new Error('Keep the target and at least one column.');
        const omit = row => row.filter((_, j) => j !== i);
        return { headers: omit(headers), rows: rows.map(omit) };
    }
    if (kind === 'incomplete') return { headers, rows: rows.filter(row => row[i].trim()) };
    const stats = describe(name, rows.map(row => row[i]));
    if (['mean', 'median', 'cap', 'remove'].includes(kind) && stats.type !== 'Number') throw new Error('Choose a numeric column with at least one value.');
    if (kind === 'mode' && !stats.mode) throw new Error('No nonblank values to learn from.');
    if (kind === 'fill' && !value.trim()) throw new Error('Enter a nonblank fill value.');
    if (kind === 'remove') return { headers, rows: rows.filter(row => !row[i].trim() || (Number(row[i]) >= stats.lower && Number(row[i]) <= stats.upper)) };
    function change(cell) {
        if (kind === 'lower') return cell.toLowerCase();
        if (kind === 'upper') return cell.toUpperCase();
        if (kind === 'replace') return cell === find ? value : cell;
        if (kind === 'cap') {
            if (cell.trim() && Number(cell) < stats.lower) return String(stats.lower);
            if (cell.trim() && Number(cell) > stats.upper) return String(stats.upper);
            return cell;
        }
        return cell.trim() ? cell : kind === 'fill' ? value : String(stats[kind]);
    }
    let size = 0;
    const result = rows.map(row => {
        const next = change(row[i]);
        size += next.length;
        if (size > 2 * 1024 * 1024) throw new Error('This change would make the column too large.');
        if (next === row[i]) return row;
        const copy = row.slice();
        copy[i] = next;
        return copy;
    });
    return { headers, rows: result };
}

// Serialize parameters as data, never interpolate user text into Python expressions.
export function pythonRecipe(filename, steps) {
    const recipe = JSON.stringify(JSON.stringify(steps));
    return `# Python 3.10+ · run beside the original CSV. For exploration only.
# Fit imputers and outlier limits on training folds, not the full dataset.
import csv, json, math, re, statistics, unicodedata
from collections import Counter

with open(${JSON.stringify(filename)}, encoding='utf-8-sig', newline='') as source:
    records = (r for r in csv.reader(source) if r)
    headers, rows = next(records), list(records)

def number_text(n):
    return str(int(n)) if n.is_integer() and abs(n) < 1e21 else str(n)

steps = json.loads(${recipe})
for step in steps:
    op = step['kind']
    if op in ('auto', 'trim'):
        rows = [[v.strip() for v in row] for row in rows]
    if op in ('auto', 'dropEmpty'):
        rows = [r for r in rows if any(v.strip() for v in r)]
    if op in ('auto', 'dedupe'):
        rows = [list(r) for r in dict.fromkeys(map(tuple, rows))]
    if op == 'dropMissing':
        rows = [r for r in rows if all(v.strip() for v in r)]
    if op in ('auto', 'trim', 'dropEmpty', 'dedupe', 'dropMissing'):
        continue
    i = headers.index(step['name'])
    if op == 'drop':
        headers.pop(i)
        for row in rows:
            row.pop(i)
        continue
    if op == 'incomplete':
        rows = [r for r in rows if r[i].strip()]
        continue
    values = [r[i].strip() for r in rows if r[i].strip()]
    fill = step.get('value', '')
    if op == 'mode':
        fill = Counter(values).most_common(1)[0][0]
    if op in ('mean', 'median', 'cap', 'remove'):
        nums = sorted(map(float, values))
        if op == 'mean':
            scale = max(abs(nums[0]), abs(nums[-1])) or 1
            total = 0.0
            for n in nums:
                total += n / scale
            fill = total / len(nums) * scale
        elif op == 'median':
            mid = len(nums) // 2
            fill = nums[mid] if len(nums) % 2 else nums[mid-1] / 2 + nums[mid] / 2
        else:
            q1, _, q3 = statistics.quantiles(nums, method='inclusive') if len(nums) > 1 else nums * 3
            margin = 1.5 * (q3 - q1)
            lo, hi = q1 - margin, q3 + margin
            if op == 'remove':
                rows = [r for r in rows if not r[i].strip() or lo <= float(r[i]) <= hi]
                continue
    for r in rows:
        v = r[i]
        if op == 'lower': r[i] = v.lower()
        elif op == 'upper': r[i] = v.upper()
        elif op == 'replace' and v == step['find']: r[i] = fill
        elif op == 'cap' and v.strip() and not lo <= float(v) <= hi:
            r[i] = number_text(max(lo, min(hi, float(v))))
        elif op in ('fill', 'mode', 'mean', 'median') and not v.strip(): r[i] = number_text(fill) if isinstance(fill, float) else fill

def safe(v):
    if re.fullmatch(r'[+-]?(?:[0-9]+(?:\\.[0-9]*)?|\\.[0-9]+)(?:[eE][+-]?[0-9]+)?', v) and math.isfinite(float(v)):
        return v
    for ch in v:
        if ch in '=+@-＝＋＠－\\t\\r\\n': return "'" + v
        if not unicodedata.category(ch).startswith(('Z', 'Cf', 'Cc')): break
    return v

with open(${JSON.stringify(filename === 'cleaned.csv' ? 'cleaned-copy.csv' : 'cleaned.csv')}, 'x', encoding='utf-8-sig', newline='') as out:
    csv.writer(out, quoting=csv.QUOTE_ALL).writerows([safe(v) for v in r] for r in [headers, *rows])
`;
}
