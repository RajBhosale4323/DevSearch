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

test('JavaScript match, iterator, offset and boolean intents open distinct regex cards', t => {
    const rows = rowsFor('javascript');
    const index = taskIndex(languages, tasks);
    const cardFor = key => rows.find(({ item }) => item.source_url.endsWith(`#sec-${key}`)).item;
    const cases = new Map();
    for (const key of [
        'isregexp', 'symbol.match', 'symbol.matchall', 'symbol.search', 'string.prototype.match',
        'string.prototype.matchall', 'string.prototype.search', 'regexp.prototype.exec', 'regexp.prototype.test',
        'regexp.prototype-%symbol.match%', 'regexp-prototype-%symbol.matchall%', 'regexp.prototype-%symbol.search%',
        ...['dotAll', 'flags', 'global', 'hasIndices', 'ignorecase', 'multiline', 'sticky', 'unicode', 'unicodesets']
            .map(name => `get-regexp.prototype.${name}`),
        'regexphasflag', 'abstract-operations-for-regexp-matching', 'regexpexec', 'regexpbuiltinexec',
        'advancestringindex', 'getstringindex', 'match-records', 'getmatchstring', 'getmatchindexpair',
        'makematchindicesindexpairarray', 'properties-of-regexp-instances', 'lastindex',
        'regexp-string-iterator-objects', 'createregexpstringiterator', '%regexpstringiteratorprototype%-object',
        '%regexpstringiteratorprototype%-%symbol.tostringtag%', 'properties-of-regexp-string-iterator-instances',
    ]) {
        const card = cardFor(key);
        assert.ok(card.example && card.output && card.related_syntax.length && card.task_phrases.length);
        assert.ok(Array.isArray(card.parameters));
        assert.equal(search(rows, card.title)[0].id, card.id);
        for (const term of [card.title, ...card.task_phrases]) {
            for (const q of [term, `js ${term}`, `how do I ${term} in javascript`]) {
                assert.ok(!cases.has(q) || cases.get(q).id === card.id, q);
                cases.set(q, card);
            }
        }
    }
    for (const [q, key] of [
        ['How can I extract the first regex capture in JS?', 'string.prototype.match'],
        ['How can I extract all regex captures in JS?', 'string.prototype.matchall'],
        ['How do I get the index of the first regex match in JS?', 'string.prototype.search'],
        ['How can I check if a regex matches in JS?', 'regexp.prototype.test'],
        ['Does String.prototype.match return array or null on no match?', 'string.prototype.match'],
        ['Does String.prototype.match with sticky flag affect lastIndex?', 'string.prototype.match'],
        ['Does lastIndex reset after global regex test on different string?', 'regexp.prototype.test'],
        ['exec', 'regexp.prototype.exec'], ['js exec', 'regexp.prototype.exec'],
        ['js match()', 'string.prototype.match'], ['matchAll()', 'string.prototype.matchall'],
        ['string.search()', 'string.prototype.search'], ['RegExp.exec()', 'regexp.prototype.exec'],
        ['RegExp.test()', 'regexp.prototype.test'], ['matchAll next', '%regexpstringiteratorprototype%.next'],
        ['string.lastIndexOf()', 'string.prototype.lastindexof'], ['array.lastIndexOf()', 'array.prototype.lastindexof'],
        ['string.indexOf()', 'string.prototype.indexof'], ['string.replace()', 'string.prototype.replace'],
    ]) cases.set(q, cardFor(key));
    cases.set('dotAll vs multiline', rows.find(({ item }) => item.source_url.endsWith('#prod-RegularExpressionClassChars')).item);
    const globalHits = new Map([
        ['exec', ['docker', 'docker container exec']], ['regexp.test', ['regex', 'RegExp.test']],
        ['match', ['elasticsearch', 'match']], ['string.match', ['lua', 'string.match']], ['test', ['vitest', 'test']],
    ]);
    const failures = [];
    for (const [q, card] of cases) {
        const [hit] = findTasks(index, q);
        const [answer] = search(rows, q);
        const [topic, title] = globalHits.get(q) ?? ['javascript', card.title];
        if (hit?.topic.id !== topic || hit.title !== title || answer?.id !== card.id) {
            failures.push([q, title, hit?.topic.id, hit?.title, answer?.title]);
        }
    }
    t.diagnostic(`${cases.size} regex queries per surface`);
    assert.deepEqual(failures, []);
});

test('JavaScript text edits distinguish first/all, ranges, split hooks and trim directions', t => {
    const rows = rowsFor('javascript');
    const index = taskIndex(languages, tasks);
    const cases = new Map();
    const cardFor = key => rows.find(({ item }) => item.source_url.endsWith(`#${key}`)).item;
    for (const key of [
        'sec-string.prototype.replace', 'sec-string.prototype.replaceall', 'sec-getsubstitution',
        'sec-symbol.replace', 'sec-regexp.prototype-%symbol.replace%', 'sec-string.prototype.split',
        'sec-symbol.split', 'sec-regexp.prototype-%symbol.split%', 'sec-string.prototype.slice',
        'sec-string.prototype.substring', 'sec-string.prototype.substr', 'sec-string.prototype.trim',
        'sec-string.prototype.trimstart', 'sec-string.prototype.trimend', 'sec-trimstring',
        'String.prototype.trimleft', 'String.prototype.trimright',
    ]) {
        const card = cardFor(key);
        assert.ok(card.example && card.output && card.related_syntax.length && card.task_phrases.length);
        assert.ok(Array.isArray(card.parameters));
        assert.equal(search(rows, card.title)[0].id, card.id);
        for (const phrase of [card.title, ...card.task_phrases]) {
            for (const q of [phrase, `js ${phrase}`, `how do I ${phrase} in javascript`]) {
                assert.ok(!cases.has(q) || cases.get(q).id === card.id, q);
                cases.set(q, card);
            }
        }
    }
    for (const [q, anchor] of [
        ['How can I replace only the first match in JS?', 'string.prototype.replace'],
        ['How can I replace every occurrence in JS?', 'string.prototype.replaceall'],
        ['How do I split once and keep the rest in JS?', 'string.prototype.split'],
        ['join array to string', 'array.prototype.join'], ['array.slice()', 'array.prototype.slice'],
        ['string.slice()', 'string.prototype.slice'], ['string.split()', 'string.prototype.split'],
        ['string.replace()', 'string.prototype.replace'], ['replaceAll()', 'string.prototype.replaceall'],
        ['string.trim()', 'string.prototype.trim'], ['js trim()', 'string.prototype.trim'],
        ['How can I strip a known suffix in JS?', 'string.prototype.slice'],
        ['How do I remove leading whitespace in JS?', 'string.prototype.trimstart'],
        ['How do I remove trailing whitespace in JS?', 'string.prototype.trimend'],
        ['How do I strip surrounding whitespace in JS?', 'string.prototype.trim'],
    ]) cases.set(q, cardFor(`sec-${anchor}`));
    // Unqualified searches keep other topics' native titles and established aliases.
    const globalHits = new Map([
        ['string.replace', ['regex', 'String.replace']], ['trim', ['python', 'str.strip']], ['split', ['perl', 'split']],
    ]);
    const failures = [];
    for (const [q, card] of cases) {
        const [hit] = findTasks(index, q);
        const [answer] = search(rows, q);
        const [topic, title] = globalHits.get(q) ?? ['javascript', card.title];
        if (hit?.topic.id !== topic || hit.title !== title || answer?.id !== card.id) {
            failures.push([q, title, hit?.topic.id, hit?.title, answer?.title]);
        }
    }
    t.diagnostic(`${cases.size} text edit queries per surface`);
    assert.deepEqual(failures, []);
});

test('array metadata, legacy with and text widths resolve to the right JavaScript IDs', t => {
    const rows = rowsFor('javascript');
    const index = taskIndex(languages, tasks);
    const cases = new Map();
    const byAnchor = anchor => rows.find(({ item }) => item.source_url.endsWith(`#${anchor}`)
        && (anchor !== 'prod-ReservedWord' || item.title === 'with')).item;
    for (const anchor of [
        'prod-ReservedWord', 'prod-WithStatement', 'sec-with-statement', 'sec-symbol.unscopables',
        'sec-array.prototype-%symbol.unscopables%', 'sec-array-objects', 'sec-array-constructor',
        'sec-properties-of-the-array-constructor', 'sec-array.prototype', 'sec-properties-of-the-array-prototype-object',
        'sec-properties-of-array-instances', 'sec-properties-of-array-instances-length',
        'sec-array-exotic-objects', 'sec-arraycreate', 'sec-arraysetlength',
        'sec-array-iterator-objects', 'sec-createarrayiterator', 'sec-%arrayiteratorprototype%-object',
        'sec-%arrayiteratorprototype%-%symbol.tostringtag%', 'sec-properties-of-array-iterator-instances',
        'sec-string.prototype.padstart', 'sec-string.prototype.padend', 'sec-string.prototype.repeat',
        'sec-stringpaddingbuiltinsimpl', 'sec-stringpad',
    ]) {
        const card = byAnchor(anchor);
        assert.ok(card.example && card.output && card.task_phrases.length && card.related_syntax.length);
        assert.ok(Array.isArray(card.parameters));
        for (const phrase of [card.title, ...card.task_phrases]) {
            for (const q of [phrase, `js ${phrase}`, `how do I ${phrase} in javascript`]) {
                assert.ok(!cases.has(q) || cases.get(q).id === card.id, q);
                cases.set(q, card);
            }
        }
    }
    for (const [q, anchor] of [
        ['array with method', 'array.prototype.with'], ['array.with()', 'array.prototype.with'],
        ['js array constructor', 'array'], ['js array prototype constructor', 'array.prototype.constructor'],
        ['How do I get the prototype of an array in JS?', 'array.prototype'],
        ['How can I truncate an array in place in JS?', 'arraysetlength'],
        ['How do I restart an array iterator in JavaScript?', 'array-iterator-objects'],
        ['array iterator symbol', 'array.prototype-%symbol.iterator%'], ['js shift', 'array.prototype.shift'],
        ['How do I left pad a string in JS?', 'string.prototype.padstart'],
        ['How do I right pad a label in JS?', 'string.prototype.padend'],
        ['How can I repeat a token in JS?', 'string.prototype.repeat'],
    ]) cases.set(q, byAnchor(`sec-${anchor}`));
    const failures = [];
    for (const [q, card] of cases) {
        const [hit] = findTasks(index, q);
        const [answer] = search(rows, q);
        if (hit?.topic.id !== 'javascript' || hit.title !== card.title || answer?.id !== card.id) {
            failures.push([q, card.title, hit?.topic.id, hit?.title, answer?.title]);
        }
    }
    t.diagnostic(`${cases.size} metadata and width queries per surface`);
    assert.deepEqual(failures, []);
});

test('array pipelines distinguish flattening, aggregation, text and internal operations', t => {
    const rows = rowsFor('javascript');
    const index = taskIndex(languages, tasks);
    const cases = new Map();
    const cardFor = name => rows.find(row => row.item.source_url?.endsWith(`#sec-${name}`)).item;
    for (const name of [
        ...'flat flatmap filter foreach reduce reduceright join tostring'.split(' ').map(m => `array.prototype.${m}`),
        'array.isarray', 'symbol.isconcatspreadable', 'symbol.species', 'get-array-%symbol.species%',
        'string.prototype.concat', 'flattenintoarray', 'isarray', 'isconcatspreadable', 'arrayspeciescreate',
        ...'sort tosorted splice tospliced with constructor tolocalestring'.split(' ').map(m => `array.prototype.${m}`),
        'array', 'array.of', 'sortindexedproperties', 'comparearrayelements',
    ]) {
        const card = cardFor(name);
        assert.ok(card.example && card.output && card.related_syntax.length && card.task_phrases.length);
        assert.ok(Array.isArray(card.parameters));
        for (const term of [card.title, ...card.task_phrases]) {
            for (const q of [term, `js ${term}`, `how do I ${term} in javascript`]) {
                assert.ok(!cases.has(q) || cases.get(q).id === card.id, q);
                cases.set(q, card);
            }
        }
    }
    for (const [q, name] of [
        ['Does Array flat method on sparse arrays treat empty slots the same as spread?', 'array.prototype.flat'],
        ['How can I flatten one nesting level in JS?', 'array.prototype.flat'],
        ['How can I expand each value into a pair in JS?', 'array.prototype.flatmap'],
        ['How do I combine path segments in JS?', 'array.prototype.join'],
        ['join arrays preserving holes', 'array.prototype.concat'], ['map array elements', 'array.prototype.map'],
        ['concatenate arrays', 'array.prototype.concat'], ['concatenate strings', 'string.prototype.concat'],
        ['js fold left', 'array.prototype.reduce'], ['js fold right', 'array.prototype.reduceright'],
        ['js find', 'array.prototype.find'], ['js shift', 'array.prototype.shift'],
        ['How do I sort an array in JS?', 'array.prototype.sort'],
        ['How can I sort an array without modifying the original in JS?', 'array.prototype.tosorted'],
        ['How do I replace the last value immutably in JS?', 'array.prototype.with'],
        ['How do I insert into an array in place?', 'array.prototype.splice'],
        ['How do I insert into an array without mutation?', 'array.prototype.tospliced'],
    ]) cases.set(q, cardFor(name));
    const failures = [];
    for (const [q, card] of cases) {
        const [hit] = findTasks(index, q);
        const [answer] = search(rows, q);
        if (hit?.topic.id !== 'javascript' || hit.title !== card.title || answer?.id !== card.id) {
            failures.push([q, card.title, hit?.topic.id, hit?.title, answer?.title]);
        }
    }
    t.diagnostic(`${cases.size} array pipeline queries per surface`);
    assert.deepEqual(failures, []);
    const signature = cardFor('flattenintoarray').title;
    assert.deepEqual(findTasks(index, `js ${signature} unrelated`), []);
    assert.deepEqual(findTasks(index, `js ${signature}`, 'Tools'), []);
    assert.equal(findTasks(index, `js ${signature}`, 'Languages')[0]?.title, signature);
    assert.equal(search(rows, 'Array ( . . . )')[0]?.title, 'Array ( . . . )');
    assert.equal(search(rows, 'with')[0]?.title, 'with');
});

