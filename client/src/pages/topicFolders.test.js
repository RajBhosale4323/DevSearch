import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { groupTopics, filterTopics } from './topicFolders.js';

test('folders cover the complete catalogue once and keep filtered order and future topics', () => {
    const { languages } = JSON.parse(readFileSync(new URL('../../public/data/index.json', import.meta.url)));
    const groups = groupTopics(languages);
    assert.ok(!groups.some(([name]) => name === 'Other topics'));
    assert.deepEqual(groups.flatMap(([, rows]) => rows.map(row => row.id)).sort(), languages.map(row => row.id).sort());
    const filtered = [{ id: 'react' }, { id: 'html' }, { id: 'future' }];
    assert.deepEqual(groupTopics(filtered).flatMap(([, rows]) => rows), filtered);
    assert.deepEqual(groupTopics([]), []);
});

test('topic tabs and aliases find libraries, languages, databases and tools', () => {
    const { languages } = JSON.parse(readFileSync(new URL('../../public/data/index.json', import.meta.url)));
    for (const [section, query, id] of [
        ['Libraries', 'sklearn', 'scikit-learn'], ['Libraries', 'react query', 'tanstack-query'],
        ['Libraries', 'beautifulsoup', 'web-scraping'], ['Tools', 'k8s', 'kubernetes'],
        ['Tools', 'Docker Compose', 'docker'], ['Tools', 'git', 'git'], ['Web', 'next.js', 'nextjs'],
        ['Languages', 'c#', 'csharp'], ['Languages', 'C++', 'cpp'], ['Languages', 'R', 'r'],
        ['Data & ML', 'torch', 'pytorch'], ['Databases', 'postgresql', 'sql'],
    ]) assert.equal(filterTopics(languages, section, query)[0]?.id, id, query);
    assert.deepEqual(filterTopics(languages, 'Languages', 'docker'), []);
    for (const query of ['java', 'requests', 'git', 'sql']) {
        const matches = filterTopics(languages, 'All topics', query);
        assert.equal(groupTopics(matches, true)[0][1][0].id, query);
    }
    assert.equal(filterTopics(languages, 'All topics', 'R').length, 1);
    assert.equal(filterTopics(languages, 'All topics', 'C').length, 1);
    assert.equal(filterTopics(languages, 'All topics', 'zznotarealtopic').length, 0);
    assert.deepEqual(filterTopics(languages, 'All topics', ''), languages);
    assert.deepEqual(filterTopics([{ id: 'future', name: 'Future' }], 'All topics', 'future').map(t => t.id), ['future']);
    for (const topic of languages) {
        assert.ok(filterTopics(languages, 'All topics', topic.name).some(t => t.id === topic.id), topic.id);
    }
});
