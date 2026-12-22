import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { groupTopics } from './topicFolders.js';

test('folders cover the complete catalogue once and keep filtered order and future topics', () => {
    const { languages } = JSON.parse(readFileSync(new URL('../../public/data/index.json', import.meta.url)));
    const groups = groupTopics(languages);
    assert.ok(!groups.some(([name]) => name === 'Other topics'));
    assert.deepEqual(groups.flatMap(([, rows]) => rows.map(row => row.id)).sort(), languages.map(row => row.id).sort());
    const filtered = [{ id: 'react' }, { id: 'html' }, { id: 'future' }];
    assert.deepEqual(groupTopics(filtered).flatMap(([, rows]) => rows), filtered);
    assert.deepEqual(groupTopics([]), []);
});
