import test from 'node:test';
import assert from 'node:assert/strict';
import { describeLab, notebookFor, optimize, pythonFor, suggestInputs } from './modelLab.js';

const sample = {
    headers: ['date', 'message', 'units', 'paid'],
    rows: Array.from({ length: 30 }, (_, i) => [String(i), `order ${i}`, String(i * 5), i % 2 ? 'yes' : 'no']),
    target: 'paid', task: 'classification', filename: 'orders.csv', text: 'message', time: 'date',
};

test('uses actual features, keeps holdout separate and fits transforms inside each fold', () => {
    const python = pythonFor(sample);
    assert.match(python, /X = df\[\["date","message","units"\]\]/);
    assert.match(python, /StratifiedKFold/);
    assert.match(python, /min\(5, int\(y.loc\[train\]/);
    assert.match(python, /candidate = fit\(X_train.iloc\[tr\]/);
    assert.match(python, /handle_unknown="ignore"/);
    assert.match(python, /best = fit\(X_train, y_train, chosen\)/);
    assert.match(python, /confusion_matrix/);
    assert.match(python, /joblib.dump\(best/);
    assert.ok(!python.includes('order 17'));
});

test('rejects singletons and warns about skipped CV for a two-row class', () => {
    assert.ok(describeLab({ ...sample, rows: sample.rows.slice(0, 3) }).error);
    assert.match(describeLab({ ...sample, rows: sample.rows.slice(0, 4) }).warning, /CV/);
    assert.ok(describeLab({ ...sample, task: 'regression' }).error);
    assert.ok(describeLab({ ...sample, task: 'text', text: 'paid' }).error);
});

test('text uses only selected feature and handles tiny documents', () => {
    assert.deepEqual(suggestInputs(sample.headers, sample.rows, 'paid'), { text: 'message', time: 'date' });
    const python = pythonFor({ ...sample, task: 'text' });
    assert.match(python, /X = df\["message"\]/);
    assert.match(python, /TfidfVectorizer\(analyzer="char"/);
    assert.match(python, /LinearSVC/);
});

test('regression and rolling forecasting minimize error with different split policies', () => {
    const data = { ...sample, target: 'units', task: 'regression' };
    assert.match(pythonFor(data), /train_test_split/);
    const series = pythonFor({ ...data, task: 'time-series' });
    assert.match(series, /order.sort_values/);
    assert.match(series, /y.shift\(1\)/);
    assert.match(series, /TimeSeriesSplit/);
    assert.doesNotMatch(series, /shuffle|train_test_split/);
    assert.match(series, /min\(results/);
    assert.match(series, /Baseline MAE/);
});

test('clustering has no required label and guards silhouette for collapsed groups', () => {
    const data = { ...sample, task: 'clustering', target: undefined };
    assert.equal(describeLab(data).start, 'K-means');
    assert.match(pythonFor(data), /1 < len\(set\(labels\)\) < len\(part\)/);
    assert.doesNotMatch(pythonFor(data), /target =/);
});

test('notebook embeds identical Python, never interpolates unquoted user syntax', () => {
    const name = 'label"\nprint(42) #';
    const source = pythonFor({ ...sample, filename: name, target: name, headers: ['a', name] });
    assert.ok(source.includes(`target = ${JSON.stringify(name)}`));
    assert.ok(source.includes(`Path(${JSON.stringify(name)})`));
    assert.doesNotMatch(source, /\nprint\(42\)/);
    const notebook = JSON.parse(notebookFor(source));
    assert.equal(notebook.nbformat, 4);
    assert.equal(notebook.cells[1].source, source);
    assert.deepEqual(notebook.cells[1].outputs, []);
});

test('advice checks ranges and honors metric direction', () => {
    assert.match(optimize('text', '', 0.7), /Enter both/);
    assert.match(optimize('classification', 98, 80), /0 to 1/);
    assert.match(optimize('classification', 0.98, 0.73), /overfitting/);
    assert.match(optimize('text', 0.3, 0.28), /underfitting/);
    assert.match(optimize('regression', 0, 5), /overfitting/);
    assert.match(optimize('regression', -1, 5), /nonnegative/);
    assert.match(optimize('time-series', 5, 5), /persistence/);
    assert.match(optimize('clustering', 0.1, -0.1), /Weak separation/);
});
