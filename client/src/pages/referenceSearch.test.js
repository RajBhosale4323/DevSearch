import test from 'node:test';
import assert from 'node:assert/strict';
import { enrich, prepare, search } from './referenceSearch.js';

import { readFileSync, readdirSync } from 'node:fs';
import { intents } from './referenceSearchIntents.js';

const rows = prepare([
    { title: 'Tutorial', example: 'np.array([1])', tags: ['array'], output: '42' },
    { title: 'numpy.array', syntax: 'numpy.array(object)', tags: ['np.array'], difficulty: 'advanced' },
    { title: 'Floor division', syntax: 'a // b', record_type: 'operator_reference', tags: ['math'] },
]);
test('alias outranks examples', () => assert.equal(search(rows, 'NP.array')[0].title, 'numpy.array'));
test('matches across fields and handles punctuation literally', () => {
    assert.equal(search(rows, 'array 42').length, 1);
    assert.equal(search(rows, '//')[0].title, 'Floor division');
    assert.equal(search(rows, '[(').length, 0);
});
test('filters combine with queries', () => {
    assert.equal(search(rows, 'array', 'advanced', 'np.array').length, 1);
    assert.equal(search(rows, '', 'all', 'array', true).length, 0);
    assert.equal(search(rows, '', 'all', '', true).length, 1);
});
test('enrichment is additive, deterministic and safe to materialize twice', () => {
    const item = Object.freeze({ title: 'api.parseHTTP_response()', tags: Object.freeze(['API']) });
    const extra = enrich(item, 'javascript');
    assert.ok(extra.includes('parse http response'));
    assert.deepEqual(extra, enrich(item, 'javascript'));
    assert.deepEqual(enrich({ ...item, tags: [...item.tags, ...extra] }, 'javascript'), []);
    assert.deepEqual(enrich({ title: 'set', tags: ['set'] }, 'javascript'), []);
    assert.ok(enrich({ title: 'set' }, 'python').includes('remove duplicates'));
});

const data = new URL('../../public/data/languages/', import.meta.url);
const queries = {
    c: ['for loop', 'iteration-statement'], cpp: ['range based for loop', 'iteration-statement'],
    csharp: ['foreach loop', 'foreach_statement'], css: ['how do I center a div in CSS?', 'place-items'],
    expressjs: ['send json response', 'res.json()'], go: ['start goroutine', 'GoStmt'],
    html: ['add image', 'img'], java: ['for each loop', 'EnhancedForStatement'],
    javascript: ['JS remove duplicates', 'Set ( [ iterable ] )'], kotlin: ['define function', 'functionDeclaration'],
    matplotlib: ['save plot', 'Save a figure'], nodejs: ['read file', 'fs.readFile(path[, options], callback)'],
    numpy: ['combine two arrays', 'numpy.concatenate'], pandas: ['pandas missing values', 'Count missing values'],
    php: ['iterate array', 'foreach_statement'], python: ['Python for loop', 'Grammar: for_stmt'],
    react: ['manage state', 'useState(initialState)'], ruby: ['anonymous function', 'lambda'],
    rust: ['for loop', 'IteratorLoopExpression'], seaborn: ['correlation matrix', 'seaborn.heatmap'],
    sql: ['SQL combine tables', 'Joined Tables'], swift: ['for loop', 'for-in-statement'],
    typescript: ['make properties optional', 'Partial<Type>'], 'web-scraping': ['parse html', 'Step 3 — Parse HTML'],
};

for (const file of readdirSync(data).filter(name => name.endsWith('.json'))) {
    const topic = file.slice(0, -5);
    test(`${topic}: real records match curated titles and rank by intent`, () => {
        const { results } = JSON.parse(readFileSync(new URL(file, data), 'utf8'));
        const titles = new Set(results.map(item => item.title));
        for (const name of Object.keys(intents[topic])) assert.ok(titles.has(name), name);
        const index = prepare(results);
        const [query, expected] = queries[topic];
        assert.equal(search(index, query)[0]?.title, expected);
        if (topic === 'pandas') {
            assert.equal(search(index, 'drop rows with missing values')[0]?.title, 'pandas.DataFrame.dropna');
            assert.equal(search(index, 'fill missing values')[0]?.title, 'pandas.DataFrame.fillna');
            assert.equal(search(index, 'df.drop_duplicates')[0]?.title, 'pandas.DataFrame.drop_duplicates');
        }
        if (topic === 'javascript') {
            assert.equal(search(index, 'how to remove duplicate elements from an array')[0]?.title, expected);
        }
    });
}
const consoleTargets = {
    python: 'print', javascript: 'console.log()', nodejs: 'console.log([data][, ...args])',
    c: 'postfix-expression', cpp: 'shift-expression', csharp: 'invocation_expression',
    go: 'Arguments', java: 'MethodInvocation', kotlin: 'callSuffix', php: 'echo_expr_list',
    ruby: 'command', rust: 'MacroInvocation', swift: 'function-call-expression',
};

function loadTopic(topic) {
    return prepare(JSON.parse(readFileSync(new URL(`${topic}.json`, data), 'utf8')).results, topic);
}

test('log finds the relevant output syntax and works as a tag', () => {
    for (const [topic, title] of Object.entries(consoleTargets)) {
        const index = loadTopic(topic);
        assert.equal(search(index, 'log')[0]?.title, title, topic);
        assert.ok(search(index, '', 'all', 'LOG').some(item => item.title === title), topic);
    }
});

test('beginner phrasing, programming idioms and tag filters', () => {
    const python = loadTopic('python');
    for (const q of ['log', 'console.log()', 'Console Log', 'how do I log a message in Python?', 'stdout', 'echo', 'println', 'show output', 'print to terminal', 'log()']) {
        assert.equal(search(python, q)[0]?.title, 'print', q);
    }
    assert.equal(search(python, 'push to list')[0]?.title, 'sequence.append');
    assert.equal(search(python, 'prompt user')[0]?.title, 'input');
    assert.equal(search(python, 'log', 'all', 'function')[0]?.title, 'print');
    assert.equal(search(python, 'log', 'all', '', true).some(item => item.title === 'print'), false);
    assert.equal(search(python, 'logging to file').some(item => item.title === 'print'), false);
});

test('mathematical log retains its meaning', () => {
    for (const [topic, title] of [['numpy','numpy.log'], ['sql','log'], ['css','log()']]) {
        const index = loadTopic(topic);
        assert.equal(search(index, 'log')[0]?.title, title);
        assert.equal(search(index, 'logarithm')[0]?.title, title);
    }
    assert.equal(search(loadTopic('javascript'), 'Math.log')[0]?.title, 'Math.log ( x )');
});