test('indexed reads, queue ends and literal searches keep receiver and direction', t => {
    const rows = rowsFor('javascript');
    const index = taskIndex(languages, tasks);
    const cases = new Map();
    for (const [receiver, methods] of [
        ['Array', 'at indexOf lastIndexOf includes pop push shift unshift'],
        ['String', 'at indexOf lastIndexOf includes charAt charCodeAt codePointAt startsWith endsWith'],
    ]) {
        for (const method of methods.split(' ')) {
            const anchor = `#sec-${receiver}.prototype.${method}`.toLowerCase();
            const card = rows.find(row => row.item.source_url?.endsWith(anchor)).item;
            assert.equal(card.title, `${receiver}.prototype.${method}()`);
            assert.ok(card.example && card.output && card.related_syntax.length && card.task_phrases.length);
            assert.ok(Array.isArray(card.parameters));
            for (const term of [card.title, ...card.task_phrases]) {
                for (const q of [term, `js ${term}`, `how do I ${term} in javascript`]) {
                    assert.ok(!cases.has(q) || cases.get(q).id === card.id, q);
                    cases.set(q, card);
                }
            }
        }
    }
    for (const [question, method] of [
        ['How can I peek the stack in JS?', 'at'], ['How do I pop the stack in JS?', 'pop'],
        ['first matching array index', 'findIndex'], ['last index below a threshold', 'findLastIndex'],
        ['How do I remove the first array element?', 'shift'], ['How do I remove the last array element?', 'pop'],
    ]) cases.set(question, rows.find(row => row.item.title === `Array.prototype.${method}()`).item);
    const failures = [];
    for (const [q, card] of cases) {
        const [hit] = findTasks(index, q);
        const [answer] = search(rows, q);
        if (hit?.topic.id !== 'javascript' || hit.title !== card.title || answer?.id !== card.id) {
            failures.push([q, card.title, hit?.topic.id, hit?.title, answer?.title]);
        }
    }
    t.diagnostic(`${cases.size} offset queries per surface`);
    assert.deepEqual(failures, []);
    assert.equal(findTasks(index, 'python list.append')[0]?.topic.id, 'python');
    assert.equal(search(rows, 'python list.append')[0]?.title, 'Array.prototype.push()');
});

test('array predicates distinguish value, index, direction and quantifier', t => {
    const rows = rowsFor('javascript');
    const index = taskIndex(languages, tasks);
    const cases = new Map();
    for (const [method, query] of [
        ['find', 'find first matching element'], ['findIndex', 'first matching array index'],
        ['findLast', 'last even value'], ['findLastIndex', 'last index below a threshold'],
        ['some', 'detect any negative weight'], ['every', 'check all weights are positive'],
        ['FindViaPredicate', 'trace array predicate order'],
    ]) {
        const internal = method === 'FindViaPredicate';
        const anchor = internal ? 'sec-findviapredicate' : `sec-array.prototype.${method.toLowerCase()}`;
        const card = rows.find(row => row.item.source_url?.endsWith(`#${anchor}`)).item;
        assert.ok(card.example && card.output && card.related_syntax.length && card.task_phrases.length);
        if (!internal) {
            const callback = method.startsWith('find') ? 'predicate' : 'callback';
            assert.deepEqual(card.parameters, [`${callback}(value, index, array)`, 'thisArg (optional)']);
            cases.set(`js ${method}`, card);
        }
        for (const term of [query, card.title, ...card.task_phrases]) {
            for (const q of [term, `js ${term}`, `how do I ${term} in javascript`]) {
                assert.ok(!cases.has(q) || cases.get(q).id === card.id, q);
                cases.set(q, card);
            }
        }
    }
    const failures = [];
    for (const [q, card] of cases) {
        const [hit] = findTasks(index, q);
        const [answer] = search(rows, q);
        if (hit?.topic.id !== 'javascript' || hit.title !== card.title || answer?.id !== card.id) {
            failures.push([q, card.title, hit?.topic.id, hit?.title, answer?.title]);
        }
    }
    t.diagnostic(`${cases.size} predicate queries per surface`);
    assert.deepEqual(failures, []);
    assert.equal(findTasks(index, 'find')[0].topic.id, 'web-scraping');
    assert.equal(search(rows, 'find')[0].title, 'Array.prototype.find()');
    for (const [question, title] of [
        ['Why is index zero falsy?', '!'],
        ['How do I find the first matching value in JavaScript?', 'Array.prototype.find()'],
        ['How can I check all the weights are positive in JS?', 'Array.prototype.every()'],
        ['How do I detect any negative weight in JavaScript?', 'Array.prototype.some()'],
    ]) {
        assert.equal(findTasks(index, question)[0]?.title, title, question);
        assert.equal(search(rows, question)[0]?.title, title, question);
    }
});

test('Function construction, native source and membership hooks have distinct first hits', t => {
    const rows = rowsFor('javascript');
    const index = taskIndex(languages, tasks);
    const anchors = new Set([
        'sec-function-objects', 'sec-function-constructor', 'sec-function-p1-p2-pn-body',
        'sec-properties-of-the-function-constructor', 'sec-function.prototype',
        'sec-properties-of-the-function-prototype-object', 'sec-function.prototype.constructor',
        'sec-function.prototype-%symbol.hasinstance%', 'sec-hosthassourcetextavailable',
        'sec-ordinaryhasinstance', 'sec-instanceofoperator', 'sec-symbol.hasinstance',
        'sec-hostensurecancompilestrings', 'sec-constructor-properties-of-the-global-object-function',
        'prod-NativeFunction', 'prod-NativeFunctionAccessor',
    ]);
    const cases = new Map([
        ['js function', 'function'], ['js function keyword', 'function'],
        ['js instanceof', 'instanceof'], ['instanceof operator', 'instanceof'],
        ['js Function.prototype.bind()', 'Function.prototype.bind()'],
        ['inspect function source', 'Function.prototype.toString()'],
        ['new GeneratorFunction', 'The GeneratorFunction Constructor'],
        ['new AsyncGeneratorFunction', 'The AsyncGeneratorFunction Constructor'],
        ['new AsyncFunction', 'The AsyncFunction Constructor'],
        ['How do I override instanceof in JavaScript?', 'Symbol.hasInstance'],
        ['Can I run native code from toString?', 'NativeFunction'],
        ['how do I get the generator constructor in js', 'The GeneratorFunction Constructor'],
    ]);
    for (const { item } of rows) {
        if (!anchors.delete(item.source_url?.split('#')[1])) continue;
        assert.ok(item.example && item.output && item.related_syntax.length && item.task_phrases.length);
        assert.equal(search(rows, item.title)[0]?.id, item.id);
        if (item.title.includes(' ( ') && item.title !== 'Function ( . . . )') {
            assert.deepEqual(item.parameters, item.title.split(' ( ')[1].slice(0, -2).split(', '));
        }
        for (const term of [item.title, ...item.task_phrases]) {
            for (const query of [term, `js ${term}`, `how do I ${term} in javascript`]) {
                assert.ok(!cases.has(query) || cases.get(query) === item.title, query);
                cases.set(query, item.title);
            }
        }
    }
    assert.equal(anchors.size, 0);
    const failures = [];
    for (const [query, title] of cases) {
        const [hit] = findTasks(index, query);
        const [answer] = search(rows, query);
        if (hit?.topic.id !== 'javascript' || hit.title !== title || answer?.title !== title || !answer.output) {
            failures.push([query, title, hit?.topic.id, hit?.title, answer?.title]);
        }
    }
    t.diagnostic(`${cases.size} Function and membership queries per surface`);
    assert.deepEqual(failures, []);
});

test('generator constructors, callable factories and their cursors stay distinct', t => {
    const rows = rowsFor('javascript');
    const index = taskIndex(languages, tasks);
    const cases = new Map([
        ['generator constructor', 'The GeneratorFunction Constructor'],
        ['async generator constructor', 'The AsyncGeneratorFunction Constructor'],
        ['new AsyncFunction', 'The AsyncFunction Constructor'],
        ['js generator function', 'Generator Function Definitions'],
        ['js async generator function', 'Async Generator Function Definitions'],
        ['generator prototype', 'The %GeneratorPrototype% Object'],
        ['async generator prototype', 'The %AsyncGeneratorPrototype% Object'],
        ['generator instance constructor', '%GeneratorPrototype%.constructor'],
        ['async generator instance constructor', '%AsyncGeneratorPrototype%.constructor'],
        ['js generator object', 'Generator Objects'], ['js async generator object', 'AsyncGenerator Objects'],
        ['js for await of', 'ForInOfStatement'], ['js await expression', 'AwaitExpression'],
        ['How do I get the async generator constructor in JavaScript?', 'The AsyncGeneratorFunction Constructor'],
        ['Is AsyncGeneratorFunction constructor distinct from Function constructor?', 'Properties of the AsyncGeneratorFunction Constructor'],
        ['Does Object.prototype.toString differ AsyncGeneratorFunction vs Function?', 'AsyncGeneratorFunction.prototype [ %Symbol.toStringTag% ]'],
        ['Is AsyncGeneratorFunction.prototype.constructor configurable or writable?', 'AsyncGeneratorFunction.prototype.constructor'],
        ['Can Function constructor body contain yield without async wrapper?',
            'CreateDynamicFunction ( constructor, newTarget, kind, parameterArgs, bodyArg )'],
    ]);
    const target = new Set(['sec-createdynamicfunction', 'sec-generator.prototype.constructor',
        'sec-properties-of-the-generatorfunction-constructor', 'sec-properties-of-the-generatorfunction-prototype-object',
        'sec-properties-of-asyncgeneratorfunction', 'sec-properties-of-asyncgeneratorfunction-prototype',
        ...['generatorfunction', 'asyncgeneratorfunction'].flatMap(name => {
            const separator = name.startsWith('async') ? '-' : '.';
            const proto = `sec-${name}${separator}prototype`;
            return [`sec-${name}`, `sec-${name}-constructor`, `sec-${name}-objects`, `sec-${name}-instances`,
                proto, `${proto}${separator}prototype`, `${proto}${separator}constructor`, `${proto}-%symbol.tostringtag%`];
        })]);
    for (const { item } of rows) {
        if (!target.delete(item.source_url?.split('#')[1])) continue;
        assert.ok(item.example && item.output && item.related_syntax.length && item.task_phrases.length);
        assert.equal(search(rows, item.title)[0]?.id, item.id);
        if (item.title.includes(' ( ')) assert.deepEqual(item.parameters, item.title.split(' ( ')[1].slice(0, -2).split(', '));
        for (const term of [item.title, ...item.task_phrases]) {
            for (const query of [term, `js ${term}`, `how do I ${term} in javascript`]) {
                assert.ok(!cases.has(query) || cases.get(query) === item.title, query);
                cases.set(query, item.title);
            }
        }
    }
    assert.deepEqual([...target], []);
    const failures = [];
    for (const [query, title] of cases) {
        const [hit] = findTasks(index, query);
        const [answer] = search(rows, query);
        if (hit?.topic.id !== 'javascript' || hit.title !== title || answer?.title !== title) {
            failures.push([query, title, hit?.topic.id, hit?.title, answer?.title]);
        }
    }
    t.diagnostic(`${cases.size} generator constructor queries per surface`);
    assert.deepEqual(failures, []);
});

