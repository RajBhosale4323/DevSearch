import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadIndex, loadTopic, suggestTags } from './catalogue.js';

test('tag suggestions keep prefix priority and stop at the cap', () => {
    assert.deepEqual(suggestTags(['abc', 'bc', 'bcd', 'xbc'], 'bc', 3), ['bc', 'bcd', 'abc']);
    assert.deepEqual(suggestTags(['ab', 'bc'], '', 1), ['ab']);
});

test('failed index requests can retry, concurrent readers share it and only the selected topic loads', async t => {
    const files = [];
    t.mock.method(globalThis, 'fetch', async url => {
        files.push(url);
        if (files.length === 1) return new Response(null, { status: 503 });
        const file = new URL(`../../public${url}`, import.meta.url);
        return new Response(await readFile(file));
    });
    await assert.rejects(loadIndex(), /topics/);
    const [index, same] = await Promise.all([loadIndex(), loadIndex()]);
    assert.equal(index, same);
    assert.equal(files.length, 2);
    await assert.rejects(loadTopic('unknown'), /not found/);
    const python = await loadTopic('python');
    assert.equal(python.entries.length, python.meta.count);
    assert.deepEqual(files.slice(2), [`/data/languages/python.json?v=${python.meta.sha256}`]);
});
