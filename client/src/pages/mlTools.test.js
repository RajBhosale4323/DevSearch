import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanRows, limits, parseCsv, readCsv, spreadsheetCsv, suggestModel } from './mlTools.js';

test('reads BOM, commas, escaped quotes, embedded newlines and empty trailing cells', () => {
    assert.deepEqual(parseCsv('\uFEFFa,b,c\r\n"x,y","a""b\r\nc",\r\n\r1,2,3\n'), {
        headers: ['a', 'b', 'c'], rows: [['x,y', 'a"b\r\nc', ''], ['1', '2', '3']],
    });
    assert.deepEqual(parseCsv('a\n""').rows, [['']]);
});

test('rejects empty, binary, ambiguous and malformed CSV', () => {
    for (const input of ['', 'a,b\n', 'a,\n1,2', 'a, a\n1,2', 'a\n\0', 'a\n1,2', 'a,b\n1', 'a\nx"', 'a\n"x"y', 'a\n"x']) {
        assert.throws(() => parseCsv(input));
    }
});

test('bounds file size before reading and rejects invalid UTF-8', async () => {
    await assert.rejects(readCsv({ size: limits.bytes + 1 }), /2 MiB/);
    await assert.rejects(readCsv(new Blob([Uint8Array.of(255)])), /UTF-8/);
    assert.deepEqual((await readCsv(new Blob(['a\né']))).rows, [['é']]);
    assert.throws(() => parseCsv('é'.repeat(limits.bytes / 2 + 1)), /2 MiB/);
});

test('bounds fields, columns, rows and total cells independently', () => {
    assert.throws(() => parseCsv('a\n' + 'x'.repeat(limits.field + 1)), /field exceeds/);
    assert.throws(() => parseCsv(','.repeat(limits.columns)), /columns/);
    assert.throws(() => parseCsv('a\n' + '1\n'.repeat(limits.rows + 1)), /rows/);
    const header = Array.from({ length: 100 }, (_, i) => String(i)).join(',') + '\n';
    const max = header + (','.repeat(99) + '\n').repeat(2000);
    assert.equal(parseCsv(max).rows.length, 2000);
    assert.throws(() => parseCsv(max + header), /cells/);
});

test('cleans before deduplication and never mutates the source', () => {
    const rows = [[' a ', 'b'], ['a', 'b'], ['', ' '], ['1', '']];
    assert.deepEqual(cleanRows(rows, { trim: true, dedupe: true, dropEmpty: true }), {
        rows: [['a', 'b'], ['1', '']], missing: 1,
    });
    assert.deepEqual(cleanRows(rows, { dropMissing: true }).rows, [[' a ', 'b'], ['a', 'b']]);
    assert.deepEqual(cleanRows(rows, {}), { rows, missing: 3 });
});

test('quotes every field, protects spreadsheet headers and formulas, preserves signed numbers', () => {
    const dangerous = ['=1', '+SUM(A1)', '-1+2', '@x', '\tvalue', '\rtest', '\n1', ' ＝1', '\u200b =X'];
    const safe = ['-3.5', '+2e-3', 'a,"b"\nc'];
    const csv = spreadsheetCsv(['=header', 'data'], [...dangerous, ...safe].map(value => [value, '1']));
    assert.ok(csv.startsWith('"\'=header","data"\r\n'));
    assert.deepEqual(parseCsv(csv).rows.map(row => row[0]), [...dangerous.map(value => "'" + value), ...safe]);
});

test('suggestions follow the task and target, excluding unlabeled rows only when supervised', () => {
    const rows = [['1', 'a'], ['2', 'a'], ['3', 'b'], ['4', '']];
    const guide = suggestModel(rows, 'classification', 1);
    assert.equal(guide.model, 'Logistic regression');
    assert.match(guide.profile, /2 classes · 3 usable rows · 1 numeric and 0 text/);
    assert.match(suggestModel(rows, 'regression', 1).error, /numeric/);
    assert.equal(suggestModel(rows, 'regression', 0).model, 'Ridge regression');
    assert.match(suggestModel(rows, 'clustering').profile, /4 usable rows/);
    assert.match(suggestModel(rows, 'classification', 0).error, /unique/);
});

test('blocks unusable targets, missing labels and constant features', () => {
    for (const rows of [[], [['1', '']], [['1', '2'], ['2', '2.0']], [['1', '2'], ['1', '3']]]) {
        assert.ok(suggestModel(rows, 'regression', 1).error);
    }
});

test('larger numeric datasets trigger different baselines', () => {
    const rows = Array.from({ length: 5000 }, (_, i) => [String(i), String(i % 5), String(i % 2)]);
    assert.equal(suggestModel(rows, 'classification', 2).model, 'Random forest classifier');
    assert.equal(suggestModel(rows, 'clustering').model, 'MiniBatch K-means');
});

test('only varying features count, including late changes and missing values', () => {
    const rows = [['', '42', '1', 'no'], ['x', '42', '2', 'yes'], ['x', '42', 'other', 'no'], ['y', '42', '', 'yes']];
    const guide = suggestModel(rows, 'classification', 3);
    assert.match(guide.profile, /0 numeric and 2 text/);
    assert.ok(guide.notes.some(note => note.includes('missing features')));
    assert.match(suggestModel(rows, 'classification', 4).error, /target column/);
});