test('loop heads, sync adapters and native async iterators keep distinct first hits', t => {
    const rows = rowsFor('javascript');
    const index = taskIndex(languages, tasks);
    const anchors = new Set(['prod-ForInOfStatement', 'sec-getiterator', 'sec-async-from-sync-iterator-objects',
        'sec-createasyncfromsynciterator', 'sec-properties-of-async-from-sync-iterator-instances',
        'sec-asyncfromsynciteratorcontinuation', ...['-object', '.next', '.return', '.throw']
            .map(suffix => `sec-%asyncfromsynciteratorprototype%${suffix}`)]);
    const cases = new Map([
        ['js await', 'await'], ['js await expression', 'AwaitExpression'], ['js in', 'in'],
        ['js for loop', 'ForStatement'], ['js yield*', 'YieldExpression'],
        ['async yield*', 'Async Generator Function Definitions'], ['async iterator', 'The Async Iterator Interface'],
        ['async generator next', '%AsyncGeneratorPrototype%.next ( value )'],
        ['async generator return', '%AsyncGeneratorPrototype%.return ( value )'],
        ['async generator throw', '%AsyncGeneratorPrototype%.throw ( exception )'],
        ['for await break cleanup', 'AsyncIteratorClose ( iteratorRecord, completion )'],
        ['for of early exit cleanup', 'IteratorClose ( iteratorRecord, completion )'],
        ['for await protocol priority', 'Symbol.asyncIterator'], ['js Symbol.iterator', 'Symbol.iterator'],
        ['How can I loop over keys vs values in JS?', 'ForInOfStatement'],
        ['Does for await start all promises?', 'Async-from-Sync Iterator Objects'],
    ]);
    for (const { item } of rows) {
        if (!anchors.delete(item.source_url?.split('#')[1])) continue;
        assert.ok(item.example && item.output && item.related_syntax.length && item.task_phrases.length);
        assert.equal(search(rows, item.title)[0]?.id, item.id);
        for (const term of [item.title, ...item.task_phrases]) {
            for (const query of [term, `js ${term}`, `how do I ${term} in javascript`]) {
                assert.ok(!cases.has(query) || cases.get(query) === item.title, query);
                cases.set(query, item.title);
            }
        }
    }
    assert.deepEqual([...anchors], []);
    const failures = [];
    for (const [query, title] of cases) {
        const [hit] = findTasks(index, query);
        const [answer] = search(rows, query);
        if (hit?.topic.id !== 'javascript' || hit.title !== title || answer?.title !== title
            || (title === 'ForInOfStatement' && !answer.source_url.endsWith('#prod-ForInOfStatement'))) {
            failures.push([query, title, hit?.topic.id, hit?.title, answer?.source_url]);
        }
    }
    t.diagnostic(`${cases.size} adapter and loop queries per surface`);
    assert.deepEqual(failures, []);
    assert.equal(findTasks(index, 'python for in loop')[0]?.topic.id, 'python');
});

test('async expressions, awaited operands and the AsyncFunction constructor keep distinct routes', t => {
    const rows = rowsFor('javascript');
    const index = taskIndex(languages, tasks);
    const anchors = new Set([
        'prod-AsyncFunctionExpression', 'prod-AsyncFunctionBody', 'prod-AwaitExpression', 'await',
        ...['async-function-definitions', 'runtime-semantics-instantiateasyncfunctionobject',
            'runtime-semantics-instantiateasyncfunctionexpression', 'runtime-semantics-evaluateasyncfunctionbody',
            'async-function-objects', 'async-function-constructor', 'async-function-constructor-arguments',
            'async-function-constructor-properties', 'async-function-constructor-prototype', 'async-function-prototype-properties',
            'async-function-prototype-properties-constructor', 'async-function-prototype-%symbol.tostringtag%',
            'async-function-instances', 'async-functions-abstract-operations', 'async-functions-abstract-operations-async-function-start',
            'asyncblockstart'].map(key => `sec-${key}`),
    ]);
    const cases = new Map([
        ['async function declaration', 'AsyncFunctionDeclaration'], ['js async function', 'AsyncFunctionDeclaration'],
        ['js async function*', 'AsyncGeneratorDeclaration'], ['js async function *', 'AsyncGeneratorDeclaration'],
        ['js async generator expression', 'AsyncGeneratorExpression'], ['js async generator method', 'AsyncGeneratorMethod'],
        ['js async method', 'AsyncMethod'], ['js async arrow function', 'AsyncArrowFunction'],
        ['js async arrow body', 'AsyncConciseBody'], ['js function expression', 'FunctionExpression'],
        ['js function declaration', 'FunctionDeclaration'], ['js function body', 'FunctionBody'],
        ['async function hoisting', 'HoistableDeclaration'], ['js return await vs return', 'await'],
        ['js await', 'await'], ['js yield', 'yield'], ['js return', 'return'],
        ['how can I read a property after await in JS?', 'AwaitExpression'],
        ['Does async return the same promise?', 'Async Functions Abstract Operations'],
        ['How does this binding differ between async function expression and async method?', 'Async Function Definitions'],
        ['Can an async function body contain a regular generator yield statement?', 'AsyncFunctionBody'],
        ['Does async function expression create a named identifier accessible inside its body?', 'AsyncFunctionExpression'],
        ['Is async method syntax identical to async function expression inside objects?', 'Async Function Definitions'],
        ['Can async function declaration be hoisted before variable initialization?', 'Runtime Semantics: InstantiateAsyncFunctionObject'],
        ['Does omitting async from a function declaration change its return value type?', 'AsyncFunction Objects'],
    ]);
    for (const { item } of rows) {
        if (!anchors.delete(item.source_url?.split('#')[1])) continue;
        assert.ok(item.example && item.output && item.related_syntax.length && item.task_phrases.length);
        assert.equal(search(rows, item.title)[0]?.id, item.id);
        for (const term of [item.title, ...item.task_phrases]) {
            for (const query of [term, `js ${term}`, `how do I ${term} in javascript`]) {
                assert.ok(!cases.has(query) || cases.get(query) === item.title, query);
                cases.set(query, item.title);
            }
        }
    }
    assert.deepEqual([...anchors], []);
    const failures = [];
    for (const [query, title] of cases) {
        const [hit] = findTasks(index, query);
        const [answer] = search(rows, query);
        if (hit?.topic.id !== 'javascript' || hit.title !== title || answer?.title !== title) {
            failures.push([query, title, hit?.topic.id, hit?.title, answer?.title]);
        }
    }
    t.diagnostic(`${cases.size} async function queries per surface`);
    assert.deepEqual(failures, []);
});

test('async generators distinguish promises, cursors, queued requests and sync controls', t => {
    const rows = rowsFor('javascript');
    const index = taskIndex(languages, tasks);
    const anchors = new Set([
        ...['AsyncFunctionDeclaration', 'AsyncGeneratorDeclaration', 'AsyncGeneratorExpression', 'AsyncGeneratorBody']
            .map(name => `prod-${name}`),
        ...['async-generator-function-definitions', 'runtime-semantics-evaluateasyncgeneratorbody',
            'runtime-semantics-instantiateasyncgeneratorfunctionobject', 'runtime-semantics-instantiateasyncgeneratorfunctionexpression',
            'asyncgenerator-objects', 'properties-of-asyncgenerator-prototype', 'properties-of-asyncgenerator-intances',
            'asyncgenerator-prototype-next', 'asyncgenerator-prototype-return', 'asyncgenerator-prototype-throw',
            'asyncgenerator-prototype-constructor', 'asyncgenerator-prototype-%symbol.tostringtag%',
            'symbol.asynciterator', 'asynciterable-interface', 'asynciterator-interface', 'asynciteratorprototype',
            '%asynciteratorprototype%-%symbol.asynciterator%', 'asynciteratorclose', 'asyncgenerator-abstract-operations',
            'asyncgeneratorrequest-records', 'asyncgeneratorstart', 'asyncgeneratorvalidate', 'asyncgeneratorenqueue',
            'asyncgeneratorcompletestep', 'asyncgeneratorresume', 'asyncgeneratorunwrapyieldresumption',
            'asyncgeneratoryield', 'asyncgeneratorawaitreturn', 'asyncgeneratordrainqueue'].map(name => `sec-${name}`),
    ]);
    const cards = rows.map(row => row.item).filter(card => anchors.has(card.source_url?.split('#')[1]));
    assert.equal(cards.length, anchors.size);
    const cases = new Map([
        ['Can await appear directly inside a sync generator body without wrapping?', 'AsyncGeneratorBody'],
        ['Is return in an async generator sent to the consumer as the final yield value?', '%AsyncGeneratorPrototype%.next ( value )'],
        ['how do I load pages lazily in javascript?', 'AsyncGeneratorDeclaration'],
        ['how do I batch an async iterable in javascript?', 'AsyncGeneratorExpression'],
        ['js async generator method', 'AsyncGeneratorMethod'], ['js async arrow function', 'AsyncArrowFunction'],
        ['async generator to array', 'Array.fromAsync ( items [ , mapper [ , thisArg ] ] )'],
        ['js generator.next()', '%GeneratorPrototype%.next ( value )'],
        ['js generator.return()', '%GeneratorPrototype%.return ( value )'],
        ['js generator.throw()', '%GeneratorPrototype%.throw ( exception )'],
        ['js iterator', 'Iterator ( )'], ['js iterable', 'The Iterable Interface'],
        ['js Symbol.iterator', 'Symbol.iterator'], ['js yield*', 'YieldExpression'],
        ['js await', 'await'], ['generator function', 'Generator Function Definitions'],
    ]);
    for (const card of cards) {
        assert.ok(card.example && card.output && card.task_phrases.length && card.related_syntax.length);
        assert.equal(search(rows, card.title)[0]?.id, card.id);
        for (const term of [card.title, ...card.task_phrases]) {
            for (const query of [term, `js ${term}`, `how do I ${term} in javascript`]) {
                assert.ok(!cases.has(query) || cases.get(query) === card.title, query);
                cases.set(query, card.title);
            }
        }
    }
    for (const [query, title] of cases) {
        const [hit] = findTasks(index, query);
        assert.deepEqual([hit?.topic.id, hit?.title], ['javascript', title], query);
        assert.equal(search(rows, query)[0]?.title, title, query);
    }
    t.diagnostic(`${cases.size} async generator queries per surface`);
});

test('generators distinguish suspension, delegation, completion and iterator protocols', t => {
    const rows = rowsFor('javascript');
    const index = taskIndex(languages, tasks);
    const anchors = new Set([
        ...['GeneratorDeclaration', 'GeneratorExpression', 'GeneratorBody', 'YieldExpression'].map(name => `prod-${name}`),
        ...['generator-function-definitions', 'runtime-semantics-evaluategeneratorbody',
            'runtime-semantics-instantiategeneratorfunctionobject', 'runtime-semantics-instantiategeneratorfunctionexpression',
            'generator-objects', 'properties-of-generator-prototype', 'properties-of-generator-instances',
            'generator.prototype.next', 'generator.prototype.return', 'generator.prototype.throw',
            'generatorstart', 'generatorvalidate', 'generatorresume', 'generatorresumeabrupt',
            'getgeneratorkind', 'generatoryield', 'yield', 'iterator', 'symbol.iterator',
            'iterator.prototype-%symbol.iterator%', 'iterable-interface', 'iterator-interface', 'iteratorresult-interface',
            'iteratornext', 'iteratorcomplete', 'iteratorvalue', 'iteratorstep', 'iteratorstepvalue',
            'iteratorclose', 'createiterresultobject'].map(name => `sec-${name}`),
    ]);
    const cards = rows.map(row => row.item).filter(card => card.id === 'javascript-reserved-word-yield-a7a153c6b7ba'
        || anchors.has(card.source_url?.split('#')[1]));
    assert.equal(cards.length, anchors.size + 1);
    const cases = new Map([
        ['Does generator method yield differ from generator expression yield?', 'Generator Function Definitions'],
        ['Does finally block always run after generator return?', '%GeneratorPrototype%.return ( value )'],
        ['Can yield expression appear outside generator function?', 'GeneratorBody'],
        ['Does finally execute after throw in generator body, skipping yield?', 'IteratorClose ( iteratorRecord, completion )'],
        ['how do I send a value into a generator in javascript?', '%GeneratorPrototype%.next ( value )'],
        ['how do I close a generator early in javascript?', '%GeneratorPrototype%.return ( value )'],
        ['how do I throw an error into a generator in javascript?', '%GeneratorPrototype%.throw ( exception )'],
        ['js function', 'function'], ['js return', 'return'], ['js await', 'await'],
        ['generator method', 'GeneratorMethod'], ['async generator method', 'AsyncGeneratorMethod'],
        ['generator hoisting', 'HoistableDeclaration'], ['iterator.concat', 'Iterator.concat ( ...items )'],
        ['array iterator next', '%ArrayIteratorPrototype%.next ( )'],
        ['iterator done vs undefined', '%ArrayIteratorPrototype%.next ( )'],
        ['array iterator exhausted', 'Array.prototype.values()'], ['stop async iterator early', 'AsyncGeneratorMethod'],
    ]);
    for (const card of cards) {
        assert.ok(card.example && card.output && card.task_phrases.length && card.related_syntax.length);
        assert.equal(search(rows, card.title)[0]?.id, card.id, card.title);
        for (const term of [card.title, ...card.task_phrases]) {
            for (const query of [term, `js ${term}`, `how do I ${term} in javascript`]) {
                assert.ok(!cases.has(query) || cases.get(query) === card.title, query);
                cases.set(query, card.title);
            }
        }
    }
    for (const [query, title] of cases) {
        const [hit] = findTasks(index, query);
        // The existing PHP recipe owns this unqualified alias, not the JS-scoped forms.
        const expected = query === 'yield vs return' ? ['php', 'Generate numbers without building an array']
            : ['javascript', title];
        assert.deepEqual([hit?.topic.id, hit?.title], expected, query);
        assert.equal(search(rows, query)[0]?.title, title, query);
    }
    t.diagnostic(`${cases.size} generator queries per surface, including the PHP tie`);
});

