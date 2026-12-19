import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { suggestIntent } from './intentLab.js';

test('local intent suggestions distinguish direction and abstain on unrelated questions', () => {
    assert.equal(suggestIntent('pandas', 'preview top records'), 'DataFrame.head');
    assert.equal(suggestIntent('pandas', 'export table as csv'), 'DataFrame.to_csv');
    assert.equal(suggestIntent('pandas', 'open csv file'), 'read_csv');
    assert.equal(suggestIntent('python', 'turn numeric text into a number'), 'int');
    assert.equal(suggestIntent('javascript', 'decode json text'), 'JSON.parse');
    assert.equal(suggestIntent('javascript', 'encode object as text'), 'JSON.stringify');
    assert.equal(suggestIntent('python', 'database engine'), null);
    assert.equal(suggestIntent('sql', 'preview top records'), null);
});

test('catalogue distinguishes missing topics, transport, HTTP and malformed data and can retry', async t => {
    const { loadTopic } = await import('./catalogue.js?recovery');
    const errors = [new TypeError(), new Response(null, { status: 503 }), new Response('{'),
        Response.json({ language: { id: 'python' }, results: [null] })];
    t.mock.method(globalThis, 'fetch', async url => {
        if (url.includes('/languages/') && errors.length) {
            const response = errors.shift();
            if (response instanceof Error) throw response;
            return response;
        }
        return new Response(await readFile(new URL(`../../public${url}`, import.meta.url)));
    });
    await assert.rejects(loadTopic('no-such-topic'), { kind: 'missing' });
    for (const kind of ['network', 'download', 'invalid', 'invalid']) {
        await assert.rejects(loadTopic('python'), { kind });
    }
    const { entries, meta } = await loadTopic('python');
    assert.equal(entries.length, meta.count);
});
