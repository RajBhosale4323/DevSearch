import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { prepare, search } from './referenceSearch.js';
import { filterTopics } from './topicFolders.js';
import { taskIndex, findTasks } from './taskSearch.js';
import { fixSpelling } from './queryWords.js';

const read = name => JSON.parse(readFileSync(new URL(`../../public/data/${name}.json`, import.meta.url)));
const { tasks, languages } = read('index');
const rowsFor = id => prepare(read(`languages/${id}`).results, id);

test('grid tasks come from the real catalogue and open a searchable title in every topic', () => {
    const index = taskIndex(languages, tasks);
    assert.deepEqual(new Set(index.map(x => x.topic.id)), new Set(languages.map(x => x.id)));
    for (const topic of languages) {
        const rows = rowsFor(topic.id);
        const suggestions = index.filter(x => x.topic.id === topic.id);
        assert.ok(suggestions.length);
        const titles = new Set(rows.map(row => row.item.title));
        for (const { title } of suggestions) {
            assert.ok(titles.has(title), `${topic.id}: ${title}`);
            assert.equal(search(rows, title)[0]?.title, title, topic.id);
        }
    }
});

test('the Topics page recognizes tasks without loading all topic files', () => {
    const index = taskIndex(languages, tasks);
    for (const [question, topic, title] of [
        ['how do i list running containers in docker?', 'docker', 'docker ps'],
        ['git see staged changes', 'git', 'git diff --staged'],
        ['how to split dataset in sklearn', 'scikit-learn', 'train_test_split'],
        ['react unique key prop', 'react', 'Give each rendered list item a stable key'],
        ['fetch 404 not caught', 'javascript', 'Response.ok'],
        ['python list index out of range', 'python', 'IndexError'],
        ['load csv into df', 'pandas', 'pandas.read_csv'],
        ['pytorch reshape tensor', 'pytorch', 'torch.reshape'],
        ['save plot as png', 'matplotlib', 'Save a figure'],
    ]) {
        const [hit] = findTasks(index, question);
        assert.equal(hit?.topic.id, topic, question);
        assert.equal(hit?.title, title, question);
    }
    assert.deepEqual(findTasks(index, '/api/not-found'), []);
    const encode = findTasks(index, 'turn object into json string');
    assert.ok(encode[0].title.startsWith('JSON.stringify'));
    assert.ok(!encode.some(hit => hit.title.startsWith('JSON.parse')));
    assert.deepEqual(findTasks(index, 'convert moon rocks to sqlite'), []);
    assert.deepEqual(findTasks(index, 'docker', 'Languages'), []);
    assert.deepEqual(findTasks(index, 'list containers', 'Languages'), []);
    assert.ok(findTasks(index, 'for loop').length <= 5);
});

test('typos in prose and topic names are recoverable; code and counts are not rewritten', () => {
    for (const [typo, id] of [['pyhton', 'python'], ['javscript', 'javascript'], ['kubernets', 'kubernetes'], ['pytroch', 'pytorch']]) {
        assert.equal(filterTopics(languages, 'All topics', typo)[0]?.id, id);
    }
    assert.deepEqual(filterTopics(languages, 'Languages', 'kubernets'), []);
    for (const value of ['/api/lenght', 'np.aray', 'C++', 'git diff --staged', 'a // b', 'x != y']) {
        assert.equal(fixSpelling(value), value);
    }
    const py = rowsFor('python');
    assert.equal(search(py, 'lenght of list')[0]?.title, 'len');
    assert.equal(search(py, 'remove duplciates without losing order')[0]?.title, 'dict.fromkeys');
    assert.notEqual(search(py, 'lenght of list', 'all', '', true)[0]?.title, 'len');
    assert.deepEqual(search(py, 'lenght of list', 'all', 'unknown tag'), []);
    assert.equal(search(rowsFor('numpy'), 'np.aray').length, 0);
    assert.equal(search(rowsFor('javascript'), 'Math.log')[0]?.title, 'Math.log ( x )');
    assert.notEqual(search(rowsFor('pandas'), 'last 12 rows')[0]?.title, 'pandas.DataFrame.head');
});

test('alternate wording and error symptoms rank the intended records, not incidental examples', () => {
    for (const [topic, question, title] of [
        ['python', 'list index out of range', 'IndexError'],
        ['python', 'no module named', 'ModuleNotFoundError'],
        ['pandas', 'load csv into df', 'pandas.read_csv'],
        ['javascript', 'fetch does not reject 404', 'Response.ok'],
        ['expressjs', 'req.body is undefined', 'Parse a JSON request before reading its fields'],
        ['react', 'each child in a list should have a unique key prop', 'Give each rendered list item a stable key'],
        ['pytorch', 'how can i change the dimensions of a tensor', 'torch.reshape'],
        ['docker', 'which containers are running?', 'docker ps'],
        ['git', 'what have i staged?', 'git diff --staged'],
        ['git', 'what have i not staged?', 'git diff'],
        ['javascript', 'turn a json string into an object', 'JSON.parse ( text [ , reviver ] )'],
        ['javascript', 'turn an object into a json string', 'JSON.stringify ( value [ , replacer [ , space ] ] )'],
    ]) assert.equal(search(rowsFor(topic), question)[0]?.title, title, question);
});