test('ordinary functions separate declarations, expressions, argument mapping and strictness', t => {
    const rows = rowsFor('javascript');
    const index = taskIndex(languages, tasks);
    const anchors = new Set([
        ...['FunctionDeclaration', 'FunctionExpression', 'FunctionBody', 'FunctionStatementList',
            'ExpressionStatement', 'HoistableDeclaration', 'ReturnStatement'].map(name => `prod-${name}`),
        ...['function-definitions', 'expression-statement', 'static-semantics-functionbodycontainsusestrict',
            'runtime-semantics-evaluatefunctionbody', 'runtime-semantics-instantiateordinaryfunctionobject',
            'runtime-semantics-instantiateordinaryfunctionexpression', 'functiondeclarationinstantiation',
            'arguments-exotic-objects', 'createmappedargumentsobject', 'createunmappedargumentsobject',
            'ordinaryfunctioncreate', 'makeconstructor', 'setfunctionname', 'setfunctionlength',
            'syntax-directed-operations-function-name-inference', 'strict-mode-code',
            'directive-prologues-and-the-use-strict-directive', 'function-instances', 'function.prototype.tostring',
            'block-level-function-declarations-web-legacy-compatibility-semantics'].map(name => `sec-${name}`),
    ]);
    const keyword = 'javascript-reserved-word-function-f4f590bf76fe';
    const cards = rows.map(row => row.item).filter(card => card.id === keyword
        || anchors.has(card.source_url?.split('#')[1]));
    assert.equal(cards.length, anchors.size + 1);
    const glossary = rows.find(row => row.item.source_url?.endsWith('#sec-terms-and-definitions-function'));
    assert.equal(glossary.item.title, 'function');
    assert.ok(!glossary.item.output);
    const cases = new Map([
        ['function parameter', 'FormalParameter'], ['function params', 'FormalParameters'],
        ['FormalParameter single item in FormalParameters?', 'FormalParameters'],
        ['ClassDeclaration hoisted like FunctionDeclaration?', 'FunctionDeclaration'],
        ['FunctionBody always a block statement list?', 'FunctionBody'],
        ['FunctionExpression valid as standalone expression?', 'ExpressionStatement'],
        ['how do I define a function in javascript?', 'function'],
        ['function arguments', 'ArgumentList'], ['arguments.length', 'Arguments'],
        ['rest parameters', 'FunctionRestParameter'], ['method definition', 'MethodDefinition'],
        ['arrow function', 'ArrowFunction'], ['arrow function body', 'ExpressionBody'],
        ['arrow function is not a constructor', 'new'], ['early return', 'return'],
        ['use strict with default parameters', 'Static Semantics: ConciseBodyContainsUseStrict'],
        ['strict vs sloppy this', 'OrdinaryCallBindThis ( F, calleeContext, thisArgument )'],
        ['js ClassDeclaration', 'ClassDeclaration'], ['js create a class', 'class'],
    ]);
    for (const card of cards) {
        assert.ok(card.output && card.example && card.related_syntax.length && card.task_phrases.length);
        assert.equal(search(rows, card.title)[0]?.id, card.id, card.title);
        for (const term of [card.title, ...card.task_phrases]) {
            for (const query of [term, `js ${term}`, `how do I ${term} in javascript`]) {
                assert.ok(!cases.has(query) || cases.get(query) === card.title, query);
                cases.set(query, card.title);
            }
        }
    }
    // Keep existing unqualified grid winners; explicit JS must win even for
    // phrases where five other languages fill the unqualified suggestions.
    const shared = new Map([
        ['FunctionDeclaration', ['kotlin', 'functionDeclaration']], ['function', ['rust', 'Function']],
        ['anonymous function', ['cpp', 'lambda-expression']],
        ...['function declaration', 'define function', 'write a function'].map(q => [q, ['python', 'Grammar: function_def']]),
    ]);
    for (const [query, title] of cases) {
        const [hit] = findTasks(index, query);
        assert.deepEqual([hit?.topic.id, hit?.title], shared.get(query) ?? ['javascript', title], query);
        const [answer] = search(rows, query);
        assert.equal(answer?.title, title, query);
        if (title === 'function') assert.equal(answer.id, keyword, query);
    }
    t.diagnostic(`${cases.size} function queries per surface, including ${shared.size} cross-language ties`);
});

test('class fields, methods, private access and static initialization stay distinct', t => {
    const rows = rowsFor('javascript');
    const index = taskIndex(languages, tasks);
    const anchors = new Set([
        ...['ClassDeclaration', 'ClassExpression', 'ClassTail', 'ClassHeritage', 'ClassBody',
            'ClassElementList', 'ClassElement', 'FieldDefinition', 'ClassStaticBlock', 'ClassStaticBlockBody',
            'ClassStaticBlockStatementList', 'PrivateIdentifier'].map(name => `prod-${name}`),
        ...['class-definitions', 'definefield', 'initializeinstanceelements', 'privateelementfind',
            'privatefieldadd', 'privateget', 'privateset', 'privatemethodoraccessoradd',
            'static-semantics-classelementevaluation'].map(name => `sec-${name}`),
        ...['classelementkind', 'constructormethod', 'isstatic', 'nonconstructorelements',
            'prototypepropertynamelist', 'allprivateidentifiersvalid', 'privateboundidentifiers',
            'containsarguments'].map(name => `sec-static-semantics-${name}`),
        ...['classfielddefinitionevaluation', 'classstaticblockdefinitionevaluation', 'evaluateclassstaticblockbody',
            'classdefinitionevaluation', 'bindingclassdeclarationevaluation'].map(name => `sec-runtime-semantics-${name}`),
    ]);
    const cards = rows.map(row => row.item).filter(card => ['class', 'extends'].includes(card.title)
        || anchors.has(card.source_url?.split('#')[1]));
    assert.equal(cards.length, anchors.size + 2);
    const cases = new Map([
        ['Does ClassBody allow empty braces?', 'ClassBody'],
        ['Can a ClassElement be a method and a field simultaneously?', 'ClassElement'],
        ['May ClassStaticBlock appear outside a class?', 'ClassStaticBlock'],
        ['Is ClassElementName required to be a string literal?', 'ClassElementName'],
        ['Can FieldDefinition have no initializer?', 'FieldDefinition'],
        ['how do I create a class in javascript?', 'class'],
        ['how can I create a subclass?', 'extends'],
        ['how do I read a private field?', 'PrivateGet ( O, P )'],
        ['how do I write a private field?', 'PrivateSet ( O, P, value )'],
        ['private brand check', 'in'], ['private method', 'ClassElementName'],
        ['class method', 'MethodDefinition'], ['static vs instance method', 'Method Definitions'],
        ['detached method', 'CallExpression'], ['lexical this', 'Arrow Function Definitions'],
        ['super()', 'SuperCall'], ['super.method()', 'SuperProperty'],
        ['derived class field initialization order', 'SuperCall'], ['method shorthand', 'PropertyDefinition'],
        ['spread operator', 'SpreadElement'], ['rest parameters', 'FunctionRestParameter'],
        ['object spread', 'CopyDataProperties ( target, source, excludedItems )'], ['...', '...'],
    ]);
    for (const card of cards) {
        assert.ok(card.example && card.output && card.related_syntax.length && card.task_phrases.length, card.title);
        assert.equal(search(rows, card.title)[0]?.id, card.id);
        for (const term of [card.title, ...card.task_phrases]) {
            for (const query of [term, `js ${term}`, `how do I ${term} in javascript`]) {
                assert.ok(!cases.has(query) || cases.get(query) === card.title, query);
                cases.set(query, card.title);
            }
        }
    }
    // Two unqualified searches tie across languages. Preserve the established
    // grid order and require the JS winner on both explicit JS variants above.
    const shared = new Map([
        ['ClassDeclaration', ['java', 'ClassDeclaration']],
        ['create a class', ['cpp', 'class-specifier']],
    ]);
    for (const [query, title] of cases) {
        const hits = findTasks(index, query);
        assert.deepEqual([hits[0]?.topic.id, hits[0]?.title], shared.get(query) ?? ['javascript', title], query);
        assert.equal(hits.find(hit => hit.topic.id === 'javascript')?.title, title, query);
        assert.equal(search(rows, query)[0]?.title, title, query);
    }
    t.diagnostic(`${cases.size} class queries per surface, including ${shared.size} cross-language ties`);
});

test('method receivers, accessor directions and descriptor operations stay distinct', t => {
    const rows = rowsFor('javascript');
    const index = taskIndex(languages, tasks);
    const cases = new Map();
    const anchors = new Set([
        'prod-MethodDefinition', 'prod-PropertySetParameterList', 'prod-ClassElementName',
        'prod-GeneratorMethod', 'prod-AsyncMethod', 'prod-AsyncGeneratorMethod',
        ...['method-definitions', 'this-keyword', 'static-semantics-hasdirectsuper',
            'static-semantics-specialmethod', 'runtime-semantics-definemethod',
            'runtime-semantics-methoddefinitionevaluation', 'makemethod', 'definemethodproperty',
            'ordinarycallbindthis', 'objectdefineproperties', 'topropertydescriptor',
            'object.defineproperty', 'object.defineproperties', 'object.getownpropertydescriptor',
            'reflect.defineproperty', 'reflect.getownpropertydescriptor', 'reflect.get', 'reflect.set',
            'reflect.apply', 'function.prototype.call', 'function.prototype.apply', 'function.prototype.bind',
        ].map(key => `sec-${key}`),
    ]);
    const cards = rows.map(row => row.item).filter(card => card.title === 'this'
        || anchors.has(card.source_url?.split('#')[1]));
    assert.equal(cards.length, anchors.size + 1);
    for (const card of cards) {
        assert.ok(card.example && card.output && card.related_syntax.length && card.task_phrases.length, card.title);
        const terms = [card.title, ...card.task_phrases];
        if (/^(Object|Reflect)\./.test(card.title)) terms.push(`${card.title.split(' ')[0]}()`);
        for (const term of terms) {
            for (const query of [term, `js ${term}`, `how do I ${term} in javascript`]) {
                assert.ok(!cases.has(query) || cases.get(query) === card.title, query);
                cases.set(query, card.title);
            }
        }
    }
    for (const [query, title] of [
        ['method shorthand', 'PropertyDefinition'], ['super()', 'SuperCall'], ['super.method()', 'SuperProperty'],
        ['detached method', 'CallExpression'], ['lexical this', 'Arrow Function Definitions'],
        ['arrow function', 'ArrowFunction'], ['js this before super', 'SuperCall'],
        ['spread operator', 'SpreadElement'], ['rest parameters', 'FunctionRestParameter'], ['...', '...'],
        ['object spread', 'CopyDataProperties ( target, source, excludedItems )'],
        ['how can I inspect a getter without calling it?', 'Object.getOwnPropertyDescriptor ( O, P )'],
        ['how can I get all object descriptors?', 'Object.getOwnPropertyDescriptors ( O )'],
        ['how can I bind a method to an object?', 'Function.prototype.bind()'],
        ['how can I read a property with a different receiver?', 'Reflect.get ( target, propertyKey [ , receiver ] )'],
        ['how can I write a property with a different receiver?', 'Reflect.set ( target, propertyKey, V [ , receiver ] )'],
    ]) cases.set(query, title);
    const failures = [];
    for (const [query, title] of cases) {
        const [hit] = findTasks(index, query);
        const [card] = search(rows, query);
        if (hit?.topic.id !== 'javascript' || hit?.title !== title || card?.title !== title) {
            failures.push([query, title, hit?.topic.id, hit?.title, card?.title]);
        }
    }
    assert.deepEqual(failures, [], `${cases.size} queries: ${JSON.stringify(failures)}`);
    t.diagnostic(`${cases.size} method queries on each surface`);
});

