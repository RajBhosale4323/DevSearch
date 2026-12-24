import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { parseCsv, spreadsheetCsv } from './mlTools.js';
import { prepare, profile, pythonRecipe } from './dataPrep.js';

const sample = parseCsv('N,Plan,Yes\n1, A ,true\n1,A,true\n3,,false\n,,\n5,B,true');
const step = (kind, name = 'N', extra = {}) => prepare(sample, { kind, name, ...extra }, 'Yes');

test('profile counts exact duplicates, whitespace, missing, types, and IQR outliers', () => {
    const data = parseCsv('num,day,mixed,empty\n1,2024-02-29,1,\n1,2024-02-29,1,\n1,2024-02-29, X ,\n1,2024-02-29,2,\n100,2024-02-29,3,');
    const { columns, missing, duplicates } = profile(data);
    assert.deepEqual(columns.map(c => c.type), ['Number', 'Date', 'Category', 'Empty']);
    assert.equal(columns[0].median, 1);
    assert.equal(columns[0].mean, 20.8);
    assert.equal(columns[0].outliers, 1);
    assert.equal(columns[2].warnings.length, 2);
    assert.equal(missing, 5);
    assert.equal(duplicates, 1);
    assert.equal(prepare(data, { kind: 'cap', name: 'num' }).rows.at(-1)[0], '1');
    assert.equal(prepare(data, { kind: 'remove', name: 'num' }).rows.length, 4);
});

test('auto trims before dedupe, preserves partial rows and leaves original intact', () => {
    const original = structuredClone(sample);
    assert.deepEqual(step('auto').rows, [['1', 'A', 'true'], ['3', '', 'false'], ['5', 'B', 'true']]);
    assert.equal(step('dropMissing').rows.length, 3);
    assert.equal(step('incomplete').rows.length, 4);
    assert.equal(step('dropEmpty').rows.length, 4);
    assert.equal(step('dedupe').rows.length, 5);
    assert.deepEqual(sample, original);
});

test('manual changes use selected columns and reject invalid operations', () => {
    assert.equal(step('median').rows[3][0], '2');
    assert.equal(step('mean').rows[3][0], '2.5');
    assert.equal(step('mode', 'Plan').rows[2][1], 'A');
    assert.equal(step('fill', 'Plan', { value: 'Mixed' }).rows[2][1], 'Mixed');
    assert.equal(step('lower', 'Plan').rows[0][1], ' a ');
    assert.equal(step('upper', 'Yes').rows[0][2], 'TRUE');
    assert.equal(step('replace', 'Plan', { find: 'A', value: 'B' }).rows[1][1], 'B');
    assert.deepEqual(step('drop').headers, ['Plan', 'Yes']);
    assert.throws(() => step('drop', 'Yes'), /target/);
    assert.throws(() => step('mean', 'Plan'), /numeric/);
    assert.throws(() => step('mode', 'unknown'), /column/);
    assert.throws(() => step('fill'), /nonblank/);
});

test('Python replays applied steps, quoting user input and neutralizing formulas', t => {
    const csv = '=N,Plan,flag\n1, A ,a\n1,A,a\n2,,a\n3,B,b\n,,\n4,B,b';
    const steps = [{ kind: 'auto' }, { kind: 'drop', name: 'flag' }, { kind: 'fill', name: 'Plan', value: '=1+"2"' }, { kind: 'replace', name: 'Plan', find: 'B', value: "'a\\n" }];
    const data = steps.reduce((d, s) => prepare(d, s), parseCsv(csv));
    const script = pythonRecipe('a".csv', steps);
    const result = spawnSync('python3', ['-c', `import io,sys
class Output(io.StringIO):
    def close(self):
        if not self.closed:
            sys.stdout.write(self.getvalue())
            super().close()
def open(path, mode='r', **kwargs):
    return Output() if mode == 'x' else io.StringIO(sys.stdin.read())
${script}`], { input: csv, encoding: 'utf8' });
    if (result.error?.code === 'ENOENT') return t.skip('Python 3 not installed');
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout, spreadsheetCsv(data.headers, data.rows) + '\r\n');
});
