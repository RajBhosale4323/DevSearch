import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { prepare, search } from './referenceSearch.js';
import { quickAnswer } from './quickAnswer.js';
import { taskIndex, findTasks } from './taskSearch.js';

const data = name => JSON.parse(readFileSync(new URL(`../../public/data/${name}.json`, import.meta.url)));
const { languages, tasks } = data('index');
const grid = taskIndex(languages, tasks);
const topic = id => prepare(data(`languages/${id}`).results, id);

test('short Docker commands never rank a different action or namespace first', () => {
    const rows = topic('docker');
    for (const [verb, full] of [['run','container run'],['stop','container stop'],['exec','container exec'],
        ['start','container start'],['pull','image pull'],['rm','container rm'],['push','image push']]) {
        const command = `docker ${verb}`;
        const target = `docker ${full}`;
        const hits = search(rows, command);
        assert.ok(hits[0]?.title === target || hits[0]?.search_phrases?.includes(command), command);
        assert.equal(search(rows, target)[0]?.title, target);
        assert.equal(search(rows, command, 'all', 'documentation')[0]?.title, target);
        assert.equal(findTasks(grid, command)[0]?.topic.id, 'docker');
        assert.equal(hits.some(x => /\bprune\b/.test(x.title)), false);
    }
    assert.equal(search(rows, 'run').some(x => /\bprune\b/.test(x.title)), false);
    assert.equal(search(rows, 'docker builder prune')[0]?.title, 'docker builder prune');
    assert.equal(search(rows, 'docker compose run')[0]?.title, 'docker compose run');
});

test('unsupported actions must not produce arbitrary starter recipes', () => {
    for (const [id, query] of [['mongodb','insert a document'],['mongodb','update one document'],
        ['supabase','sign in with email and password'],['linux','change file permissions']]) {
        // Deliberately include only unrelated recipes, even when the full topic gains coverage.
        const unrelated = topic(id).filter(x => ['db.collection.find()', 'db.collection.findOne()', '.range()', 'wc'].includes(x.item.title));
        assert.ok(unrelated.length);
        assert.deepEqual(search(unrelated, query), [], query);
    }
});

test('practical intent, exact reference and filtered grammar stay distinct', () => {
    const py = topic('python');
    assert.match(search(py, 'python for loop')[0].example, /for name in/);
    assert.equal(search(py, 'Grammar: for_stmt')[0].title, 'Grammar: for_stmt');
    assert.equal(search(py, 'for loop', 'all', '', true)[0].title, 'Grammar: for_stmt');
    const df = topic('pandas');
    assert.match(search(df, 'remove duplicate rows')[0].example, /drop_duplicates\(/);
    assert.equal(search(df, 'df.drop_duplicates')[0].title, 'pandas.DataFrame.drop_duplicates');
    const error = `ModuleNotFoundError: No module named 'not_installed'`;
    assert.match(search(py, error)[0].title, /ModuleNotFoundError|missing (?:python |import|module|package)/i);
    assert.equal(findTasks(grid, error)[0].topic.id, 'python');
    assert.equal(findTasks(grid, 'python for loop')[0].title, '8.3. The for statement');
});

test('well-known tasks reach the correct grid topic, respecting section and exact target', () => {
    for (const [id, phrase] of [['react','fetch data when component mounts'],['git','resolve a merge conflict'],
        ['python','create a virtual environment'],['github','create a pull request'],['pandas','remove duplicate rows']]) {
        const [jump] = findTasks(grid, phrase);
        assert.equal(jump?.topic.id, id, phrase);
        assert.equal(search(topic(id), jump.title)[0].title, jump.title);
    }
    assert.deepEqual(findTasks(grid, 'docker run', 'Languages'), []);
});

test('a short worked answer shows usable code, not the grammar or a placeholder', () => {
    const py = topic('python');
    const best = search(py, 'for loop')[0];
    assert.match(quickAnswer(best, 'for loop').code, /for name in/);
    const example = { id: 'demo', record_type: 'recipe', strongMatch: true,
        syntax: 'tool <file>', example: 'tool notes.txt', title: 'Inspect a file' };
    assert.equal(quickAnswer(example, 'inspect a file').code, 'tool notes.txt');
    assert.equal(quickAnswer({ ...example, example: 'line\n'.repeat(6) }, 'inspect a file'), null);
    assert.equal(quickAnswer({ ...example, strongMatch: false }, 'inspect a file'), null);
});

test('a worked task that covers a directory name replaces its grid pointer', () => {
    const py = languages.find(language => language.id === 'python');
    const small = taskIndex([py], { python: [['Set up an interpreter', 'venv']] });
    assert.equal(findTasks(small, 'create a virtual environment')[0]?.title, 'Set up an interpreter');
    assert.equal(findTasks(small, 'venv')[0]?.title, 'Set up an interpreter');
    assert.ok(!small.some(row => row.title === 'venv'));
});