test('object creation, copying and inspection keep their own first hits on both surfaces', t => {
    const rows = rowsFor('javascript');
    const index = taskIndex(languages, tasks);
    const cases = new Map();
    const copy = 'CopyDataProperties ( target, source, excludedItems )';
    const titles = [
        'Object Initializer', 'ObjectLiteral', 'PropertyDefinitionList', 'PropertyDefinition',
        'PropertyName', 'LiteralPropertyName', 'ComputedPropertyName', 'CoverInitializedName', 'Initializer',
        'Static Semantics: IsComputedPropertyKey', 'Static Semantics: PropertyNameList',
        'Static Semantics: PropertyDefinitionNodes', 'Runtime Semantics: PropertyDefinitionEvaluation', copy,
        'Object.assign ( target, ...sources )', 'Object.create ( O, Properties )', 'Reflect.ownKeys ( target )',
        'Object.groupBy ( items, callback )', 'Object.fromEntries ( iterable )',
        ...['keys', 'values', 'entries', 'getOwnPropertyNames', 'getOwnPropertySymbols',
            'getOwnPropertyDescriptors', 'getPrototypeOf'].map(name => `Object.${name} ( O )`),
    ];
    for (const title of titles) {
        const [card] = search(rows, title);
        assert.equal(card?.title, title);
        assert.ok(card.example && card.output && card.related_syntax.length && card.task_phrases.length);
        const terms = [title, ...card.task_phrases];
        if (/^(Object|Reflect)\./.test(title)) terms.push(`${title.split(' ')[0]}()`);
        for (const term of terms) {
            for (const query of [term, `js ${term}`, `how do I ${term} in javascript`]) {
                assert.ok(!cases.has(query) || cases.get(query) === title, query);
                cases.set(query, title);
            }
        }
    }
    for (const [query, title] of [
        ['spread operator', 'SpreadElement'], ['array spread', 'SpreadElement'], ['...', '...'],
        ['rest parameters', 'FunctionRestParameter'], ['spread arguments', 'ArgumentList'],
        ['destructuring default vs null', 'Destructuring Assignment'], ['computed key', 'MemberExpression'],
        ['how can I use a variable as an object key?', 'ComputedPropertyName'],
        ['how can I merge objects without mutation?', copy],
        ['how can I merge objects in place?', 'Object.assign ( target, ...sources )'],
        ['how to convert an object to pairs?', 'Object.entries ( O )'],
        ['how to convert pairs to an object?', 'Object.fromEntries ( iterable )'],
        ['array keys', 'Array.prototype.keys()'], ['array values', 'Array.prototype.values()'],
        ['array entries', 'Array.prototype.entries()'], ['own key', 'Object.hasOwn ( O, P )'],
        ['how can I list all own keys?', 'Reflect.ownKeys ( target )'],
    ]) cases.set(query, title);
    const failures = [];
    for (const [query, title] of cases) {
        const [hit] = findTasks(index, query);
        const [card] = search(rows, query);
        if (hit?.topic.id !== 'javascript' || hit?.title !== title || card?.title !== title) {
            failures.push([query, title, hit?.topic.id, hit?.title, card?.title]);
        }
    }
    assert.deepEqual(failures, [], `${cases.size} queries: ${JSON.stringify(failures)}`);
    t.diagnostic(`${cases.size} object queries on each surface`);
});

test('array holes, spread, iterators and in-place operations lead to distinct worked cards', t => {
    const rows = rowsFor('javascript');
    const index = taskIndex(languages, tasks);
    const cases = new Map();
    const titles = [
        'Array Initializer', 'ArrayLiteral', 'ElementList', 'Elision', 'SpreadElement', '...',
        'Runtime Semantics: ArrayAccumulation', 'Array.from ( items [ , mapper [ , thisArg ] ] )',
        'Array.prototype [ %Symbol.iterator% ] ( )',
        ...['map', 'slice', 'concat', 'copyWithin', 'fill', 'reverse', 'toReversed', 'keys', 'values', 'entries']
            .map(method => `Array.prototype.${method}()`),
    ];
    for (const title of titles) {
        const [card] = search(rows, title);
        assert.equal(card?.title, title);
        assert.ok(card.example && card.output && card.related_syntax.length && card.task_phrases.length);
        for (const term of [title, ...card.task_phrases]) {
            for (const query of [term, `js ${term}`, `how do I ${term} in javascript`]) {
                assert.ok(!cases.has(query) || cases.get(query) === title, query);
                cases.set(query, title);
            }
        }
    }
    for (const [query, title] of [
        ['spread arguments', 'ArgumentList'], ['rest parameters', 'FunctionRestParameter'],
        ['spread vs rest parameters', 'ArgumentList'], ['collect extra arguments', 'FunctionRestParameter'],
        ['array iterator next', '%ArrayIteratorPrototype%.next ( )'],
        ['Array.fromAsync', 'Array.fromAsync ( items [ , mapper [ , thisArg ] ] )'],
        ['how can I copy an array without filling holes?', 'Array.prototype.slice()'],
        ['how can I spread a sparse array?', 'SpreadElement'],
        ['how do I reverse an array in place?', 'Array.prototype.reverse()'],
        ['how do I reverse an array without mutation?', 'Array.prototype.toReversed()'],
        ['how do I build an adjacency list?', 'Array Initializer'],
        ['javascript spread operator', 'SpreadElement'], ['javascript array literal', 'ArrayLiteral'],
    ]) cases.set(query, title);
    const failures = [];
    for (const [query, title] of cases) {
        const [hit] = findTasks(index, query);
        const [card] = search(rows, query);
        if (hit?.topic.id !== 'javascript' || hit?.title !== title || card?.title !== title) {
            failures.push([query, title, hit?.topic.id, hit?.title, card?.title]);
        }
    }
    assert.deepEqual(failures, [], `${cases.size} queries: ${JSON.stringify(failures)}`);
    t.diagnostic(`${cases.size} array queries on each surface`);
    assert.equal(findTasks(index, 'object is not iterable')[0]?.topic.id, 'python');
    assert.equal(search(rows, 'object is not iterable')[0]?.title, 'SpreadElement');
    for (const query of ['..', '....']) assert.deepEqual(findTasks(index, query), []);
});

test('grouping, comma evaluation and arrow parameter refinements stay distinct on both surfaces', t => {
    const rows = rowsFor('javascript');
    const index = taskIndex(languages, tasks);
    const cases = new Map();
    for (const title of [
        'CoverParenthesizedExpressionAndArrowParameterList', 'ParenthesizedExpression', 'The Grouping Operator',
        '(', ')', ',', '=>', 'Comma Operator ( , )', 'Expression', 'Arrow Function Definitions',
        'ArrowFunction', 'ArrowParameters', 'ArrowFormalParameters', 'ConciseBody', 'ExpressionBody',
        'Parameter Lists', 'UniqueFormalParameters', 'FormalParameters', 'FormalParameterList',
        'FormalParameter', 'FunctionRestParameter', 'Static Semantics: ExpectedArgumentCount',
        'Static Semantics: IsSimpleParameterList', 'Static Semantics: ConciseBodyContainsUseStrict',
        'Runtime Semantics: EvaluateConciseBody', 'Runtime Semantics: InstantiateArrowFunctionExpression',
    ]) {
        const [card] = search(rows, title);
        assert.equal(card?.title, title);
        assert.ok(card.example && card.output && card.related_syntax.length && card.task_phrases.length);
        for (const phrase of [title, ...card.task_phrases]) {
            for (const query of [phrase, `js ${phrase}`, `how do I ${phrase} in javascript`]) {
                assert.ok(!cases.has(query) || cases.get(query) === title, query);
                cases.set(query, title);
            }
        }
    }
    for (const [phrase, title] of [
        ['async arrow without parentheses', 'AsyncArrowBindingIdentifier'],
        ['async arrow function', 'AsyncArrowFunction'], ['spread arguments', 'ArgumentList'],
        ['>=', '>='], ['arrow function is not a constructor', 'new'],
        ['javascript grouping operator', 'The Grouping Operator'],
        ['javascript comma operator', 'Comma Operator ( , )'], ['javascript arrow function', 'ArrowFunction'],
        ['how can I return an object from an arrow function?', 'ConciseBody'],
        ['how do I preserve this in a callback?', 'Arrow Function Definitions'],
        ['how do I collect extra arguments?', 'FunctionRestParameter'],
    ]) cases.set(phrase, title);
    const failures = [];
    for (const [query, title] of cases) {
        const [hit] = findTasks(index, query);
        const [card] = search(rows, query);
        if (hit?.topic.id !== 'javascript' || hit?.title !== title || card?.title !== title) {
            failures.push([query, title, hit?.topic.id, hit?.title, card?.title]);
        }
    }
    assert.deepEqual(failures, [], `${cases.size} queries: ${JSON.stringify(failures)}`);
    t.diagnostic(`${cases.size} grouping and arrow queries on each surface`);
    for (const query of ['((', ',,', '=>=>']) assert.deepEqual(findTasks(index, query), []);
});

test('await, group failures and first success vs first settlement open distinct answers', () => {
    const rows = rowsFor('javascript');
    const index = taskIndex(languages, tasks);
    const cases = new Map();
    for (const name of ['await', 'Promise.all', 'Promise.allSettled', 'Promise.any', 'Promise.race']) {
        const title = name === 'await' ? name : `${name} ( iterable )`;
        const [card] = search(rows, title);
        assert.equal(card.title, title);
        assert.ok(card.example && card.output && card.related_syntax.length);
        for (const phrase of [name, ...card.search_phrases]) {
            for (const query of [phrase, `js ${phrase}`, `how do I ${phrase} in javascript`]) {
                cases.set(query, title);
            }
        }
    }
    const failures = [];
    for (const [query, title] of cases) {
        const [hit] = findTasks(index, query);
        const [card] = search(rows, query);
        if (hit?.topic.id !== 'javascript' || hit.title !== title || card?.title !== title) {
            failures.push([query, hit?.title, card?.title]);
        }
    }
    assert.deepEqual(failures, [], `${cases.size} queries: ${JSON.stringify(failures)}`);
    for (const title of ['AwaitExpression', 'Await ( value )', 'return']) {
        assert.equal(search(rows, title)[0]?.title, title);
    }
});

test('null, Boolean and presence questions distinguish tokens, conversion and wrappers', t => {
    const rows = rowsFor('javascript');
    const index = taskIndex(languages, tasks);
    const cases = new Map([
        ['check for null or undefined', '=='], ['undefined vs null', 'undefined'],
        ['strict equality', '==='], ['why is typeof null object', 'typeof'],
        ['nullish coalescing', '??'], ['negate a boolean', '!'],
        ['arrow returns undefined instead of object', ':'], ['check for an inherited property', 'in'],
        ['how do I check if a property is inherited?', 'own property'],
        ['how can I check for an own property in javascript?', 'Object.hasOwn ( O, P )'],
        ['how do I convert a boolean into a string?', 'Boolean.prototype.toString()'],
        ['how can I convert a string into a boolean in js?', 'Boolean Literals'],
        ['how do I keep a disabled setting in js?', 'false'], ['is null an object?', 'The Null Type'],
        ['how do I check if a value is a boolean in JS?', 'The Boolean Type'],
        ['javascript null value', 'null value'], ['javascript boolean constructor', 'The Boolean Constructor'],
    ]);
    for (const title of ['NullLiteral', 'BooleanLiteral', 'Literal', 'PrimaryExpression', 'Primary Expression',
        'true', 'false', 'null', 'Null Literals', 'Boolean Literals', 'The Null Type', 'The Undefined Type',
        'The Boolean Type', 'Boolean ( value )', 'Boolean.prototype.toString()', 'Boolean.prototype.valueOf()',
        'Object.hasOwn ( O, P )', 'undefined value', 'Undefined type', 'null value', 'Null type', 'Boolean value',
        'Boolean type', 'Boolean object', 'own property', 'Boolean ( . . . )', 'Boolean Objects',
        'The Boolean Constructor', 'Properties of the Boolean Constructor', 'Boolean.prototype',
        'Properties of the Boolean Prototype Object', 'Boolean.prototype.constructor', 'Properties of Boolean Instances']) {
        const [card] = search(rows, title);
        assert.equal(card?.title, title);
        assert.ok(card.example && card.output && card.related_syntax.length, title);
        for (const phrase of [title, ...(card.task_phrases ?? card.search_phrases)]) {
            for (const query of [phrase, `js ${phrase}`, `how do I ${phrase} in javascript`]) {
                assert.ok(!cases.has(query) || cases.get(query) === title, query);
                cases.set(query, title);
            }
        }
    }
    const misses = [];
    for (const [query, title] of cases) {
        const [hit] = findTasks(index, query);
        const [card] = search(rows, query);
        if (hit?.topic.id !== 'javascript' || hit.title !== title || card?.title !== title) {
            misses.push([query, title, hit?.topic.id, hit?.title, card?.title]);
        }
    }
    t.diagnostic(`${cases.size} queries per surface`);
    assert.deepEqual(misses, [], JSON.stringify(misses));
    for (const q of ['json null', 'null in json']) assert.equal(findTasks(index, q)[0]?.topic.id, 'json');
    assert.equal(search(rows, 'null literal', 'all', 'lexical', true)[0].syntax, 'NullLiteral :: null');
    assert.equal(search(rows, 'boolean literal', 'all', 'lexical', true)[0].syntax, 'BooleanLiteral :: true | false');
    assert.equal(search(rows, 'primary expression', 'all', '', true)[0].title, 'PrimaryExpression');
    assert.equal(search(rows, 'ToBoolean ( argument )')[0].title, 'ToBoolean ( argument )');
    assert.equal(search(rows, 'ThisBooleanValue ( value )')[0].title, 'ThisBooleanValue ( value )');
});

