import { quickAnswer } from './quickAnswer.js';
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
    php: ['iterate array', 'foreach_statement'], python: ['Python for loop', '8.3. The for statement'],
    react: ['manage state', 'useState(initialState)'], ruby: ['anonymous function', 'lambda'],
    rust: ['for loop', 'IteratorLoopExpression'], seaborn: ['correlation matrix', 'seaborn.heatmap'],
    sql: ['SQL combine tables', 'Joined Tables'], swift: ['for loop', 'for-in-statement'],
    typescript: ['make properties optional', 'Partial<Type>'], 'web-scraping': ['parse html', 'Step 3 — Parse HTML'],
};

for (const file of readdirSync(data).filter(name => name.endsWith('.json'))) {
    const topic = file.slice(0, -5);
    test(`${topic}: real records match curated titles and rank by intent`, () => {
        const { language, results } = JSON.parse(readFileSync(new URL(file, data), 'utf8'));
        if (language.coverage_status === 'selected-recipes') {
            const index = prepare(results, topic);
            const cards = results.filter(row => row.record_type === 'recipe');
            assert.ok(cards.length >= 3);
            for (const card of cards) {
                assert.ok(card.example && card.syntax && card.search_phrases.length >= 4);
                const bare = card.title.replace(/\(\)$/, '');
                for (const query of new Set([card.title, bare, ...card.search_phrases])) {
                    assert.equal(search(index, query)[0]?.id, card.id, `${topic}: ${query}`);
                }
            }
            assert.deepEqual(search(index, 'zznotarealcommand234'), []);
            assert.equal(search(index, '', 'all', 'recipe').length, language.recipe_count);
            assert.equal(search(index, '', 'all', 'documentation').length, language.directory_count);
            return;
        }
        const titles = new Set(results.map(item => item.title));
        const index = prepare(results, topic);
        for (const [name, phrases] of Object.entries(intents[topic])) {
            assert.ok(titles.has(name), name);
            for (const phrase of new Set(phrases)) {
                assert.equal(search(index, phrase)[0]?.title, name, `${topic}: ${phrase}`);
            }
        }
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
test('first results answer beginner questions across starter guides', () => {
    for (const [topic, query, title] of [
        ['git', 'show changes', 'git diff'], ['git', 'how do I see staged changes?', 'git diff --staged'],
        ['docker', 'how to list containers', 'docker ps'], ['vue', 'ref', 'ref()'],
        ['reactrouter', 'read id from url', 'useParams'], ['scikit-learn', 'split data', 'train_test_split'],
        ['pytorch', 'how do I create a tensor?', 'torch.tensor'], ['r', 'average', 'mean'],
    ]) assert.equal(search(loadTopic(topic), query)[0]?.title, title, query);
});

const consoleTargets = {
    python: 'print', javascript: 'console.log()', nodejs: 'console.log([data][, ...args])',
    c: 'postfix-expression', cpp: 'shift-expression', csharp: 'invocation_expression',
    go: 'Arguments', java: 'MethodInvocation', kotlin: 'callSuffix', php: 'echo_expr_list',
    ruby: 'command', rust: 'MacroInvocation', swift: 'function-call-expression',
};

test('developer recipes: exact APIs, symptoms and tasks rank first', () => {
    const js = loadTopic('javascript');
    for (const [query, title] of [
        ['localStorage', 'localStorage'], ['sessionStorage', 'sessionStorage'],
        ['save theme after refresh', 'localStorage'], ['querySelector', 'document.querySelector()'],
        ["Cannot read properties of null (reading 'addEventListener')", 'document.querySelector()'],
        ['form reloads on submit', 'event.preventDefault()'], ['addEventListener', 'addEventListener()'],
        ['fetch 404 not caught', 'Response.ok'], ['too many search requests', 'Debounce search input'],
        ['trace click handler', 'Trace an event handler'], ['fetch', 'fetch()'],
    ]) assert.equal(search(js, query)[0]?.title, title, query);
    assert.equal(search(js, 'localStorage', 'all', 'web storage')[0]?.title, 'localStorage');
    assert.equal(search(js, 'localStorage', 'all', 'forms').length, 0);
    for (const [topic, query, title] of [
        ['numpy', 'operands could not be broadcast together', 'Fix a shape mismatch'],
        ['pandas', 'dropna removed too many rows', 'Keep rows with optional gaps'],
        ['python', 'data leakage', 'Split before fitting'],
    ]) assert.equal(search(loadTopic(topic), query)[0]?.title, title);
});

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
const prompt = 'how to find size for array/list/vector';
test('sentence queries rank size operations in the active topic', () => {
    const targets = { python: 'len', numpy: 'numpy.size', javascript: 'length', sql: 'cardinality', cpp: 'postfix-expression' };
    for (const [topic, expected] of Object.entries(targets)) {
        const [best] = search(loadTopic(topic), prompt);
        assert.equal(best?.title, expected, topic);
        if (topic === 'javascript') assert.match(best.doc_link, /array-instances-length$/);
        if (topic === 'cpp') assert.match(best.example, /values\.size\(\)/);
    }
    const python = loadTopic('python');
    for (const q of ['How do I get the length of a list in Python?', 'find size of an array, list or vector', 'how many items are in my list?', 'how to find size for array / list / vector?']) {
        assert.equal(search(python, q)[0]?.title, 'len', q);
    }
});

test('longer consecutive matches beat scattered words and partial hits', () => {
    const index = prepare([
        { title: 'array', tags: ['collection'] },
        { title: 'array sorted by size', tags: ['collection'] },
        { title: 'array size', tags: ['collection'] },
        { title: 'list size', tags: ['sequence'] },
        { title: 'unrelated', tags: ['other'] },
    ]);
    assert.deepEqual(search(index, 'how to check array/list size quickly').map(x => x.title),
        ['array size', 'list size', 'array sorted by size', 'array']);
    assert.deepEqual(search(index, 'array/list size', 'all', 'sequence').map(x => x.title), ['list size']);
    assert.deepEqual(search(index, 'this does not exist xyz'), []);
});

test('sentence matching does not split literal operators or paths', () => {
    const index = prepare([{ title: 'division', syntax: 'a // b', tags: [] }, { title: 'route', syntax: '/api/users', tags: [] }]);
    assert.equal(search(index, '//')[0].title, 'division');
    assert.equal(search(index, '/api/users')[0].title, 'route');
    assert.deepEqual(search(index, '/api/missing'), []);
});
test('specific task direction, counts and non-mutating operations', () => {
    const examples = [
        ['javascript', 'how do I convert a JSON string to an object?', 'JSON.parse ( text [ , reviver ] )'],
        ['javascript', 'convert an object to a JSON string', 'JSON.stringify ( value [ , replacer [ , space ] ] )'],
        ['pandas', 'how many rows are in my dataframe', 'pandas.DataFrame.shape'],
        ['pandas', 'how many columns does my dataframe have?', 'pandas.DataFrame.shape'],
        ['numpy', 'what is the shape of my array?', 'numpy.shape'],
        ['python', 'how to reverse a list without modifying it', 'reversed'],
        ['python', 'reverse list in place', 'sequence.reverse'],
        ['matplotlib', 'change the size of a figure', 'matplotlib.figure.Figure.set_size_inches'],
    ];
    for (const [topic, query, expected] of examples) {
        assert.equal(search(loadTopic(topic), query)[0]?.title, expected, query);
    }
});
const tasks = {
    python: [
        ['convert string to integer', 'int', /int\(text\)/],
        ['How do I convert a string into an int in Python?', 'int', /int\(text\)/],
        ['convert integer to string', 'str', /str\(number\)/],
        ['remove duplicates from a list while preserving order', 'dict.fromkeys', /list\(dict\.fromkeys\(items\)\)/],
        ['remove duplicates without changing order', 'dict.fromkeys', /dict\.fromkeys/],
        ['remove duplicates from a list while keeping order', 'dict.fromkeys', /dict\.fromkeys/],
        ['remove duplicates from list without losing order', 'dict.fromkeys', /dict\.fromkeys/],
        ['order-preserving dedup', 'dict.fromkeys', /dict\.fromkeys/],
        ['remove duplicates from list', 'set', /dict\.fromkeys/],
    ],
    pandas: [
        ['delete column', 'pandas.DataFrame.drop', /df\.drop\(columns=/],
        ['remove a column from a dataframe', 'pandas.DataFrame.drop', /df\.drop\(columns=/],
        ['drop columns with missing values', 'pandas.DataFrame.dropna', /dropna\(axis=1\)/],
        ['select first 5 rows', 'pandas.DataFrame.head', /df\.head\(5\)/],
        ['How do I show the first 12 rows in pandas?', 'pandas.DataFrame.head', /df\.head\(12\)/],
    ],
    react: [['how to update state', 'useState(initialState)', /setCount\(prev => prev \+ 1\)/]],
    sql: [
        ['find duplicate rows', 'The GROUP BY and HAVING Clauses', /GROUP BY .*\nHAVING COUNT\(\*\) > 1/],
        ['remove duplicates', 'DISTINCT'],
        ['remove duplicate rows', 'DISTINCT'],
    ],
};
for (const [topic, cases] of Object.entries(tasks)) {
    test(`${topic}: common tasks return the intended card and example`, () => {
        const index = loadTopic(topic);
        for (const [query, title, code] of cases) {
            const [best] = search(index, query);
            assert.equal(best?.title, title, query);
            if (code) assert.match(quickAnswer(best, query)?.code ?? '', code, query);
        }
        if (topic === 'pandas') {
            assert.notEqual(search(index, 'show last 12 rows')[0]?.title, 'pandas.DataFrame.head');
            assert.equal(search(index, '', 'all', 'delete column')[0]?.title, 'pandas.DataFrame.drop');
        }
    });
}

test('quick answers respect the prompt, filtered winner and confidence', () => {
    const python = loadTopic('python');
    const pandas = loadTopic('pandas');
    const answer = (index, query, tag = '') => quickAnswer(search(index, query, 'all', tag)[0], query);
    assert.match(answer(python, prompt)?.code ?? '', /len\(items\)/);
    assert.match(answer(pandas, 'how many rows are in my dataframe').code, /shape\[0\]/);
    assert.match(answer(pandas, 'how many columns does my dataframe have?').code, /shape\[1\]/);
    assert.equal(answer(python, prompt, 'does-not-exist'), null);
    assert.equal(answer(python, 'list of impossible moon rocks'), null);
    assert.equal(answer(python, ''), null);
    assert.equal(answer(python, 'python'), null);
    assert.match(answer(python, 'how can I count the items in a list?').code, /len\(items\)/);
    assert.match(answer(pandas, 'how can I get rid of rows with missing values?').code, /dropna/);
    assert.match(answer(pandas, 'replace all missing values with zero').code, /fillna\(0\)/);
});