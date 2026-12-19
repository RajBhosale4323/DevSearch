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

test('repeat opens share the pending and parsed topic; failures can retry', async t => {
    const { loadTopic } = await import('./catalogue.js?repeat');
    let requests = 0;
    t.mock.method(globalThis, 'fetch', async url => {
        if (url.includes('/languages/') && ++requests === 1) return new Response(null, { status: 503 });
        return new Response(await readFile(new URL(`../../public${url}`, import.meta.url)));
    });
    await assert.rejects(loadTopic('pandas'), /load reference/);
    const [first, second] = await Promise.all([loadTopic('pandas'), loadTopic('pandas')]);
    assert.equal(requests, 2);
    assert.equal(first.entries, second.entries);
    assert.equal((await loadTopic('pandas')).entries, first.entries);
    assert.equal(requests, 2);
});
