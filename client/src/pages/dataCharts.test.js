import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCharts, correlation, profileColumns } from './dataCharts.js';

const headers = ['a', 'b', 'when', 'group', 'result'];
const rows = [
    ['2', '20', '2024-02-29', 'cat', '0'],
    ['1', ' ', '2024-02-28', ' dog ', '1'],
    ['6', '60', '2024-02-29', 'dog', '1'],
    ['', '30', '', 'cat', '1'],
];
const columns = profileColumns(headers, rows);
const byKind = result => Object.fromEntries(result.charts.map(c => [c.kind, c]));

test('chooses appropriate charts, preserves pairs and averages repeated days in time order', () => {
    const c = byKind(buildCharts(columns, 'result'));
    assert.deepEqual(c.missing.entries, [['a', 1], ['b', 1], ['when', 1]]);
    assert.deepEqual(c.target.entries, [['1', 3], ['0', 1]]);
    assert.deepEqual(c.bar.entries, [['cat', 2], ['dog', 2]]);
    assert.deepEqual(c.histogram.counts, [2, 1]);
    assert.deepEqual(c.box.stats, [1, 1.5, 2, 4, 6]);
    assert.deepEqual(c.line.points, [[Date.parse('2024-02-28'), 1], [Date.parse('2024-02-29'), 4]]);
    assert.deepEqual(c.scatter.points, [[2, 20], [6, 60]]);
    assert.equal(c.heatmap.matrix[0][1], 1);
    for (const plot of Object.values(c)) assert.ok(plot.observation && plot.explanation && plot.python);
});

test('column choices are validated against changed data and distinct axes', () => {
    const result = buildCharts(columns, 'group', { x: 'b', y: 'b', category: 'gone' });
    assert.equal(result.selection.y.name, 'a');
    assert.equal(result.selection.category.name, 'group');
    assert.equal(byKind(result).bar, undefined);
    assert.deepEqual(byKind(result).scatter.points, [[20, 2], [60, 6]]);
    assert.deepEqual(buildCharts(profileColumns(headers, [])).charts, []);
});

test('handles sparse, constant, invalid date and non-finite input', () => {
    const cols = profileColumns(headers, [['', '-3', '2025-02-29', '0xff', 'Infinity'], [' ', '-3', '', '', '']]);
    assert.deepEqual(cols.map(c => c.type), ['empty', 'number', 'category', 'category', 'category']);
    const c = byKind(buildCharts(cols, 'a'));
    assert.deepEqual(c.histogram.counts, [2]);
    assert.equal(c.target, undefined);
    assert.equal(correlation([[1, 2], [1, 4]]), null);
    assert.equal(correlation([[1, 2]]), null);
    assert.equal(correlation([[-1e308, 1e308], [1e308, -1e308]]), -1);
});

test('caps rendering but uses all pairs for analysis and includes final histogram endpoint', () => {
    const data = Array.from({ length: 10000 }, (_, i) => [String(i), String(-i)]);
    const c = byKind(buildCharts(profileColumns(['a', 'b'], data), 'a'));
    assert.ok(c.scatter.points.length <= 600);
    assert.match(c.scatter.observation, /10000/);
    assert.equal(c.target.counts.reduce((sum, n) => sum + n), 10000);
    assert.equal(c.target.edges.at(-1), 9999);
    assert.equal(c.heatmap.matrix[0][1], -1);
});

test('does not interpolate untrusted values or headers into Python', () => {
    const name = `x'); print('injected') #`;
    const c = buildCharts(profileColumns([name], [[name], ['__proto__']]), name).charts[0];
    assert.ok(!c.python.includes('injected'));
    assert.equal(c.entries.length, 2);
});