test('numeric literals distinguish radix, precision, unary signs and string conversion', t => {
    const rows = rowsFor('javascript');
    const index = taskIndex(languages, tasks);
    const cases = new Map([
        ['negate a bigint', 'Unary - Operator'], ['unary plus', 'Unary + Operator'],
        ['subtract two numbers', '-'], ['add two numbers', '+'],
        ['floating point cancellation', 'Math.sumPrecise ( items )'],
        ['parse large json integers without losing precision', 'JSON.parse ( text [ , reviver ] )'],
        ['how can I group bits in JavaScript?', 'BinaryDigits'],
        ['how do I convert a string to a number in JS?', 'StringNumericLiteral'],
        ['how to write file permissions in JS?', 'OctalIntegerLiteral'],
        ['how do I keep large integer ids exact in JavaScript?', 'DecimalBigIntegerLiteral'],
    ]);
    for (const title of ['Numeric Literals', 'NumericLiteral', 'NumericLiteralSeparator',
        'BigIntLiteralSuffix', 'DecimalBigIntegerLiteral', 'DecimalLiteral', 'DecimalIntegerLiteral',
        'DecimalDigits', 'DecimalDigit', 'NonZeroDigit', 'ExponentPart', 'ExponentIndicator',
        'SignedInteger', 'NonDecimalIntegerLiteral', 'BinaryIntegerLiteral', 'BinaryDigits', 'BinaryDigit',
        'OctalIntegerLiteral', 'OctalDigits', 'OctalDigit', 'HexIntegerLiteral', 'HexDigits', 'HexDigit',
        'LegacyOctalIntegerLiteral', 'LegacyOctalLikeDecimalIntegerLiteral', 'NonOctalDigit',
        'NonOctalDecimalIntegerLiteral', 'StringNumericLiteral']) {
        const [card] = search(rows, title);
        assert.equal(card?.title, title);
        assert.ok(card.example && card.output && card.related_syntax.length, title);
        if (title !== 'Numeric Literals') assert.ok(card.source_url.endsWith(`#prod-${title}`));
        if (['DecimalDigit', 'DecimalDigits', 'NonZeroDigit', 'HexIntegerLiteral'].includes(title)) {
            const syntax = search(rows, title, 'all', '', true);
            assert.equal(syntax[0].id, card.id);
            assert.ok(syntax.some(item => item.source_url.endsWith(`#prod-grammar-notation-${title}`)));
        }
        if (/^(DecimalDigit|NonZeroDigit|ExponentIndicator|BinaryDigit|OctalDigit|NonOctalDigit|HexDigit)$/.test(title)) {
            assert.ok(card.syntax.startsWith(`${title} :: one of `));
        }
        for (const phrase of [title, ...(card.task_phrases ?? card.search_phrases)]) {
            for (const q of [phrase, `js ${phrase}`, `how do I ${phrase} in javascript`]) {
                assert.ok(!cases.has(q) || cases.get(q) === title, q);
                cases.set(q, title);
            }
        }
    }
    const misses = [];
    for (const [q, title] of cases) {
        const [hit] = findTasks(index, q);
        const [card] = search(rows, q);
        // Python already owns this unqualified grid task; both JS wrappers
        // above must resolve to the JavaScript conversion instead.
        if (q === 'parse number from text') {
            assert.equal(hit?.topic.id, 'python');
            assert.equal(hit.title, 'int');
            assert.equal(card?.title, title);
            continue;
        }
        if (hit?.topic.id !== 'javascript' || hit.title !== title || card?.title !== title) {
            misses.push([q, title, hit?.topic.id, hit?.title, card?.title]);
        }
    }
    t.diagnostic(`${cases.size} queries per surface`);
    assert.deepEqual(misses, [], JSON.stringify(misses));
});

test('regex tokens stay distinct from division, constructor strings and template escapes', t => {
    const rows = rowsFor('javascript');
    const index = taskIndex(languages, tasks);
    const cases = new Map([
        ['/', '/'], ['/=', '/='], ['js division operator', '/'], ['divide and assign', '/='],
        ['js regex escape sequence', 'NonEscapeCharacter'],
        ['escape regex string', 'RegExp.escape ( S )'],
        ['js escape string for regex', 'RegExp.escape ( S )'],
        ['regex source serialization', 'EscapeRegExpPattern ( P, F )'],
        ['missing backslash in regex constructor', 'NonEscapeCharacter'],
        ['String.raw', 'String.raw ( template, ...substitutions )'],
        ['invalid escape in template literal', 'TemplateLiteral'],
        ['template line continuation', 'TemplateCharacter'],
        ['how do I escape a forward slash in regex?', 'RegularExpressionBackslashSequence'],
        ['how to match a literal asterisk in JS?', 'RegularExpressionFirstChar'],
        ['how to split on slash or dash in JavaScript?', 'RegularExpressionClass'],
        ['how can I match only an empty string in JS?', 'RegularExpressionBody'],
    ]);
    for (const suffix of ['Literal', 'Body', 'FirstChar', 'Chars', 'Char', 'BackslashSequence',
        'NonTerminator', 'Class', 'ClassChars', 'ClassChar', 'Flags']) {
        const title = `RegularExpression${suffix}`;
        const [card] = search(rows, title);
        assert.equal(card?.title, title);
        assert.ok(card.example && card.output && card.related_syntax.length && card.task_phrases.length);
        assert.ok(card.syntax.startsWith(`${title} :: `));
        for (const phrase of [title, ...card.task_phrases]) {
            for (const q of [phrase, `js ${phrase}`, `how do I ${phrase} in javascript`]) {
                assert.ok(!cases.has(q) || cases.get(q) === title, q);
                cases.set(q, title);
            }
        }
    }
    const misses = [];
    for (const [q, title] of cases) {
        const [hit] = findTasks(index, q);
        const [card] = search(rows, q);
        if (hit?.topic.id !== 'javascript' || hit.title !== title || card?.title !== title) {
            misses.push([q, title, hit?.topic.id, hit?.title, card?.title]);
        }
    }
    t.diagnostic(`${cases.size} queries per surface`);
    assert.deepEqual(misses, [], JSON.stringify(misses));
});

test('quoted strings distinguish escapes, templates, regex construction and JSON', t => {
    const rows = rowsFor('javascript');
    const index = taskIndex(languages, tasks);
    const cases = new Map([
        ['literal placeholder', 'NoSubstitutionTemplate'],
        ['string interpolation', 'Template Literals'],
        ['template line continuation', 'TemplateCharacter'],
        ['hex escapes in backticks', 'TemplateEscapeSequence'],
        ['malformed template escape', 'NotEscapeSequence'],
        ['keep backslashes', 'String.raw ( template, ...substitutions )'],
        ['parse json string', 'JSON.parse ( text [ , reviver ] )'],
        ['JSON.stringify', 'JSON.stringify ( value [ , replacer [ , space ] ] )'],
        ['how can I escape an apostrophe in JS?', 'SingleStringCharacter'],
        ['how to escape double quotes in JS?', 'DoubleStringCharacter'],
        ['how do I escape a single quote in javascript?', 'SingleStringCharacter'],
        ['escape double quote', 'DoubleStringCharacter'],
        ['how to remove adjacent duplicates with stack', 'SingleStringCharacters'],
        ['how to add a newline to a string', 'SingleEscapeCharacter'],
        ['how to write a literal backslash', 'CharacterEscapeSequence'],
        ['escape backticks', 'NoSubstitutionTemplate'],
    ]);
    const oneOf = new Set(['SingleEscapeCharacter', 'ZeroToThree', 'FourToSeven', 'NonOctalDecimalEscapeSequence']);
    for (const title of ['String Literals', 'StringLiteral', 'DoubleStringCharacters', 'SingleStringCharacters',
        'DoubleStringCharacter', 'SingleStringCharacter', 'LineContinuation', 'EscapeSequence',
        'CharacterEscapeSequence', 'NonEscapeCharacter', 'EscapeCharacter', 'LegacyOctalEscapeSequence',
        'NonZeroOctalDigit', 'HexEscapeSequence', 'UnicodeEscapeSequence', 'Hex4Digits', ...oneOf]) {
        const [card] = search(rows, title);
        assert.equal(card?.title, title);
        assert.ok(card.example && card.output && card.related_syntax.length);
        if (oneOf.has(title)) assert.match(card.syntax, / :: one of /);
        for (const phrase of [title, ...(card.task_phrases ?? card.search_phrases)]) {
            for (const q of [phrase, `js ${phrase}`, `how do I ${phrase} in javascript`]) {
                assert.ok(!cases.has(q) || cases.get(q) === title, q);
                cases.set(q, title);
            }
        }
    }
    const misses = [];
    for (const [q, title] of cases) {
        const [hit] = findTasks(index, q);
        const [card] = search(rows, q);
        if (hit?.topic.id !== 'javascript' || hit.title !== title || card?.title !== title) {
            misses.push([q, title, hit?.topic.id, hit?.title, card?.title]);
        }
    }
    t.diagnostic(`${cases.size} queries per surface`);
    assert.deepEqual(misses, [], JSON.stringify(misses));
});

test('template syntax, tag calls and raw text lead to distinct JavaScript answers', t => {
    const rows = rowsFor('javascript');
    const index = taskIndex(languages, tasks);
    const cases = new Map(['OptionalChain', 'CallExpression', 'MemberExpression', 'CallMemberExpression']
        .map(title => [title, title]));
    for (const title of ['Template', 'NoSubstitutionTemplate', 'TemplateHead', 'TemplateSubstitutionTail',
        'TemplateMiddle', 'TemplateTail', 'TemplateCharacters', 'TemplateCharacter', 'TemplateEscapeSequence',
        'NotEscapeSequence', 'CodePoint', 'NotCodePoint',
        'Template Literals', 'TemplateLiteral', 'SubstitutionTemplate', 'TemplateSpans',
        'TemplateMiddleList', 'Tagged Templates', 'String.raw ( template, ...substitutions )']) {
        const [card] = search(rows, title);
        assert.equal(card.title, title);
        assert.ok(card.example && card.output && card.related_syntax.length);
        for (const phrase of [title, ...(card.task_phrases ?? card.search_phrases)]) {
            for (const q of [phrase, `js ${phrase}`, `how do I ${phrase} in javascript`]) {
                assert.ok(!cases.has(q) || cases.get(q) === title, q);
                cases.set(q, title);
            }
        }
    }
    const misses = [];
    for (const [q, title] of cases) {
        const [hit] = findTasks(index, q);
        const [card] = search(rows, q);
        if (hit?.topic.id !== 'javascript' || hit.title !== title || card?.title !== title) {
            misses.push([q, title, hit?.topic.id, hit?.title, card?.title]);
        }
    }
    t.diagnostic(`${cases.size} queries per surface`);
    assert.deepEqual(misses, [], JSON.stringify(misses));
});

test('ordinary calls, ambiguous async heads and arrow bodies open distinct worked cards', t => {
    const rows = rowsFor('javascript');
    const index = taskIndex(languages, tasks);
    const cases = new Map(['CallExpression', 'MemberExpression', 'ArgumentList', 'ImportCall']
        .map(title => [title, title]));
    cases.set('js Arguments', 'Arguments');
    cases.set('call expression', 'CallExpression');
    cases.set('detached method', 'CallExpression');
    cases.set('dynamic property access', 'MemberExpression');
    for (const [title, alias] of [
        ['CoverCallExpressionAndAsyncArrowHead', 'async call or arrow'],
        ['CallMemberExpression', 'member call'], ['AsyncArrowFunction', 'async arrow'],
        ['AsyncArrowHead', 'async arrow parameters'], ['AsyncConciseBody', 'async arrow body'],
        ['AsyncArrowBindingIdentifier', 'async arrow without parentheses'],
    ]) {
        const [card] = search(rows, title);
        assert.equal(card.title, title);
        assert.ok(card.example && card.output && card.task_phrases.includes(alias));
        assert.ok(card.source_url.endsWith(`#prod-${title}`));
        for (const phrase of [title, ...card.task_phrases]) {
            for (const q of [phrase, `js ${phrase}`, `how do I ${phrase} in javascript`]) {
                assert.ok(!cases.has(q) || cases.get(q) === title, q);
                cases.set(q, title);
            }
        }
    }
    const misses = [];
    for (const [q, title] of cases) {
        const [hit] = findTasks(index, q);
        const [card] = search(rows, q);
        if (hit?.topic.id !== 'javascript' || hit.title !== title || card?.title !== title) {
            misses.push([q, title, hit?.topic.id, hit?.title, card?.title]);
        }
    }
    t.diagnostic(`${cases.size} queries per surface`);
    assert.deepEqual(misses, [], JSON.stringify(misses));
});

test('meta properties and dynamic import stay distinct on the grid and in JavaScript', t => {
    const rows = rowsFor('javascript');
    const index = taskIndex(languages, tasks);
    const cases = new Map(['new', 'NewExpression', 'SuperCall', 'MemberExpression', 'CallExpression']
        .map(title => [title, title]));
    for (const [title, literal] of [['MetaProperty', 'meta property'], ['NewTarget', 'new.target'],
        ['ImportMeta', 'import.meta'], ['ImportCall', 'import()']]) {
        const [card] = search(rows, title);
        assert.equal(card.title, title);
        assert.ok(card.example && card.output && card.task_phrases.includes(literal));
        for (const phrase of [title, ...card.task_phrases]) {
            for (const q of [phrase, `js ${phrase}`, `how do I ${phrase} in javascript`]) {
                assert.ok(!cases.has(q) || cases.get(q) === title, q);
                cases.set(q, title);
            }
        }
    }
    const misses = [];
    for (const [q, title] of cases) {
        const [hit] = findTasks(index, q);
        const [card] = search(rows, q);
        if (hit?.topic.id !== 'javascript' || hit.title !== title || card?.title !== title) {
            misses.push([q, title, hit?.topic.id, hit?.title, card?.title]);
        }
    }
    t.diagnostic(`${cases.size} queries per surface`);
    assert.deepEqual(misses, [], JSON.stringify(misses));
    assert.equal(search(rows, 'import')[0].title, 'import');
    assert.equal(findTasks(index, 'import.meta.env')[0].title, 'import.meta.env');
});

test('super searches distinguish constructor calls, property lookup and static dispatch', t => {
    const rows = rowsFor('javascript');
    const index = taskIndex(languages, tasks);
    const cases = new Map(['new', 'CallExpression', 'MemberExpression', 'OptionalChain', 'NewExpression']
        .map(title => [title, title]));
    for (const title of ['SuperCall', 'SuperProperty', 'super', 'The super Keyword']) {
        const [card] = search(rows, title);
        assert.equal(card.title, title);
        for (const phrase of [title, ...(card.task_phrases ?? card.search_phrases)]) {
            for (const q of [phrase, `js ${phrase}`, `how do I ${phrase} in javascript`]) cases.set(q, title);
        }
    }
    const misses = [];
    for (const [q, expected] of cases) {
        const [hit] = findTasks(index, q);
        const [card] = search(rows, q);
        if (hit?.topic.id !== 'javascript' || hit.title !== expected || card?.title !== expected) {
            misses.push([q, expected, hit?.topic.id, hit?.title, card?.title]);
        }
    }
    t.diagnostic(`${cases.size} first hits per surface`);
    assert.deepEqual(misses, [], JSON.stringify(misses));
});

test('member, receiver, arguments and constructor searches open the worked production', t => {
    const rows = rowsFor('javascript');
    const index = taskIndex(languages, tasks);
    const cases = new Map([['?.', '?.'], ['OptionalChain', 'OptionalChain'],
        ['optional method receiver', 'OptionalChain'], ['update property on returned object', 'Property Accessors']]);
    for (const title of ['MemberExpression', 'CallExpression', 'Arguments', 'ArgumentList', 'NewExpression', 'new']) {
        const [card] = search(rows, title);
        assert.equal(card.title, title);
        if (title !== 'new') assert.ok(card.source_url.endsWith(`#prod-${title}`));
        assert.ok(card.example && card.output && card.related_syntax.length);
        for (const phrase of [title, ...(card.task_phrases ?? card.search_phrases)]) {
            for (const q of [phrase, `js ${phrase}`, `how do I ${phrase} in javascript`]) cases.set(q, title);
        }
    }
    // Go has the same literal production title. Keep the existing tie order;
    // scoped requests must lead directly to the requested language.
    assert.deepEqual(findTasks(index, 'Arguments').slice(0, 2).map(hit => hit.topic.id), ['go', 'javascript']);
    assert.equal(findTasks(index, 'go arguments')[0]?.topic.id, 'go');
    cases.delete('Arguments');
    const misses = [];
    for (const [q, expected] of cases) {
        const [hit] = findTasks(index, q);
        const [card] = search(rows, q);
        if (hit?.topic.id !== 'javascript' || hit.title !== expected || card?.title !== expected) {
            misses.push([q, expected, hit?.topic.id, hit?.title, card?.title]);
        }
    }
    t.diagnostic(`${cases.size} first hits per surface`);
    assert.deepEqual(misses, [], JSON.stringify(misses));
});

test('optional grammar keeps method calls separate from guarded reads and defaults', () => {
    const rows = rowsFor('javascript');
    const index = taskIndex(languages, tasks);
    const cases = new Map([['?.', '?.'], ['??', '??'], ['?:', '?'], ['js optional chaining', '?.']]);
    for (const title of ['OptionalExpression', 'OptionalChain']) {
        const [card] = search(rows, title);
        assert.equal(card.title, title);
        assert.ok(card.syntax.startsWith(`${title}[Yield, Await]`) && card.example && card.output);
        for (const phrase of [title, ...card.task_phrases]) {
            for (const q of [phrase, `js ${phrase}`, `how do I ${phrase} in javascript`]) cases.set(q, title);
        }
    }
    const misses = [];
    for (const [q, expected] of cases) {
        const [hit] = findTasks(index, q);
        const [card] = search(rows, q);
        if (hit?.topic.id !== 'javascript' || hit.title !== expected || card?.title !== expected) {
            misses.push([q, expected, hit?.title, card?.title]);
        }
    }
    assert.deepEqual(misses, [], `${cases.size} queries: ${JSON.stringify(misses)}`);
});

test('conditional branches, colon contexts and optional access stay distinct', () => {
    const rows = rowsFor('javascript');
    const index = taskIndex(languages, tasks);
    const cases = new Map();
    for (const op of ['?', ':', '?.']) {
        const [card] = search(rows, op);
        assert.equal(card.title, op);
        for (const phrase of [op, ...card.search_phrases]) {
            for (const query of [phrase, `js ${phrase}`, `how do I ${phrase} in javascript`]) {
                cases.set(query, op);
            }
        }
    }
    for (const op of ['??', '??=', '&&', '||']) cases.set(op, op);
    for (const [query, op] of cases) {
        const [hit] = findTasks(index, query);
        assert.equal(hit?.topic.id, 'javascript', query);
        assert.equal(hit.title, op, query);
        const [card] = search(rows, query);
        assert.equal(card?.title, op, query);
        assert.ok(card.example && card.output && card.related_syntax.length, query);
    }
    for (const title of ['ConditionalExpression', 'LabelledStatement', 'PropertyDefinition', 'OptionalChain']) {
        assert.equal(search(rows, title)[0]?.title, title);
    }
    for (const query of ['???', '::', '?..', '?.5', '://', ':=', '?.=']) {
        assert.deepEqual(findTasks(index, query), [], query);
        assert.ok(!['?', ':', '?.'].includes(search(rows, query)[0]?.title), query);
    }
});

test('bit masks, short circuits and writes stay distinct on grid and in topic', () => {
    const rows = rowsFor('javascript');
    const index = taskIndex(languages, tasks);
    for (const [op, task] of [
        ['&', 'test all permission bits'], ['^', 'find changed bits'], ['|', 'combine two masks'],
        ['&&', 'guard a function call'], ['||', 'replace an empty string'], ['??', 'keep zero as a default'],
    ]) {
        const [card] = search(rows, op);
        assert.equal(card.title, op);
        assert.ok(card.example && card.output && card.related_syntax.length, op);
        for (const phrase of new Set([op, `js ${op}`, `${op} in javascript`,
            `how do I ${task} in javascript`, ...card.search_phrases,
            ...card.search_phrases.map(alias => `how do I ${alias} in javascript`)])) {
            const [hit] = findTasks(index, phrase);
            assert.equal(hit?.topic.id, 'javascript', phrase);
            assert.equal(hit.title, op, phrase);
            assert.equal(search(rows, phrase)[0]?.id, card.id, phrase);
        }
        for (const write of [`${op}=`, `js ${op}=`]) {
            assert.equal(findTasks(index, write)[0]?.title, `${op}=`, write);
            assert.equal(search(rows, write)[0]?.title, `${op}=`, write);
        }
    }
    for (const title of ['BitwiseANDExpression', 'BitwiseXORExpression', 'BitwiseORExpression',
        'LogicalANDExpression', 'LogicalORExpression', 'CoalesceExpression', 'CoalesceExpressionHead', 'ShortCircuitExpression']) {
        assert.equal(search(rows, title)[0]?.title, title);
    }
});

test('unary operators distinguish boolean, bit, binding, property and control flow intents', () => {
    const rows = rowsFor('javascript');
    const index = taskIndex(languages, tasks);
    for (const [op, task] of [
        ['!', 'negate a boolean'], ['~', 'clear a bit'],
        ['typeof', 'check an undeclared variable'], ['void', 'discard a return value'],
        ['return', 'exit a function early'], ['delete', 'remove an object property'],
        ['undefined', 'keep a key with undefined'],
    ]) {
        const [card] = search(rows, op);
        assert.equal(card.title, op);
        assert.ok(card.example && card.output && card.related_syntax.length, op);
        for (const phrase of new Set([op, `js ${op}`, `${op} in javascript`,
            `how do I ${task} in javascript`, ...card.search_phrases])) {
            const [hit] = findTasks(index, phrase);
            assert.equal(hit?.topic.id, 'javascript', phrase);
            assert.equal(hit.title, op, phrase);
            assert.equal(search(rows, phrase)[0]?.id, card.id, phrase);
        }
    }
    assert.equal(findTasks(index, 'python typeof')[0]?.title, 'type');
    for (const op of ['!=', '!==', '&=', 'in', 'instanceof']) {
        assert.equal(findTasks(index, op)[0]?.title, op);
        assert.equal(search(rows, op)[0]?.title, op);
    }
    for (const title of ['UnaryExpression', 'AwaitExpression', 'The typeof Operator', 'ReturnStatement']) {
        assert.equal(search(rows, title)[0]?.title, title);
    }
});

test('products, quotients, remainders and powers stay distinct from writes and paths', () => {
    const rows = rowsFor('javascript');
    const index = taskIndex(languages, tasks);
    for (const [op, question] of [
        ['*', 'how do I multiply two numbers in javascript'],
        ['/', 'how to divide two numbers in javascript'],
        ['%', 'how to wrap negative indices in javascript'],
        ['**', 'how to raise a number to a power in javascript'],
    ]) {
        const [card] = search(rows, op);
        assert.equal(card.title, op);
        assert.ok(card.example && card.output && card.related_syntax.length, op);
        for (const phrase of [op, `js ${op}`, `${op} in javascript`, question, ...card.search_phrases]) {
            const [hit] = findTasks(index, phrase);
            assert.equal(hit?.topic.id, 'javascript', phrase);
            assert.equal(hit.title, op, phrase);
            assert.equal(search(rows, phrase)[0]?.id, card.id, phrase);
        }
        for (const phrase of [`${op}=`, `javascript ${op}=`]) {
            assert.equal(findTasks(index, phrase)[0]?.title, `${op}=`, phrase);
            assert.equal(search(rows, phrase)[0]?.title, `${op}=`, phrase);
        }
    }
    assert.equal(search(rows, 'Exponentiation Operator')[0]?.title, 'Exponentiation Operator');
    for (const path of ['/api', 'js /api', 'js //', 'a / b', 'js / /', '/tmp/', 'js /*', 'js /**']) {
        assert.deepEqual(findTasks(index, path), [], path);
        assert.ok(!['/', '/='].includes(search(rows, path)[0]?.title), path);
    }
});

test('addition, signs and updates keep their operand and return semantics on both surfaces', () => {
    const rows = rowsFor('javascript');
    const index = taskIndex(languages, tasks);
    for (const [title, question] of [
        ['+', 'how do I add two numbers in javascript'],
        ['-', 'how to compute a range sum in javascript'],
        ['Unary + Operator', 'how to convert a string with unary plus in javascript'],
        ['Unary - Operator', 'how to negate a number in javascript'],
        ['++', 'how to increment a counter in javascript'],
        ['--', 'how to decrement a counter in javascript'],
    ]) {
        const [card] = search(rows, title);
        assert.equal(card.title, title);
        assert.ok(card.example && card.output && card.related_syntax.length, title);
        for (const phrase of [title, `js ${title}`, question, ...card.search_phrases]) {
            const [hit] = findTasks(index, phrase);
            assert.equal(hit?.topic.id, 'javascript', phrase);
            assert.equal(hit.title, title, phrase);
            assert.equal(search(rows, phrase)[0]?.id, card.id, phrase);
        }
    }
    for (const title of ['+=', '-=']) {
        assert.equal(findTasks(index, title)[0]?.title, title);
        assert.equal(search(rows, title)[0]?.title, title);
    }
    for (const invalid of ['+++', '---', '+-', '-+', '- -', '+ +']) assert.deepEqual(findTasks(index, invalid), []);
});

test('bit shifts distinguish sign, direction and assignment on both surfaces', () => {
    const rows = rowsFor('javascript');
    const index = taskIndex(languages, tasks);
    for (const [op, question] of [
        ['<<', 'how to build a bit mask in javascript'],
        ['>>', 'how do I preserve the sign bit in javascript'],
        ['>>>', 'how to extract the high byte in javascript'],
    ]) {
        const [card] = search(rows, op);
        assert.equal(card.title, op);
        assert.ok(card.example && card.output && card.related_syntax.includes('ShiftExpression'));
        for (const phrase of [op, `js ${op}`, question, ...card.search_phrases]) {
            const [hit] = findTasks(index, phrase);
            assert.equal(hit?.topic.id, 'javascript', phrase);
            assert.equal(hit.title, op, phrase);
            assert.equal(search(rows, phrase)[0]?.id, card.id, phrase);
        }
    }
    for (const token of ['<', '>', '<=', '>=', '<<=', '>>=', '>>>=']) {
        assert.equal(findTasks(index, token)[0]?.title, token);
        assert.equal(search(rows, token)[0]?.title, token);
    }
    for (const invalid of ['<<<', '>>>>', '< <', '>> =', '><']) assert.deepEqual(findTasks(index, invalid), []);
});

test('relational operators keep boundaries, property presence and prototype tests distinct', () => {
    const rows = rowsFor('javascript');
    const index = taskIndex(languages, tasks);
    for (const [op, question] of [
        ['<', 'how to exclude the upper bound in javascript'],
        ['>', 'how do I check if a value exceeds a limit in javascript'],
        ['<=', 'how do I include the upper bound in javascript'],
        ['>=', 'how to find the first value at least the target in javascript'],
        ['in', 'how to check for an inherited property in javascript'],
        ['instanceof', 'how do I test class membership in javascript'],
    ]) {
        const [card] = search(rows, op);
        assert.equal(card.title, op);
        assert.ok(card.example && card.output && card.related_syntax.includes('RelationalExpression'));
        for (const phrase of [op, `js ${op}`, question, ...card.search_phrases]) {
            const [hit] = findTasks(index, phrase);
            assert.equal(hit?.topic.id, 'javascript', phrase);
            assert.equal(hit.title, op, phrase);
            assert.equal(search(rows, phrase)[0]?.id, card.id, phrase);
        }
    }
    for (const token of ['<<', '>>', '>>>', '=>', 'RelationalExpression']) {
        assert.equal(search(rows, token)[0]?.title, token);
        assert.ok(!findTasks(index, token).some(hit => ['<', '>', '<=', '>=', 'in', 'instanceof'].includes(hit.title)));
    }
    assert.equal(findTasks(index, 'in in javascript')[0]?.title, 'in');
    for (const invalid of ['=<', '<>', '> =', '<<==', 'in in', 'python in']) assert.deepEqual(findTasks(index, invalid), []);
});

test('equality tokens distinguish coercion, polarity and assignment on both surfaces', () => {
    const rows = rowsFor('javascript');
    const index = taskIndex(languages, tasks);
    for (const [op, question] of [
        ['==', 'how do I check for null or undefined in javascript'],
        ['!=', 'how to skip null and undefined in javascript'],
        ['===', 'how do I compare without type conversion in javascript'],
        ['!==', 'how to detect a changed object reference in javascript'],
    ]) {
        const [card] = search(rows, op);
        assert.equal(card.title, op);
        assert.ok(card.example && card.output && card.related_syntax.includes('EqualityExpression'));
        for (const phrase of [op, question, ...card.search_phrases]) {
            const [hit] = findTasks(index, phrase);
            assert.equal(hit?.topic.id, 'javascript', phrase);
            assert.equal(hit.title, op, phrase);
            assert.equal(search(rows, phrase)[0]?.id, card.id, phrase);
        }
    }
    for (const token of ['=', '=>', 'EqualityExpression']) {
        assert.equal(search(rows, token)[0]?.title, token);
        assert.ok(!findTasks(index, token).some(hit => ['==', '!=', '===', '!=='].includes(hit.title)));
    }
    for (const invalid of ['====', '!===', '==>', '/==', '! =']) assert.deepEqual(findTasks(index, invalid), []);
});

test('plain assignment and destructuring keep distinct targets on grid and in topic', () => {
    const rows = rowsFor('javascript');
    const index = taskIndex(languages, tasks);
    for (const [title, question] of [
        ['=', 'how do I chain assignments in javascript'],
        ['Destructuring Assignment', 'how to swap two variables in javascript'],
    ]) {
        const [card] = search(rows, title);
        assert.equal(card?.title, title);
        assert.ok(card.example && card.output && card.related_syntax.includes('AssignmentPattern'));
        for (const phrase of new Set([title, question, ...card.search_phrases])) {
            const [hit] = findTasks(index, phrase);
            assert.equal(hit?.topic.id, 'javascript', phrase);
            assert.equal(hit.title, title, phrase);
            assert.equal(search(rows, phrase)[0]?.id, card.id, phrase);
        }
    }
    for (const token of ['==', '===', '=>', '+=', '/=', '??=', 'AssignmentPattern', 'LexicalDeclaration']) {
        assert.equal(search(rows, token)[0]?.title, token);
        assert.ok(!findTasks(index, token).some(hit => hit.title === '='));
    }
    for (const path of ['src/=', '/tmp/=', 'a/=b']) {
        assert.deepEqual(findTasks(index, path), []);
        assert.notEqual(search(rows, path)[0]?.title, '=');
    }
});

test('numeric assignments keep native operators distinct and reject paths', () => {
    const rows = rowsFor('javascript');
    const index = taskIndex(languages, tasks);
    for (const symbol of ['+=', '-=', '*=', '/=', '%=', '**=', '&=', '|=', '^=', '<<=', '>>=', '>>>=']) {
        const [card] = search(rows, symbol);
        assert.equal(card?.title, symbol);
        assert.ok(card.example && card.output && card.related_syntax.includes(symbol.slice(0, -1)));
        for (const phrase of [symbol, ...card.search_phrases]) {
            const [hit] = findTasks(index, phrase);
            assert.equal(hit?.topic.id, 'javascript', phrase);
            assert.equal(hit.title, symbol, phrase);
            assert.equal(search(rows, phrase)[0]?.id, card.id, phrase);
        }
        const bare = symbol.slice(0, -1);
        assert.equal(search(rows, bare)[0]?.title, bare);
        assert.ok(!findTasks(index, bare).some(hit => hit.title === symbol));
    }
    for (const [phrase, symbol] of [
        ['how do I set a permission bit', '|='], ['how to clear a permission bit', '&='],
        ['toggle a flag in javascript', '^='], ['js signed right shift assignment', '>>='],
        ['js unsigned right shift assignment', '>>>='], ['js left shift assignment', '<<='],
        ['logical and assignment', '&&='], ['logical or assignment', '||='], ['**=', '**='],
    ]) {
        assert.equal(findTasks(index, phrase)[0]?.title, symbol, phrase);
        assert.equal(search(rows, phrase)[0]?.title, symbol, phrase);
    }
    for (const path of ['src/=', '/=file', 'a/=b', '/tmp/=', 'what does /= mean/file', 'src/|=', 'a/>>=']) {
        assert.deepEqual(findTasks(index, path), []);
    }
});

test('ES2026 calls resolve to the same worked clause on both surfaces', () => {
    const rows = rowsFor('javascript');
    const index = taskIndex(languages, tasks);
    for (const [query, signature] of [
        ['dict.setdefault', 'map.getOrInsert(key, value)'],
        ['create map bucket only when missing', 'map.getOrInsertComputed(key, callback)'],
        ['attach default to object key', 'weakMap.getOrInsert(key, value)'],
        ['weakmap lazy default', 'weakMap.getOrInsertComputed(key, callback)'],
        ['sum numbers accurately', 'Math.sumPrecise(items)'],
        ['chain iterables lazily', 'Iterator.concat(...items)'],
        ['collect async iterable into array', 'Array.fromAsync(items[, mapper[, thisArg]])'],
    ]) {
        const [card] = search(rows, query);
        assert.equal(card?.syntax, signature, query);
        assert.ok(card.example && card.output && card.parameters.length);
        for (const phrase of [card.title, ...card.search_phrases]) {
            const [hit] = findTasks(index, phrase);
            assert.equal(hit?.topic.id, 'javascript', phrase);
            assert.equal(hit.title, card.title, phrase);
            assert.equal(search(rows, phrase)[0]?.id, card.id, phrase);
        }
    }
    assert.equal(search(rows, 'Array.from')[0]?.syntax, 'Array.from(items [, mapper [, thisArg ] ])');
    for (const title of ['Map.prototype.get()', 'WeakMap.prototype.get()', 'Array.prototype.concat()']) {
        assert.equal(search(rows, title)[0]?.title, title);
    }
});

test('error checks, raw tokens and opposite JSON conversions lead to worked calls', () => {
    const rows = rowsFor('javascript');
    const index = taskIndex(languages, tasks);
    for (const [query, signature] of [
        ['cross realm error check', 'Error.isError(arg)'],
        ['detect raw json wrapper', 'JSON.isRawJSON(O)'],
        ['serialize bigint as unquoted json number', 'JSON.rawJSON(text)'],
        ['serialize bigint as json string', 'JSON.stringify(value[, replacer[, space]])'],
        ['context.source', 'JSON.parse(text[, reviver])'],
    ]) {
        const [card] = search(rows, query);
        assert.equal(card?.syntax, signature, query);
        assert.ok(card.example && card.output && card.parameters.length && card.related_syntax.length);
        for (const phrase of new Set([query, card.title, ...card.search_phrases])) {
            const [hit] = findTasks(index, phrase);
            assert.equal(hit?.topic.id, 'javascript', phrase);
            assert.equal(hit.title, card.title, phrase);
            assert.equal(search(rows, phrase)[0]?.id, card.id, phrase);
        }
    }
});

test('logical writes keep native tokens and distinguish opposite conditions', () => {
    const rows = rowsFor('javascript');
    const index = taskIndex(languages, tasks);
    for (const [op, condition] of [['&&=', 'truthy'], ['||=', 'falsy'], ['??=', 'nullish']]) {
        const [card] = search(rows, op);
        assert.equal(card.title, op);
        assert.equal(card.record_type, 'punctuator');
        assert.ok(card.example.includes(op) && card.output && card.related_syntax.includes(op.slice(0, 2)));
        for (const query of [op, ...card.search_phrases, `how to assign only if ${condition}`]) {
            const [hit] = findTasks(index, query);
            assert.equal(hit?.topic.id, 'javascript', query);
            assert.equal(hit.title, op, query);
            assert.equal(search(rows, query)[0]?.id, card.id, query);
        }
    }
    for (const token of ['&&', '||', '??', '&=', '|=', 'AssignmentExpression', 'AssignmentOperator']) {
        assert.equal(search(rows, token)[0]?.title, token);
    }
    assert.match(search(rows, 'AssignmentOperator')[0].syntax, /: one of /);
    assert.deepEqual(findTasks(index, '???'), []);
});

test('assignment targets and iterator steps resolve to distinct worked clauses', () => {
    const rows = rowsFor('javascript');
    const index = taskIndex(languages, tasks);
    let checks = 0;
    for (const [query, title] of [
        ['invalid left-hand side in assignment', 'Runtime Errors for Function Call Assignment Targets'],
        ['update property on returned object', 'Property Accessors'],
        ['preserve zero with nullish assignment', 'Assignment Operators'],
        ['iterator done vs undefined', '%ArrayIteratorPrototype%.next ( )'],
        ['matchAll next', '%RegExpStringIteratorPrototype%.next ( )'],
    ]) {
        const [card] = search(rows, query);
        assert.equal(card?.title, title, query);
        assert.ok(card.example && card.output && card.related_syntax.length);
        for (const phrase of new Set([title, ...card.search_phrases])) {
            const [hit] = findTasks(index, phrase);
            assert.equal(hit?.topic.id, 'javascript', phrase);
            assert.equal(hit.title, title, phrase);
            assert.equal(search(rows, phrase)[0]?.id, card.id, phrase);
            checks++;
        }
    }
    assert.ok(checks >= 26);
    for (const title of ['Array.prototype.values()', 'String.prototype.matchAll()', 'AssignmentExpression']) {
        assert.equal(search(rows, title)[0]?.title, title);
    }
});

test('byte conversions distinguish direction and in-place writes on both surfaces', () => {
    const rows = rowsFor('javascript');
    const index = taskIndex(languages, tasks);
    for (const [query, call] of [
        ['create a byte array', 'new Uint8Array()'],
        ['decode hex to bytes', 'Uint8Array.fromHex(string)'],
        ['encode bytes to hex', 'bytes.toHex()'],
        ['decode hex into existing buffer', 'bytes.setFromHex(string)'],
        ['decode base64 to bytes', 'Uint8Array.fromBase64(string[, options])'],
        ['encode bytes to base64', 'bytes.toBase64([options])'],
        ['decode base64 into existing buffer', 'bytes.setFromBase64(string[, options])'],
    ]) {
        const [card] = search(rows, query);
        assert.equal(card?.syntax.split('\n')[0], call, query);
        assert.ok(card.example && card.output && card.related_syntax.length);
        for (const phrase of new Set([query, card.title, ...card.search_phrases])) {
            const [hit] = findTasks(index, phrase);
            assert.equal(hit?.topic.id, 'javascript', phrase);
            assert.equal(hit.title, card.title, phrase);
            assert.equal(search(rows, phrase)[0]?.id, card.id, phrase);
        }
    }
    for (const title of ['FromHex ( string [ , maxLength ] )',
        'FromBase64 ( string, alphabet, lastChunkHandling [ , maxLength ] )']) {
        assert.equal(search(rows, title)[0]?.title, title);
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
